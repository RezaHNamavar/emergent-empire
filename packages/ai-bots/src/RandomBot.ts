import type {
  IBot,
  PlayerView,
  GameEvent,
  Order,
  PlayerId,
  GameMessage,
  StarView,
} from '@emergent-empire/shared-types';

/**
 * Random bot - makes random valid moves each tick.
 * Useful for testing and as a baseline opponent.
 */
export class RandomBot implements IBot {
  name = 'RandomBot';
  private playerId: PlayerId | null = null;

  async onGameStart(view: PlayerView): Promise<void> {
    this.playerId = view.player.id;
  }

  async onTick(view: PlayerView, _events: GameEvent[]): Promise<Order[]> {
    const orders: Order[] = [];
    const ownedStars = view.stars.filter((s) => s.ownerId === view.player.id && s.visible);

    // Randomly upgrade a star
    if (ownedStars.length > 0 && view.player.cash > 50) {
      const star = ownedStars[Math.floor(Math.random() * ownedStars.length)];
      const infra = (['economy', 'industry', 'science'] as const)[Math.floor(Math.random() * 3)];
      orders.push({ type: 'upgrade', starId: star.id, infrastructure: infra });
    }

    // Build carrier if we have cash and ships
    if (view.player.cash > 75) {
      const starWithShips = ownedStars.find((s) => (s.ships ?? 0) > 5);
      if (starWithShips) {
        orders.push({
          type: 'build_carrier',
          starId: starWithShips.id,
          ships: Math.floor((starWithShips.ships ?? 0) / 2),
        });
      }
    }

    // Send carriers to nearby unowned stars
    for (const carrier of view.carriers) {
      if (carrier.ownerId !== view.player.id) continue;
      if (carrier.waypoints && carrier.waypoints.length > 0) continue;

      // Find nearest unowned or enemy star
      const target = findNearestTarget(carrier.x, carrier.y, view.stars, view.player.id);
      if (target) {
        orders.push({
          type: 'set_waypoints',
          carrierId: carrier.id,
          waypoints: [{ starId: target.id, action: 'nothing' }],
          looping: false,
        });
      }
    }

    return orders;
  }

  async onMessage(_message: GameMessage): Promise<void> {}
  async onGameEnd(): Promise<void> {}
}

function findNearestTarget(
  x: number,
  y: number,
  stars: StarView[],
  myId: PlayerId,
): StarView | null {
  let nearest: StarView | null = null;
  let minDist = Infinity;

  for (const star of stars) {
    if (star.ownerId === myId) continue;
    const dist = Math.sqrt((star.x - x) ** 2 + (star.y - y) ** 2);
    if (dist < minDist) {
      minDist = dist;
      nearest = star;
    }
  }

  return nearest;
}
