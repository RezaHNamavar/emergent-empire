import type {
  GameState,
  GameEvent,
  PlayerId,
  Order,
  ReplayData,
  ReplayKeyframe,
  GameId,
} from '@emergent-empire/shared-types';

const KEYFRAME_INTERVAL = 10;

/**
 * Records game state for replay. Stores keyframes every N ticks
 * plus all orders between keyframes.
 */
export class ReplayRecorder {
  private keyframes: ReplayKeyframe[] = [];
  private orders: { tick: number; playerId: PlayerId; orders: Order[] }[] = [];
  private events: GameEvent[] = [];
  private gameId: GameId;
  private settings: GameState['settings'];

  constructor(initialState: GameState) {
    this.gameId = initialState.gameId;
    this.settings = initialState.settings;
    // Store initial keyframe
    this.keyframes.push({
      tick: 0,
      state: structuredClone(initialState),
    });
  }

  recordTick(
    state: GameState,
    playerOrders: Map<PlayerId, Order[]>,
    events: GameEvent[],
  ): void {
    // Record orders
    for (const [playerId, orders] of playerOrders) {
      if (orders.length > 0) {
        this.orders.push({ tick: state.tick, playerId, orders: [...orders] });
      }
    }

    // Record events
    this.events.push(...events);

    // Store keyframe every N ticks
    if (state.tick % KEYFRAME_INTERVAL === 0) {
      this.keyframes.push({
        tick: state.tick,
        state: structuredClone(state),
      });
    }
  }

  finalize(finalState: GameState): ReplayData {
    // Ensure final state is captured
    if (this.keyframes[this.keyframes.length - 1]?.tick !== finalState.tick) {
      this.keyframes.push({
        tick: finalState.tick,
        state: structuredClone(finalState),
      });
    }

    return {
      gameId: this.gameId,
      settings: this.settings,
      keyframes: this.keyframes,
      orders: this.orders,
      events: this.events,
      finalTick: finalState.tick,
      winnerId: finalState.winnerId,
    };
  }
}
