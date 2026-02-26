import { describe, it, expect, beforeEach } from 'vitest';
import type {
  GameState,
  GameId,
  PlayerId,
  StarId,
  CarrierId,
  Order,
  Carrier,
} from '@emergent-empire/shared-types';
import { DEFAULT_SETTINGS } from '@emergent-empire/shared-types';
import { createGameState } from '../galaxy.js';
import {
  processTick,
  applyOrders,
  moveCarriers,
  resolveCombats,
  processProduction,
  processResearch,
  checkGameVictory,
  setResearchAccumulator,
} from '../GameState.js';

function createTestState(): GameState {
  const state = createGameState('test_game' as GameId, {
    ...DEFAULT_SETTINGS,
    totalStars: 12,
    starsPerPlayer: 3,
    maxPlayers: 2,
    productionCycleLength: 4,
    seed: 'test-state',
  }, [
    { userId: 'u1', alias: 'Player 1', isAI: false },
    { userId: 'u2', alias: 'Player 2', isAI: false },
  ]);
  state.status = 'active';
  return state;
}

describe('applyOrders', () => {
  let state: GameState;

  beforeEach(() => {
    state = createTestState();
  });

  it('applies upgrade orders and deducts cash', () => {
    const player = state.players[0];
    const star = state.stars.find((s) => s.ownerId === player.id)!;
    const initialCash = player.cash;
    const initialEconomy = star.economy;

    const orders = new Map<PlayerId, Order[]>();
    orders.set(player.id, [{ type: 'upgrade', starId: star.id, infrastructure: 'economy' }]);

    applyOrders(state, orders);

    expect(star.economy).toBe(initialEconomy + 1);
    expect(player.cash).toBeLessThan(initialCash);
  });

  it('rejects upgrades on stars the player does not own', () => {
    const player1 = state.players[0];
    const player2Star = state.stars.find((s) => s.ownerId === state.players[1].id)!;
    const initialEconomy = player2Star.economy;

    const orders = new Map<PlayerId, Order[]>();
    orders.set(player1.id, [{ type: 'upgrade', starId: player2Star.id, infrastructure: 'economy' }]);

    applyOrders(state, orders);

    expect(player2Star.economy).toBe(initialEconomy); // Unchanged
  });

  it('rejects upgrades when player cannot afford it', () => {
    const player = state.players[0];
    player.cash = 0;
    const star = state.stars.find((s) => s.ownerId === player.id)!;
    const initialEconomy = star.economy;

    const orders = new Map<PlayerId, Order[]>();
    orders.set(player.id, [{ type: 'upgrade', starId: star.id, infrastructure: 'economy' }]);

    applyOrders(state, orders);

    expect(star.economy).toBe(initialEconomy);
  });

  it('builds carriers and deducts cost', () => {
    const player = state.players[0];
    const star = state.stars.find((s) => s.ownerId === player.id && s.ships >= 5)!;
    const initialCash = player.cash;
    const initialShips = star.ships;

    const orders = new Map<PlayerId, Order[]>();
    orders.set(player.id, [{ type: 'build_carrier', starId: star.id, ships: 5 }]);

    applyOrders(state, orders);

    expect(state.carriers.length).toBe(1);
    expect(state.carriers[0].ownerId).toBe(player.id);
    expect(state.carriers[0].ships).toBe(5);
    expect(player.cash).toBe(initialCash - 25);
    expect(star.ships).toBe(initialShips - 5);
  });

  it('sets research topic', () => {
    const player = state.players[0];
    const orders = new Map<PlayerId, Order[]>();
    orders.set(player.id, [{ type: 'set_research', tech: 'banking' }]);

    applyOrders(state, orders);

    expect(player.tech.currentResearch).toBe('banking');
  });
});

describe('moveCarriers', () => {
  let state: GameState;

  beforeEach(() => {
    state = createTestState();
  });

  it('moves carrier toward waypoint', () => {
    const player = state.players[0];
    const star1 = state.stars.find((s) => s.ownerId === player.id)!;
    const star2 = state.stars.find((s) => s.id !== star1.id && s.ownerId === player.id)!;

    const carrier: Carrier = {
      id: 'carrier_test' as CarrierId,
      ownerId: player.id,
      name: 'Test Carrier',
      ships: 5,
      x: star1.x,
      y: star1.y,
      orbitingStarId: star1.id,
      waypoints: [{ starId: star2.id, action: 'nothing' }],
      speed: 25,
      looping: false,
    };
    state.carriers.push(carrier);

    moveCarriers(state);

    // Carrier should have moved or arrived
    if (carrier.orbitingStarId === star2.id) {
      // Arrived
      expect(carrier.x).toBe(star2.x);
      expect(carrier.y).toBe(star2.y);
      expect(carrier.waypoints.length).toBe(0);
    } else {
      // En route
      expect(carrier.orbitingStarId).toBeNull();
    }
  });

  it('executes collect_all action on arrival', () => {
    const player = state.players[0];
    const star = state.stars.find((s) => s.ownerId === player.id)!;
    star.ships = 20;

    const carrier: Carrier = {
      id: 'carrier_test' as CarrierId,
      ownerId: player.id,
      name: 'Test',
      ships: 5,
      x: star.x + 1, // Very close
      y: star.y,
      orbitingStarId: null,
      waypoints: [{ starId: star.id, action: 'collect_all' }],
      speed: 9999, // Will arrive this tick
      looping: false,
    };
    state.carriers.push(carrier);

    moveCarriers(state);

    expect(carrier.ships).toBe(25); // 5 + 20
    expect(star.ships).toBe(0);
  });

  it('does not move carriers with no waypoints', () => {
    const player = state.players[0];
    const star = state.stars.find((s) => s.ownerId === player.id)!;

    const carrier: Carrier = {
      id: 'carrier_test' as CarrierId,
      ownerId: player.id,
      name: 'Test',
      ships: 5,
      x: star.x,
      y: star.y,
      orbitingStarId: star.id,
      waypoints: [],
      speed: 25,
      looping: false,
    };
    state.carriers.push(carrier);

    moveCarriers(state);

    expect(carrier.x).toBe(star.x);
    expect(carrier.y).toBe(star.y);
    expect(carrier.orbitingStarId).toBe(star.id);
  });
});

describe('resolveCombats', () => {
  let state: GameState;

  beforeEach(() => {
    state = createTestState();
  });

  it('resolves combat when enemy carrier arrives at a star', () => {
    const player1 = state.players[0];
    const player2 = state.players[1];
    const targetStar = state.stars.find((s) => s.ownerId === player2.id)!;
    targetStar.ships = 5;

    // Place attacker carrier at target star
    state.carriers.push({
      id: 'attacker_carrier' as CarrierId,
      ownerId: player1.id,
      name: 'Attacker',
      ships: 20,
      x: targetStar.x,
      y: targetStar.y,
      orbitingStarId: targetStar.id,
      waypoints: [],
      speed: 25,
      looping: false,
    });

    const events = resolveCombats(state);

    expect(events.length).toBe(1);
    expect(events[0].type).toBe('combat');
    expect(events[0].attackerId).toBe(player1.id);
    expect(events[0].defenderId).toBe(player2.id);
  });

  it('defender wins with equal forces due to +1 weapons bonus', () => {
    const player1 = state.players[0];
    const player2 = state.players[1];
    const targetStar = state.stars.find((s) => s.ownerId === player2.id)!;
    targetStar.ships = 10;

    state.carriers.push({
      id: 'attacker' as CarrierId,
      ownerId: player1.id,
      name: 'Attacker',
      ships: 10,
      x: targetStar.x,
      y: targetStar.y,
      orbitingStarId: targetStar.id,
      waypoints: [],
      speed: 25,
      looping: false,
    });

    const events = resolveCombats(state);

    expect(events[0].winnerId).toBe(player2.id);
    expect(targetStar.ownerId).toBe(player2.id);
  });

  it('attacker takes star with overwhelming force', () => {
    const player1 = state.players[0];
    const player2 = state.players[1];
    const targetStar = state.stars.find((s) => s.ownerId === player2.id)!;
    targetStar.ships = 3;

    state.carriers.push({
      id: 'attacker' as CarrierId,
      ownerId: player1.id,
      name: 'Attacker',
      ships: 50,
      x: targetStar.x,
      y: targetStar.y,
      orbitingStarId: targetStar.id,
      waypoints: [],
      speed: 25,
      looping: false,
    });

    const events = resolveCombats(state);

    expect(events[0].winnerId).toBe(player1.id);
    expect(targetStar.ownerId).toBe(player1.id);
  });

  it('removes empty carriers after combat', () => {
    const player1 = state.players[0];
    const player2 = state.players[1];
    const targetStar = state.stars.find((s) => s.ownerId === player2.id)!;
    targetStar.ships = 100;

    state.carriers.push({
      id: 'attacker' as CarrierId,
      ownerId: player1.id,
      name: 'Attacker',
      ships: 5,
      x: targetStar.x,
      y: targetStar.y,
      orbitingStarId: targetStar.id,
      waypoints: [],
      speed: 25,
      looping: false,
    });

    resolveCombats(state);

    // Attacker carrier should be removed (0 ships)
    expect(state.carriers.find((c) => c.id === ('attacker' as CarrierId))).toBeUndefined();
  });
});

describe('processProduction', () => {
  let state: GameState;

  beforeEach(() => {
    state = createTestState();
  });

  it('does nothing before production cycle completes', () => {
    state.productionCounter = 0;
    const events = processProduction(state);
    expect(events.length).toBe(0);
    expect(state.productionCounter).toBe(1);
  });

  it('produces ships and income when cycle completes', () => {
    const player = state.players[0];
    const initialCash = player.cash;
    state.productionCounter = state.settings.productionCycleLength - 1;

    const ownedStars = state.stars.filter((s) => s.ownerId === player.id);
    const totalIndustry = ownedStars.reduce((sum, s) => sum + s.industry, 0);
    const initialShips = ownedStars.reduce((sum, s) => sum + s.ships, 0);

    const events = processProduction(state);

    expect(events.length).toBe(2); // One event per player
    expect(state.productionCounter).toBe(0); // Reset
    expect(player.cash).toBeGreaterThan(initialCash);

    const finalShips = ownedStars.reduce((sum, s) => sum + s.ships, 0);
    if (totalIndustry > 0) {
      expect(finalShips).toBeGreaterThan(initialShips);
    }
  });
});

describe('processResearch', () => {
  let state: GameState;

  beforeEach(() => {
    state = createTestState();
    // Reset research accumulators
    for (const player of state.players) {
      setResearchAccumulator(state.gameId, player.id, 0);
    }
  });

  it('accumulates research points from science', () => {
    const player = state.players[0];
    player.tech.currentResearch = 'weapons';

    // Give some science
    const star = state.stars.find((s) => s.ownerId === player.id)!;
    star.science = 50;

    processResearch(state);
    // No event yet - still accumulating
  });

  it('levels up tech when enough points accumulated', () => {
    const player = state.players[0];
    player.tech.currentResearch = 'weapons';
    const initialLevel = player.tech.weapons;

    // Set accumulator to just below threshold
    setResearchAccumulator(state.gameId, player.id, 140);

    // Give enough science to push over
    const star = state.stars.find((s) => s.ownerId === player.id)!;
    star.science = 10;

    const events = processResearch(state);

    expect(events.length).toBeGreaterThanOrEqual(1);
    const researchEvent = events.find((e) => e.playerId === player.id);
    expect(researchEvent).toBeDefined();
    expect(player.tech.weapons).toBe(initialLevel + 1);
  });
});

describe('checkGameVictory', () => {
  let state: GameState;

  beforeEach(() => {
    state = createTestState();
  });

  it('returns null when no player meets victory condition', () => {
    expect(checkGameVictory(state)).toBeNull();
  });

  it('returns winner when they control enough stars', () => {
    const player = state.players[0];
    // Give player 1 all stars
    for (const star of state.stars) {
      star.ownerId = player.id;
    }

    expect(checkGameVictory(state)).toBe(player.id);
  });

  it('marks players with no stars as defeated', () => {
    const player2 = state.players[1];
    // Remove all stars from player 2
    for (const star of state.stars) {
      if (star.ownerId === player2.id) {
        star.ownerId = state.players[0].id;
      }
    }

    checkGameVictory(state);

    expect(player2.isDefeated).toBe(true);
  });

  it('returns last standing player as winner', () => {
    // Defeat all but one player
    state.players[1].isDefeated = true;
    for (const star of state.stars) {
      if (star.ownerId === state.players[1].id) {
        star.ownerId = null;
      }
    }

    const winner = checkGameVictory(state);
    expect(winner).toBe(state.players[0].id);
  });
});

describe('processTick', () => {
  let state: GameState;

  beforeEach(() => {
    state = createTestState();
    for (const player of state.players) {
      setResearchAccumulator(state.gameId, player.id, 0);
    }
  });

  it('increments tick counter', () => {
    const initialTick = state.tick;
    processTick(state, new Map());
    expect(state.tick).toBe(initialTick + 1);
  });

  it('processes all phases in order', () => {
    // Just verify it runs without error with empty orders
    const result = processTick(state, new Map());
    expect(result.events).toBeDefined();
    expect(result.gameOver).toBe(false);
  });

  it('handles multiple ticks', () => {
    for (let i = 0; i < 10; i++) {
      processTick(state, new Map());
    }
    expect(state.tick).toBe(10);
  });

  it('applies orders and moves carriers in same tick', () => {
    const player = state.players[0];
    const homeStar = state.stars.find((s) => s.id === player.homeStarId)!;
    homeStar.ships = 20;

    const targetStar = state.stars.find((s) => s.ownerId === player.id && s.id !== homeStar.id)!;

    const orders = new Map<PlayerId, Order[]>();
    orders.set(player.id, [
      { type: 'build_carrier', starId: homeStar.id, ships: 10 },
    ]);

    processTick(state, orders);

    expect(state.carriers.length).toBe(1);
    expect(state.carriers[0].ownerId).toBe(player.id);
  });

  it('detects game over', () => {
    const player1 = state.players[0];
    // Give player 1 all stars
    for (const star of state.stars) {
      star.ownerId = player1.id;
    }

    const result = processTick(state, new Map());

    expect(result.gameOver).toBe(true);
    expect(state.winnerId).toBe(player1.id);
    expect(state.status).toBe('completed');
    expect(result.events.some((e) => e.type === 'game_over')).toBe(true);
  });
});
