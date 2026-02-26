'use client';

import { useGameStore } from '@/stores/gameStore';
import type { StarView } from '@emergent-empire/shared-types';

export function StarInfoPanel() {
  const view = useGameStore((s) => s.view);
  const selectedStarId = useGameStore((s) => s.selectedStarId);
  const addOrder = useGameStore((s) => s.addOrder);

  if (!view || !selectedStarId) return null;

  const star = view.stars.find((s) => s.id === selectedStarId);
  if (!star) return null;

  const isOwned = star.ownerId === view.player.id;
  const owner = star.ownerId ? view.players.find((p) => p.id === star.ownerId) : null;

  return (
    <div className="absolute right-4 top-4 w-72 bg-gray-900/95 border border-gray-700 rounded-lg p-4 text-white text-sm">
      <h3 className="text-lg font-bold mb-2" style={{ color: owner?.color ?? '#888' }}>
        {star.name}
      </h3>

      {owner && (
        <p className="text-xs mb-2" style={{ color: owner.color }}>
          Owner: {owner.alias}
        </p>
      )}

      {star.visible ? (
        <div className="space-y-1">
          <InfoRow label="Resources" value={star.naturalResources} />
          <InfoRow label="Economy" value={star.economy} />
          <InfoRow label="Industry" value={star.industry} />
          <InfoRow label="Science" value={star.science} />
          <InfoRow label="Ships" value={star.ships} />
          {star.warpGate && <p className="text-yellow-400 text-xs">Warp Gate Active</p>}

          {isOwned && (
            <div className="mt-3 pt-3 border-t border-gray-700 space-y-2">
              <p className="text-xs text-gray-400 font-semibold">UPGRADE</p>
              <div className="flex gap-2">
                <UpgradeButton
                  label="Econ"
                  onClick={() => addOrder({ type: 'upgrade', starId: star.id, infrastructure: 'economy' })}
                />
                <UpgradeButton
                  label="Ind"
                  onClick={() => addOrder({ type: 'upgrade', starId: star.id, infrastructure: 'industry' })}
                />
                <UpgradeButton
                  label="Sci"
                  onClick={() => addOrder({ type: 'upgrade', starId: star.id, infrastructure: 'science' })}
                />
              </div>
              {star.ships !== undefined && star.ships >= 1 && (
                <button
                  onClick={() => addOrder({ type: 'build_carrier', starId: star.id, ships: Math.floor(star.ships! / 2) })}
                  className="w-full px-3 py-1.5 bg-blue-600 hover:bg-blue-500 rounded text-xs"
                >
                  Build Carrier ($25)
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <p className="text-gray-500 text-xs">Not within scanning range</p>
      )}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value?: number }) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-400">{label}</span>
      <span>{value ?? '?'}</span>
    </div>
  );
}

function UpgradeButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex-1 px-2 py-1 bg-gray-700 hover:bg-gray-600 rounded text-xs"
    >
      +{label}
    </button>
  );
}
