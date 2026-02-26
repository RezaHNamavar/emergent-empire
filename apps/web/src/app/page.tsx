'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export default function HomePage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [games, setGames] = useState<{ gameId: string; status: string; players: number }[]>([]);
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);

  const login = async () => {
    const name = username.trim() || `Player_${Math.random().toString(36).slice(2, 6)}`;
    const res = await fetch(`${API_URL}/api/auth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: name }),
    });
    const data = await res.json();
    setToken(data.token);
    setUsername(data.username);
    localStorage.setItem('token', data.token);
    localStorage.setItem('username', data.username);
    refreshGames();
  };

  const refreshGames = async () => {
    const res = await fetch(`${API_URL}/api/games`);
    const data = await res.json();
    setGames(data);
  };

  const createGame = async () => {
    setLoading(true);
    const res = await fetch(`${API_URL}/api/games`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: `${username}'s Game`, maxPlayers: 4, totalStars: 24, starsPerPlayer: 3 }),
    });
    const data = await res.json();
    setLoading(false);
    router.push(`/game/${data.gameId}`);
  };

  if (!token) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="bg-gray-900 border border-gray-700 rounded-lg p-8 w-96">
          <h1 className="text-3xl font-bold mb-2">Emergent Empire</h1>
          <p className="text-gray-400 text-sm mb-6">Multiplayer 4X Space Strategy</p>
          <input
            type="text"
            placeholder="Enter username..."
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && login()}
            className="w-full px-4 py-2 bg-gray-800 border border-gray-600 rounded mb-4 text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
          />
          <button
            onClick={login}
            className="w-full py-2 bg-blue-600 hover:bg-blue-500 rounded font-semibold"
          >
            Enter Lobby
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center h-screen">
      <div className="bg-gray-900 border border-gray-700 rounded-lg p-8 w-[500px]">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold">Lobby</h1>
            <p className="text-gray-400 text-sm">Welcome, {username}</p>
          </div>
          <button
            onClick={refreshGames}
            className="px-3 py-1 text-xs bg-gray-700 hover:bg-gray-600 rounded"
          >
            Refresh
          </button>
        </div>

        <button
          onClick={createGame}
          disabled={loading}
          className="w-full py-3 bg-green-600 hover:bg-green-500 rounded font-semibold mb-6"
        >
          {loading ? 'Creating...' : 'Create New Game'}
        </button>

        <h2 className="text-sm font-semibold text-gray-400 mb-3">OPEN GAMES</h2>
        {games.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-4">No games available</p>
        ) : (
          <div className="space-y-2">
            {games.map((game) => (
              <button
                key={game.gameId}
                onClick={() => router.push(`/game/${game.gameId}`)}
                className="w-full flex justify-between items-center px-4 py-3 bg-gray-800 hover:bg-gray-700 rounded text-sm"
              >
                <span>{game.gameId}</span>
                <span className="text-gray-400">
                  {game.players} players - {game.status}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
