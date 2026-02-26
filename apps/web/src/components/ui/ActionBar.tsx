'use client';

import { useGameStore } from '@/stores/gameStore';
import { useGameSocket } from '@/hooks/useGameSocket';

export function ActionBar() {
  const view = useGameStore((s) => s.view);
  const pendingOrders = useGameStore((s) => s.pendingOrders);
  const clearOrders = useGameStore((s) => s.clearOrders);
  const { submitOrders, markReady } = useGameSocket();

  if (!view || view.status !== 'active') return null;

  const handleSubmit = () => {
    submitOrders(pendingOrders);
    markReady();
  };

  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-gray-900/95 border border-gray-700 rounded-lg px-4 py-2">
      <span className="text-xs text-gray-400">
        {pendingOrders.length} order{pendingOrders.length !== 1 ? 's' : ''} queued
      </span>

      {pendingOrders.length > 0 && (
        <button
          onClick={clearOrders}
          className="px-3 py-1 text-xs bg-gray-700 hover:bg-gray-600 text-white rounded"
        >
          Clear
        </button>
      )}

      <button
        onClick={handleSubmit}
        className="px-4 py-1.5 text-sm bg-green-600 hover:bg-green-500 text-white rounded font-semibold"
      >
        Submit & Ready
      </button>
    </div>
  );
}
