'use client';

import { useEffect, useRef, useCallback } from 'react';
import type { ClientMessage, ServerMessage, Order } from '@emergent-empire/shared-types';
import { useGameStore } from '@/stores/gameStore';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? 'ws://localhost:3001';

export function useGameSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const store = useGameStore();

  const connect = useCallback((token: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      store.setConnected(true);
      // Authenticate
      send({ type: 'authenticate', token });
    };

    ws.onmessage = (event) => {
      const msg: ServerMessage & { type: string } = JSON.parse(event.data);

      switch (msg.type) {
        case 'game_state':
        case 'game_started':
          store.setView((msg as any).view);
          break;
        case 'tick_update':
          store.setView((msg as any).view);
          store.setEvents((msg as any).events);
          store.clearOrders();
          break;
        case 'tick_countdown':
          store.setSecondsRemaining((msg as any).secondsRemaining);
          break;
        case 'joined_game':
          store.setPlayerId((msg as any).playerId);
          store.setGameId((msg as any).gameId);
          break;
        case 'error':
          console.error('Server error:', (msg as any).message);
          break;
      }
    };

    ws.onclose = () => {
      store.setConnected(false);
    };

    ws.onerror = (err) => {
      console.error('WebSocket error:', err);
    };
  }, [store]);

  const send = useCallback((msg: ClientMessage | Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const joinGame = useCallback((gameId: string) => {
    send({ type: 'join_game', gameId });
  }, [send]);

  const submitOrders = useCallback((orders: Order[]) => {
    send({ type: 'submit_orders', orders });
  }, [send]);

  const markReady = useCallback(() => {
    send({ type: 'ready' });
  }, [send]);

  const sendChat = useCallback((to: string, content: string) => {
    send({ type: 'chat', to, content });
  }, [send]);

  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  return { connect, joinGame, submitOrders, markReady, sendChat, send };
}
