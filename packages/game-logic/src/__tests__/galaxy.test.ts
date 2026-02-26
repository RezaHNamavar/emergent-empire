import { describe, it, expect } from 'vitest';
import type { GameSettings, GameId } from '@emergent-empire/shared-types';
import { DEFAULT_SETTINGS } from '@emergent-empire/shared-types';
import { generateGalaxy, createGameState } from '../galaxy.js';

const testSettings: GameSettings = {
  ...DEFAULT_SETTINGS,
  totalStars: 24,
  starsPerPlayer: 3,
  maxPlayers: 4,
  seed: 'test-seed-42',
};

describe('generateGalaxy', () => {
  it('generates the correct number of stars', () => {
    const { stars } = generateGalaxy(testSettings, 4);
    expect(stars.length).toBe(24);
  });

  it('assigns home stars to each player slot', () => {
    const { homeStarAssignments } = generateGalaxy(testSettings, 4);
    expect(homeStarAssignments.size).toBe(4);
    for (let i = 0; i < 4; i++) {
      expect(homeStarAssignments.has(i)).toBe(true);
    }
  });

  it('home stars are distributed around a ring', () => {
    const { stars, homeStarAssignments } = generateGalaxy(testSettings, 4);
    const homeStarIds = Array.from(homeStarAssignments.values());
    const homePositions = homeStarIds.map((id) => stars.find((s) => s.id === id)!);

    // All home stars should be roughly the same distance from center
    const distances = homePositions.map((s) => Math.sqrt(s.x ** 2 + s.y ** 2));
    const avgDist = distances.reduce((a, b) => a + b, 0) / distances.length;
    for (const d of distances) {
      expect(Math.abs(d - avgDist)).toBeLessThan(1); // All on same ring
    }
  });

  it('is deterministic with same seed', () => {
    const result1 = generateGalaxy(testSettings, 4);
    const result2 = generateGalaxy(testSettings, 4);

    expect(result1.stars.map((s) => ({ x: s.x, y: s.y, name: s.name }))).toEqual(
      result2.stars.map((s) => ({ x: s.x, y: s.y, name: s.name })),
    );
  });

  it('produces different results with different seeds', () => {
    const result1 = generateGalaxy({ ...testSettings, seed: 'seed-a' }, 4);
    const result2 = generateGalaxy({ ...testSettings, seed: 'seed-b' }, 4);

    // At least some stars should differ
    const diffCount = result1.stars.filter(
      (s, i) => s.x !== result2.stars[i].x || s.y !== result2.stars[i].y,
    ).length;
    expect(diffCount).toBeGreaterThan(0);
  });

  it('home stars have resources and infrastructure', () => {
    const { stars, homeStarAssignments } = generateGalaxy(testSettings, 4);
    for (const [, starId] of homeStarAssignments) {
      const star = stars.find((s) => s.id === starId)!;
      expect(star.economy).toBe(5);
      expect(star.industry).toBe(5);
      expect(star.science).toBe(1);
      expect(star.naturalResources).toBeGreaterThanOrEqual(30);
    }
  });

  it('all stars have unique IDs', () => {
    const { stars } = generateGalaxy(testSettings, 4);
    const ids = new Set(stars.map((s) => s.id));
    expect(ids.size).toBe(stars.length);
  });
});

describe('createGameState', () => {
  it('creates a complete game state', () => {
    const gameId = 'game_test' as GameId;
    const state = createGameState(gameId, testSettings, [
      { userId: 'u1', alias: 'Player 1', isAI: false },
      { userId: 'u2', alias: 'Player 2', isAI: false },
      { userId: 'u3', alias: 'Bot 1', isAI: true },
      { userId: 'u4', alias: 'Bot 2', isAI: true },
    ]);

    expect(state.gameId).toBe(gameId);
    expect(state.players.length).toBe(4);
    expect(state.stars.length).toBe(24);
    expect(state.carriers.length).toBe(0);
    expect(state.tick).toBe(0);
    expect(state.status).toBe('lobby');
  });

  it('assigns home stars to players', () => {
    const state = createGameState('game_test' as GameId, testSettings, [
      { userId: 'u1', alias: 'P1', isAI: false },
      { userId: 'u2', alias: 'P2', isAI: false },
    ]);

    for (const player of state.players) {
      const homeStar = state.stars.find((s) => s.id === player.homeStarId);
      expect(homeStar).toBeDefined();
      expect(homeStar!.ownerId).toBe(player.id);
    }
  });

  it('players start with correct cash and tech', () => {
    const state = createGameState('game_test' as GameId, testSettings, [
      { userId: 'u1', alias: 'P1', isAI: false },
    ]);

    const player = state.players[0];
    expect(player.cash).toBe(testSettings.startingCash);
    expect(player.tech.weapons).toBe(testSettings.startingTech.weapons);
    expect(player.tech.currentResearch).toBe('weapons');
  });

  it('each player gets starsPerPlayer stars', () => {
    const state = createGameState('game_test' as GameId, testSettings, [
      { userId: 'u1', alias: 'P1', isAI: false },
      { userId: 'u2', alias: 'P2', isAI: false },
    ]);

    for (const player of state.players) {
      const ownedStars = state.stars.filter((s) => s.ownerId === player.id);
      expect(ownedStars.length).toBe(testSettings.starsPerPlayer);
    }
  });

  it('assigns unique colors to players', () => {
    const state = createGameState('game_test' as GameId, testSettings, [
      { userId: 'u1', alias: 'P1', isAI: false },
      { userId: 'u2', alias: 'P2', isAI: false },
      { userId: 'u3', alias: 'P3', isAI: false },
    ]);

    const colors = new Set(state.players.map((p) => p.color));
    expect(colors.size).toBe(3);
  });
});
