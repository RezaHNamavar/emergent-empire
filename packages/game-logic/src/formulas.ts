import {
  DEFENDER_WEAPONS_BONUS,
  BASE_SCANNING_RANGE,
  BASE_HYPERSPACE_RANGE,
  RESEARCH_COST_BASE,
  RESEARCH_COST_MULTIPLIER,
  PRODUCTION_BASE,
  ECONOMY_INCOME_PER_LEVEL,
  WARP_GATE_SPEED_MULTIPLIER,
} from '@emergent-empire/shared-types';

/**
 * Cost to upgrade infrastructure (economy, industry, or science) to the next level.
 * Cheaper when the star has more natural resources (via terraforming).
 */
export function infrastructureCost(
  currentLevel: number,
  naturalResources: number,
  terraformingLevel: number,
): number {
  const nextLevel = currentLevel + 1;
  const effectiveResources = naturalResources + terraformingLevel * 5;
  return Math.ceil((nextLevel * 500) / (effectiveResources + 5));
}

/**
 * Income earned per production cycle from economy levels.
 * Each economy level generates $10 per cycle.
 */
export function economyIncome(economyLevel: number, bankingLevel: number): number {
  return economyLevel * ECONOMY_INCOME_PER_LEVEL + bankingLevel * 75;
}

/**
 * Ships produced per production cycle at a star.
 * Formula: industry * (manufacturing + 5) / productionCycleLength
 * Returns fractional (accumulates across cycles).
 */
export function shipProduction(
  industryLevel: number,
  manufacturingLevel: number,
): number {
  return industryLevel * (manufacturingLevel + PRODUCTION_BASE);
}

/**
 * Research cost to reach the next level of a technology.
 * Exponentially increases: base * multiplier^(currentLevel-1)
 */
export function researchCost(currentLevel: number): number {
  return Math.ceil(RESEARCH_COST_BASE * Math.pow(RESEARCH_COST_MULTIPLIER, currentLevel - 1));
}

/**
 * Scanning range for a player based on their scanning tech level.
 */
export function scanningRange(scanningLevel: number): number {
  return BASE_SCANNING_RANGE * (scanningLevel + 1);
}

/**
 * Hyperspace range for carriers based on hyperspace tech level.
 */
export function hyperspaceRange(hyperspaceLevel: number): number {
  return BASE_HYPERSPACE_RANGE * (hyperspaceLevel + 1);
}

/**
 * Carrier speed (distance per tick).
 * Base speed is a fraction of hyperspace range.
 */
export function carrierSpeed(
  hyperspaceLevel: number,
  hasWarpGateOrigin: boolean,
  hasWarpGateDestination: boolean,
): number {
  const baseSpeed = BASE_HYPERSPACE_RANGE * (hyperspaceLevel + 1) / 4;
  if (hasWarpGateOrigin && hasWarpGateDestination) {
    return baseSpeed * WARP_GATE_SPEED_MULTIPLIER;
  }
  return baseSpeed;
}

/**
 * Distance between two points.
 */
export function distance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
}

/**
 * Ticks required for a carrier to travel between two points.
 */
export function travelTicks(dist: number, speed: number): number {
  return Math.ceil(dist / speed);
}

/**
 * Resolve combat between attacker and defender.
 * Deterministic rounds: each round, defender strikes first (with +1 weapons bonus),
 * then attacker strikes. Each strike kills 1 ship if random check passes.
 * Since we want deterministic combat, we use weapons levels directly.
 *
 * Combat resolution: alternating rounds where each side destroys ships proportional
 * to their weapons level. Defender gets +1 weapons bonus and strikes first.
 */
export function resolveCombat(
  attackerShips: number,
  defenderShips: number,
  attackerWeapons: number,
  defenderWeapons: number,
): { attackerShipsRemaining: number; defenderShipsRemaining: number; attackerWins: boolean } {
  let aShips = attackerShips;
  let dShips = defenderShips;
  const defWeapons = defenderWeapons + DEFENDER_WEAPONS_BONUS;
  const atkWeapons = attackerWeapons;

  // Combat rounds - deterministic. Each weapon level = 1 ship destroyed per round.
  while (aShips > 0 && dShips > 0) {
    // Defender strikes first
    aShips -= defWeapons;
    if (aShips <= 0) {
      aShips = 0;
      break;
    }

    // Attacker strikes
    dShips -= atkWeapons;
    if (dShips <= 0) {
      dShips = 0;
      break;
    }
  }

  return {
    attackerShipsRemaining: Math.max(0, aShips),
    defenderShipsRemaining: Math.max(0, dShips),
    attackerWins: aShips > 0,
  };
}

/**
 * Research points generated per tick by a player's total science infrastructure.
 */
export function researchPerTick(totalScience: number): number {
  return totalScience;
}

/**
 * Check if a star is visible to a player based on scanning range.
 */
export function isStarVisible(
  starX: number,
  starY: number,
  playerStars: { x: number; y: number }[],
  scanRange: number,
): boolean {
  return playerStars.some(
    (ps) => distance(starX, starY, ps.x, ps.y) <= scanRange,
  );
}

/**
 * Check if a player has achieved victory (controls >= threshold of total stars).
 */
export function checkVictory(
  ownedStars: number,
  totalStars: number,
  threshold: number,
): boolean {
  return ownedStars / totalStars >= threshold;
}
