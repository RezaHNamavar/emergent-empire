'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';
import type { CarrierView, PlayerPublicInfo } from '@emergent-empire/shared-types';
import { useGameStore } from '@/stores/gameStore';

interface CarrierMeshProps {
  carrier: CarrierView;
  players: PlayerPublicInfo[];
}

export function CarrierMesh({ carrier, players }: CarrierMeshProps) {
  const meshRef = useRef<Mesh>(null);
  const selectCarrier = useGameStore((s) => s.selectCarrier);
  const selectedCarrierId = useGameStore((s) => s.selectedCarrierId);

  const owner = players.find((p) => p.id === carrier.ownerId);
  const color = owner?.color ?? '#888888';
  const isSelected = selectedCarrierId === carrier.id;

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.z += delta * 3;
    }
  });

  return (
    <group position={[carrier.x, carrier.y, 5]}>
      <mesh
        ref={meshRef}
        onClick={(e) => {
          e.stopPropagation();
          selectCarrier(carrier.id);
        }}
      >
        <coneGeometry args={[3, 8, 4]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={isSelected ? 0.8 : 0.3}
        />
      </mesh>
    </group>
  );
}
