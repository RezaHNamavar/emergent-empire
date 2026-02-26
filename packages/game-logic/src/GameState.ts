import type {
  GameState,
  Player,
  Star,
  Carrier,
  Order,
  GameEvent,
  CombatEvent,
  ProductionEvent,
  ResearchEvent,
  PlayerId,
  StarId,
  CarrierId,
  Waypoint,
  TechType,
} from '@emergent-empire/shared-types';
import {
  CARRIER_COST,
  WARP_GATE_COST,
  DEFENDER_WEAPONS_BONUS,
} from '@emergent-empire/shared-types';
import {
  infrastructureCost,
  economyIncome,
  shipProduction,
  researchCost,
  researchPerTick,
  distance,
  carrierSpeed,
  checkVictory,
} from './formulas.js';

// ─── Order Validation & Application ─────────────────────────────────

export function applyOrders(
  state: GameState,
  playerOrders: Map<PlayerId, Order[]>,
): GameEvent[] {
  const events: GameEvent[] = [];

  for (const [playerId, orders] of playerOrders) {
    const player = state.players.find((p) => p.id === playerId);
    if (!player || player.isDefeated) continue;

    for (const order of orders) {
      applyOrder(state, player, order);
    }
  }

  return events;
}

function applyOrder(state: GameState, player: Player, order: Order): void {
  switch (order.type) {
    case 'upgrade':
      applyUpgrade(state, player, order.starId, order.infrastructure);
      break;
    case 'build_carrier':
      applyBuildCarrier(state, player, order.starId, order.ships);
      break;
    case 'set_waypoints':
      applySetWaypoints(state, player, order.carrierId, order.waypoints, order.looping);
      break;
    case 'transfer_ships':
      applyTransferShips(state, player, order.carrierId, order.starId, order.amount);
      break;
    case 'set_research':
      player.tech.currentResearch = order.tech;
      break;
    case 'build_warp_gate':
      applyBuildWarpGate(state, player, order.starId);
      break;
    case 'send_message':
      // Messages are handled at the server level, not in game state
      break;
  }
}

function applyUpgrade(
  state: GameState,
  player: Player,
  starId: StarId,
  infra: 'economy' | 'industry' | 'science',
): void {
  const star = state.stars.find((s) => s.id === starId);
  if (!star || star.ownerId !== player.id) return;

  const cost = infrastructureCost(star[infra], star.naturalResources, player.tech.terraforming);
  if (player.cash < cost) return;

  player.cash -= cost;
  star[infra] += 1;
}

function applyBuildCarrier(
  state: GameState,
  player: Player,
  starId: StarId,
  ships: number,
): void {
  const star = state.stars.find((s) => s.id === starId);
  if (!star || star.ownerId !== player.id) return;
  if (player.cash < CARRIER_COST) return;
  if (star.ships < ships) return;

  player.cash -= CARRIER_COST;
  star.ships -= ships;

  const carrierId = `carrier_${state.tick}_${state.carriers.length}` as CarrierId;
  state.carriers.push({
    id: carrierId,
    ownerId: player.id,
    name: `Carrier ${state.carriers.filter((c) => c.ownerId === player.id).length + 1}`,
    ships,
    x: star.x,
    y: star.y,
    orbitingStarId: star.id,
    waypoints: [],
    speed: carrierSpeed(player.tech.hyperspace, false, false),
    looping: false,
  });
}

function applySetWaypoints(
  state: GameState,
  player: Player,
  carrierId: CarrierId,
  waypoints: Waypoint[],
  looping: boolean,
): void {
  const carrier = state.carriers.find((c) => c.id === carrierId);
  if (!carrier || carrier.ownerId !== player.id) return;

  carrier.waypoints = waypoints;
  carrier.looping = looping;
}

function applyTransferShips(
  state: GameState,
  player: Player,
  carrierId: CarrierId,
  starId: StarId,
  amount: number,
): void {
  const carrier = state.carriers.find((c) => c.id === carrierId);
  if (!carrier || carrier.ownerId !== player.id) return;
  if (carrier.orbitingStarId !== starId) return;

  const star = state.stars.find((s) => s.id === starId);
  if (!star) return;

  if (amount > 0) {
    // Carrier → Star
    const transfer = Math.min(amount, carrier.ships);
    carrier.ships -= transfer;
    star.ships += transfer;
  } else {
    // Star → Carrier
    const transfer = Math.min(-amount, star.ships);
    star.ships -= transfer;
    carrier.ships += transfer;
  }
}

function applyBuildWarpGate(
  state: GameState,
  player: Player,
  starId: StarId,
): void {
  const star = state.stars.find((s) => s.id === starId);
  if (!star || star.ownerId !== player.id) return;
  if (star.warpGate) return;
  if (player.cash < WARP_GATE_COST) return;

  player.cash -= WARP_GATE_COST;
  star.warpGate = true;
}

// ─── Carrier Movement ───────────────────────────────────────────────

export function moveCarriers(state: GameState): void {
  for (const carrier of state.carriers) {
    if (carrier.waypoints.length === 0) continue;

    const player = state.players.find((p) => p.id === carrier.ownerId);
    if (!player) continue;

    const targetWaypoint = carrier.waypoints[0];
    const targetStar = state.stars.find((s) => s.id === targetWaypoint.starId);
    if (!targetStar) continue;

    // Determine speed based on warp gates
    const originStar = carrier.orbitingStarId
      ? state.stars.find((s) => s.id === carrier.orbitingStarId)
      : null;
    const hasWarpOrigin = originStar?.warpGate ?? false;
    const hasWarpDest = targetStar.warpGate;
    const speed = carrierSpeed(player.tech.hyperspace, hasWarpOrigin, hasWarpDest);

    carrier.orbitingStarId = null;

    const dist = distance(carrier.x, carrier.y, targetStar.x, targetStar.y);

    if (dist <= speed) {
      // Arrived at destination
      carrier.x = targetStar.x;
      carrier.y = targetStar.y;
      carrier.orbitingStarId = targetStar.id;

      // Execute waypoint action
      executeWaypointAction(state, carrier, targetStar, targetWaypoint);

      // Remove completed waypoint
      carrier.waypoints.shift();

      // If looping and we've completed all waypoints, restart
      if (carrier.looping && carrier.waypoints.length === 0) {
        // Re-add all waypoints (the original set needs to be tracked elsewhere for true looping)
        // For simplicity, looping carriers just stop when waypoints are exhausted
      }
    } else {
      // Move toward destination
      const dx = targetStar.x - carrier.x;
      const dy = targetStar.y - carrier.y;
      const ratio = speed / dist;
      carrier.x += dx * ratio;
      carrier.y += dy * ratio;
    }
  }
}

function executeWaypointAction(
  state: GameState,
  carrier: Carrier,
  star: Star,
  waypoint: Waypoint,
): void {
  // Only execute actions at friendly or unoccupied stars
  if (star.ownerId !== null && star.ownerId !== carrier.ownerId) return;

  switch (waypoint.action) {
    case 'collect_all':
      carrier.ships += star.ships;
      star.ships = 0;
      break;
    case 'drop_all':
      star.ships += carrier.ships;
      carrier.ships = 1; // Keep at least 1 ship on carrier
      break;
    case 'collect': {
      const amount = Math.min(waypoint.actionShips ?? 0, star.ships);
      carrier.ships += amount;
      star.ships -= amount;
      break;
    }
    case 'drop': {
      const amount = Math.min(waypoint.actionShips ?? 0, carrier.ships - 1);
      star.ships += amount;
      carrier.ships -= amount;
      break;
    }
    case 'garrison': {
      const target = waypoint.actionShips ?? 0;
      if (star.ships < target) {
        const needed = target - star.ships;
        const transfer = Math.min(needed, carrier.ships - 1);
        star.ships += transfer;
        carrier.ships -= transfer;
      }
      break;
    }
    case 'nothing':
    default:
      break;
  }
}

// ─── Combat Resolution ──────────────────────────────────────────────

export function resolveCombats(state: GameState): CombatEvent[] {
  const events: CombatEvent[] = [];

  // Find stars where carriers from different players are orbiting
  const starCarriers = new Map<StarId, Carrier[]>();
  for (const carrier of state.carriers) {
    if (carrier.orbitingStarId) {
      const existing = starCarriers.get(carrier.orbitingStarId) ?? [];
      existing.push(carrier);
      starCarriers.set(carrier.orbitingStarId, existing);
    }
  }

  for (const [starId, carriersAtStar] of starCarriers) {
    const star = state.stars.find((s) => s.id === starId)!;

    // Get unique player IDs at this star (from carriers)
    const playerIds = new Set(carriersAtStar.map((c) => c.ownerId));

    // If the star has an owner and an enemy carrier is present, combat occurs
    for (const attackerId of playerIds) {
      if (star.ownerId === null || star.ownerId === attackerId) continue;

      const defenderId = star.ownerId;
      const attacker = state.players.find((p) => p.id === attackerId)!;
      const defender = state.players.find((p) => p.id === defenderId)!;

      // Sum attacker ships at this star
      const attackerCarriers = carriersAtStar.filter((c) => c.ownerId === attackerId);
      const attackerShips = attackerCarriers.reduce((sum, c) => sum + c.ships, 0);

      // Defender ships = star garrison + defender carriers at star
      const defenderCarriers = carriersAtStar.filter((c) => c.ownerId === defenderId);
      const defenderShipCount =
        star.ships + defenderCarriers.reduce((sum, c) => sum + c.ships, 0);

      if (attackerShips === 0 || defenderShipCount === 0) continue;

      // Resolve combat
      let aShips = attackerShips;
      let dShips = defenderShipCount;
      const defWeapons = defender.tech.weapons + DEFENDER_WEAPONS_BONUS;
      const atkWeapons = attacker.tech.weapons;

      while (aShips > 0 && dShips > 0) {
        aShips -= defWeapons;
        if (aShips <= 0) { aShips = 0; break; }
        dShips -= atkWeapons;
        if (dShips <= 0) { dShips = 0; break; }
      }

      const attackerWins = aShips > 0;

      events.push({
        type: 'combat',
        tick: state.tick,
        starId,
        attackerId,
        defenderId,
        attackerShipsBefore: attackerShips,
        defenderShipsBefore: defenderShipCount,
        attackerShipsAfter: aShips,
        defenderShipsAfter: dShips,
        winnerId: attackerWins ? attackerId : defenderId,
      });

      if (attackerWins) {
        // Attacker takes the star
        star.ownerId = attackerId;
        star.ships = 0;

        // Distribute remaining ships to attacker carriers proportionally
        let remaining = aShips;
        for (const c of attackerCarriers) {
          if (remaining <= 0) { c.ships = 0; continue; }
          const proportion = c.ships / attackerShips;
          const assigned = Math.max(1, Math.round(remaining * proportion));
          c.ships = Math.min(assigned, remaining);
          remaining -= c.ships;
        }

        // Remove defender carriers
        for (const c of defenderCarriers) {
          c.ships = 0;
        }
      } else {
        // Defender holds - distribute remaining ships
        star.ships = dShips;

        // Remove attacker carriers
        for (const c of attackerCarriers) {
          c.ships = 0;
        }

        // Clear defender carrier ships (all pooled into star)
        for (const c of defenderCarriers) {
          c.ships = 0;
        }
      }
    }
  }

  // Remove empty carriers
  state.carriers = state.carriers.filter((c) => c.ships > 0);

  return events;
}

// ─── Production & Income ────────────────────────────────────────────

export function processProduction(state: GameState): ProductionEvent[] {
  const events: ProductionEvent[] = [];

  state.productionCounter++;

  if (state.productionCounter < state.settings.productionCycleLength) {
    return events;
  }

  // Production cycle complete - reset counter
  state.productionCounter = 0;

  for (const player of state.players) {
    if (player.isDefeated) continue;

    const ownedStars = state.stars.filter((s) => s.ownerId === player.id);

    // Calculate income
    const totalEconomy = ownedStars.reduce((sum, s) => sum + s.economy, 0);
    const income = economyIncome(totalEconomy, player.tech.banking);
    player.cash += income;

    // Produce ships
    let totalShips = 0;
    for (const star of ownedStars) {
      const produced = shipProduction(star.industry, player.tech.manufacturing);
      const shipsToAdd = Math.floor(produced);
      star.ships += shipsToAdd;
      totalShips += shipsToAdd;
    }

    events.push({
      type: 'production',
      tick: state.tick,
      playerId: player.id,
      shipsProduced: totalShips,
      incomeEarned: income,
    });
  }

  return events;
}

// ─── Research ───────────────────────────────────────────────────────

// Track accumulated research points (stored outside GameState for purity)
const researchAccumulators = new Map<string, number>();

export function getResearchAccumulator(gameId: string, playerId: PlayerId): number {
  return researchAccumulators.get(`${gameId}:${playerId}`) ?? 0;
}

export function setResearchAccumulator(gameId: string, playerId: PlayerId, value: number): void {
  researchAccumulators.set(`${gameId}:${playerId}`, value);
}

export function processResearch(state: GameState): ResearchEvent[] {
  const events: ResearchEvent[] = [];

  for (const player of state.players) {
    if (player.isDefeated) continue;

    const ownedStars = state.stars.filter((s) => s.ownerId === player.id);
    const totalScience = ownedStars.reduce((sum, s) => sum + s.science, 0);
    const pointsPerTick = researchPerTick(totalScience);

    const key = `${state.gameId}:${player.id}`;
    const accumulated = (researchAccumulators.get(key) ?? 0) + pointsPerTick;
    const currentTech = player.tech.currentResearch;
    const currentLevel = player.tech[currentTech];
    const cost = researchCost(currentLevel);

    if (accumulated >= cost) {
      // Level up!
      player.tech[currentTech] = currentLevel + 1;
      researchAccumulators.set(key, accumulated - cost);

      events.push({
        type: 'research_complete',
        tick: state.tick,
        playerId: player.id,
        tech: currentTech,
        newLevel: currentLevel + 1,
      });
    } else {
      researchAccumulators.set(key, accumulated);
    }
  }

  return events;
}

// ─── Victory Check ──────────────────────────────────────────────────

export function checkGameVictory(state: GameState): PlayerId | null {
  const totalStars = state.stars.length;

  // Mark defeated players first (no stars owned)
  for (const player of state.players) {
    if (player.isDefeated) continue;
    const ownedStars = state.stars.filter((s) => s.ownerId === player.id).length;
    if (ownedStars === 0) {
      player.isDefeated = true;
      state.carriers = state.carriers.filter((c) => c.ownerId !== player.id);
    }
  }

  // Check for star control victory
  for (const player of state.players) {
    if (player.isDefeated) continue;

    const ownedStars = state.stars.filter((s) => s.ownerId === player.id).length;
    if (checkVictory(ownedStars, totalStars, state.settings.victoryThreshold)) {
      return player.id;
    }
  }

  // Check for last player standing
  const activePlayers = state.players.filter((p) => !p.isDefeated);
  if (activePlayers.length === 1) {
    return activePlayers[0].id;
  }

  return null;
}

// ─── Main Tick Processing Pipeline ──────────────────────────────────

export interface TickResult {
  events: GameEvent[];
  gameOver: boolean;
}

/**
 * Process a single game tick. Mutates the state in place and returns events.
 *
 * Processing order:
 * 1. Validate & apply player orders
 * 2. Move carriers toward waypoints
 * 3. Resolve combat at contested stars
 * 4. If production cycle complete: generate income, produce ships
 * 5. Apply research points (every tick)
 * 6. Check victory
 * 7. Increment tick
 */
export function processTick(
  state: GameState,
  playerOrders: Map<PlayerId, Order[]>,
): TickResult {
  const events: GameEvent[] = [];

  // 1. Apply orders
  const orderEvents = applyOrders(state, playerOrders);
  events.push(...orderEvents);

  // 2. Move carriers
  moveCarriers(state);

  // 3. Resolve combat
  const combatEvents = resolveCombats(state);
  events.push(...combatEvents);

  // 4. Production cycle
  const productionEvents = processProduction(state);
  events.push(...productionEvents);

  // 5. Research
  const researchEvents = processResearch(state);
  events.push(...researchEvents);

  // 6. Victory check
  const winnerId = checkGameVictory(state);
  if (winnerId) {
    state.winnerId = winnerId;
    state.status = 'completed';
    events.push({
      type: 'game_over',
      tick: state.tick,
      winnerId,
    });
  }

  // 7. Increment tick
  state.tick++;

  return { events, gameOver: winnerId !== null };
}
