import { useLayoutEffect, useState } from 'react';

const SURFACE_Z_BASE = 100;
const SURFACE_Z_STEP = 10;

let nextLayer = 0;
const activeLayers = new Set<number>();

function acquireSurfaceLayer(): number {
  const layer = nextLayer;
  nextLayer += 1;
  activeLayers.add(layer);
  return layer;
}

function releaseSurfaceLayer(layer: number) {
  activeLayers.delete(layer);
  if (activeLayers.size === 0) nextLayer = 0;
}

export function surfaceOverlayZIndex(layer: number): number {
  return SURFACE_Z_BASE + layer * SURFACE_Z_STEP;
}

export function surfaceContentZIndex(layer: number): number {
  return surfaceOverlayZIndex(layer) + 1;
}

export function useSurfaceLayer(isOpen: boolean): number {
  const [layer, setLayer] = useState<number | null>(null);

  useLayoutEffect(() => {
    if (!isOpen) {
      setLayer(null);
      return;
    }

    const assigned = acquireSurfaceLayer();
    setLayer(assigned);

    return () => {
      releaseSurfaceLayer(assigned);
    };
  }, [isOpen]);

  return layer ?? 0;
}
