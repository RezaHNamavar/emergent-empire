'use client';

import { useMemo } from 'react';
import { Line } from '@react-three/drei';
import type { CarrierView, StarView } from '@emergent-empire/shared-types';

interface FleetPathProps {
  carrier: CarrierView;
  stars: StarView[];
}

export function FleetPath({ carrier, stars }: FleetPathProps) {
  const points = useMemo(() => {
    if (!carrier.waypoints || carrier.waypoints.length === 0) return null;

    const pts: [number, number, number][] = [[carrier.x, carrier.y, 2]];

    for (const wp of carrier.waypoints) {
      const star = stars.find((s) => s.id === wp.starId);
      if (star) {
        pts.push([star.x, star.y, 2]);
      }
    }

    return pts;
  }, [carrier, stars]);

  if (!points || points.length < 2) return null;

  return (
    <Line
      points={points}
      color="#ffffff"
      lineWidth={1}
      transparent
      opacity={0.3}
      dashed
      dashSize={5}
      gapSize={5}
    />
  );
}
