'use client';

import { Canvas } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import { useGameStore } from '@/stores/gameStore';
import { StarMesh } from './StarMesh';
import { CarrierMesh } from './CarrierMesh';
import { FleetPath } from './FleetPath';

export function GalaxyScene() {
  const view = useGameStore((s) => s.view);

  if (!view) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-950 text-gray-400">
        Waiting for game state...
      </div>
    );
  }

  return (
    <div className="w-full h-full">
      <Canvas
        camera={{ position: [0, 0, 800], fov: 60, near: 1, far: 5000 }}
        style={{ background: '#0a0a1a' }}
      >
        <ambientLight intensity={0.3} />
        <pointLight position={[0, 0, 500]} intensity={1} />

        {/* Background stars */}
        <Stars radius={2000} depth={100} count={3000} factor={6} saturation={0} />

        {/* Game stars */}
        {view.stars.map((star) => (
          <StarMesh key={star.id} star={star} players={view.players} />
        ))}

        {/* Carriers */}
        {view.carriers.map((carrier) => (
          <CarrierMesh key={carrier.id} carrier={carrier} players={view.players} />
        ))}

        {/* Fleet paths */}
        {view.carriers
          .filter((c) => c.waypoints && c.waypoints.length > 0)
          .map((carrier) => (
            <FleetPath
              key={`path_${carrier.id}`}
              carrier={carrier}
              stars={view.stars}
            />
          ))}

        <OrbitControls
          enableRotate={false}
          enablePan={true}
          minDistance={100}
          maxDistance={2000}
          zoomSpeed={1.5}
        />
      </Canvas>
    </div>
  );
}
