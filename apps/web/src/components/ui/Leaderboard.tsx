'use client';

import { useGameStore } from '@/stores/gameStore';

export function Leaderboard() {
  const view = useGameStore((s) => s.view);
  const secondsRemaining = useGameStore((s) => s.secondsRemaining);

  if (!view) return null;

  const sorted = [...view.players].sort((a, b) => b.totalStars - a.totalStars);

  return (
    <div className="absolute left-4 top-4 w-64 bg-gray-900/95 border border-gray-700 rounded-lg p-3 text-white text-sm">
      <div className="flex justify-between items-center mb-3">
        <h3 className="font-bold">Tick {view.tick}</h3>
        <span className="text-yellow-400 font-mono">
          {secondsRemaining}s
        </span>
      </div>

      <div className="space-y-1.5">
        {sorted.map((player) => (
          <div
            key={player.id}
            className={`flex items-center gap-2 px-2 py-1 rounded ${
              player.isDefeated ? 'opacity-40' : ''
            } ${player.id === view.player.id ? 'bg-gray-800' : ''}`}
          >
            <div
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: player.color }}
            />
            <span className="flex-1 truncate text-xs">{player.alias}</span>
            <span className="text-xs text-gray-400">
              {player.totalStars}★ {player.totalShips}🚀
            </span>
          </div>
        ))}
      </div>

      <div className="mt-3 pt-2 border-t border-gray-700 text-xs text-gray-400">
        <div className="flex justify-between">
          <span>Cash</span>
          <span>${view.player.cash}</span>
        </div>
        <div className="flex justify-between">
          <span>Research</span>
          <span className="capitalize">{view.player.tech.currentResearch}</span>
        </div>
      </div>
    </div>
  );
}
