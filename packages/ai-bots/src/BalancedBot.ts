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
 * Balanced bot - invests evenly in economy, industry, and science.
 * Expands gradually and defends its territory.
 */
export class BalancedBot implements IBot {
  name = 'BalancedBot';

  async onGameStart(_view: PlayerView): Promise<void> {}

  async onTick(view: PlayerView, _events: GameEvent[]): Promise<Order[]> {
    const orders: Order[] = [];
    const ownedStars = view.stars.filter((s) => s.ownerId === view.player.id && s.visible);

    // Upgrade stars evenly across economy, industry, science
    if (view.player.cash > 30) {
      // Find the star with lowest total infrastructure
      const starToUpgrade = ownedStars.reduce((best, s) => {
        const total = (s.economy ?? 0) + (s.industry ?? 0) + (s.science ?? 0);
        const bestTotal = (best.economy ?? 0) + (best.industry ?? 0) + (best.science ?? 0);
        return total < bestTotal ? s : best;
      }, ownedStars[0]);

      if (starToUpgrade) {
        const e = starToUpgrade.economy ?? 0;
        const i = starToUpgrade.industry ?? 0;
        const s = starToUpgrade.science ?? 0;

        let infra: 'economy' | 'industry' | 'science';
        if (e <= i && e <= s) infra = 'economy';
        else if (i <= s) infra = 'industry';
        else infra = 'science';

        orders.push({ type: 'upgrade', starId: starToUpgrade.id, infrastructure: infra });
      }
    }

    // Build carriers at stars with excess ships
    for (const star of ownedStars) {
      if ((star.ships ?? 0) > 15 && view.player.cash > 50) {
        orders.push({
          type: 'build_carrier',
          starId: star.id,
          ships: Math.floor((star.ships ?? 0) * 0.6),
        });
        break; // One carrier per tick
      }
    }

    // Send idle carriers to expand
    for (const carrier of view.carriers) {
      if (carrier.ownerId !== view.player.id) continue;
      if (carrier.waypoints && carrier.waypoints.length > 0) continue;

      // Prefer unowned stars, then enemy stars
      const targets = view.stars
        .filter((s) => s.ownerId !== view.player.id)
        .map((s) => ({
          star: s,
          dist: Math.sqrt((s.x - carrier.x) ** 2 + (s.y - carrier.y) ** 2),
          priority: s.ownerId === null ? 0 : 1,
        }))
        .sort((a, b) => a.priority - b.priority || a.dist - b.dist);

      if (targets.length > 0) {
        orders.push({
          type: 'set_waypoints',
          carrierId: carrier.id,
          waypoints: [{ starId: targets[0].star.id, action: 'nothing' }],
          looping: false,
        });
      }
    }

    // Research: prioritize manufacturing early, then weapons
    const tech = view.player.tech;
    const targetResearch = tech.manufacturing < 3 ? 'manufacturing'
      : tech.weapons < 3 ? 'weapons'
      : tech.banking < 3 ? 'banking'
      : 'weapons';

    if (tech.currentResearch !== targetResearch) {
      orders.push({ type: 'set_research', tech: targetResearch });
    }

    return orders;
  }

  async onMessage(_message: GameMessage): Promise<void> {}
  async onGameEnd(): Promise<void> {}
}
