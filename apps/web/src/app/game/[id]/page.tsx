'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { GalaxyScene } from '@/components/game/GalaxyScene';
import { StarInfoPanel } from '@/components/ui/StarInfoPanel';
import { Leaderboard } from '@/components/ui/Leaderboard';
import { ActionBar } from '@/components/ui/ActionBar';
import { TechTree } from '@/components/ui/TechTree';
import { useGameSocket } from '@/hooks/useGameSocket';
import { useGameStore } from '@/stores/gameStore';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export default function GamePage() {
  const params = useParams();
  const gameId = params.id as string;
  const { connect, joinGame, send } = useGameSocket();
  const view = useGameStore((s) => s.view);
  const connected = useGameStore((s) => s.connected);
  const playerId = useGameStore((s) => s.playerId);
  const [joining, setJoining] = useState(false);
  const [roomInfo, setRoomInfo] = useState<{ players: { playerId: string; alias: string }[] } | null>(null);

  // Connect to WebSocket and join game
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      window.location.href = '/';
      return;
    }
    connect(token);
  }, [connect]);

  // Join game once connected
  useEffect(() => {
    if (connected && !playerId && !joining) {
      setJoining(true);
      joinGame(gameId);
    }
  }, [connected, playerId, joining, gameId, joinGame]);

  // Fetch room info for lobby display
  useEffect(() => {
    const fetchRoom = async () => {
      try {
        const res = await fetch(`${API_URL}/api/games/${gameId}`);
        const data = await res.json();
        setRoomInfo(data);
      } catch { /* ignore */ }
    };
    fetchRoom();
    const interval = setInterval(fetchRoom, 3000);
    return () => clearInterval(interval);
  }, [gameId]);

  // Game is active - show the game
  if (view && view.status === 'active') {
    return (
      <div className="w-screen h-screen relative">
        <GalaxyScene />
        <Leaderboard />
        <StarInfoPanel />
        <TechTree />
        <ActionBar />
      </div>
    );
  }

  // Game is over
  if (view && view.status === 'completed') {
    const winner = view.players.find((p) => p.id === view.winnerId);
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="bg-gray-900 border border-gray-700 rounded-lg p-8 text-center">
          <h1 className="text-3xl font-bold mb-4">Game Over</h1>
          <p className="text-xl mb-2" style={{ color: winner?.color }}>
            {winner?.alias} wins!
          </p>
          <button
            onClick={() => { window.location.href = '/'; }}
            className="mt-4 px-6 py-2 bg-blue-600 hover:bg-blue-500 rounded"
          >
            Back to Lobby
          </button>
        </div>
      </div>
    );
  }

  // Lobby / waiting state
  const startGame = () => {
    send({ type: 'start_game' } as any);
    // Also try via REST
    fetch(`${API_URL}/api/games/${gameId}/start`, { method: 'POST' }).catch(() => {});
  };

  return (
    <div className="flex items-center justify-center h-screen">
      <div className="bg-gray-900 border border-gray-700 rounded-lg p-8 w-96">
        <h2 className="text-xl font-bold mb-4">Game Lobby</h2>
        <p className="text-gray-400 text-sm mb-4">{gameId}</p>

        <div className="space-y-2 mb-6">
          <p className="text-xs text-gray-500 font-semibold">PLAYERS</p>
          {roomInfo?.players?.map((p) => (
            <div key={p.playerId} className="px-3 py-2 bg-gray-800 rounded text-sm">
              {p.alias} {p.playerId === playerId ? '(you)' : ''}
            </div>
          )) ?? <p className="text-gray-500 text-sm">Loading...</p>}
        </div>

        <button
          onClick={startGame}
          disabled={!playerId}
          className="w-full py-2 bg-green-600 hover:bg-green-500 rounded font-semibold disabled:opacity-50"
        >
          Start Game
        </button>

        <p className="text-xs text-gray-500 mt-3 text-center">
          Share this URL with friends to let them join
        </p>
      </div>
    </div>
  );
}
