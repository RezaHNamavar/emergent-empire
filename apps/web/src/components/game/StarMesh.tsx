'use client';

import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import type { Mesh } from 'three';
import type { StarView, PlayerPublicInfo, StarId } from '@emergent-empire/shared-types';
import { useGameStore } from '@/stores/gameStore';

interface StarMeshProps {
  star: StarView;
  players: PlayerPublicInfo[];
}

export function StarMesh({ star, players }: StarMeshProps) {
  const meshRef = useRef<Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const selectStar = useGameStore((s) => s.selectStar);
  const selectedStarId = useGameStore((s) => s.selectedStarId);

  const isSelected = selectedStarId === star.id;
  const owner = star.ownerId ? players.find((p) => p.id === star.ownerId) : null;
  const color = owner?.color ?? '#666666';
  const size = star.visible ? 4 + (star.economy ?? 0) * 0.5 : 3;

  useFrame((_, delta) => {
    if (meshRef.current && (hovered || isSelected)) {
      meshRef.current.rotation.y += delta * 2;
    }
  });

  return (
    <group position={[star.x, star.y, 0]}>
      {/* Star sphere */}
      <mesh
        ref={meshRef}
        onClick={(e) => {
          e.stopPropagation();
          selectStar(star.id as StarId);
        }}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
      >
        <sphereGeometry args={[size, 16, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={hovered || isSelected ? 0.8 : 0.4}
        />
      </mesh>

      {/* Selection ring */}
      {isSelected && (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[size + 3, size + 5, 32]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.6} />
        </mesh>
      )}

      {/* Ship count */}
      {star.visible && star.ships !== undefined && star.ships > 0 && (
        <Text
          position={[0, -size - 6, 0]}
          fontSize={5}
          color="#ffffff"
          anchorX="center"
          anchorY="top"
        >
          {star.ships}
        </Text>
      )}

      {/* Star name */}
      <Text
        position={[0, size + 4, 0]}
        fontSize={4}
        color={hovered ? '#ffffff' : '#aaaaaa'}
        anchorX="center"
        anchorY="bottom"
      >
        {star.name}
      </Text>
    </group>
  );
}
