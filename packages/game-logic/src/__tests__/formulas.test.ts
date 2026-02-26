import { describe, it, expect } from 'vitest';
import {
  infrastructureCost,
  economyIncome,
  shipProduction,
  researchCost,
  scanningRange,
  hyperspaceRange,
  carrierSpeed,
  distance,
  travelTicks,
  resolveCombat,
  researchPerTick,
  isStarVisible,
  checkVictory,
} from '../formulas.js';

describe('infrastructureCost', () => {
  it('costs more at higher levels', () => {
    const cost1 = infrastructureCost(0, 25, 1);
    const cost2 = infrastructureCost(3, 25, 1);
    expect(cost2).toBeGreaterThan(cost1);
  });

  it('costs less with better resources', () => {
    const costLow = infrastructureCost(1, 10, 1);
    const costHigh = infrastructureCost(1, 40, 1);
    expect(costHigh).toBeLessThan(costLow);
  });

  it('terraforming reduces cost', () => {
    const costNoTerraform = infrastructureCost(1, 20, 0);
    const costWithTerraform = infrastructureCost(1, 20, 3);
    expect(costWithTerraform).toBeLessThan(costNoTerraform);
  });

  it('matches expected formula: ceil((nextLevel * 500) / (effectiveResources + 5))', () => {
    // Level 2 -> 3, resources 25, terraforming 1 => effective = 25 + 5 = 30
    // cost = ceil(3 * 500 / (30 + 5)) = ceil(1500/35) = ceil(42.857) = 43
    expect(infrastructureCost(2, 25, 1)).toBe(43);
  });
});

describe('economyIncome', () => {
  it('returns $10 per economy level plus banking bonus', () => {
    expect(economyIncome(5, 1)).toBe(5 * 10 + 75);
  });

  it('zero economy still gets banking bonus', () => {
    expect(economyIncome(0, 2)).toBe(150);
  });
});

describe('shipProduction', () => {
  it('produces ships based on industry and manufacturing', () => {
    // industry * (manufacturing + 5)
    expect(shipProduction(3, 1)).toBe(3 * 6); // 18
    expect(shipProduction(5, 3)).toBe(5 * 8); // 40
  });

  it('zero industry produces nothing', () => {
    expect(shipProduction(0, 5)).toBe(0);
  });
});

describe('researchCost', () => {
  it('increases exponentially', () => {
    const cost1 = researchCost(1);
    const cost2 = researchCost(2);
    const cost3 = researchCost(3);
    expect(cost2).toBeGreaterThan(cost1);
    expect(cost3).toBeGreaterThan(cost2);
    expect(cost2 / cost1).toBeCloseTo(1.5, 1);
  });

  it('matches formula: ceil(144 * 1.5^(level-1))', () => {
    expect(researchCost(1)).toBe(144);
    expect(researchCost(2)).toBe(216);
    expect(researchCost(3)).toBe(324);
  });
});

describe('scanningRange', () => {
  it('increases with scanning level', () => {
    expect(scanningRange(1)).toBe(200);
    expect(scanningRange(2)).toBe(300);
    expect(scanningRange(3)).toBe(400);
  });
});

describe('hyperspaceRange', () => {
  it('increases with hyperspace level', () => {
    expect(hyperspaceRange(1)).toBe(100);
    expect(hyperspaceRange(2)).toBe(150);
  });
});

describe('carrierSpeed', () => {
  it('base speed is quarter of hyperspace range', () => {
    expect(carrierSpeed(1, false, false)).toBe(25);
    expect(carrierSpeed(2, false, false)).toBe(37.5);
  });

  it('warp gates triple speed when both ends have gates', () => {
    const normal = carrierSpeed(1, false, false);
    const warped = carrierSpeed(1, true, true);
    expect(warped).toBe(normal * 3);
  });

  it('no bonus with only one warp gate', () => {
    expect(carrierSpeed(1, true, false)).toBe(carrierSpeed(1, false, false));
    expect(carrierSpeed(1, false, true)).toBe(carrierSpeed(1, false, false));
  });
});

describe('distance', () => {
  it('calculates euclidean distance', () => {
    expect(distance(0, 0, 3, 4)).toBe(5);
    expect(distance(1, 1, 1, 1)).toBe(0);
  });
});

describe('travelTicks', () => {
  it('rounds up', () => {
    expect(travelTicks(100, 25)).toBe(4);
    expect(travelTicks(101, 25)).toBe(5);
  });
});

describe('resolveCombat', () => {
  it('defender wins with equal ships due to +1 weapons bonus', () => {
    const result = resolveCombat(10, 10, 1, 1);
    expect(result.attackerWins).toBe(false);
    expect(result.defenderShipsRemaining).toBeGreaterThan(0);
  });

  it('overwhelming attacker force wins', () => {
    const result = resolveCombat(100, 5, 1, 1);
    expect(result.attackerWins).toBe(true);
    expect(result.attackerShipsRemaining).toBeGreaterThan(0);
  });

  it('higher weapons means more ships destroyed per round', () => {
    const lowWeapons = resolveCombat(50, 30, 1, 1);
    const highWeapons = resolveCombat(50, 30, 5, 1);
    expect(highWeapons.attackerShipsRemaining).toBeGreaterThan(lowWeapons.attackerShipsRemaining);
  });

  it('returns zero ships for loser', () => {
    const result = resolveCombat(10, 10, 1, 1);
    if (result.attackerWins) {
      expect(result.defenderShipsRemaining).toBe(0);
    } else {
      expect(result.attackerShipsRemaining).toBe(0);
    }
  });
});

describe('researchPerTick', () => {
  it('equals total science', () => {
    expect(researchPerTick(5)).toBe(5);
  });
});

describe('isStarVisible', () => {
  it('returns true when star is within scanning range', () => {
    expect(isStarVisible(10, 10, [{ x: 0, y: 0 }], 20)).toBe(true);
  });

  it('returns false when star is outside scanning range', () => {
    expect(isStarVisible(100, 100, [{ x: 0, y: 0 }], 20)).toBe(false);
  });

  it('checks multiple scan origins', () => {
    expect(
      isStarVisible(50, 50, [{ x: 0, y: 0 }, { x: 45, y: 45 }], 20),
    ).toBe(true);
  });
});

describe('checkVictory', () => {
  it('returns true at threshold', () => {
    expect(checkVictory(25, 50, 0.5)).toBe(true);
  });

  it('returns false below threshold', () => {
    expect(checkVictory(24, 50, 0.5)).toBe(false);
  });
});
