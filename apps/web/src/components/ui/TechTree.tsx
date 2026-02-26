'use client';

import { useGameStore } from '@/stores/gameStore';
import type { TechType } from '@emergent-empire/shared-types';

const TECH_LABELS: Record<TechType, string> = {
  weapons: 'Weapons',
  banking: 'Banking',
  manufacturing: 'Manufacturing',
  terraforming: 'Terraforming',
  hyperspace: 'Hyperspace',
  experimentation: 'Experimentation',
  scanning: 'Scanning',
};

const TECH_DESC: Record<TechType, string> = {
  weapons: 'Damage per combat round',
  banking: 'Income bonus per cycle',
  manufacturing: 'Ships produced per cycle',
  terraforming: 'Reduces upgrade costs',
  hyperspace: 'Fleet range and speed',
  experimentation: 'Random research bonus',
  scanning: 'Vision range',
};

export function TechTree() {
  const view = useGameStore((s) => s.view);
  const addOrder = useGameStore((s) => s.addOrder);

  if (!view) return null;

  const tech = view.player.tech;
  const techs: TechType[] = ['weapons', 'banking', 'manufacturing', 'terraforming', 'hyperspace', 'experimentation', 'scanning'];

  return (
    <div className="absolute left-4 bottom-16 w-64 bg-gray-900/95 border border-gray-700 rounded-lg p-3 text-white text-sm">
      <h3 className="font-bold mb-2">Research</h3>
      <div className="space-y-1.5">
        {techs.map((t) => (
          <button
            key={t}
            onClick={() => addOrder({ type: 'set_research', tech: t })}
            className={`w-full flex items-center justify-between px-2 py-1 rounded text-xs ${
              tech.currentResearch === t
                ? 'bg-blue-600/40 border border-blue-500'
                : 'bg-gray-800 hover:bg-gray-700'
            }`}
          >
            <div className="text-left">
              <div className="font-medium">{TECH_LABELS[t]}</div>
              <div className="text-gray-500 text-[10px]">{TECH_DESC[t]}</div>
            </div>
            <span className="font-mono text-sm">Lv{tech[t]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
