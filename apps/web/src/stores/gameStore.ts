import { create } from 'zustand';
import type {
  PlayerView,
  StarView,
  CarrierView,
  Order,
  GameEvent,
  StarId,
  CarrierId,
  PlayerId,
} from '@emergent-empire/shared-types';

interface GameStore {
  // Connection
  connected: boolean;
  playerId: PlayerId | null;
  gameId: string | null;

  // Game state
  view: PlayerView | null;
  events: GameEvent[];
  secondsRemaining: number;

  // UI selection
  selectedStarId: StarId | null;
  selectedCarrierId: CarrierId | null;

  // Pending orders
  pendingOrders: Order[];

  // Actions
  setConnected: (connected: boolean) => void;
  setPlayerId: (id: PlayerId) => void;
  setGameId: (id: string) => void;
  setView: (view: PlayerView) => void;
  setEvents: (events: GameEvent[]) => void;
  setSecondsRemaining: (seconds: number) => void;
  selectStar: (id: StarId | null) => void;
  selectCarrier: (id: CarrierId | null) => void;
  addOrder: (order: Order) => void;
  clearOrders: () => void;
  reset: () => void;
}

export const useGameStore = create<GameStore>((set) => ({
  connected: false,
  playerId: null,
  gameId: null,
  view: null,
  events: [],
  secondsRemaining: 0,
  selectedStarId: null,
  selectedCarrierId: null,
  pendingOrders: [],

  setConnected: (connected) => set({ connected }),
  setPlayerId: (playerId) => set({ playerId }),
  setGameId: (gameId) => set({ gameId }),
  setView: (view) => set({ view }),
  setEvents: (events) => set((s) => ({ events: [...s.events, ...events] })),
  setSecondsRemaining: (secondsRemaining) => set({ secondsRemaining }),
  selectStar: (selectedStarId) => set({ selectedStarId, selectedCarrierId: null }),
  selectCarrier: (selectedCarrierId) => set({ selectedCarrierId, selectedStarId: null }),
  addOrder: (order) => set((s) => ({ pendingOrders: [...s.pendingOrders, order] })),
  clearOrders: () => set({ pendingOrders: [] }),
  reset: () =>
    set({
      connected: false,
      playerId: null,
      gameId: null,
      view: null,
      events: [],
      secondsRemaining: 0,
      selectedStarId: null,
      selectedCarrierId: null,
      pendingOrders: [],
    }),
}));
