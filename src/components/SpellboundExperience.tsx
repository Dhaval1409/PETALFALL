import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Crown,
  Eye,
  Flame,
  Mic,
  MicOff,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import {
  MAGIC_CLASSES,
  MAGIC_CLASS_LIST,
  RANK_TIERS,
  SPELLBOUND_ARENAS,
  SPELLS,
  SPELLS_BY_CATEGORY,
  SPELL_COMBOS,
  getRankForRating,
  type AiDifficulty,
  type MagicClassId,
  type SpellCategory,
  type SpellId,
  type SpellboundArenaId,
  type SpellboundClientWsMessage,
  type SpellboundLeaderboardEntry,
  type SpellboundMatchSnapshot,
  type SpellboundServerWsMessage,
} from '../types/spellbound';
import {
  SpellboundVoiceController,
  isVoiceRecognitionSupported,
  parseSpokenSpell,
  type VoiceEngineStatus,
} from '../lib/spellboundVoice';
import { SpellboundMatchEngine, type DuelistSide } from '../lib/spellboundEngine';
import { SpellboundAudioEngine } from '../three/spellboundAudio';
import type { SpellboundCameraView } from '../three/spellboundArena';
import { SpellboundViewport, type SpellboundImpactSignal } from './SpellboundViewport';

interface SpellboundExperienceProps {
  playerId: string;
  playerName: string;
  onExit: () => void;
}

type LobbyMode = 'ai' | 'pvp_online' | 'pvp_private';

const CATEGORY_META: Record<
  SpellCategory,
  { label: string; accent: string; icon: React.ReactNode }
> = {
  attack: { label: 'Attack', accent: '#f97316', icon: <Flame className="w-3.5 h-3.5" /> },
  defense: { label: 'Defense', accent: '#60a5fa', icon: <Shield className="w-3.5 h-3.5" /> },
  dodge: { label: 'Dodge', accent: '#2dd4bf', icon: <Wind className="w-3.5 h-3.5" /> },
  counter: { label: 'Counter', accent: '#e879f9', icon: <Zap className="w-3.5 h-3.5" /> },
  ultimate: { label: 'Ultimate', accent: '#fbbf24', icon: <Sparkles className="w-3.5 h-3.5" /> },
};

const AI_OPPONENT_BY_DIFFICULTY: Record<
  AiDifficulty,
  { name: string; classId: MagicClassId; ratingLabel: string }
> = {
  apprentice: { name: 'Apprentice Veyra', classId: 'cryomancer', ratingLabel: 'Bronze · 1050' },
  archmage: { name: 'Archmage Solis', classId: 'pyromancer', ratingLabel: 'Gold · 1420' },
  grandmaster: {
    name: 'Grandmaster Malakor',
    classId: 'shadow_mage',
    ratingLabel: 'Diamond · 1950',
  },
};

function getComboHintForSpell(lastSpellId: SpellId | null): { partner: string; result: string } | null {
  if (!lastSpellId) return null;
  for (const combo of SPELL_COMBOS) {
    if (combo.firstSpell === lastSpellId) {
      return { partner: SPELLS[combo.secondSpell].word, result: combo.name };
    }
    if (combo.secondSpell === lastSpellId) {
      return { partner: SPELLS[combo.firstSpell].word, result: combo.name };
    }
  }
  return null;
}

export const SpellboundExperience: React.FC<SpellboundExperienceProps> = ({
  playerId,
  playerName,
  onExit,
}) => {
  const safePlayerName = (playerName || 'Arcane Duelist').trim().slice(0, 24);
  const stablePlayerId = useMemo(() => {
    if (playerId && playerId.trim()) return playerId.trim();
    const key = 'spellbound_local_pid_v1';
    try {
      const existing = window.localStorage.getItem(key);
      if (existing) return existing;
      const fresh = `sb_${Math.random().toString(36).slice(2, 11)}`;
      window.localStorage.setItem(key, fresh);
      return fresh;
    } catch {
      return `sb_${Math.random().toString(36).slice(2, 11)}`;
    }
  }, [playerId]);

  // Pre-match selection state (Single Ancient Fantasy Era Battlefield)
  const [lobbyMode, setLobbyMode] = useState<LobbyMode>('ai');
  const [selectedClass, setSelectedClass] = useState<MagicClassId>('pyromancer');
  const [selectedArena, setSelectedArena] = useState<SpellboundArenaId>('forgotten_grasslands');
  const [cameraView, setCameraView] = useState<SpellboundCameraView>('fpp');
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>('archmage');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [hostedRoomCode, setHostedRoomCode] = useState<string | null>(null);
  const [queueMessage, setQueueMessage] = useState<string | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);

  // Active Match state
  const [inMatch, setInMatch] = useState(false);
  const [mySide, setMySide] = useState<DuelistSide>('left');
  const [snapshot, setSnapshot] = useState<SpellboundMatchSnapshot | null>(null);
  const [impactSignal, setImpactSignal] = useState<SpellboundImpactSignal | null>(null);
  const [matchResultDelta, setMatchResultDelta] = useState<{
    rating: number;
    delta: number;
    tier: string;
  } | null>(null);

  // Voice & Audio state
  const [voiceStatus, setVoiceStatus] = useState<VoiceEngineStatus>('idle');
  const [voiceDetail, setVoiceDetail] = useState<string>(
    isVoiceRecognitionSupported()
      ? 'Click Enable Voice & speak spells like IGNIS, PROTEGO, BLINK!'
      : 'Web Speech API unavailable here — use the Incantation Bar below!',
  );
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [lastRecognizedWord, setLastRecognizedWord] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(false);

  // UI overlays & collapsible dock
  const [dockExpanded, setDockExpanded] = useState<boolean>(true);
  const [activeCategory, setActiveCategory] = useState<SpellCategory>('attack');
  const [typedIncantation, setTypedIncantation] = useState<string>('');
  const [showGrimoire, setShowGrimoire] = useState<boolean>(false);
  const [showLeaderboard, setShowLeaderboard] = useState<boolean>(false);
  const [rematchRequested, setRematchRequested] = useState<boolean>(false);

  // Progression & Global Leaderboard
  const [leaderboard, setLeaderboard] = useState<SpellboundLeaderboardEntry[]>([]);
  const [myRecord, setMyRecord] = useState<SpellboundLeaderboardEntry | null>(null);
  const [onlineDuelists, setOnlineDuelists] = useState<number>(1);

  // Refs for real-time loops
  const audioRef = useRef<SpellboundAudioEngine | null>(null);
  const voiceRef = useRef<SpellboundVoiceController | null>(null);
  const localEngineRef = useRef<SpellboundMatchEngine | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const impactSeqRef = useRef<number>(1);
  const recordedMatchKeyRef = useRef<string | null>(null);
  const lastVoiceClashPumpRef = useRef<number>(0);
  const snapshotRef = useRef<SpellboundMatchSnapshot | null>(null);
  const inMatchRef = useRef<boolean>(false);
  const mySideRef = useRef<DuelistSide>('left');

  // Movement Joystick + WASD / Arrow state for physical left/right & forward/back dodging
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const keysHeldRef = useRef<Set<string>>(new Set());
  const localPosRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);
  useEffect(() => {
    inMatchRef.current = inMatch;
  }, [inMatch]);
  useEffect(() => {
    mySideRef.current = mySide;
  }, [mySide]);

  // Initialize procedural audio
  useEffect(() => {
    const audio = new SpellboundAudioEngine();
    audioRef.current = audio;
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  // Fetch Global Leaderboard on mount
  const fetchLeaderboard = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/spellbound/leaderboard?playerId=${encodeURIComponent(stablePlayerId)}`,
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        leaderboard?: SpellboundLeaderboardEntry[];
        player?: SpellboundLeaderboardEntry | null;
        onlineDuelists?: number;
      };
      if (Array.isArray(data.leaderboard)) setLeaderboard(data.leaderboard);
      if (data.player) setMyRecord(data.player);
      if (typeof data.onlineDuelists === 'number') setOnlineDuelists(data.onlineDuelists);
    } catch {
      // Non-fatal
    }
  }, [stablePlayerId]);

  useEffect(() => {
    void fetchLeaderboard();
  }, [fetchLeaderboard]);

  const sendWs = useCallback((msg: SpellboundClientWsMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const ensurePvpSocket = useCallback((): Promise<WebSocket> => {
    const existing = wsRef.current;
    if (existing && existing.readyState === WebSocket.OPEN) {
      return Promise.resolve(existing);
    }
    if (existing) {
      try {
        existing.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    return new Promise((resolve, reject) => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/spellbound`);
      wsRef.current = ws;

      ws.onopen = () => {
        setNetworkError(null);
        resolve(ws);
      };

      ws.onerror = () => {
        setNetworkError('Could not connect to Spellbound PvP server.');
        reject(new Error('WS error'));
      };

      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null;
        setQueueMessage(null);
        setHostedRoomCode(null);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as SpellboundServerWsMessage;
          if (msg.type === 'sb:queued') {
            setQueueMessage(
              `Searching for rival duelist (Queue #${msg.position} · ${msg.onlineCount} online)...`,
            );
          } else if (msg.type === 'sb:room_created') {
            setHostedRoomCode(msg.roomCode);
            setQueueMessage(`Room ${msg.roomCode} ready — share this code with a friend!`);
          } else if (msg.type === 'sb:match_found') {
            localEngineRef.current = null;
            setQueueMessage(null);
            setHostedRoomCode(null);
            setNetworkError(null);
            setMatchResultDelta(null);
            setRematchRequested(false);
            setMySide(msg.yourSide);
            setSelectedArena(msg.arenaId);
            setInMatch(true);
            audioRef.current?.playRoundFanfare(true);
          } else if (msg.type === 'sb:state') {
            setMySide(msg.yourSide);
            setSnapshot((prev) => {
              // Trigger subtle SFX & impact bursts on PvP HP drops / Clash start
              if (prev) {
                if (!prev.clash?.active && msg.snapshot.clash?.active) {
                  audioRef.current?.playClashStart();
                }
                if (msg.snapshot.left.hp < prev.left.hp) {
                  const diff = prev.left.hp - msg.snapshot.left.hp;
                  audioRef.current?.playImpact(diff >= 20, false);
                  setImpactSignal({
                    seq: impactSeqRef.current++,
                    targetSide: 'left',
                    colorHex: '#ff5a1f',
                    heavy: diff >= 20,
                  });
                }
                if (msg.snapshot.right.hp < prev.right.hp) {
                  const diff = prev.right.hp - msg.snapshot.right.hp;
                  audioRef.current?.playImpact(diff >= 20, false);
                  setImpactSignal({
                    seq: impactSeqRef.current++,
                    targetSide: 'right',
                    colorHex: '#38bdf8',
                    heavy: diff >= 20,
                  });
                }
                if (prev.phase !== 'match_over' && msg.snapshot.phase === 'match_over') {
                  audioRef.current?.playRoundFanfare(msg.snapshot.winnerSide === msg.yourSide);
                  void fetchLeaderboard();
                }
              }
              return msg.snapshot;
            });
          } else if (msg.type === 'sb:error') {
            setNetworkError(msg.message);
          } else if (msg.type === 'sb:opponent_left') {
            setNetworkError(msg.message);
            setInMatch(false);
            setSnapshot(null);
          }
        } catch {
          // ignore malformed server frame
        }
      };
    });
  }, [fetchLeaderboard]);

  // Clean up WebSocket on unmount
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };
  }, []);

  // Unified spell cast dispatcher (works for both Voice, Type-In, and Click Practice)
  const triggerSpellCast = useCallback(
    (spellId: SpellId, confidence = 0.95) => {
      const spec = SPELLS[spellId];
      if (!spec) return;
      setLastRecognizedWord(spec.word);

      if (!inMatchRef.current) {
        // Voice test feedback in Sanctuary!
        audioRef.current?.playSpellCast(spec.element, spec.category === 'ultimate', false);
        setImpactSignal({
          seq: impactSeqRef.current++,
          targetSide: 'right',
          colorHex: spec.colorHex,
          heavy: spec.category === 'ultimate',
        });
        return;
      }

      if (localEngineRef.current) {
        localEngineRef.current.castSpell('left', spellId);
        setSnapshot(localEngineRef.current.getSnapshot());
      } else {
        // Live 1v1 PvP over server-authoritative WebSocket
        sendWs({
          type: 'sb:cast',
          spellId,
          spokenWord: spec.word,
          confidence,
        });
        audioRef.current?.playSpellCast(spec.element, spec.category === 'ultimate', false);
      }
    },
    [sendWs],
  );

  // Pump Spell Clash energy (voice loudness OR Spacebar/button chant assist)
  const triggerClashSurge = useCallback(
    (power: number, spokenWord?: string) => {
      if (!inMatchRef.current || !snapshotRef.current?.clash?.active) return;
      if (localEngineRef.current) {
        localEngineRef.current.boostClash('left', power, spokenWord);
        setSnapshot(localEngineRef.current.getSnapshot());
      } else {
        sendWs({ type: 'sb:clash_boost', power, spokenWord });
      }
    },
    [sendWs],
  );

  // Initialize Voice Controller
  useEffect(() => {
    const controller = new SpellboundVoiceController({
      onStatusChange: (status, detail) => {
        setVoiceStatus(status);
        if (detail) setVoiceDetail(detail);
      },
      onTranscript: (text) => {
        setLiveTranscript(text);
      },
      onSpellRecognized: (parsed) => {
        triggerSpellCast(parsed.spellId, parsed.confidence);
      },
      onVolumeLevel: (rms) => {
        setMicLevel(rms);
        // During SPELL CLASH, shouting/chanting loudly continuously drives your beam forward!
        if (rms > 0.24 && inMatchRef.current && snapshotRef.current?.clash?.active) {
          const now = performance.now();
          if (now - lastVoiceClashPumpRef.current > 165) {
            lastVoiceClashPumpRef.current = now;
            const surge = Math.min(0.14, 0.045 + rms * 0.11);
            triggerClashSurge(surge);
          }
        }
      },
    });
    voiceRef.current = controller;
    return () => {
      controller.stop();
      voiceRef.current = null;
    };
  }, [triggerSpellCast, triggerClashSurge]);

  const toggleVoice = useCallback(() => {
    const ctrl = voiceRef.current;
    if (!ctrl) return;
    if (ctrl.isRunning()) {
      ctrl.stop();
    } else {
      void ctrl.start();
    }
  }, []);

  // Spacebar shortcut during SPELL CLASH + WASD / Arrow movement for physical sidestep dodging
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space' && snapshotRef.current?.clash?.active && inMatchRef.current) {
        e.preventDefault();
        triggerClashSurge(0.09);
        return;
      }
      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        keysHeldRef.current.add(e.code);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
    };
    const onBlur = () => {
      keysHeldRef.current.clear();
      joyVecRef.current = { x: 0, y: 0 };
      setJoyKnob({ x: 0, y: 0 });
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [triggerClashSurge]);

  // 30Hz Free Walking & Sidestep Movement Loop (Joystick + WASD/Arrows -> localEngine or PvP WS)
  useEffect(() => {
    if (!inMatch) {
      localPosRef.current = { x: 0, z: 0 };
      joyVecRef.current = { x: 0, y: 0 };
      setJoyKnob({ x: 0, y: 0 });
      return;
    }
    let lastMs = performance.now();
    let lastSentX = 0;
    let lastSentZ = 0;
    let lastPhase: string | null = null;
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.005, (now - lastMs) / 1000));
      lastMs = now;

      const curSnap = snapshotRef.current;
      if (!curSnap) return;
      if (curSnap.phase === 'countdown' && lastPhase !== 'countdown') {
        localPosRef.current = { x: 0, z: 0 };
      }
      lastPhase = curSnap.phase;
      if (curSnap.phase !== 'fighting' || curSnap.clash?.active) return;

      const keys = keysHeldRef.current;
      let ix = joyVecRef.current.x;
      let iz = joyVecRef.current.y; // +y = backward (+Z), -y = forward (-Z)
      if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1;

      const mag = Math.hypot(ix, iz);
      if (mag > 0.06) {
        const clampedMag = Math.min(1, mag);
        const nx = (ix / mag) * clampedMag;
        const nz = (iz / mag) * clampedMag;
        const strafeSpeed = 10.5;
        const depthSpeed = 8.4;
        localPosRef.current.x = Math.max(
          -11.5,
          Math.min(11.5, localPosRef.current.x + nx * strafeSpeed * dt),
        );
        localPosRef.current.z = Math.max(
          -7.5,
          Math.min(7.5, localPosRef.current.z + nz * depthSpeed * dt),
        );

        const sideSign = mySideRef.current === 'left' ? 1 : -1;
        const canonicalX = sideSign * localPosRef.current.x;
        const canonicalZ = localPosRef.current.z;

        if (localEngineRef.current) {
          localEngineRef.current.setMoveOffset('left', canonicalX, canonicalZ);
        } else if (
          Math.abs(canonicalX - lastSentX) > 0.06 ||
          Math.abs(canonicalZ - lastSentZ) > 0.06
        ) {
          lastSentX = canonicalX;
          lastSentZ = canonicalZ;
          sendWs({ type: 'sb:move', moveX: canonicalX, moveZ: canonicalZ });
        }
      }
    }, 33);
    return () => window.clearInterval(timer);
  }, [inMatch, sendWs]);

  const updateJoystickFromPoint = useCallback((clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0.5 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0.5 ? Math.sin(angle) * clamped : 0;
    joyVecRef.current = { x: kx / maxR, y: ky / maxR };
    setJoyKnob({ x: kx, y: ky });
  }, []);

  const handleJoyPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      joyPointerIdRef.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      updateJoystickFromPoint(e.clientX, e.clientY);
    },
    [updateJoystickFromPoint],
  );

  const handleJoyPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (joyPointerIdRef.current !== e.pointerId) return;
      updateJoystickFromPoint(e.clientX, e.clientY);
    },
    [updateJoystickFromPoint],
  );

  const handleJoyPointerEnd = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    joyPointerIdRef.current = null;
    joyVecRef.current = { x: 0, y: 0 };
    setJoyKnob({ x: 0, y: 0 });
  }, []);

  // Local AI Match 30Hz Simulation Loop
  useEffect(() => {
    if (!inMatch || !localEngineRef.current) return;
    let lastMs = performance.now();
    const timer = window.setInterval(() => {
      const eng = localEngineRef.current;
      if (!eng) return;
      const now = performance.now();
      const dt = (now - lastMs) / 1000;
      lastMs = now;
      eng.tick(dt);
      const nextSnap = eng.getSnapshot();
      setSnapshot(nextSnap);

      // Record ranked AI match result once when match concludes
      if (nextSnap.phase === 'match_over' && nextSnap.winnerSide) {
        const key = `${nextSnap.roundNumber}_${nextSnap.stats.leftSpellsCast}_${nextSnap.winnerSide}`;
        if (recordedMatchKeyRef.current !== key) {
          recordedMatchKeyRef.current = key;
          void fetch('/api/spellbound/result', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              playerId: stablePlayerId,
              displayName: safePlayerName,
              classId: selectedClass,
              won: nextSnap.winnerSide === 'left',
              aiDifficulty,
              clashesWon: nextSnap.stats.leftClashesWon,
              perfectCounters: nextSnap.stats.leftPerfectCounters,
            }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then(
              (
                data: {
                  entry?: SpellboundLeaderboardEntry;
                  ratingDelta?: number;
                  leaderboard?: SpellboundLeaderboardEntry[];
                } | null,
              ) => {
                if (!data) return;
                if (data.entry) {
                  setMyRecord(data.entry);
                  setMatchResultDelta({
                    rating: data.entry.rating,
                    delta: data.ratingDelta ?? 0,
                    tier: data.entry.tier,
                  });
                }
                if (Array.isArray(data.leaderboard)) setLeaderboard(data.leaderboard);
              },
            )
            .catch(() => {});
        }
      }
    }, 33);

    return () => window.clearInterval(timer);
  }, [inMatch, stablePlayerId, safePlayerName, selectedClass, aiDifficulty]);

  // Launch AI Archmage Match
  const handleStartAiMatch = useCallback(() => {
    setNetworkError(null);
    setMatchResultDelta(null);
    recordedMatchKeyRef.current = null;
    const opp = AI_OPPONENT_BY_DIFFICULTY[aiDifficulty];

    const engine = new SpellboundMatchEngine({
      mode: 'ai',
      arenaId: selectedArena,
      leftName: safePlayerName,
      leftClass: selectedClass,
      rightName: opp.name,
      rightClass: opp.classId,
      aiDifficulty,
      onEvent: (ev) => {
        if (ev.type === 'cast') {
          audioRef.current?.playSpellCast(ev.element, ev.isUltimate, ev.isCombo);
        } else if (ev.type === 'impact') {
          audioRef.current?.playImpact(ev.heavy, ev.blocked);
          if (!ev.evaded) {
            setImpactSignal({
              seq: impactSeqRef.current++,
              targetSide: ev.targetSide,
              colorHex: ev.colorHex,
              heavy: ev.heavy,
            });
          }
        } else if (ev.type === 'counter') {
          audioRef.current?.playCounterChime(ev.timing === 'perfect');
        } else if (ev.type === 'clash_start') {
          audioRef.current?.playClashStart();
        } else if (ev.type === 'round_end' || ev.type === 'match_end') {
          audioRef.current?.playRoundFanfare(ev.winnerSide === 'left');
        }
      },
    });

    localEngineRef.current = engine;
    setMySide('left');
    setSnapshot(engine.getSnapshot());
    setInMatch(true);

    // Auto-start microphone if supported & not already running
    if (isVoiceRecognitionSupported() && voiceRef.current && !voiceRef.current.isRunning()) {
      void voiceRef.current.start();
    }
  }, [aiDifficulty, selectedArena, safePlayerName, selectedClass]);

  const handleJoinOnlineQueue = useCallback(async () => {
    setNetworkError(null);
    try {
      await ensurePvpSocket();
      sendWs({
        type: 'sb:queue_join',
        playerId: stablePlayerId,
        displayName: safePlayerName,
        classId: selectedClass,
        arenaId: selectedArena,
        rating: myRecord?.rating ?? 1100,
      });
    } catch {
      // handled in onerror
    }
  }, [ensurePvpSocket, sendWs, stablePlayerId, safePlayerName, selectedClass, selectedArena, myRecord]);

  const handleCreatePrivateRoom = useCallback(async () => {
    setNetworkError(null);
    try {
      await ensurePvpSocket();
      sendWs({
        type: 'sb:room_create',
        playerId: stablePlayerId,
        displayName: safePlayerName,
        classId: selectedClass,
        arenaId: selectedArena,
        rating: myRecord?.rating ?? 1100,
      });
    } catch {
      // handled in onerror
    }
  }, [ensurePvpSocket, sendWs, stablePlayerId, safePlayerName, selectedClass, selectedArena, myRecord]);

  const handleJoinPrivateRoom = useCallback(async () => {
    const cleanCode = roomCodeInput.trim().toUpperCase();
    if (cleanCode.length < 4) {
      setNetworkError('Enter a 4-letter Room Code to join.');
      return;
    }
    setNetworkError(null);
    try {
      await ensurePvpSocket();
      sendWs({
        type: 'sb:room_join',
        roomCode: cleanCode,
        playerId: stablePlayerId,
        displayName: safePlayerName,
        classId: selectedClass,
        rating: myRecord?.rating ?? 1100,
      });
    } catch {
      // handled in onerror
    }
  }, [roomCodeInput, ensurePvpSocket, sendWs, stablePlayerId, safePlayerName, selectedClass, myRecord]);

  const handleCancelQueueOrRoom = useCallback(() => {
    sendWs({ type: 'sb:queue_leave' });
    sendWs({ type: 'sb:leave' });
    setQueueMessage(null);
    setHostedRoomCode(null);
  }, [sendWs]);

  const handleLeaveMatch = useCallback(() => {
    localEngineRef.current = null;
    sendWs({ type: 'sb:leave' });
    setInMatch(false);
    setSnapshot(null);
    setMatchResultDelta(null);
    setRematchRequested(false);
  }, [sendWs]);

  const handleRematch = useCallback(() => {
    if (localEngineRef.current) {
      recordedMatchKeyRef.current = null;
      setMatchResultDelta(null);
      localEngineRef.current.resetForRematch();
      setSnapshot(localEngineRef.current.getSnapshot());
    } else {
      setRematchRequested(true);
      sendWs({ type: 'sb:rematch' });
    }
  }, [sendWs]);

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = typedIncantation.trim();
    if (!raw) return;
    const parsed = parseSpokenSpell(raw, 1.0);
    if (parsed) {
      triggerSpellCast(parsed.spellId, 1.0);
      setTypedIncantation('');
    } else {
      setVoiceDetail(`"${raw}" is not a recognized spell incantation.`);
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioRef.current?.setMuted(next);
  };

  const myDuelist = snapshot ? (mySide === 'left' ? snapshot.left : snapshot.right) : null;
  const enemyDuelist = snapshot ? (mySide === 'left' ? snapshot.right : snapshot.left) : null;
  const comboHint = myDuelist ? getComboHintForSpell(myDuelist.lastSpellId) : null;

  const currentRating = myRecord?.rating ?? 1100;
  const currentRank = getRankForRating(currentRating);

  const previewRightClass: MagicClassId =
    lobbyMode === 'ai' ? AI_OPPONENT_BY_DIFFICULTY[aiDifficulty].classId : 'stormcaller';

  const clashMeterPct = snapshot?.clash
    ? Math.max(
        6,
        Math.min(
          94,
          50 + (mySide === 'left' ? snapshot.clash.balance : -snapshot.clash.balance) * 50,
        ),
      )
    : 50;

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#2c6fb8] text-slate-100 font-sans select-none">
      {/* Full-bleed 3D Three.js Ancient Grasslands Arena (FPP Default!) */}
      <SpellboundViewport
        arenaId={snapshot?.arenaId ?? selectedArena}
        playerClass={myDuelist?.classId ?? selectedClass}
        enemyClass={enemyDuelist?.classId ?? previewRightClass}
        snapshot={snapshot}
        isInMatch={inMatch}
        mySide={mySide}
        cameraView={cameraView}
        impactSignal={impactSignal}
      />

      {/* ===================================================================
          TOP BAR (Always crisp, dark solid obsidian, zero backdrop-blur)
      =================================================================== */}
      <header className="pointer-events-none fixed top-0 inset-x-0 z-20 flex items-center justify-between gap-3 px-4 py-3">
        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={inMatch ? handleLeaveMatch : onExit}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0d0c18]/92 border border-amber-500/35 text-xs font-semibold text-amber-100 hover:bg-[#1a1730] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
            <span>{inMatch ? 'Leave Duel' : 'Sakura City'}</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0d0c18]/92 border border-slate-700/80">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span
              className="text-sm font-bold tracking-wider text-amber-100"
              style={{ fontFamily: 'Georgia, serif' }}
            >
              SPELLBOUND
            </span>
            <span className="text-[10px] uppercase tracking-widest text-amber-400/90 border-l border-slate-700 pl-2">
              Vox Magica
            </span>
          </div>
        </div>

        {/* Center Top Combat Scoreboard when In-Match */}
        {inMatch && snapshot && myDuelist && enemyDuelist && (
          <div className="pointer-events-auto flex items-center gap-3 px-4 py-1.5 rounded-lg bg-[#0d0c18]/95 border border-amber-500/40 shadow-lg">
            <div className="flex items-center gap-1">
              {[0, 1].map((pip) => (
                <span
                  key={pip}
                  className={`w-2.5 h-2.5 rounded-sm border ${
                    myDuelist.roundsWon > pip
                      ? 'bg-amber-400 border-amber-200'
                      : 'bg-slate-800 border-slate-600'
                  }`}
                />
              ))}
            </div>
            <div className="text-center px-2 border-x border-slate-700/80">
              <div className="text-[10px] uppercase tracking-widest text-amber-400 font-bold">
                Round {snapshot.roundNumber} / 3
              </div>
              <div className="text-base font-black tabular-nums leading-tight text-white">
                {Math.ceil(snapshot.roundTimerSec)}s
              </div>
            </div>
            <div className="flex items-center gap-1">
              {[0, 1].map((pip) => (
                <span
                  key={pip}
                  className={`w-2.5 h-2.5 rounded-sm border ${
                    enemyDuelist.roundsWon > pip
                      ? 'bg-rose-500 border-rose-200'
                      : 'bg-slate-800 border-slate-600'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Right Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          {inMatch && (
            <button
              type="button"
              onClick={() => setCameraView((v) => (v === 'fpp' ? 'tpp' : 'fpp'))}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0d0c18]/92 border border-amber-400/60 text-xs font-bold text-amber-200 hover:bg-[#1a1730] transition-colors cursor-pointer"
              title="Toggle First-Person Wand View (FPP) or Over-the-Shoulder View (TPP)"
            >
              <Eye className="w-3.5 h-3.5 text-amber-400" />
              <span>{cameraView === 'fpp' ? 'FPP' : 'TPP'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowGrimoire(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0d0c18]/92 border border-slate-700 text-xs font-semibold text-slate-200 hover:border-amber-400/60 hover:text-amber-200 transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline">Grimoire (25)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void fetchLeaderboard();
              setShowLeaderboard(true);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0d0c18]/92 border border-slate-700 text-xs font-semibold text-slate-200 hover:border-amber-400/60 hover:text-amber-200 transition-colors cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline" style={{ color: currentRank.colorHex }}>
              {currentRank.tier} · {currentRating}
            </span>
          </button>
          <button
            type="button"
            onClick={toggleMute}
            className="p-1.5 rounded-lg bg-[#0d0c18]/92 border border-slate-700 text-slate-200 hover:border-amber-400/60 cursor-pointer"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-amber-300" />}
          </button>
        </div>
      </header>

      {/* ===================================================================
          SANCTUARY / PRE-MATCH LOBBY (Keeps 3D Arena visible!)
      =================================================================== */}
      {!inMatch && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between pt-16 pb-4 px-4">
          {/* Upper Hero Title — Compact & Unobtrusive */}
          <div className="max-w-lg">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-[#0d0c18]/90 border border-amber-500/35 text-[11px] font-bold uppercase tracking-widest text-amber-300 mb-2">
              <Mic className="w-3.5 h-3.5 text-amber-400" />
              <span>Voice-Controlled 1v1 Magic Arena</span>
            </div>
            <h1
              className="text-3xl sm:text-4xl font-black tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]"
              style={{ fontFamily: 'Georgia, serif' }}
            >
              THE VOICE OF MAGIC
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-200 bg-[#0d0c18]/85 px-3 py-1.5 rounded-lg border border-slate-800 max-w-md leading-relaxed">
              Speak incantations aloud — <span className="text-amber-300 font-bold">IGNIS</span>,{' '}
              <span className="text-emerald-300 font-bold">VENTUS</span>,{' '}
              <span className="text-sky-300 font-bold">BLINK</span>,{' '}
              <span className="text-fuchsia-300 font-bold">REFLECTO</span> — chain spell combos, and
              overpower rivals in live <span className="text-amber-300 font-bold">Spell Clashes</span>.
            </p>
          </div>

          {/* Compact Bottom Sanctuary Command Deck */}
          <div className="pointer-events-auto grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
            {/* Left: Mode, Class & Arena Selector */}
            <div className="lg:col-span-8 bg-[#0d0c18]/94 border border-slate-700/90 rounded-xl p-3.5 shadow-2xl space-y-3">
              {/* Mode Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'ai', label: 'AI Archmage 1v1', icon: <Swords className="w-3.5 h-3.5" /> },
                      { id: 'pvp_online', label: 'Online PvP Queue', icon: <Users className="w-3.5 h-3.5" /> },
                      { id: 'pvp_private', label: 'Friend Room Code', icon: <Crown className="w-3.5 h-3.5" /> },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        handleCancelQueueOrRoom();
                        setLobbyMode(tab.id);
                        setNetworkError(null);
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        lobbyMode === tab.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-900 text-slate-300 border border-slate-700 hover:border-amber-400/50'
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-slate-400 font-semibold">
                  {onlineDuelists} Wizard{onlineDuelists === 1 ? '' : 's'} Connected
                </span>
              </div>

              {/* 6 Magic Classes */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    Choose Magic Class
                  </span>
                  <span className="text-[11px] text-slate-300">
                    {MAGIC_CLASSES[selectedClass].passiveText}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-1.5">
                  {MAGIC_CLASS_LIST.map((cls) => {
                    const active = selectedClass === cls.id;
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => setSelectedClass(cls.id)}
                        className={`text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-800 border-amber-400 text-white'
                            : 'bg-slate-950/90 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cls.staffGlow }}
                          />
                          <span className="text-xs font-bold truncate">{cls.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate mt-0.5">
                          {cls.specialty}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Single Featured Battlefield: Ancient Fantasy Era — The Forgotten Grasslands */}
              <div className="bg-slate-950/90 border border-emerald-500/35 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-emerald-300">
                      {SPELLBOUND_ARENAS.forgotten_grasslands.name}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      {SPELLBOUND_ARENAS.forgotten_grasslands.subtitle}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    {SPELLBOUND_ARENAS.forgotten_grasslands.description}
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-1 rounded bg-emerald-950 border border-emerald-400/40 text-emerald-200 uppercase">
                  FPP Wand Duel
                </span>
              </div>
            </div>

            {/* Right: Voice Mic Readiness + Launch Controls */}
            <div className="lg:col-span-4 bg-[#0d0c18]/94 border border-amber-500/40 rounded-xl p-3.5 shadow-2xl space-y-3">
              {/* Voice Check */}
              <div className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    {voiceStatus === 'listening' ? (
                      <Mic className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <MicOff className="w-3.5 h-3.5 text-slate-400" />
                    )}
                    <span>
                      {voiceStatus === 'listening'
                        ? 'Mic Active — Say "IGNIS" to test'
                        : 'Voice Casting Ready'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {lastRecognizedWord
                      ? `Recognized: "${lastRecognizedWord}!"`
                      : liveTranscript || voiceDetail}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={toggleVoice}
                  className={`shrink-0 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    voiceStatus === 'listening'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-amber-300 border border-amber-500/40 hover:bg-slate-700'
                  }`}
                >
                  {voiceStatus === 'listening' ? 'Mic On' : 'Test Mic'}
                </button>
              </div>

              {/* Mode-Specific Controls */}
              {lobbyMode === 'ai' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['apprentice', 'archmage', 'grandmaster'] as AiDifficulty[]).map((diff) => (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => setAiDifficulty(diff)}
                        className={`px-2 py-1.5 rounded-lg border text-center cursor-pointer ${
                          aiDifficulty === diff
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600'
                        }`}
                      >
                        <div className="text-[11px] font-bold capitalize">{diff}</div>
                        <div className="text-[9px] text-slate-400">
                          {AI_OPPONENT_BY_DIFFICULTY[diff].ratingLabel}
                        </div>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleStartAiMatch}
                    className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm tracking-wide uppercase transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Swords className="w-4 h-4" />
                    <span>Enter Ranked 1v1 Duel</span>
                  </button>
                </div>
              )}

              {lobbyMode === 'pvp_online' && (
                <div className="space-y-2">
                  {queueMessage ? (
                    <div className="bg-slate-950 border border-amber-500/40 rounded-lg p-2.5 text-xs text-amber-200 flex items-center justify-between gap-2">
                      <span>{queueMessage}</span>
                      <button
                        type="button"
                        onClick={handleCancelQueueOrRoom}
                        className="px-2 py-1 rounded bg-slate-800 text-slate-200 text-[11px] font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleJoinOnlineQueue()}
                      className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm tracking-wide uppercase transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Users className="w-4 h-4" />
                      <span>Find 1v1 Opponent</span>
                    </button>
                  )}
                </div>
              )}

              {lobbyMode === 'pvp_private' && (
                <div className="space-y-2">
                  {hostedRoomCode ? (
                    <div className="bg-slate-950 border border-amber-400 rounded-lg p-2.5 text-center space-y-1">
                      <div className="text-[10px] uppercase tracking-widest text-slate-400">
                        Share Duel Room Code
                      </div>
                      <div className="text-2xl font-black tracking-[0.3em] text-amber-300">
                        {hostedRoomCode}
                      </div>
                      <button
                        type="button"
                        onClick={handleCancelQueueOrRoom}
                        className="text-[11px] text-rose-300 underline cursor-pointer"
                      >
                        Close Room
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleCreatePrivateRoom()}
                        className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer"
                      >
                        Create Private Duel Room
                      </button>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={roomCodeInput}
                          onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase().slice(0, 4))}
                          placeholder="ROOM CODE"
                          maxLength={4}
                          className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold tracking-widest text-white uppercase placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                        />
                        <button
                          type="button"
                          onClick={() => void handleJoinPrivateRoom()}
                          className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-amber-500/40 text-xs font-bold text-amber-200 cursor-pointer"
                        >
                          Join
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {networkError && (
                <div className="text-xs text-rose-300 bg-rose-950/70 border border-rose-500/40 rounded-lg px-2.5 py-1.5">
                  {networkError}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          IN-MATCH COMBAT HUD (Clean perimeter layout, center 3D unobstructed)
      =================================================================== */}
      {inMatch && snapshot && myDuelist && enemyDuelist && (
        <>
          {/* Left & Right Duelist Vitals Bars */}
          <div className="pointer-events-none fixed top-16 inset-x-4 z-10 flex items-start justify-between gap-4">
            {/* YOUR VITALS */}
            <div className="w-60 sm:w-72 bg-[#0d0c18]/92 border border-amber-500/40 rounded-xl p-2.5 shadow-xl space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-black text-white truncate">{myDuelist.displayName}</div>
                  <div className="text-[10px] font-semibold text-amber-300">
                    {MAGIC_CLASSES[myDuelist.classId].name} (You)
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {myDuelist.shieldSpell && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/25 border border-sky-400 text-[9px] font-bold text-sky-200 uppercase">
                      {SPELLS[myDuelist.shieldSpell].word}
                    </span>
                  )}
                  {myDuelist.silencedTimer > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-fuchsia-600/35 border border-fuchsia-400 text-[9px] font-bold text-fuchsia-200 uppercase">
                      SILENCED
                    </span>
                  )}
                </div>
              </div>

              {/* HP */}
              <div>
                <div className="flex justify-between text-[10px] font-bold text-slate-300 mb-0.5">
                  <span>HP</span>
                  <span className="tabular-nums">{Math.ceil(myDuelist.hp)} / 100</span>
                </div>
                <div className="h-2.5 rounded bg-slate-900 overflow-hidden border border-slate-700">
                  <div
                    className="h-full bg-emerald-500 transition-[width] duration-150"
                    style={{ width: `${Math.max(0, Math.min(100, myDuelist.hp))}%` }}
                  />
                </div>
              </div>

              {/* Mana */}
              <div>
                <div className="flex justify-between text-[10px] font-bold text-slate-300 mb-0.5">
                  <span>MANA</span>
                  <span className="tabular-nums">{Math.floor(myDuelist.mana)} / 100</span>
                </div>
                <div className="h-2 rounded bg-slate-900 overflow-hidden border border-slate-700">
                  <div
                    className="h-full bg-sky-400 transition-[width] duration-100"
                    style={{ width: `${Math.max(0, Math.min(100, myDuelist.mana))}%` }}
                  />
                </div>
              </div>

              {/* Ultimate Meter */}
              <div>
                <div className="flex justify-between text-[10px] font-bold mb-0.5">
                  <span className={myDuelist.ultCharge >= 100 ? 'text-amber-300' : 'text-slate-400'}>
                    {myDuelist.ultCharge >= 100
                      ? `ULT READY — SAY "${SPELLS[MAGIC_CLASSES[myDuelist.classId].ultimateSpell].word}"!`
                      : 'ULTIMATE'}
                  </span>
                  <span className="tabular-nums text-amber-300">
                    {Math.floor(myDuelist.ultCharge)}%
                  </span>
                </div>
                <div className="h-2 rounded bg-slate-900 overflow-hidden border border-slate-700">
                  <div
                    className="h-full bg-amber-400 transition-[width] duration-150"
                    style={{ width: `${Math.max(0, Math.min(100, myDuelist.ultCharge))}%` }}
                  />
                </div>
              </div>
            </div>

            {/* OPPONENT VITALS */}
            <div className="w-60 sm:w-72 bg-[#0d0c18]/92 border border-rose-500/40 rounded-xl p-2.5 shadow-xl space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {enemyDuelist.shieldSpell && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/25 border border-sky-400 text-[9px] font-bold text-sky-200 uppercase">
                      {SPELLS[enemyDuelist.shieldSpell].word}
                    </span>
                  )}
                  {enemyDuelist.silencedTimer > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-fuchsia-600/35 border border-fuchsia-400 text-[9px] font-bold text-fuchsia-200 uppercase">
                      SILENCED
                    </span>
                  )}
                </div>
                <div className="text-right min-w-0">
                  <div className="text-xs font-black text-white truncate">
                    {enemyDuelist.displayName}
                  </div>
                  <div className="text-[10px] font-semibold text-rose-300">
                    {MAGIC_CLASSES[enemyDuelist.classId].name}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-bold text-slate-300 mb-0.5">
                  <span className="tabular-nums">{Math.ceil(enemyDuelist.hp)} / 100</span>
                  <span>HP</span>
                </div>
                <div className="h-2.5 rounded bg-slate-900 overflow-hidden border border-slate-700">
                  <div
                    className="h-full bg-rose-500 ml-auto transition-[width] duration-150"
                    style={{ width: `${Math.max(0, Math.min(100, enemyDuelist.hp))}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-bold text-slate-300 mb-0.5">
                  <span className="tabular-nums">{Math.floor(enemyDuelist.mana)} / 100</span>
                  <span>MANA</span>
                </div>
                <div className="h-2 rounded bg-slate-900 overflow-hidden border border-slate-700">
                  <div
                    className="h-full bg-sky-400 ml-auto transition-[width] duration-100"
                    style={{ width: `${Math.max(0, Math.min(100, enemyDuelist.mana))}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-bold text-amber-300 mb-0.5">
                  <span className="tabular-nums">{Math.floor(enemyDuelist.ultCharge)}%</span>
                  <span>ULTIMATE</span>
                </div>
                <div className="h-2 rounded bg-slate-900 overflow-hidden border border-slate-700">
                  <div
                    className="h-full bg-amber-400 ml-auto transition-[width] duration-150"
                    style={{ width: `${Math.max(0, Math.min(100, enemyDuelist.ultCharge))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Center-Top Countdown & Combat Callouts */}
          <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 max-w-md w-full px-4">
            {snapshot.phase === 'countdown' && (
              <div className="px-6 py-2 rounded-xl bg-[#0d0c18]/95 border-2 border-amber-400 text-center shadow-2xl">
                <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                  Round {snapshot.roundNumber} Starting
                </div>
                <div
                  className="text-4xl font-black text-white tabular-nums"
                  style={{ fontFamily: 'Georgia, serif' }}
                >
                  {Math.max(1, Math.ceil(snapshot.countdownSec))}
                </div>
              </div>
            )}

            {snapshot.callouts.slice(-2).map((c) => (
              <div
                key={c.id}
                className={`px-3.5 py-1.5 rounded-lg border text-center shadow-lg ${
                  c.tone === 'combo'
                    ? 'bg-fuchsia-950/95 border-fuchsia-400 text-fuchsia-100'
                    : c.tone === 'counter'
                      ? 'bg-emerald-950/95 border-emerald-400 text-emerald-100'
                      : c.tone === 'clash' || c.tone === 'victory'
                        ? 'bg-amber-950/95 border-amber-400 text-amber-100'
                        : c.tone === 'warning'
                          ? 'bg-rose-950/95 border-rose-400 text-rose-100'
                          : 'bg-[#0d0c18]/95 border-orange-400 text-orange-100'
                }`}
              >
                <div className="text-xs font-black tracking-wide uppercase">{c.text}</div>
                {c.subtext && <div className="text-[10px] opacity-90">{c.subtext}</div>}
              </div>
            ))}
          </div>

          {/* SPELL CLASH BEAM STRUGGLE BANNER */}
          {snapshot.clash?.active && (
            <div className="pointer-events-auto fixed top-44 left-1/2 -translate-x-1/2 z-30 w-full max-w-lg px-4">
              <div className="bg-[#0d0c18]/95 border-2 border-amber-400 rounded-xl p-3 shadow-2xl space-y-2">
                <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
                  <span className="text-amber-300">
                    {mySide === 'left' ? snapshot.clash.leftWord : snapshot.clash.rightWord} (YOU)
                  </span>
                  <span className="text-white tabular-nums">
                    SPELL CLASH · {snapshot.clash.timeRemainingSec.toFixed(1)}s
                  </span>
                  <span className="text-sky-300">
                    {mySide === 'left' ? snapshot.clash.rightWord : snapshot.clash.leftWord}
                  </span>
                </div>

                {/* Tug-of-War Gauge */}
                <div className="relative h-4 rounded-full bg-slate-900 border border-slate-700 overflow-hidden">
                  <div
                    className="h-full transition-[width] duration-75"
                    style={{
                      width: `${clashMeterPct}%`,
                      backgroundColor:
                        mySide === 'left'
                          ? snapshot.clash.leftColorHex
                          : snapshot.clash.rightColorHex,
                    }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-1.5 bg-white shadow-[0_0_10px_#fff]"
                    style={{ left: `calc(${clashMeterPct}% - 3px)` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-amber-200">
                    SHOUT YOUR SPELL OR CHANT LOUDLY INTO YOUR MIC!
                  </span>
                  <button
                    type="button"
                    onClick={() => triggerClashSurge(0.11)}
                    className="shrink-0 px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] uppercase cursor-pointer"
                  >
                    Channel Surge (Space)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ANALOG MOVEMENT JOYSTICK (Left/Right & Forward/Back — Sidestep Basic Attacks!) */}
          <div
            className={`pointer-events-auto fixed left-4 z-30 flex flex-col items-center gap-1.5 transition-[bottom] duration-200 ${
              dockExpanded ? 'bottom-40 sm:bottom-36' : 'bottom-20'
            }`}
          >
            <div
              ref={joyBaseRef}
              onPointerDown={handleJoyPointerDown}
              onPointerMove={handleJoyPointerMove}
              onPointerUp={handleJoyPointerEnd}
              onPointerCancel={handleJoyPointerEnd}
              className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#0d0c18]/80 border-2 border-amber-400/55 shadow-[0_8px_28px_rgba(0,0,0,0.65)] touch-none select-none cursor-grab active:cursor-grabbing flex items-center justify-center"
              aria-label="Move Joystick (Left, Right, Forward, Back to dodge basic attacks)"
            >
              {/* Subtle compass guide ticks */}
              <span className="pointer-events-none absolute top-2 text-[9px] font-black text-amber-300/75">
                W
              </span>
              <span className="pointer-events-none absolute bottom-2 text-[9px] font-black text-amber-300/75">
                S
              </span>
              <span className="pointer-events-none absolute left-2.5 text-[9px] font-black text-amber-300/75">
                A
              </span>
              <span className="pointer-events-none absolute right-2.5 text-[9px] font-black text-amber-300/75">
                D
              </span>
              <div className="pointer-events-none w-12 h-12 rounded-full border border-slate-600/60" />
              {/* Draggable Analog Thumb Stick */}
              <div
                className="pointer-events-none absolute w-11 h-11 rounded-full bg-amber-400 border-2 border-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.6)]"
                style={{
                  transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
                }}
              />
            </div>
            <div className="px-2 py-0.5 rounded bg-[#0d0c18]/90 border border-slate-700 text-[10px] font-bold text-amber-200 tracking-wide">
              Move · Dodge Spells
            </div>
          </div>

          {/* COLLAPSIBLE BOTTOM VOICE & GRIMOIRE DOCK */}
          <div className="pointer-events-auto fixed bottom-3 inset-x-3 z-20 max-w-5xl mx-auto">
            <div className="bg-[#0d0c18]/94 border border-slate-700/90 rounded-xl shadow-2xl overflow-hidden">
              {/* Top Strip of Dock: Mic Toggle + Live Transcript + Combo Hint + Collapse Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={toggleVoice}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wide shrink-0 cursor-pointer ${
                      voiceStatus === 'listening'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-500 text-slate-950'
                    }`}
                  >
                    {voiceStatus === 'listening' ? (
                      <Mic className="w-3.5 h-3.5" />
                    ) : (
                      <MicOff className="w-3.5 h-3.5" />
                    )}
                    <span>{voiceStatus === 'listening' ? 'Voice On' : 'Enable Voice'}</span>
                  </button>

                  {/* Live Mic RMS Meter */}
                  <div className="w-16 h-2 rounded bg-slate-900 border border-slate-700 overflow-hidden shrink-0">
                    <div
                      className="h-full bg-emerald-400 transition-[width] duration-75"
                      style={{ width: `${Math.min(100, Math.round(micLevel * 100))}%` }}
                    />
                  </div>

                  {/* Live Speech Transcript */}
                  <div className="text-xs text-slate-300 truncate min-w-0">
                    {liveTranscript ? (
                      <span>
                        Heard: <strong className="text-amber-200">&ldquo;{liveTranscript}&rdquo;</strong>
                      </span>
                    ) : (
                      <span className="text-slate-400">{voiceDetail}</span>
                    )}
                  </div>
                </div>

                {/* Live Combo Window Hint */}
                {comboHint && (
                  <div className="px-2.5 py-1 rounded bg-fuchsia-950 border border-fuchsia-400/70 text-[11px] font-bold text-fuchsia-200">
                    Combo Ready: Say <span className="text-white">{comboHint.partner}</span> →{' '}
                    {comboHint.result}!
                  </div>
                )}

                {/* Timing Badge + Collapse Toggle */}
                <div className="flex items-center gap-2">
                  {snapshot.lastTimingRating !== 'none' && (
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                        snapshot.lastTimingRating === 'perfect'
                          ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
                          : snapshot.lastTimingRating === 'good'
                            ? 'bg-sky-500/25 text-sky-300 border border-sky-400/50'
                            : 'bg-rose-500/25 text-rose-300 border border-rose-400/50'
                      }`}
                    >
                      Timing: {snapshot.lastTimingRating}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setDockExpanded((v) => !v)}
                    className="flex items-center gap-1 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                  >
                    {dockExpanded ? (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>Hide Spells</span>
                      </>
                    ) : (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>Spells</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Expanded Spell Reference + Optional Type/Click Fallback */}
              {dockExpanded && (
                <div className="px-3 py-2 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {(['attack', 'defense', 'dodge', 'counter', 'ultimate'] as SpellCategory[]).map(
                        (cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setActiveCategory(cat)}
                            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                              activeCategory === cat
                                ? 'bg-slate-800 text-amber-300 border border-amber-400/60'
                                : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                            }`}
                          >
                            {CATEGORY_META[cat].icon}
                            <span>{CATEGORY_META[cat].label}</span>
                          </button>
                        ),
                      )}
                    </div>

                    {/* Type Incantation Fallback Input */}
                    <form onSubmit={handleTypedSubmit} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={typedIncantation}
                        onChange={(e) => setTypedIncantation(e.target.value)}
                        placeholder='Type spell (e.g. "IGNIS")...'
                        className="w-44 sm:w-52 px-2.5 py-1 rounded-md bg-slate-950 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase cursor-pointer"
                      >
                        Cast
                      </button>
                    </form>
                  </div>

                  {/* Active Category Spells Strip (shows spoken word, mana, cooldown & click fallback) */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-1.5">
                    {SPELLS_BY_CATEGORY[activeCategory].map((spell) => {
                      const cd = myDuelist.cooldowns[spell.id] ?? 0;
                      const noMana = myDuelist.mana < spell.manaCost;
                      const noUlt = spell.category === 'ultimate' && myDuelist.ultCharge < 100;
                      const disabled = cd > 0 || noMana || noUlt || myDuelist.silencedTimer > 0;
                      return (
                        <button
                          key={spell.id}
                          type="button"
                          onClick={() => triggerSpellCast(spell.id, 1.0)}
                          className={`text-left px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                            disabled
                              ? 'bg-slate-950/80 border-slate-800 opacity-55'
                              : 'bg-slate-900 border-slate-700 hover:border-amber-400'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className="text-xs font-black tracking-wide"
                              style={{ color: spell.colorHex }}
                            >
                              {spell.word}
                            </span>
                            <span className="text-[10px] font-bold text-sky-300 tabular-nums">
                              {cd > 0 ? `${cd.toFixed(1)}s` : `${spell.manaCost}M`}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400 truncate mt-0.5">
                            {spell.shortEffect}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* MATCH OVER SUMMARY MODAL */}
          {snapshot.phase === 'match_over' && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
              <div className="w-full max-w-md bg-[#0d0c18] border-2 border-amber-400 rounded-2xl p-6 text-center shadow-2xl space-y-4">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-500/20 border border-amber-400 mx-auto">
                  <Crown className="w-6 h-6 text-amber-400" />
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-widest text-amber-400">
                    {snapshot.winnerSide === mySide ? 'Duel Victory' : 'Duel Defeat'}
                  </div>
                  <h2
                    className="text-3xl font-black text-white mt-1"
                    style={{ fontFamily: 'Georgia, serif' }}
                  >
                    {snapshot.winnerSide === mySide ? 'ARCHMAGE TRIUMPH!' : 'OUTSPELLED!'}
                  </h2>
                  <p className="text-xs text-slate-300 mt-1">
                    Final Rounds: {myDuelist.roundsWon} – {enemyDuelist.roundsWon}
                  </p>
                </div>

                {matchResultDelta && (
                  <div className="bg-slate-900 border border-amber-500/40 rounded-xl py-2.5 px-4">
                    <div className="text-xs text-slate-400">Ranked Standing</div>
                    <div className="text-lg font-black text-amber-300">
                      {matchResultDelta.tier} · {matchResultDelta.rating} MMR (
                      {matchResultDelta.delta >= 0 ? `+${matchResultDelta.delta}` : matchResultDelta.delta})
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-left">
                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                    <div className="text-[10px] text-slate-400 uppercase">Spells Spoken</div>
                    <div className="text-lg font-black text-white tabular-nums">
                      {snapshot.stats.leftSpellsCast}
                    </div>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                    <div className="text-[10px] text-slate-400 uppercase">Perfect Counters</div>
                    <div className="text-lg font-black text-emerald-300 tabular-nums">
                      {snapshot.stats.leftPerfectCounters}
                    </div>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                    <div className="text-[10px] text-slate-400 uppercase">Spell Combos</div>
                    <div className="text-lg font-black text-fuchsia-300 tabular-nums">
                      {snapshot.stats.leftCombos}
                    </div>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                    <div className="text-[10px] text-slate-400 uppercase">Clashes Won</div>
                    <div className="text-lg font-black text-amber-300 tabular-nums">
                      {snapshot.stats.leftClashesWon}
                    </div>
                  </div>
                </div>

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleRematch}
                    disabled={rematchRequested}
                    className="flex-1 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer"
                  >
                    {rematchRequested ? 'Waiting for Rival...' : 'Rematch'}
                  </button>
                  <button
                    type="button"
                    onClick={handleLeaveMatch}
                    className="flex-1 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    Sanctuary
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ===================================================================
          GRIMOIRE MODAL (All 25 Spells, 4 Combos & Elemental Counters)
      =================================================================== */}
      {showGrimoire && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-3xl max-h-[85vh] overflow-y-auto bg-[#0d0c18] border border-amber-500/50 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2
                  className="text-xl font-black text-amber-200"
                  style={{ fontFamily: 'Georgia, serif' }}
                >
                  GRIMOIRE OF INCANTATIONS
                </h2>
                <p className="text-xs text-slate-400">
                  Speak any of the 25 spells aloud. Chain paired spells within 3.2s for Spell Combos!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGrimoire(false)}
                className="px-3 py-1 rounded-lg bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Close
              </button>
            </div>

            {/* 4 Spell Combinations */}
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-fuchsia-300 mb-2">
                Spell Combinations (Speak in Sequence)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SPELL_COMBOS.map((combo) => (
                  <div
                    key={combo.id}
                    className="bg-slate-950 border border-fuchsia-500/35 rounded-lg p-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black" style={{ color: combo.colorHex }}>
                        {combo.name}
                      </span>
                      <span className="text-[11px] font-bold text-amber-300">
                        {SPELLS[combo.firstSpell].word} + {SPELLS[combo.secondSpell].word}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{combo.shortEffect}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Elemental Counter Matrix */}
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs text-slate-300 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <div>• <strong className="text-sky-300">AQUA</strong> weakens <strong className="text-orange-400">IGNIS</strong> (Water extinguishes Fire)</div>
              <div>• <strong className="text-amber-400">TERRA</strong> absorbs <strong className="text-sky-300">FULGUR</strong> (Earth grounds Lightning)</div>
              <div>• <strong className="text-orange-400">IGNIS</strong> melts <strong className="text-cyan-300">GLACIA</strong> (Fire melts Ice)</div>
              <div>• <strong className="text-emerald-300">VENTUS</strong> redirects <strong className="text-orange-400">IGNIS</strong> (Lightning breaks Wind!)</div>
            </div>

            {/* All 5 Categories */}
            {(['attack', 'defense', 'dodge', 'counter', 'ultimate'] as SpellCategory[]).map((cat) => (
              <div key={cat}>
                <h3
                  className="text-xs font-black uppercase tracking-wider mb-1.5"
                  style={{ color: CATEGORY_META[cat].accent }}
                >
                  {CATEGORY_META[cat].label} Spells
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5">
                  {SPELLS_BY_CATEGORY[cat].map((s) => (
                    <div
                      key={`${cat}_${s.id}`}
                      className="bg-slate-950 border border-slate-800 rounded-lg p-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black" style={{ color: s.colorHex }}>
                          {s.word}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {s.manaCost}M · {s.cooldownSec}s CD
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">{s.shortEffect}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================
          GLOBAL LEADERBOARD MODAL (Bronze -> Grandmaster)
      =================================================================== */}
      {showLeaderboard && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-2xl max-h-[82vh] overflow-y-auto bg-[#0d0c18] border border-amber-500/50 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2
                  className="text-xl font-black text-amber-200 flex items-center gap-2"
                  style={{ fontFamily: 'Georgia, serif' }}
                >
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <span>GLOBAL ARCHMAGE LEADERBOARD</span>
                </h2>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {RANK_TIERS.map((rt) => (
                    <span
                      key={rt.tier}
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800"
                      style={{ color: rt.colorHex }}
                    >
                      {rt.tier}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLeaderboard(false)}
                className="px-3 py-1 rounded-lg bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="space-y-1.5">
              {leaderboard.map((entry, idx) => {
                const rankSpec = getRankForRating(entry.rating);
                const isMe = entry.playerId === stablePlayerId;
                return (
                  <div
                    key={entry.playerId}
                    className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border ${
                      isMe
                        ? 'bg-amber-500/15 border-amber-400'
                        : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 text-xs font-black text-slate-400 tabular-nums">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white truncate">
                          {entry.displayName} {isMe ? '(You)' : ''}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {MAGIC_CLASSES[entry.classId]?.name ?? 'Arcane Mage'} · {entry.wins}W /{' '}
                          {entry.losses}L · {entry.clashesWon} Clashes
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-black" style={{ color: rankSpec.colorHex }}>
                        {rankSpec.tier}
                      </div>
                      <div className="text-[11px] font-bold text-slate-200 tabular-nums">
                        {entry.rating} MMR
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
