import type {
  GameState,
  Player,
  PlayerView,
  PlayerPublicInfo,
  StarView,
  CarrierView,
  PlayerId,
} from '@emergent-empire/shared-types';
import { scanningRange, distance } from './formulas.js';

/**
 * Create a fog-of-war filtered view of the game state for a specific player.
 */
export function createPlayerView(state: GameState, playerId: PlayerId): PlayerView {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) throw new Error(`Player ${playerId} not found`);

  const ownedStars = state.stars.filter((s) => s.ownerId === playerId);
  const ownedCarriers = state.carriers.filter((c) => c.ownerId === playerId);
  const scanRange = scanningRange(player.tech.scanning);

  // Scanning origins: owned stars + carrier positions
  const scanOrigins = [
    ...ownedStars.map((s) => ({ x: s.x, y: s.y })),
    ...ownedCarriers.map((c) => ({ x: c.x, y: c.y })),
  ];

  const isVisible = (x: number, y: number): boolean => {
    if (!state.settings.darkGalaxy) return true;
    return scanOrigins.some((o) => distance(o.x, o.y, x, y) <= scanRange);
  };

  // Build star views
  const starViews: StarView[] = state.stars.map((star) => {
    const visible = isVisible(star.x, star.y) || star.ownerId === playerId;

    if (visible) {
      return {
        id: star.id,
        name: star.name,
        x: star.x,
        y: star.y,
        ownerId: star.ownerId,
        naturalResources: star.naturalResources,
        economy: star.economy,
        industry: star.industry,
        science: star.science,
        ships: star.ships,
        warpGate: star.warpGate,
        visible: true,
      };
    }

    // Not visible - only show position and name
    return {
      id: star.id,
      name: star.name,
      x: star.x,
      y: star.y,
      ownerId: star.ownerId, // Still show ownership (colors on map)
      visible: false,
    };
  });

  // Build carrier views
  const carrierViews: CarrierView[] = state.carriers
    .filter((carrier) => {
      // Always show own carriers
      if (carrier.ownerId === playerId) return true;
      // Show enemy carriers if visible
      return isVisible(carrier.x, carrier.y);
    })
    .map((carrier) => {
      if (carrier.ownerId === playerId) {
        return {
          id: carrier.id,
          ownerId: carrier.ownerId,
          name: carrier.name,
          ships: carrier.ships,
          x: carrier.x,
          y: carrier.y,
          orbitingStarId: carrier.orbitingStarId,
          waypoints: carrier.waypoints,
          looping: carrier.looping,
        };
      }

      // Enemy carrier - limited info
      return {
        id: carrier.id,
        ownerId: carrier.ownerId,
        name: carrier.name,
        ships: carrier.ships,
        x: carrier.x,
        y: carrier.y,
        orbitingStarId: carrier.orbitingStarId,
      };
    });

  // Build player public info
  const playerPublicInfos: PlayerPublicInfo[] = state.players.map((p) => {
    const pStars = state.stars.filter((s) => s.ownerId === p.id);
    const pCarriers = state.carriers.filter((c) => c.ownerId === p.id);

    return {
      id: p.id,
      alias: p.alias,
      color: p.color,
      totalStars: pStars.length,
      totalShips:
        pStars.reduce((sum, s) => sum + s.ships, 0) +
        pCarriers.reduce((sum, c) => sum + c.ships, 0),
      totalCarriers: pCarriers.length,
      totalEconomy: pStars.reduce((sum, s) => sum + s.economy, 0),
      totalIndustry: pStars.reduce((sum, s) => sum + s.industry, 0),
      totalScience: pStars.reduce((sum, s) => sum + s.science, 0),
      isDefeated: p.isDefeated,
      isReady: p.isReady,
    };
  });

  return {
    gameId: state.gameId,
    settings: state.settings,
    status: state.status,
    tick: state.tick,
    productionCounter: state.productionCounter,
    player,
    players: playerPublicInfos,
    stars: starViews,
    carriers: carrierViews,
    winnerId: state.winnerId,
  };
}
