import React, { useEffect, useRef } from 'react';
import {
  SpellboundArenaRenderer,
  type SpellboundCameraView,
} from '../three/spellboundArena';
import type {
  MagicClassId,
  SpellboundArenaId,
  SpellboundMatchSnapshot,
} from '../types/spellbound';

export interface SpellboundImpactSignal {
  seq: number;
  targetSide: 'left' | 'right';
  colorHex: string;
  heavy: boolean;
}

interface SpellboundViewportProps {
  arenaId: SpellboundArenaId;
  playerClass: MagicClassId;
  enemyClass: MagicClassId;
  snapshot: SpellboundMatchSnapshot | null;
  isInMatch: boolean;
  mySide: 'left' | 'right';
  cameraView: SpellboundCameraView;
  impactSignal: SpellboundImpactSignal | null;
}

export const SpellboundViewport: React.FC<SpellboundViewportProps> = ({
  arenaId,
  playerClass,
  enemyClass,
  snapshot,
  isInMatch,
  mySide,
  cameraView,
  impactSignal,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<SpellboundArenaRenderer | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const engine = new SpellboundArenaRenderer(el, arenaId, playerClass, enemyClass);
    engine.setCameraView(cameraView);
    rendererRef.current = engine;
    return () => {
      engine.dispose();
      rendererRef.current = null;
    };
    // Single WebGL context mounted once for the Spellbound view
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    rendererRef.current?.setWizardClasses(playerClass, enemyClass);
  }, [playerClass, enemyClass]);

  useEffect(() => {
    rendererRef.current?.setCameraView(cameraView);
  }, [cameraView]);

  useEffect(() => {
    rendererRef.current?.setMatchState(snapshot, isInMatch, mySide);
  }, [snapshot, isInMatch, mySide]);

  useEffect(() => {
    if (!impactSignal) return;
    rendererRef.current?.triggerImpactBurst(
      impactSignal.targetSide,
      impactSignal.colorHex,
      impactSignal.heavy,
    );
  }, [impactSignal]);

  return (
    <div
      ref={hostRef}
      className="fixed inset-0 w-full h-full overflow-hidden bg-[#2c6fb8] select-none"
      aria-label="Spellbound Ancient Fantasy Grassland Dueling Arena"
    />
  );
};
