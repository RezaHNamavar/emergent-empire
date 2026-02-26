import { describe, it, expect } from 'vitest';
import type { GameId } from '@emergent-empire/shared-types';
import { DEFAULT_SETTINGS } from '@emergent-empire/shared-types';
import { createGameState } from '../galaxy.js';
import { createPlayerView } from '../visibility.js';

describe('createPlayerView', () => {
  const state = createGameState('test_vis' as GameId, {
    ...DEFAULT_SETTINGS,
    totalStars: 12,
    starsPerPlayer: 3,
    maxPlayers: 2,
    seed: 'vis-test',
    darkGalaxy: true,
  }, [
    { userId: 'u1', alias: 'Player 1', isAI: false },
    { userId: 'u2', alias: 'Player 2', isAI: false },
  ]);

  it('includes the requesting player', () => {
    const view = createPlayerView(state, state.players[0].id);
    expect(view.player.id).toBe(state.players[0].id);
    expect(view.player.cash).toBe(state.players[0].cash);
  });

  it('includes all stars (some with limited info)', () => {
    const view = createPlayerView(state, state.players[0].id);
    expect(view.stars.length).toBe(state.stars.length);
  });

  it('owned stars are always fully visible', () => {
    const view = createPlayerView(state, state.players[0].id);
    const ownedStars = view.stars.filter((s) => s.ownerId === state.players[0].id);
    for (const star of ownedStars) {
      expect(star.visible).toBe(true);
      expect(star.economy).toBeDefined();
      expect(star.industry).toBeDefined();
      expect(star.science).toBeDefined();
      expect(star.ships).toBeDefined();
    }
  });

  it('includes public info for all players', () => {
    const view = createPlayerView(state, state.players[0].id);
    expect(view.players.length).toBe(2);
    expect(view.players[0].alias).toBeDefined();
    expect(view.players[0].totalStars).toBeDefined();
    expect(view.players[0].color).toBeDefined();
  });

  it('far away enemy stars may have limited info in dark galaxy', () => {
    const view = createPlayerView(state, state.players[0].id);
    const enemyStars = view.stars.filter(
      (s) => s.ownerId === state.players[1].id && !s.visible,
    );
    // Non-visible stars should lack detailed info
    for (const star of enemyStars) {
      expect(star.economy).toBeUndefined();
      expect(star.industry).toBeUndefined();
    }
  });

  it('shows all details when darkGalaxy is false', () => {
    const lightState = createGameState('test_light' as GameId, {
      ...DEFAULT_SETTINGS,
      totalStars: 12,
      starsPerPlayer: 3,
      maxPlayers: 2,
      seed: 'light-test',
      darkGalaxy: false,
    }, [
      { userId: 'u1', alias: 'P1', isAI: false },
      { userId: 'u2', alias: 'P2', isAI: false },
    ]);

    const view = createPlayerView(lightState, lightState.players[0].id);
    for (const star of view.stars) {
      expect(star.visible).toBe(true);
      expect(star.economy).toBeDefined();
    }
  });

  it('throws for unknown player', () => {
    expect(() => createPlayerView(state, 'unknown' as any)).toThrow();
  });
});
