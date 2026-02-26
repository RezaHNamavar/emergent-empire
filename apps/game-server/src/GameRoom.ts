import type WebSocket from 'ws';
import type {
  GameState,
  GameId,
  PlayerId,
  Order,
  GameEvent,
  GameSettings,
  ServerMessage,
  ClientMessage,
  PlayerView,
} from '@emergent-empire/shared-types';
import { DEFAULT_SETTINGS } from '@emergent-empire/shared-types';
import { createGameState, createPlayerView } from '@emergent-empire/game-logic';
import { TickEngine } from './TickEngine.js';
import { ReplayRecorder } from './ReplayRecorder.js';

export interface PlayerConnection {
  playerId: PlayerId;
  userId: string;
  alias: string;
  ws: WebSocket | null;
  isAI: boolean;
}

/**
 * Manages a single game instance. Handles player connections,
 * order submission, tick processing, and state broadcasting.
 */
export class GameRoom {
  readonly gameId: GameId;
  private settings: GameSettings;
  private state: GameState | null = null;
  private connections = new Map<PlayerId, PlayerConnection>();
  private tickEngine: TickEngine | null = null;
  private replayRecorder: ReplayRecorder | null = null;
  private pendingOrders = new Map<PlayerId, Order[]>();
  private status: 'lobby' | 'active' | 'completed' = 'lobby';
  private onGameOver?: (gameId: GameId, state: GameState) => void;

  constructor(gameId: GameId, settings?: Partial<GameSettings>) {
    this.gameId = gameId;
    this.settings = { ...DEFAULT_SETTINGS, ...settings };
  }

  setOnGameOver(cb: (gameId: GameId, state: GameState) => void): void {
    this.onGameOver = cb;
  }

  getStatus(): string {
    return this.status;
  }

  getState(): GameState | null {
    return this.state;
  }

  getPlayerCount(): number {
    return this.connections.size;
  }

  getPlayers(): PlayerConnection[] {
    return Array.from(this.connections.values());
  }

  // ─── Lobby ──────────────────────────────────────────────────────

  addPlayer(userId: string, alias: string, ws: WebSocket | null, isAI = false): PlayerId | null {
    if (this.status !== 'lobby') return null;
    if (this.connections.size >= this.settings.maxPlayers) return null;

    // Check if user already joined
    for (const conn of this.connections.values()) {
      if (conn.userId === userId) return conn.playerId;
    }

    const playerId = `player_${this.connections.size}` as PlayerId;
    this.connections.set(playerId, { playerId, userId, alias, ws, isAI });

    // Broadcast player joined
    this.broadcast({
      type: 'player_joined',
      player: {
        id: playerId,
        alias,
        color: '',
        totalStars: 0,
        totalShips: 0,
        totalCarriers: 0,
        totalEconomy: 0,
        totalIndustry: 0,
        totalScience: 0,
        isDefeated: false,
        isReady: false,
      },
    });

    return playerId;
  }

  removePlayer(playerId: PlayerId): void {
    this.connections.delete(playerId);
    this.broadcast({ type: 'player_left', playerId });
  }

  reconnect(playerId: PlayerId, ws: WebSocket): void {
    const conn = this.connections.get(playerId);
    if (conn) {
      conn.ws = ws;
      // Send current game state
      if (this.state) {
        this.sendToPlayer(playerId, {
          type: 'game_state',
          view: createPlayerView(this.state, playerId),
        });
      }
    }
  }

  // ─── Game Start ─────────────────────────────────────────────────

  startGame(): boolean {
    if (this.status !== 'lobby') return false;
    if (this.connections.size < 2) return false;

    const playerInfos = Array.from(this.connections.values()).map((conn) => ({
      userId: conn.userId,
      alias: conn.alias,
      isAI: conn.isAI,
    }));

    this.state = createGameState(this.gameId, this.settings, playerInfos);
    this.state.status = 'active';
    this.state.startedAt = Date.now();
    this.status = 'active';

    this.replayRecorder = new ReplayRecorder(this.state);

    // Start tick engine
    this.tickEngine = new TickEngine(
      this.state,
      (state, events, gameOver) => this.onTickComplete(state, events, gameOver),
      (secondsRemaining) => this.onCountdown(secondsRemaining),
    );

    // Send initial state to all players
    for (const [playerId, conn] of this.connections) {
      if (conn.ws) {
        const view = createPlayerView(this.state, playerId);
        this.sendToPlayer(playerId, { type: 'game_started', view });
      }
    }

    this.tickEngine.start();
    return true;
  }

  // ─── Orders ─────────────────────────────────────────────────────

  submitOrders(playerId: PlayerId, orders: Order[]): void {
    if (this.status !== 'active') return;
    this.pendingOrders.set(playerId, orders);
    this.tickEngine?.submitOrders(playerId, orders);
  }

  markReady(playerId: PlayerId): void {
    if (this.status !== 'active') return;

    if (this.state) {
      const player = this.state.players.find((p) => p.id === playerId);
      if (player) player.isReady = true;
    }

    this.tickEngine?.markReady(playerId);
  }

  // ─── Tick Callbacks ─────────────────────────────────────────────

  private onTickComplete(state: GameState, events: GameEvent[], gameOver: boolean): void {
    // Record replay
    this.replayRecorder?.recordTick(state, this.pendingOrders, events);

    // Reset ready flags
    for (const player of state.players) {
      player.isReady = false;
    }

    // Send tick update to all connected players
    for (const [playerId, conn] of this.connections) {
      if (conn.ws) {
        const view = createPlayerView(state, playerId);
        this.sendToPlayer(playerId, { type: 'tick_update', view, events });
      }
    }

    // Clear pending orders
    this.pendingOrders.clear();

    if (gameOver) {
      this.status = 'completed';
      this.onGameOver?.(this.gameId, state);
    }
  }

  private onCountdown(secondsRemaining: number): void {
    this.broadcast({ type: 'tick_countdown', secondsRemaining });
  }

  // ─── Chat ───────────────────────────────────────────────────────

  handleChat(fromPlayerId: PlayerId, to: PlayerId | 'all', content: string): void {
    const fromConn = this.connections.get(fromPlayerId);
    if (!fromConn) return;

    const msg: ServerMessage = {
      type: 'chat_message',
      from: fromPlayerId,
      fromAlias: fromConn.alias,
      to,
      content,
      timestamp: Date.now(),
    };

    if (to === 'all') {
      this.broadcast(msg);
    } else {
      this.sendToPlayer(to, msg);
      this.sendToPlayer(fromPlayerId, msg); // Echo back to sender
    }
  }

  // ─── Messaging Helpers ──────────────────────────────────────────

  private sendToPlayer(playerId: PlayerId, message: ServerMessage): void {
    const conn = this.connections.get(playerId);
    if (conn?.ws?.readyState === 1) { // WebSocket.OPEN
      conn.ws.send(JSON.stringify(message));
    }
  }

  private broadcast(message: ServerMessage): void {
    const data = JSON.stringify(message);
    for (const conn of this.connections.values()) {
      if (conn.ws?.readyState === 1) {
        conn.ws.send(data);
      }
    }
  }

  // ─── Cleanup ────────────────────────────────────────────────────

  getReplayData() {
    if (!this.state || !this.replayRecorder) return null;
    return this.replayRecorder.finalize(this.state);
  }

  destroy(): void {
    this.tickEngine?.stop();
    for (const conn of this.connections.values()) {
      conn.ws?.close();
    }
    this.connections.clear();
  }
}
