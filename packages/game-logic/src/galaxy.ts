import type {
  Star,
  Player,
  GameSettings,
  StarId,
  PlayerId,
  TechProgress,
  GameState,
  GameId,
} from '@emergent-empire/shared-types';
import { PLAYER_COLORS } from '@emergent-empire/shared-types';
import { SeededRandom } from './random.js';

const STAR_NAMES = [
  'Sol', 'Alpha', 'Proxima', 'Sirius', 'Vega', 'Rigel', 'Altair', 'Deneb',
  'Polaris', 'Betelgeuse', 'Antares', 'Aldebaran', 'Capella', 'Arcturus', 'Spica', 'Procyon',
  'Fomalhaut', 'Canopus', 'Achernar', 'Hadar', 'Mimosa', 'Regulus', 'Castor', 'Pollux',
  'Bellatrix', 'Alnilam', 'Alnitak', 'Mintaka', 'Saiph', 'Diphda', 'Mirfak', 'Algol',
  'Mira', 'Rasalhague', 'Shaula', 'Sargas', 'Kaus', 'Nunki', 'Ascella', 'Dabih',
  'Enif', 'Markab', 'Scheat', 'Algenib', 'Ankaa', 'Acamar', 'Menkar', 'Hamal',
  'Sheratan', 'Mirach', 'Almach', 'Zuben', 'Sabik', 'Eltanin', 'Rastaban', 'Kochab',
  'Pherkad', 'Thuban', 'Alhena', 'Mebsuta', 'Tejat', 'Propus', 'Furud', 'Wezen',
  'Aludra', 'Naos', 'Suhail', 'Turais', 'Avior', 'Miaplacidus', 'Aspidiske', 'Gacrux',
  'Acrux', 'Muhlifain', 'Menkent', 'Izar', 'Kraz', 'Algorab', 'Gienah', 'Minkar',
  'Syrma', 'Khambalia', 'Zaniah', 'Porrima', 'Auva', 'Vindemiatrix', 'Heze', 'Zavijava',
  'Alkes', 'Labrum', 'Zosma', 'Chertan', 'Algieba', 'Adhafera', 'Ras', 'Tania',
];

/**
 * Generate a galaxy with balanced star placement for all players.
 * Stars are placed in a circular pattern with home stars distributed evenly around a ring.
 */
export function generateGalaxy(
  settings: GameSettings,
  playerCount: number,
): { stars: Star[]; homeStarAssignments: Map<number, StarId> } {
  const rng = new SeededRandom(settings.seed);
  const stars: Star[] = [];
  const homeStarAssignments = new Map<number, StarId>();

  const names = [...STAR_NAMES];
  rng.shuffle(names);

  // Generate more names if needed
  while (names.length < settings.totalStars) {
    names.push(`Star-${names.length}`);
  }

  const radius = settings.galaxyRadius;

  // Place home stars evenly on a ring at 60% of galaxy radius
  const homeRingRadius = radius * 0.6;
  const homeStars: Star[] = [];

  for (let i = 0; i < playerCount; i++) {
    const angle = (2 * Math.PI * i) / playerCount;
    const x = Math.round(homeRingRadius * Math.cos(angle));
    const y = Math.round(homeRingRadius * Math.sin(angle));
    const starId = `star_${stars.length}` as StarId;

    const star: Star = {
      id: starId,
      name: names[stars.length],
      x,
      y,
      naturalResources: rng.nextInt(30, 50), // Home stars get decent resources
      economy: 5,
      industry: 5,
      science: 1,
      ships: settings.startingShips,
      ownerId: null, // Assigned when players join
      warpGate: false,
    };

    stars.push(star);
    homeStars.push(star);
    homeStarAssignments.set(i, starId);
  }

  // Place nearby stars around each home star (starsPerPlayer - 1 extra per player)
  const nearbyPerPlayer = settings.starsPerPlayer - 1;
  for (let pi = 0; pi < playerCount; pi++) {
    const homeStar = homeStars[pi];
    for (let j = 0; j < nearbyPerPlayer; j++) {
      const angle = rng.nextFloat(0, 2 * Math.PI);
      const dist = rng.nextFloat(40, 100);
      const x = Math.round(homeStar.x + dist * Math.cos(angle));
      const y = Math.round(homeStar.y + dist * Math.sin(angle));
      const starId = `star_${stars.length}` as StarId;

      stars.push({
        id: starId,
        name: names[stars.length],
        x,
        y,
        naturalResources: rng.nextInt(10, 50),
        economy: 0,
        industry: 0,
        science: 0,
        ships: 0,
        ownerId: null,
        warpGate: false,
      });
    }
  }

  // Fill remaining stars randomly across the galaxy
  const remainingStars = settings.totalStars - stars.length;
  const minSeparation = 30;

  for (let i = 0; i < remainingStars; i++) {
    let attempts = 0;
    let x: number, y: number;

    do {
      const angle = rng.nextFloat(0, 2 * Math.PI);
      const dist = rng.nextFloat(0, radius);
      x = Math.round(dist * Math.cos(angle));
      y = Math.round(dist * Math.sin(angle));
      attempts++;
    } while (
      attempts < 100 &&
      stars.some((s) => Math.sqrt((s.x - x) ** 2 + (s.y - y) ** 2) < minSeparation)
    );

    const starId = `star_${stars.length}` as StarId;
    stars.push({
      id: starId,
      name: names[stars.length] ?? `Star-${stars.length}`,
      x,
      y,
      naturalResources: rng.nextInt(5, 50),
      economy: 0,
      industry: 0,
      science: 0,
      ships: 0,
      ownerId: null,
      warpGate: false,
    });
  }

  return { stars, homeStarAssignments };
}

/**
 * Create the initial game state from settings and player information.
 */
export function createGameState(
  gameId: GameId,
  settings: GameSettings,
  playerInfos: { userId: string; alias: string; isAI: boolean }[],
): GameState {
  const playerCount = playerInfos.length;
  const { stars, homeStarAssignments } = generateGalaxy(settings, playerCount);

  const players: Player[] = playerInfos.map((info, index) => {
    const playerId = `player_${index}` as PlayerId;
    const homeStarId = homeStarAssignments.get(index)!;

    // Assign home star ownership
    const homeStar = stars.find((s) => s.id === homeStarId)!;
    homeStar.ownerId = playerId;

    // Assign nearby stars (starsPerPlayer - 1 surrounding stars)
    const nearbyStartIndex = playerCount + index * (settings.starsPerPlayer - 1);
    for (let j = 0; j < settings.starsPerPlayer - 1; j++) {
      const star = stars[nearbyStartIndex + j];
      if (star) {
        star.ownerId = playerId;
      }
    }

    return {
      id: playerId,
      userId: info.userId,
      alias: info.alias,
      color: PLAYER_COLORS[index % PLAYER_COLORS.length],
      homeStarId,
      cash: settings.startingCash,
      tech: {
        ...settings.startingTech,
        currentResearch: 'weapons' as const,
      } satisfies TechProgress,
      isReady: false,
      isAI: info.isAI,
      isDefeated: false,
    };
  });

  return {
    gameId,
    settings,
    status: 'lobby',
    tick: 0,
    productionCounter: 0,
    players,
    stars,
    carriers: [],
    winnerId: null,
    startedAt: null,
  };
}
