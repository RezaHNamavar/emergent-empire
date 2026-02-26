// ─── Branded ID Types ───────────────────────────────────────────────

export type PlayerId = string & { readonly __brand: 'PlayerId' };
export type GameId = string & { readonly __brand: 'GameId' };
export type StarId = string & { readonly __brand: 'StarId' };
export type CarrierId = string & { readonly __brand: 'CarrierId' };

// ─── Technology ─────────────────────────────────────────────────────

export type TechType =
  | 'weapons'
  | 'banking'
  | 'manufacturing'
  | 'terraforming'
  | 'hyperspace'
  | 'experimentation'
  | 'scanning';

export interface TechLevels {
  weapons: number;
  banking: number;
  manufacturing: number;
  terraforming: number;
  hyperspace: number;
  experimentation: number;
  scanning: number;
}

export interface TechProgress extends TechLevels {
  /** Current research points accumulated toward the actively researched tech */
  currentResearch: TechType;
}

// ─── Star ───────────────────────────────────────────────────────────

export interface Star {
  id: StarId;
  name: string;
  x: number;
  y: number;
  naturalResources: number;
  economy: number;
  industry: number;
  science: number;
  ships: number;
  ownerId: PlayerId | null;
  warpGate: boolean;
}

// ─── Carrier ────────────────────────────────────────────────────────

export interface Waypoint {
  starId: StarId;
  action: 'nothing' | 'collect' | 'drop' | 'collect_all' | 'drop_all' | 'garrison';
  actionShips?: number;
}

export interface Carrier {
  id: CarrierId;
  ownerId: PlayerId;
  name: string;
  ships: number;
  x: number;
  y: number;
  orbitingStarId: StarId | null;
  waypoints: Waypoint[];
  /** Distance per tick */
  speed: number;
  looping: boolean;
}

// ─── Player ─────────────────────────────────────────────────────────

export interface Player {
  id: PlayerId;
  userId: string;
  alias: string;
  color: string;
  homeStarId: StarId;
  cash: number;
  tech: TechProgress;
  isReady: boolean;
  isAI: boolean;
  isDefeated: boolean;
}

// ─── Game Settings ──────────────────────────────────────────────────

export interface GameSettings {
  name: string;
  maxPlayers: number;
  /** Seconds between ticks */
  tickInterval: number;
  /** Ticks per production cycle */
  productionCycleLength: number;
  /** Total stars in the galaxy */
  totalStars: number;
  /** Stars per player initially owned */
  starsPerPlayer: number;
  /** Starting cash */
  startingCash: number;
  /** Starting ships on home star */
  startingShips: number;
  /** Starting tech levels */
  startingTech: TechLevels;
  /** Galaxy radius */
  galaxyRadius: number;
  /** Victory condition: fraction of stars to control (e.g., 0.5) */
  victoryThreshold: number;
  /** Random seed for deterministic galaxy generation */
  seed: string;
  /** Dark galaxy: stars only visible within scan range */
  darkGalaxy: boolean;
  /** Turn-based: wait for all players to submit orders */
  turnBased: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  name: 'New Game',
  maxPlayers: 8,
  tickInterval: 30,
  productionCycleLength: 24,
  totalStars: 48,
  starsPerPlayer: 6,
  startingCash: 500,
  startingShips: 10,
  startingTech: {
    weapons: 1,
    banking: 1,
    manufacturing: 1,
    terraforming: 1,
    hyperspace: 1,
    experimentation: 1,
    scanning: 1,
  },
  galaxyRadius: 500,
  victoryThreshold: 0.5,
  seed: 'default',
  darkGalaxy: true,
  turnBased: true,
};

// ─── Game State ─────────────────────────────────────────────────────

export type GameStatus = 'lobby' | 'active' | 'paused' | 'completed';

export interface GameState {
  gameId: GameId;
  settings: GameSettings;
  status: GameStatus;
  tick: number;
  productionCounter: number;
  players: Player[];
  stars: Star[];
  carriers: Carrier[];
  winnerId: PlayerId | null;
  startedAt: number | null;
}

// ─── Player View (fog of war filtered) ──────────────────────────────

export interface PlayerView {
  gameId: GameId;
  settings: GameSettings;
  status: GameStatus;
  tick: number;
  productionCounter: number;
  player: Player;
  players: PlayerPublicInfo[];
  stars: StarView[];
  carriers: CarrierView[];
  winnerId: PlayerId | null;
}

export interface PlayerPublicInfo {
  id: PlayerId;
  alias: string;
  color: string;
  totalStars: number;
  totalShips: number;
  totalCarriers: number;
  totalEconomy: number;
  totalIndustry: number;
  totalScience: number;
  isDefeated: boolean;
  isReady: boolean;
}

export interface StarView {
  id: StarId;
  name: string;
  x: number;
  y: number;
  ownerId: PlayerId | null;
  /** Only visible if within scanning range */
  naturalResources?: number;
  economy?: number;
  industry?: number;
  science?: number;
  ships?: number;
  warpGate?: boolean;
  visible: boolean;
}

export interface CarrierView {
  id: CarrierId;
  ownerId: PlayerId;
  name: string;
  ships?: number;
  x: number;
  y: number;
  orbitingStarId: StarId | null;
  waypoints?: Waypoint[];
  looping?: boolean;
}

// ─── Orders ─────────────────────────────────────────────────────────

export interface UpgradeOrder {
  type: 'upgrade';
  starId: StarId;
  infrastructure: 'economy' | 'industry' | 'science';
}

export interface BuildCarrierOrder {
  type: 'build_carrier';
  starId: StarId;
  ships: number;
}

export interface SetWaypointsOrder {
  type: 'set_waypoints';
  carrierId: CarrierId;
  waypoints: Waypoint[];
  looping: boolean;
}

export interface TransferShipsOrder {
  type: 'transfer_ships';
  carrierId: CarrierId;
  starId: StarId;
  amount: number; // positive = carrier to star, negative = star to carrier
}

export interface SetResearchOrder {
  type: 'set_research';
  tech: TechType;
}

export interface BuildWarpGateOrder {
  type: 'build_warp_gate';
  starId: StarId;
}

export interface SendMessageOrder {
  type: 'send_message';
  to: PlayerId | 'all';
  content: string;
}

export type Order =
  | UpgradeOrder
  | BuildCarrierOrder
  | SetWaypointsOrder
  | TransferShipsOrder
  | SetResearchOrder
  | BuildWarpGateOrder
  | SendMessageOrder;

// ─── Events ─────────────────────────────────────────────────────────

export interface CombatEvent {
  type: 'combat';
  tick: number;
  starId: StarId;
  attackerId: PlayerId;
  defenderId: PlayerId;
  attackerShipsBefore: number;
  defenderShipsBefore: number;
  attackerShipsAfter: number;
  defenderShipsAfter: number;
  winnerId: PlayerId;
}

export interface ProductionEvent {
  type: 'production';
  tick: number;
  playerId: PlayerId;
  shipsProduced: number;
  incomeEarned: number;
}

export interface ResearchEvent {
  type: 'research_complete';
  tick: number;
  playerId: PlayerId;
  tech: TechType;
  newLevel: number;
}

export interface GameOverEvent {
  type: 'game_over';
  tick: number;
  winnerId: PlayerId;
}

export type GameEvent = CombatEvent | ProductionEvent | ResearchEvent | GameOverEvent;

// ─── WebSocket Messages ─────────────────────────────────────────────

// Client → Server
export interface WsAuthenticate {
  type: 'authenticate';
  token: string;
}

export interface WsJoinGame {
  type: 'join_game';
  gameId: GameId;
}

export interface WsSubmitOrders {
  type: 'submit_orders';
  orders: Order[];
}

export interface WsChat {
  type: 'chat';
  to: PlayerId | 'all';
  content: string;
}

export interface WsReady {
  type: 'ready';
}

export type ClientMessage = WsAuthenticate | WsJoinGame | WsSubmitOrders | WsChat | WsReady;

// Server → Client
export interface WsGameState {
  type: 'game_state';
  view: PlayerView;
}

export interface WsTickUpdate {
  type: 'tick_update';
  view: PlayerView;
  events: GameEvent[];
}

export interface WsTickCountdown {
  type: 'tick_countdown';
  secondsRemaining: number;
}

export interface WsChatMessage {
  type: 'chat_message';
  from: PlayerId;
  fromAlias: string;
  to: PlayerId | 'all';
  content: string;
  timestamp: number;
}

export interface WsPlayerJoined {
  type: 'player_joined';
  player: PlayerPublicInfo;
}

export interface WsPlayerLeft {
  type: 'player_left';
  playerId: PlayerId;
}

export interface WsGameStarted {
  type: 'game_started';
  view: PlayerView;
}

export interface WsError {
  type: 'error';
  message: string;
}

export type ServerMessage =
  | WsGameState
  | WsTickUpdate
  | WsTickCountdown
  | WsChatMessage
  | WsPlayerJoined
  | WsPlayerLeft
  | WsGameStarted
  | WsError;

// ─── Bot Interface ──────────────────────────────────────────────────

export interface GameMessage {
  from: PlayerId;
  to: PlayerId | 'all';
  content: string;
}

export interface IBot {
  name: string;
  onGameStart(view: PlayerView): Promise<void>;
  onTick(view: PlayerView, events: GameEvent[]): Promise<Order[]>;
  onMessage?(message: GameMessage): Promise<void>;
  onGameEnd?(view: PlayerView, winnerId: PlayerId): Promise<void>;
}

// ─── Betting Interface ──────────────────────────────────────────────

export interface BetParams {
  gameId: GameId;
  userId: string;
  playerId: PlayerId;
  amount: number;
  currency: string;
}

export interface BetResult {
  betId: string;
  confirmed: boolean;
}

export interface PoolInfo {
  gameId: GameId;
  totalPool: number;
  currency: string;
  bets: { userId: string; playerId: PlayerId; amount: number }[];
}

export interface Payout {
  userId: string;
  amount: number;
  placement: number;
}

export interface BettingProvider {
  placeBet(params: BetParams): Promise<BetResult>;
  getGamePool(gameId: GameId): Promise<PoolInfo>;
  resolveBets(gameId: GameId, standings: PlayerId[]): Promise<Payout[]>;
}

// ─── Replay ─────────────────────────────────────────────────────────

export interface ReplayKeyframe {
  tick: number;
  state: GameState;
}

export interface ReplayData {
  gameId: GameId;
  settings: GameSettings;
  keyframes: ReplayKeyframe[];
  orders: { tick: number; playerId: PlayerId; orders: Order[] }[];
  events: GameEvent[];
  finalTick: number;
  winnerId: PlayerId | null;
}

// ─── Constants ──────────────────────────────────────────────────────

export const CARRIER_COST = 25;
export const WARP_GATE_COST = 100;
export const WARP_GATE_SPEED_MULTIPLIER = 3;
export const DEFENDER_WEAPONS_BONUS = 1;
export const BASE_SCANNING_RANGE = 100;
export const BASE_HYPERSPACE_RANGE = 50;
export const RESEARCH_COST_BASE = 144;
export const RESEARCH_COST_MULTIPLIER = 1.5;
export const PRODUCTION_BASE = 5;
export const ECONOMY_INCOME_PER_LEVEL = 10;
export const EXPERIMENTATION_BONUS_CHANCE = 0.5;
export const EXPERIMENTATION_POINTS = 72;

export const PLAYER_COLORS = [
  '#0066ff', // Blue
  '#ff3333', // Red
  '#33cc33', // Green
  '#ffcc00', // Yellow
  '#cc33ff', // Purple
  '#ff6600', // Orange
  '#00cccc', // Cyan
  '#ff66cc', // Pink
  '#996633', // Brown
  '#66ff66', // Lime
  '#6666ff', // Indigo
  '#ff9999', // Salmon
  '#339966', // Teal
  '#cc9900', // Gold
  '#9966cc', // Lavender
  '#ff6666', // Coral
];
