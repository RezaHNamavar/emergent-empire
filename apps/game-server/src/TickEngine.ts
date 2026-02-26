import type { GameState, PlayerId, Order, GameEvent } from '@emergent-empire/shared-types';
import { processTick } from '@emergent-empire/game-logic';

export type TickCallback = (state: GameState, events: GameEvent[], gameOver: boolean) => void;
export type CountdownCallback = (secondsRemaining: number) => void;

/**
 * Manages the tick loop for a game. Handles timing, order collection,
 * and triggering tick processing.
 */
export class TickEngine {
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private pendingOrders = new Map<PlayerId, Order[]>();
  private readyPlayers = new Set<PlayerId>();
  private onTick: TickCallback;
  private onCountdown: CountdownCallback;
  private tickIntervalMs: number;
  private turnBased: boolean;
  private playerCount: number;

  constructor(
    private state: GameState,
    onTick: TickCallback,
    onCountdown: CountdownCallback,
  ) {
    this.onTick = onTick;
    this.onCountdown = onCountdown;
    this.tickIntervalMs = state.settings.tickInterval * 1000;
    this.turnBased = state.settings.turnBased;
    this.playerCount = state.players.filter((p) => !p.isDefeated).length;
  }

  start(): void {
    if (this.turnBased) {
      // In turn-based mode, ticks happen when all players are ready
      // But we still have a max timer
      this.startCountdown();
    } else {
      // Real-time mode: tick at fixed intervals
      this.tickTimer = setInterval(() => this.executeTick(), this.tickIntervalMs);
      this.startCountdown();
    }
  }

  stop(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  submitOrders(playerId: PlayerId, orders: Order[]): void {
    this.pendingOrders.set(playerId, orders);
  }

  markReady(playerId: PlayerId): void {
    this.readyPlayers.add(playerId);

    if (this.turnBased) {
      this.playerCount = this.state.players.filter((p) => !p.isDefeated && !p.isAI).length;
      if (this.readyPlayers.size >= this.playerCount) {
        this.executeTick();
      }
    }
  }

  /** Execute a single tick immediately (for AI-only games) */
  executeInstantTick(): { events: GameEvent[]; gameOver: boolean } {
    return this.executeTick();
  }

  private executeTick(): { events: GameEvent[]; gameOver: boolean } {
    const { events, gameOver } = processTick(this.state, this.pendingOrders);

    // Clear pending state
    this.pendingOrders.clear();
    this.readyPlayers.clear();

    // Update active player count
    this.playerCount = this.state.players.filter((p) => !p.isDefeated).length;

    // Notify
    this.onTick(this.state, events, gameOver);

    if (gameOver) {
      this.stop();
    } else if (this.turnBased) {
      // Restart countdown for next turn
      this.resetCountdown();
    }

    return { events, gameOver };
  }

  private startCountdown(): void {
    let remaining = this.state.settings.tickInterval;
    this.onCountdown(remaining);

    this.countdownTimer = setInterval(() => {
      remaining--;
      this.onCountdown(remaining);

      if (remaining <= 0) {
        if (this.turnBased) {
          this.executeTick();
        }
      }
    }, 1000);
  }

  private resetCountdown(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
    }
    this.startCountdown();
  }
}
