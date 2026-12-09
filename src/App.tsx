import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bone,
  Crosshair,
  Eye,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  RotateCw,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  Sun,
  Swords,
} from 'lucide-react';
import type {
  AccessoriesState,
  AnimationName,
  AuraStyle,
  BodyType,
  CameraPreset,
  EmoteCategory,
  EmoteName,
  EquippedItem,
  FaceExpression,
  HairStyle,
  HeadpieceStyle,
  ItemHand,
  JointEulerDeg,
  JointId,
  OutfitRecord,
  RigPoseMap,
  ShoulderStyle,
  StudioTheme,
  WingStyle,
} from './types/rig';
import type {
  AppMode,
  ArenaCommandBridge,
  ArenaHudSnapshot,
  CameraPerspective,
  DeadTdmCommandBridge,
  DeadTdmHudSnapshot,
} from './types/arena';
import { ARENA_WEAPONS, loadSavedCarSkin } from './types/arena';
import { DEFAULT_BETA_OUTFIT_ID, type RoyalePrize } from './types/economy';
import { createZeroPose, EMOTE_CATALOG, JOINT_META_MAP } from './types/rig';
import { DEFAULT_OUTFITS } from './three/robloxClothing';
import { ProceduralBeatEngine } from './three/beatEngine';
import { usePlayerEconomy } from './hooks/usePlayerEconomy';
import { useSocialPipeline } from './hooks/useSocialPipeline';
import { useFullscreenGame } from './hooks/useFullscreenGame';
import { useAreaMultiplayer, type IncomingPvpHit } from './hooks/useAreaMultiplayer';
import { useDeadMatchmaking } from './hooks/useDeadMatchmaking';
import { useGtaMode } from './hooks/useGtaMode';
import type { NearbyStealTarget } from './three/gtaWorldRenderer';
import { restoreLegacyAccountForCurrentUser } from './lib/legacyMigration';
import { Viewport3D } from './components/Viewport3D';
import { ControlDock, type DockTab } from './components/ControlDock';
import { DrivingControlsOverlay } from './components/DrivingControlsOverlay';
import { BattleArenaViewport } from './components/BattleArenaViewport';
import { ArenaHud } from './components/ArenaHud';
import { GtaHudOverlay } from './components/GtaHudOverlay';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { DeadTdmViewport, DEAD_TDM_TARGET_KILLS } from './components/DeadTdmViewport';
import { DeadTdmHud } from './components/DeadTdmHud';
import { DeadMatchmakingModal, DeadSquadInviteBanner } from './components/DeadMatchmakingModal';
import {
  VikikiViewport,
  type VikikiCommandBridge,
  type VikikiHudSnapshot,
} from './components/VikikiViewport';
import { VikikiHud } from './components/VikikiHud';
import type { VikikiTimePreset } from './three/vikikiWorld';
import { SakuraGrandMallExperience } from './components/SakuraGrandMallExperience';
import { SpellboundExperience } from './components/SpellboundExperience';
import { LobbyTopBar } from './components/LobbyTopBar';
import { LobbyOverlay } from './components/LobbyOverlay';
import { AboutGamePanel } from './components/AboutGamePanel';
import { LuckRoyalePanel } from './components/LuckRoyalePanel';
import { TopUpStorePanel } from './components/TopUpStorePanel';
import { LobbyChatModal, type ChatModalTab } from './components/LobbyChatModal';
import { LobbyMailModal, type MailModalTab } from './components/LobbyMailModal';
import { ProfilePanel } from './components/ProfilePanel';
import { CharacterSelectPanel } from './components/CharacterSelectPanel';
import { MobileControls, useTouchDevice } from './components/MobileControls';
import { GameButton } from './components/GameButton';
import { GraphicsSettingsModal } from './components/GraphicsSettingsModal';
import { AuthGateModal } from './components/AuthGateModal';
import { GuestSignInPromptModal } from './components/GuestSignInPromptModal';
import { SetPermanentNameModal } from './components/SetPermanentNameModal';
import { GameLoadingScreen } from './components/GameLoadingScreen';
import { HomePortalPage } from './components/HomePortalPage';
import {
  DEFAULT_MUSIC_VOLUME,
  loadSavedGraphicsSettings,
  saveGraphicsSettings,
  type GraphicsSettings,
} from './types/graphics';
import {
  evaluateDayNightState,
  loadTimeOfDayMode,
  saveTimeOfDayMode,
  type TimeOfDayMode,
} from './three/dayNightCycle';

const PETALFALL_BGM_URL =
  'https://res.cloudinary.com/xbicmhte/video/upload/v1796730104/Petalfall_1.mp3';

const INITIAL_ARENA_HUD: ArenaHudSnapshot = {
  hp: 100,
  maxHp: 100,
  stamina: 100,
  kills: 0,
  deaths: 0,
  streak: 0,
  weapon: 'surgeGun',
  ammo: ARENA_WEAPONS.surgeGun.magSize,
  maxAmmo: ARENA_WEAPONS.surgeGun.magSize,
  isReloading: false,
  reloadProgress: 0,
  perspective: 'tpp',
  isAiming: false,
  scopeBlend: 0,
  scopeZoomIndex: 0,
  isSliding: false,
  isAirborne: false,
  spreadPx: 10,
  botCount: 0,
  botMode: 'combat',
  abilityCooldown: 0,
  abilityMaxCooldown: 5,
  showcaseEmote: null,
  hitMarker: 'none',
  damageFlash: 0,
  pointerLocked: false,
  killFeed: [],
  inPvpZone: false,
  zoneName: 'Sakura Village',
  isDead: false,
  respawnTimer: 0,
  respawnDuration: 3.8,
  killerName: null,
  killerWeapon: null,
  killerIsBot: false,
  killerWasHeadshot: false,
  isRidingMetro: false,
  isSeatedInMetro: false,
  metroPrompt: null,
  isSittingOnBench: false,
  nearbyBenchLabel: null,
  nearbyCycleStandName: null,
  nearbyParkedCycle: false,
  isCycleTransitioning: false,
  isPhotoMode: false,
  photoSpotId: null,
  photoSpotName: null,
  photoAngle: 'selfie',
  photoFilter: 'original',
  photoPose: null,
  photoZoom: 1,
  nearbyPhotoSpotId: null,
  nearbyPhotoSpotName: null,
  zoneToast: null,
  playerX: 6,
  playerY: 0,
  playerZ: 36,
  playerYaw: Math.PI,
  trainX: 0,
  trainZ: 0,
  activeCarSkin: loadSavedCarSkin(),
};

const INITIAL_DEAD_TDM_HUD: DeadTdmHudSnapshot = {
  localTeam: 'blue',
  realPlayerCount: 1,
  blueRealCount: 1,
  redRealCount: 0,
  blueScore: 0,
  redScore: 0,
  targetKills: DEAD_TDM_TARGET_KILLS,
  winner: null,
  matchElapsedSec: 0,
  hp: 100,
  maxHp: 100,
  stamina: 100,
  kills: 0,
  deaths: 0,
  headshots: 0,
  streak: 0,
  bestStreak: 0,
  weapon: 'surgeGun',
  primarySlotWeapon: 'surgeGun',
  secondarySlotWeapon: 'surgeBlaster',
  ammo: ARENA_WEAPONS.surgeGun.magSize,
  maxAmmo: ARENA_WEAPONS.surgeGun.magSize,
  isReloading: false,
  reloadProgress: 0,
  grenades: 2,
  maxGrenades: 3,
  grenadeCooldown: 0,
  nearbyPickup: null,
  pickupToast: null,
  perspective: 'tpp',
  isAiming: false,
  scopeBlend: 0,
  scopeZoomIndex: 0,
  isSliding: false,
  spreadPx: 10,
  abilityCooldown: 0,
  abilityMaxCooldown: 5,
  hitMarker: 'none',
  damageFlash: 0,
  pointerLocked: false,
  isDead: false,
  respawnTimer: 0,
  respawnDuration: 3.4,
  killerName: null,
  killerWeapon: null,
  killerWasHeadshot: false,
  killFeed: [],
};

function isDeadPathname(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.replace(/\/+$/, '') === '/dead';
}

function isVikikiPathname(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.replace(/\/+$/, '') === '/vikiki';
}

function isMallPathname(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.replace(/\/+$/, '') === '/mall';
}

function isPlayPathname(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/play';
}

function isSpellboundPathname(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/spellbound';
}

function resolveInitialAppModeFromPath(): AppMode {
  if (isDeadPathname()) return 'dead';
  if (isVikikiPathname()) return 'vikiki';
  if (isMallPathname()) return 'mall';
  if (isSpellboundPathname()) return 'spellbound';
  if (isPlayPathname()) return 'lobby';
  return 'home';
}

const INITIAL_VIKIKI_HUD: VikikiHudSnapshot = {
  zoneName: 'Shiozaki Anime Bay Slope',
  phaseLabel: 'Summer Day',
  shaderStyle: 'realistic',
  perspective: 'tpp',
  activeVehicle: null,
  activeCarSkin: loadSavedCarSkin(),
  speedKmh: 0,
  isRidingTrain: false,
  isSitting: false,
  onSkyDeck: false,
  nearbyInteractable: null,
  toastMessage: null,
  playerX: 0.3,
  playerY: 27,
  playerZ: 68,
  playerYaw: 0,
  boostSecondsLeft: 0,
  pointerLocked: false,
};

const CUSTOM_OUTFITS_STORAGE_KEY = 'r15-studio-custom-outfits-v1';
const BODY_TYPE_STORAGE_KEY = 'r15-studio-body-type-v1';

const CAMERA_BUTTONS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'threeQuarter', label: '3/4' },
  { id: 'front', label: 'Front' },
  { id: 'back', label: 'Back' },
  { id: 'side', label: 'Side' },
  { id: 'headClose', label: 'Head' },
  { id: 'legsClose', label: 'Legs' },
];

function loadSavedBodyType(): BodyType {
  try {
    const raw = window.localStorage.getItem(BODY_TYPE_STORAGE_KEY);
    if (raw === 'boy' || raw === 'girl') return raw;
  } catch {
    // ignore storage errors
  }
  return 'girl';
}

function loadSavedCustomOutfits(): OutfitRecord[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_OUTFITS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const GUEST_SESSION_STORAGE_KEY = 'petalfall-guest-session-v1';
const GUEST_NAME_PREFIXES = [
  'Guest',
  'SakuraGuest',
  'PetalWalker',
  'TokyoGuest',
  'BlossomGuest',
  'ShibuyaGuest',
];

function generateRandomGuestName(): string {
  const prefix = GUEST_NAME_PREFIXES[Math.floor(Math.random() * GUEST_NAME_PREFIXES.length)];
  const num = 1000 + Math.floor(Math.random() * 9000);
  return `${prefix}-${num}`;
}

function generateGuestUid(): string {
  return `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function loadGuestSession(): { active: boolean; name: string; uid: string } {
  try {
    const raw = window.sessionStorage.getItem(GUEST_SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { active?: boolean; name?: string; uid?: string };
      if (parsed && typeof parsed.name === 'string' && parsed.name.trim()) {
        return {
          active: Boolean(parsed.active),
          name: parsed.name.trim(),
          uid:
            typeof parsed.uid === 'string' && parsed.uid.startsWith('guest_')
              ? parsed.uid
              : generateGuestUid(),
        };
      }
    }
  } catch {
    // Ignore sessionStorage errors
  }
  return { active: false, name: generateRandomGuestName(), uid: generateGuestUid() };
}

function saveGuestSession(active: boolean, name: string, uid: string): void {
  try {
    window.sessionStorage.setItem(GUEST_SESSION_STORAGE_KEY, JSON.stringify({ active, name, uid }));
  } catch {
    // Ignore sessionStorage errors
  }
}

function clearGuestSession(): void {
  try {
    window.sessionStorage.removeItem(GUEST_SESSION_STORAGE_KEY);
  } catch {
    // Ignore sessionStorage errors
  }
}

export default function App() {
  const isTouch = useTouchDevice();
  const economy = usePlayerEconomy();
  const fullscreen = useFullscreenGame(economy.showToast);

  // Root (/) renders the fast, crawlable SEO Game Portal Homepage; /play, /dead, /vikiki, /mall, /spellbound launch directly into 3D gameplay
  const [appMode, setAppMode] = useState<AppMode>(resolveInitialAppModeFromPath);
  const [topUpInitialTab, setTopUpInitialTab] = useState<'topup' | 'membership' | 'event' | 'orders' | 'admin'>('topup');
  const [lobbyPerspective, setLobbyPerspective] = useState<CameraPerspective>('tpp');

  // Social Lobby UI States (Friends Drawer, Global/DM Chat Modal, Mail Modal)
  const [friendsDrawerOpen, setFriendsDrawerOpen] = useState(false);
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [chatModalTab, setChatModalTab] = useState<ChatModalTab>('world');
  const [chatTargetUid, setChatTargetUid] = useState<string | null>(null);
  const [mailModalOpen, setMailModalOpen] = useState(false);
  const [mailModalTab, setMailModalTab] = useState<MailModalTab>('inbox');
  const [mailTargetGameId, setMailTargetGameId] = useState<string>('');

  // Zero-Sign-Up Guest Visitor Mode (Walk, Sit, Metro & Live Chat; Friends/Cycles/PVP locked; ID gone on logout)
  const initialGuestRef = useRef<{ active: boolean; name: string; uid: string } | null>(null);
  if (!initialGuestRef.current) {
    initialGuestRef.current = loadGuestSession();
  }
  const [isGuest, setIsGuest] = useState<boolean>(initialGuestRef.current.active);
  const [guestName, setGuestName] = useState<string>(initialGuestRef.current.name);
  const [guestUid, setGuestUid] = useState<string>(initialGuestRef.current.uid);
  const [guestPromptFeature, setGuestPromptFeature] = useState<string | null>(null);
  const isGuestActive = isGuest && !economy.user;

  useEffect(() => {
    if (economy.user) {
      setIsGuest(false);
      setGuestPromptFeature(null);
      clearGuestSession();
    }
  }, [economy.user]);

  const openGuestSignInPrompt = useCallback((featureLabel: string) => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    setGuestPromptFeature(featureLabel);
  }, []);

  const handleShuffleGuestName = useCallback(() => {
    const next = generateRandomGuestName();
    setGuestName(next);
    saveGuestSession(isGuest, next, guestUid);
  }, [guestUid, isGuest]);

  const handleExitGuest = useCallback(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    clearGuestSession();
    setIsGuest(false);
    setChatModalOpen(false);
    setGuestPromptFeature(null);
    // Wipe temporary Guest identity completely so a new session gets a brand new Guest ID & name
    setGuestName(generateRandomGuestName());
    setGuestUid(generateGuestUid());
    setAppMode('lobby');
    economy.showToast('Logged out of Guest Mode. Your temporary Guest ID is gone.');
  }, [economy]);

  const [arenaHud, setArenaHud] = useState<ArenaHudSnapshot>(INITIAL_ARENA_HUD);
  const [deadHud, setDeadHud] = useState<DeadTdmHudSnapshot>(INITIAL_DEAD_TDM_HUD);
  const [vikikiHud, setVikikiHud] = useState<VikikiHudSnapshot>(INITIAL_VIKIKI_HUD);
  const [vikikiTimePreset, setVikikiTimePreset] = useState<VikikiTimePreset>('day');
  const [arenaAudioMuted, setArenaAudioMuted] = useState(false);
  const [graphicsSettings, setGraphicsSettings] = useState<GraphicsSettings>(
    loadSavedGraphicsSettings,
  );
  const [graphicsModalOpen, setGraphicsModalOpen] = useState(false);
  const [timeOfDayMode, setTimeOfDayMode] = useState<TimeOfDayMode>(loadTimeOfDayMode);
  const [lobbySceneReady, setLobbySceneReady] = useState(false);
  const [bootTimedOut, setBootTimedOut] = useState(false);
  const [arenaMounted, setArenaMounted] = useState(false);
  const [arenaSceneReady, setArenaSceneReady] = useState(false);
  const [deadMounted, setDeadMounted] = useState(false);
  const [deadSceneReady, setDeadSceneReady] = useState(false);
  const [vikikiMounted, setVikikiMounted] = useState(false);
  const [vikikiSceneReady, setVikikiSceneReady] = useState(false);
  const arenaCommandRef = useRef<ArenaCommandBridge | null>(null);
  const deadCommandRef = useRef<DeadTdmCommandBridge | null>(null);
  const vikikiCommandRef = useRef<VikikiCommandBridge | null>(null);
  const lastArenaKillsRef = useRef(0);
  const petalfallBgmRef = useRef<HTMLAudioElement | null>(null);

  // Safety timeout so initial boot loading screen can never get stuck
  useEffect(() => {
    const timer = window.setTimeout(() => setBootTimedOut(true), 4500);
    return () => window.clearTimeout(timer);
  }, []);

  // Paint the PETALFALL loading screen first before mounting heavy 3D arena world
  useEffect(() => {
    if (appMode !== 'arena') {
      setArenaMounted(false);
      setArenaSceneReady(false);
      return;
    }
    setArenaMounted(false);
    setArenaSceneReady(false);
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setArenaMounted(true);
      });
    });
    const fallbackTimer = window.setTimeout(() => {
      setArenaSceneReady(true);
    }, 6000);
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(fallbackTimer);
    };
  }, [appMode]);

  // Paint loading screen first before mounting /dead Abandoned Broken Hospital 3D world
  useEffect(() => {
    if (appMode !== 'dead') {
      setDeadMounted(false);
      setDeadSceneReady(false);
      return;
    }
    setDeadMounted(false);
    setDeadSceneReady(false);
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setDeadMounted(true);
      });
    });
    const fallbackTimer = window.setTimeout(() => {
      setDeadSceneReady(true);
    }, 6000);
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(fallbackTimer);
    };
  }, [appMode]);

  // Paint loading screen first before mounting /vikiki 1.6 km Coastal Open World (Admin Only)
  useEffect(() => {
    if (appMode !== 'vikiki' || !economy.isAdmin) {
      setVikikiMounted(false);
      setVikikiSceneReady(false);
      return;
    }
    setVikikiMounted(false);
    setVikikiSceneReady(false);
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setVikikiMounted(true);
      });
    });
    const fallbackTimer = window.setTimeout(() => {
      setVikikiSceneReady(true);
    }, 6000);
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(fallbackTimer);
    };
  }, [appMode, economy.isAdmin]);

  // Toggle locked fullscreen viewport only while inside active 3D game modes (keep / natively scrollable for visitors & crawlers)
  useEffect(() => {
    const locked = appMode !== 'home';
    document.documentElement.classList.toggle('pf-game-locked', locked);
    if (!locked) {
      const bootEl = document.getElementById('petalfall-boot-splash');
      if (bootEl && bootEl.parentNode) {
        bootEl.parentNode.removeChild(bootEl);
      }
    }
    return () => {
      document.documentElement.classList.remove('pf-game-locked');
    };
  }, [appMode]);

  // Keep browser Back/Forward synced with /, /play, /dead, /vikiki, /mall, and /spellbound routes
  useEffect(() => {
    const onPopState = () => {
      setAppMode(resolveInitialAppModeFromPath());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const launchFromPortal = useCallback((target: 'lobby' | 'mall' | 'dead') => {
    const targetPath = target === 'mall' ? '/mall' : target === 'dead' ? '/dead' : '/play';
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setAppMode(target);
  }, []);

  const handleLobbySceneReady = useCallback(() => {
    setLobbySceneReady(true);
  }, []);

  const handleArenaSceneReady = useCallback(() => {
    setArenaSceneReady(true);
  }, []);

  const handleDeadSceneReady = useCallback(() => {
    setDeadSceneReady(true);
  }, []);

  const handleVikikiSceneReady = useCallback(() => {
    setVikikiSceneReady(true);
  }, []);

  const handleCycleVikikiTime = useCallback(() => {
    setVikikiTimePreset((prev) =>
      prev === 'day' ? 'sunset' : prev === 'sunset' ? 'night' : prev === 'night' ? 'auto' : 'day',
    );
  }, []);

  const handleUpdateGraphics = useCallback((next: GraphicsSettings) => {
    setGraphicsSettings(next);
    saveGraphicsSettings(next);
  }, []);

  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<DockTab>('outfits');

  // Animation, Emotes, Beat Audio, Weapon Items & Rig state
  const [animation, setAnimation] = useState<AnimationName>('idle');
  const [emoteCategory, setEmoteCategory] = useState<EmoteCategory>('all');
  const [beatEnabled, setBeatEnabled] = useState(false);
  const beatEngineRef = useRef<ProceduralBeatEngine | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1.0);
  const [hairPhysics, setHairPhysics] = useState(true);
  const [equippedItem, setEquippedItem] = useState<EquippedItem>('none');
  const [itemHand, setItemHand] = useState<ItemHand>('right');
  const [showBones, setShowBones] = useState(false);
  const [selectedJoint, setSelectedJoint] = useState<JointId>('neck');
  const [customPose, setCustomPose] = useState<RigPoseMap>(() => createZeroPose());

  // Outfits & Character Gender (Boy / Girl sculpted mesh) state
  const [customOutfits, setCustomOutfits] = useState<OutfitRecord[]>(loadSavedCustomOutfits);
  const allOutfits = [...DEFAULT_OUTFITS, ...customOutfits];

  const [bodyType, setBodyType] = useState<BodyType>(loadSavedBodyType);
  const initialOutfit =
    DEFAULT_OUTFITS.find((o) => o.id === DEFAULT_BETA_OUTFIT_ID) ?? DEFAULT_OUTFITS[0];
  const [activeOutfitId, setActiveOutfitId] = useState<string>(initialOutfit.id);
  const [activeShirtSrc, setActiveShirtSrc] = useState<string | null>(initialOutfit.shirtSrc);
  const [activePantsSrc, setActivePantsSrc] = useState<string | null>(initialOutfit.pantsSrc);
  const [shirtPreviewUrl, setShirtPreviewUrl] = useState('');
  const [pantsPreviewUrl, setPantsPreviewUrl] = useState('');

  // Character appearance & camera state
  const [skinColor, setSkinColor] = useState(initialOutfit.presetLook?.skinColor ?? '#f5decb');
  const [hairStyle, setHairStyle] = useState<HairStyle>(
    bodyType === 'girl' ? 'longWavy' : 'messyAnime',
  );
  const [hairColor, setHairColor] = useState(initialOutfit.presetLook?.hairColor ?? '#1b1615');
  const [faceExpression, setFaceExpression] = useState<FaceExpression>(
    bodyType === 'girl' ? 'girlSweet' : 'cool',
  );
  const [accessories, setAccessories] = useState<AccessoriesState>({
    wingStyle: 'none',
    wingScale: 1.15,
    capeStyle: 'none',
    capeColor: '#b91c1c',
    headphoneStyle: 'none',
    headpieceStyle: 'none',
    auraStyle: 'none',
    shoulderStyle: 'none',
  });
  const [studioTheme, setStudioTheme] = useState<StudioTheme>('obsidian');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('threeQuarter');
  const [cameraRequestNonce, setCameraRequestNonce] = useState(0);
  const [turntableSpin, setTurntableSpin] = useState(false);

  const handleUpdateAccessories = useCallback((patch: Partial<AccessoriesState>) => {
    setAccessories((prev) => ({ ...prev, ...patch }));
  }, []);

  // Real-time Firebase Social Pipeline (Friends, Game ID Directory, World/DM Chat, Mail, Profiles)
  const social = useSocialPipeline({
    user: economy.user,
    authReady: economy.authReady,
    userDocReady: economy.userDocReady,
    isAdmin: economy.isAdmin,
    economyProfile: economy.profile,
    activeOutfitId,
    appMode,
    guestSession: {
      active: isGuestActive,
      uid: guestUid,
      displayName: guestName,
    },
    onGrantMailRewards: economy.grantMailRewards,
    onSpendGoldForGift: economy.spendGoldForGift,
    onSyncDisplayName: economy.updateDisplayName,
    onToast: economy.showToast,
  });

  // Live 15-player Area Multiplayer Sync (Zero AI bots — real players + live PvP hits)
  const incomingPvpHitsRef = useRef<IncomingPvpHit[]>([]);
  const handleIncomingPvpHit = useCallback((hit: IncomingPvpHit) => {
    incomingPvpHitsRef.current.push(hit);
  }, []);

  const areaMp = useAreaMultiplayer({
    enabled:
      appMode === 'arena' &&
      Boolean(economy.user) &&
      (economy.profile.nameLocked || economy.isAdmin),
    user: economy.user,
    displayName: economy.profile.displayName,
    isAdmin: economy.isAdmin,
    bodyType,
    skinColor,
    hairStyle,
    hairColor,
    faceExpression,
    outfitId: activeOutfitId,
    onIncomingPvpHit: handleIncomingPvpHit,
  });

  // /DEAD Hospital 15-Second Live Matchmaking + Same-Team Friend Squads + PvP Sync
  const [deadMatchmakingOpen, setDeadMatchmakingOpen] = useState(false);
  const deadMp = useDeadMatchmaking({
    user: economy.user,
    displayName: economy.profile.displayName || 'Player',
    gameId: social.myPublicProfile.gameId || '100001',
    bodyType,
    skinColor,
    hairStyle,
    hairColor,
    faceExpression,
    outfitId: activeOutfitId,
    onToast: economy.showToast,
  });

  // Auto-open matchmaking modal if squad leader starts queuing while squadmate is in Lobby
  useEffect(() => {
    if (deadMp.phase === 'queuing' && appMode !== 'dead') {
      setDeadMatchmakingOpen(true);
    }
  }, [deadMp.phase, appMode]);

  // Auto-launch into /DEAD 3D viewport the moment matchmaking flips to 'playing'
  useEffect(() => {
    if (deadMp.phase === 'playing' && appMode !== 'dead') {
      setDeadMatchmakingOpen(false);
      setDeadMounted(false);
      setDeadSceneReady(false);
      setDeadHud({
        ...INITIAL_DEAD_TDM_HUD,
        localTeam: deadMp.localTeam,
        realPlayerCount: deadMp.blueRealCount + deadMp.redRealCount,
        blueRealCount: deadMp.blueRealCount,
        redRealCount: deadMp.redRealCount,
      });
      setAppMode('dead');
      if (!isDeadPathname()) {
        window.history.pushState({}, '', '/dead');
      }
    }
  }, [deadMp.phase, deadMp.localTeam, deadMp.blueRealCount, deadMp.redRealCount, appMode]);

  // If user landed directly on /dead URL without an active match, show the matchmaking modal
  useEffect(() => {
    if (appMode === 'dead' && deadMp.phase === 'idle') {
      setAppMode('lobby');
      setDeadMatchmakingOpen(true);
    }
  }, [appMode, deadMp.phase]);

  // Admin-only GTA Mode hook (strictly OFF for regular players — Admin bike stealing only)
  const gta = useGtaMode({
    playerId: economy.user?.uid ?? null,
    displayName: economy.profile.displayName || 'Player',
    inArena: appMode === 'arena',
    isAdmin: economy.isAdmin,
  });
  const effectiveGtaEnabled = economy.isAdmin && gta.gtaEnabled;
  const [gtaNearbySteal, setGtaNearbySteal] = useState<NearbyStealTarget | null>(null);
  const [adminDashboardOpen, setAdminDashboardOpen] = useState(false);

  // Automatic authenticated check-in so Admin Dashboard always shows real Gmail, Photo, Game ID & Name
  useEffect(() => {
    const u = economy.user;
    if (!u) return;
    let cancelled = false;
    const syncCheckIn = async () => {
      try {
        const token = await u.getIdToken();
        if (cancelled) return;
        await fetch('/api/players/checkin', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            displayName: economy.profile.displayName || u.displayName || 'Player',
            gameId: social.myPublicProfile.gameId || '',
            avatarPhotoUrl: u.photoURL || social.myPublicProfile.avatarPhotoUrl || '',
          }),
        });
      } catch {
        // Ignore transient network errors
      }
    };
    void syncCheckIn();
    return () => {
      cancelled = true;
    };
  }, [
    economy.user,
    economy.profile.displayName,
    social.myPublicProfile.gameId,
    social.myPublicProfile.avatarPhotoUrl,
  ]);

  useEffect(() => {
    if (!effectiveGtaEnabled || appMode !== 'arena') {
      setGtaNearbySteal(null);
    }
  }, [effectiveGtaEnabled, appMode]);

  const handleToggleGtaMode = useCallback(
    async (nextEnabled: boolean) => {
      const res = await gta.toggleGtaMode(nextEnabled);
      economy.showToast(res.message);
    },
    [gta, economy],
  );

  const handleOpenWorldChat = useCallback(() => {
    setChatModalTab('world');
    setChatTargetUid(null);
    setChatModalOpen(true);
  }, []);

  const handleOpenDirectChat = useCallback(
    (targetUid: string) => {
      if (isGuestActive) {
        openGuestSignInPrompt('Direct Chat');
        return;
      }
      setChatModalTab('direct');
      setChatTargetUid(targetUid || null);
      setChatModalOpen(true);
    },
    [isGuestActive, openGuestSignInPrompt],
  );

  const handleInspectProfile = useCallback(
    (uid: string) => {
      if (isGuestActive) {
        openGuestSignInPrompt('Player Profiles');
        return;
      }
      void social.inspectPlayerProfile(uid);
      setAppMode('profile');
    },
    [isGuestActive, openGuestSignInPrompt, social],
  );

  const handleOpenOwnProfile = useCallback(() => {
    if (isGuestActive) {
      openGuestSignInPrompt('Battle Profile');
      return;
    }
    social.setInspectedProfile(null);
    setAppMode('profile');
  }, [isGuestActive, openGuestSignInPrompt, social]);

  const handleOpenMailInbox = useCallback(() => {
    if (isGuestActive) {
      openGuestSignInPrompt('Mail & Rewards');
      return;
    }
    setMailModalTab('inbox');
    setMailTargetGameId('');
    setMailModalOpen(true);
  }, [isGuestActive, openGuestSignInPrompt]);

  const handleOpenSendGift = useCallback(
    (targetGameId: string) => {
      if (isGuestActive) {
        openGuestSignInPrompt('Sending Gifts');
        return;
      }
      setMailModalTab(economy.isAdmin ? 'admin' : 'gift');
      setMailTargetGameId(targetGameId);
      setMailModalOpen(true);
    },
    [economy.isAdmin, isGuestActive, openGuestSignInPrompt],
  );

  // Persist user-added outfits cleanly to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(CUSTOM_OUTFITS_STORAGE_KEY, JSON.stringify(customOutfits));
    } catch {
      // Ignore quota errors if user uploads huge raw images
    }
  }, [customOutfits]);

  // Persist selected Boy/Girl body mesh to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(BODY_TYPE_STORAGE_KEY, bodyType);
    } catch {
      // ignore storage errors
    }
  }, [bodyType]);

  // Reward +150 Gold per Arena elimination automatically
  useEffect(() => {
    if (appMode !== 'arena') {
      lastArenaKillsRef.current = 0;
      return;
    }
    if (arenaHud.kills > lastArenaKillsRef.current) {
      const delta = arenaHud.kills - lastArenaKillsRef.current;
      lastArenaKillsRef.current = arenaHud.kills;
      void economy.rewardArenaKills(delta);
    }
  }, [appMode, arenaHud.kills, economy.rewardArenaKills]);

  // Enforce Beta outfit & emote ownership + Coming Soon screen locks for non-admin & guest players (Admin-gifted items remain usable!)
  useEffect(() => {
    if (economy.isAdmin) return;
    if (!economy.user && !isGuestActive) return;

    const allowedOutfits = economy.user ? economy.profile.ownedOutfits : [DEFAULT_BETA_OUTFIT_ID];
    const allowedEmotes = economy.user ? economy.profile.ownedEmotes : [];

    const ownsActiveOutfit =
      activeOutfitId === DEFAULT_BETA_OUTFIT_ID ||
      allowedOutfits.includes(activeOutfitId);
    if (!ownsActiveOutfit) {
      const betaOutfit = DEFAULT_OUTFITS.find((o) => o.id === DEFAULT_BETA_OUTFIT_ID);
      if (betaOutfit) {
        setActiveOutfitId(betaOutfit.id);
        setActiveShirtSrc(betaOutfit.shirtSrc);
        setActivePantsSrc(betaOutfit.pantsSrc);
      }
    }
    if (activeOutfitId === DEFAULT_BETA_OUTFIT_ID || !ownsActiveOutfit) {
      setAccessories((prev) => {
        if (
          prev.wingStyle === 'none' &&
          prev.capeStyle === 'none' &&
          prev.headphoneStyle === 'none' &&
          prev.headpieceStyle === 'none' &&
          prev.auraStyle === 'none' &&
          prev.shoulderStyle === 'none'
        ) {
          return prev;
        }
        return {
          ...prev,
          wingStyle: 'none',
          capeStyle: 'none',
          headphoneStyle: 'none',
          headpieceStyle: 'none',
          auraStyle: 'none',
          shoulderStyle: 'none',
        };
      });
    }
    // Block any unowned emote playback for non-admins / guests
    if (
      EMOTE_CATALOG.some((e) => e.id === animation) &&
      !allowedEmotes.includes(animation)
    ) {
      setAnimation('idle');
    }
    if (equippedItem !== 'none') {
      setEquippedItem('none');
    }
    if (
      appMode === 'royale' ||
      appMode === 'topup' ||
      appMode === 'vikiki' ||
      appMode === 'spellbound'
    ) {
      if (isVikikiPathname() || isSpellboundPathname()) {
        window.history.replaceState({}, '', '/play');
      }
      setAppMode('lobby');
    }
  }, [
    economy.user,
    economy.isAdmin,
    economy.profile.ownedOutfits,
    economy.profile.ownedEmotes,
    isGuestActive,
    activeOutfitId,
    animation,
    equippedItem,
    appMode,
  ]);

  // Also kick guest/unauthenticated visitors out of /vikiki and /spellbound once auth resolves
  useEffect(() => {
    if (!economy.authReady) return;
    if (!economy.isAdmin && (appMode === 'vikiki' || appMode === 'spellbound')) {
      if (isVikikiPathname() || isSpellboundPathname()) {
        window.history.replaceState({}, '', '/play');
      }
      setAppMode('lobby');
    }
  }, [economy.authReady, economy.isAdmin, appMode]);

  // Apply Lobby perspective when dropping into Battle Arena
  useEffect(() => {
    if (appMode !== 'arena') return;
    const timer = window.setTimeout(() => {
      arenaCommandRef.current?.setPerspective(lobbyPerspective);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [appMode, lobbyPerspective]);

  // Sync procedural Web Audio beat synthesizer with emote playback state
  useEffect(() => {
    const canPlayBeat = beatEnabled && appMode !== 'arena';
    if (!beatEngineRef.current && canPlayBeat) {
      beatEngineRef.current = new ProceduralBeatEngine();
    }
    beatEngineRef.current?.update(canPlayBeat, isPlaying, animation, speed);
  }, [appMode, beatEnabled, isPlaying, animation, speed]);

  useEffect(() => {
    return () => {
      beatEngineRef.current?.dispose();
      beatEngineRef.current = null;
    };
  }, []);

  // Looping Petalfall background music in Lobby & Sakura City (medium-soft perceptual gain)
  useEffect(() => {
    const inBgmMode =
      appMode === 'lobby' ||
      appMode === 'character' ||
      appMode === 'profile' ||
      appMode === 'studio' ||
      appMode === 'about' ||
      appMode === 'arena';

    if (!inBgmMode) {
      if (petalfallBgmRef.current && !petalfallBgmRef.current.paused) {
        petalfallBgmRef.current.pause();
      }
      return;
    }

    if (!petalfallBgmRef.current) {
      const audio = new Audio(PETALFALL_BGM_URL);
      audio.loop = true;
      audio.preload = 'auto';
      petalfallBgmRef.current = audio;
    }

    const audio = petalfallBgmRef.current;
    const mutedByArena = appMode === 'arena' && arenaAudioMuted;
    const volPct = Math.max(
      0,
      Math.min(100, graphicsSettings.musicVolume ?? DEFAULT_MUSIC_VOLUME),
    );
    const shouldPlay = inBgmMode && !mutedByArena && volPct > 0;

    // Gentle perceptual volume curve so 35% default sounds pleasant & medium-soft, never loud
    audio.volume = Math.min(1, Math.pow(volPct / 100, 1.35) * 0.65);

    let unlockListener: (() => void) | null = null;
    const removeUnlockListeners = () => {
      if (!unlockListener) return;
      window.removeEventListener('pointerdown', unlockListener);
      window.removeEventListener('keydown', unlockListener);
      unlockListener = null;
    };

    if (shouldPlay) {
      if (audio.paused) {
        audio.play().catch(() => {
          // Autoplay blocked until first user interaction — resume cleanly on pointer/key event
          if (unlockListener) return;
          unlockListener = () => {
            removeUnlockListeners();
            const current = petalfallBgmRef.current;
            if (current && current.paused && current.volume > 0) {
              current.play().catch(() => {});
            }
          };
          window.addEventListener('pointerdown', unlockListener, { passive: true });
          window.addEventListener('keydown', unlockListener, { passive: true });
        });
      }
    } else if (!audio.paused) {
      audio.pause();
    }

    return () => {
      removeUnlockListeners();
    };
  }, [appMode, arenaAudioMuted, graphicsSettings.musicVolume]);

  useEffect(() => {
    return () => {
      if (petalfallBgmRef.current) {
        petalfallBgmRef.current.pause();
        petalfallBgmRef.current.src = '';
        petalfallBgmRef.current = null;
      }
    };
  }, []);

  // Studio keyboard shortcuts (only active in Vault mode so Arena controls stay pure)
  useEffect(() => {
    if (appMode !== 'studio') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key >= '1' && e.key <= '9' && economy.isAdmin) {
        const index = Number(e.key) - 1;
        const list =
          emoteCategory === 'all'
            ? EMOTE_CATALOG
            : EMOTE_CATALOG.filter((em) => em.category === emoteCategory);
        const targetEmote = list[index];
        if (targetEmote) {
          setAnimation(targetEmote.id);
          setIsPlaying(true);
        }
      } else if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'b' || e.key === 'B') {
        setShowBones((prev) => !prev);
      } else if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appMode, emoteCategory, economy.isAdmin]);

  const handleSelectJoint = useCallback((joint: JointId) => {
    setSelectedJoint(joint);
  }, []);

  const handleAnimationChange = useCallback(
    (nextAnim: AnimationName) => {
      if (
        !economy.isAdmin &&
        nextAnim !== 'idle' &&
        !economy.profile.ownedEmotes.includes(nextAnim)
      ) {
        return;
      }
      setAnimation(nextAnim);
      setIsPlaying(true);
      if (nextAnim === 'batSwing' && equippedItem !== 'bat' && equippedItem !== 'scissors') {
        setEquippedItem('bat');
      } else if (
        nextAnim === 'gunShoot' &&
        equippedItem !== 'pistol' &&
        equippedItem !== 'rifle' &&
        equippedItem !== 'surgeGun' &&
        equippedItem !== 'surgeBlaster'
      ) {
        setEquippedItem('surgeGun');
      } else if (nextAnim === 'eat' && equippedItem !== 'burger') {
        setEquippedItem('burger');
      } else if (
        (nextAnim === 'bikeRide' ||
          nextAnim === 'campfireSit' ||
          nextAnim === 'darkKingThrone' ||
          nextAnim === 'floatingMeditation' ||
          nextAnim === 'swordThrone' ||
          nextAnim === 'skyEmperor' ||
          nextAnim === 'royalKneel') &&
        equippedItem !== 'none'
      ) {
        setEquippedItem('none');
      }
    },
    [equippedItem, economy.isAdmin, economy.profile.ownedEmotes],
  );

  const handleTriggerItemAction = useCallback(
    (action: 'batSwing' | 'gunShoot' | 'eat') => {
      if (action === 'batSwing' && equippedItem !== 'bat' && equippedItem !== 'scissors') {
        setEquippedItem('scissors');
      } else if (
        action === 'gunShoot' &&
        equippedItem !== 'pistol' &&
        equippedItem !== 'rifle' &&
        equippedItem !== 'surgeGun' &&
        equippedItem !== 'surgeBlaster'
      ) {
        setEquippedItem('surgeGun');
      } else if (action === 'eat') {
        setEquippedItem('burger');
      }
      setAnimation(action);
      setIsPlaying(true);
    },
    [equippedItem],
  );

  const handleJointAngleChange = useCallback(
    (joint: JointId, axis: keyof JointEulerDeg, value: number) => {
      setAnimation('custom');
      setCustomPose((prev) => ({
        ...prev,
        [joint]: {
          ...prev[joint],
          [axis]: value,
        },
      }));
    },
    [],
  );

  const handleResetJoint = useCallback((joint: JointId) => {
    setCustomPose((prev) => ({
      ...prev,
      [joint]: { x: 0, y: 0, z: 0 },
    }));
  }, []);

  const handleResetAllPose = useCallback(() => {
    setCustomPose(createZeroPose());
    setAnimation('custom');
  }, []);

  const handleMirrorPose = useCallback(() => {
    setAnimation('custom');
    setCustomPose((prev) => {
      const next = { ...prev };
      const meta = JOINT_META_MAP[selectedJoint];
      if (meta.mirrorId) {
        const src = prev[selectedJoint];
        next[meta.mirrorId] = { x: src.x, y: -src.y, z: -src.z };
      } else {
        const pairs: Array<[JointId, JointId]> = [
          ['rightShoulder', 'leftShoulder'],
          ['rightElbow', 'leftElbow'],
          ['rightWrist', 'leftWrist'],
          ['rightHip', 'leftHip'],
          ['rightKnee', 'leftKnee'],
          ['rightAnkle', 'leftAnkle'],
          ['rightToe', 'leftToe'],
        ];
        for (const [r, l] of pairs) {
          next[l] = { x: prev[r].x, y: -prev[r].y, z: -prev[r].z };
        }
      }
      return next;
    });
  }, [selectedJoint]);

  const handleSelectOutfit = useCallback(
    (outfit: OutfitRecord) => {
      const canEquip =
        economy.isAdmin ||
        outfit.id === DEFAULT_BETA_OUTFIT_ID ||
        economy.profile.ownedOutfits.includes(outfit.id);
      if (!canEquip) {
        economy.showToast('This outfit is locked. Claim gifts from Mail to unlock outfits!');
        return;
      }
      setActiveOutfitId(outfit.id);
      setActiveShirtSrc(outfit.shirtSrc);
      setActivePantsSrc(outfit.pantsSrc);
      if (outfit.presetLook) {
        if (outfit.presetLook.bodyType) {
          setBodyType(outfit.presetLook.bodyType);
        }
        setSkinColor(outfit.presetLook.skinColor);
        setHairStyle(outfit.presetLook.hairStyle);
        setHairColor(outfit.presetLook.hairColor);
        setFaceExpression(outfit.presetLook.faceExpression);
        setAccessories((prev) => ({
          ...prev,
          headphoneStyle: outfit.presetLook?.headphones
            ? prev.headphoneStyle === 'none'
              ? 'studio'
              : prev.headphoneStyle
            : 'none',
          ...(outfit.presetLook?.accessories ?? {}),
        }));
      }
    },
    [economy],
  );

  const handleSelectBodyType = useCallback(
    (next: BodyType) => {
      setBodyType(next);
      if (!economy.isAdmin) {
        // Keep gifted outfit if owned, otherwise wear default Squid Game green tracksuit
        const ownsCurrent = economy.profile.ownedOutfits.includes(activeOutfitId);
        if (!ownsCurrent) {
          const betaOutfit = DEFAULT_OUTFITS.find((o) => o.id === DEFAULT_BETA_OUTFIT_ID);
          if (betaOutfit) {
            setActiveOutfitId(betaOutfit.id);
            setActiveShirtSrc(betaOutfit.shirtSrc);
            setActivePantsSrc(betaOutfit.pantsSrc);
          }
        }
        setHairStyle(next === 'girl' ? 'longWavy' : 'messyAnime');
        setFaceExpression(next === 'girl' ? 'girlSweet' : 'cool');
      } else {
        const currentOutfit = allOutfits.find((o) => o.id === activeOutfitId);
        // If currently wearing an opposite-gender built-in outfit, auto-equip a matching starter look
        if (
          !currentOutfit ||
          (currentOutfit.gender &&
            currentOutfit.gender !== 'unisex' &&
            currentOutfit.gender !== next)
        ) {
          const preferred =
            DEFAULT_OUTFITS.find(
              (o) =>
                o.gender === next &&
                (economy.isAdmin || economy.profile.ownedOutfits.includes(o.id)),
            ) ?? DEFAULT_OUTFITS.find((o) => o.gender === next);
          if (preferred) {
            handleSelectOutfit(preferred);
          }
        }
      }
      setCameraPreset('threeQuarter');
      setCameraRequestNonce((n) => n + 1);
      economy.showToast(
        next === 'girl'
          ? 'Switched to Girl sculpted body mesh'
          : 'Switched to Boy classic R15 body mesh',
      );
    },
    [activeOutfitId, allOutfits, economy, handleSelectOutfit],
  );

  const applyRoyalePrizeToRig = useCallback(
    (prize: RoyalePrize) => {
      if (!prize.itemId) return;
      if (prize.kind === 'outfit') {
        const found = DEFAULT_OUTFITS.find((o) => o.id === prize.itemId);
        if (found) {
          handleSelectOutfit(found);
          setAnimation('idle');
        }
      } else if (prize.kind === 'wing') {
        setAccessories((prev) => ({ ...prev, wingStyle: prize.itemId as WingStyle }));
      } else if (prize.kind === 'headpiece') {
        setAccessories((prev) => ({ ...prev, headpieceStyle: prize.itemId as HeadpieceStyle }));
      } else if (prize.kind === 'shoulder') {
        setAccessories((prev) => ({ ...prev, shoulderStyle: prize.itemId as ShoulderStyle }));
      } else if (prize.kind === 'aura') {
        setAccessories((prev) => ({ ...prev, auraStyle: prize.itemId as AuraStyle }));
      } else if (prize.kind === 'emote') {
        setAnimation(prize.itemId as EmoteName);
        setIsPlaying(true);
      }
    },
    [handleSelectOutfit],
  );

  const handleUploadShirt = useCallback((dataUrl: string) => {
    setActiveOutfitId('unsaved-custom');
    setActiveShirtSrc(dataUrl);
  }, []);

  const handleUploadPants = useCallback((dataUrl: string) => {
    setActiveOutfitId('unsaved-custom');
    setActivePantsSrc(dataUrl);
  }, []);

  const handleSaveCustomOutfit = useCallback(
    (name: string) => {
      const id = `custom-${Date.now()}`;
      const record: OutfitRecord = {
        id,
        name,
        category: 'Custom',
        shirtSrc: activeShirtSrc,
        pantsSrc: activePantsSrc,
        swatchPrimary: '#f59e0b',
        swatchSecondary: '#38bdf8',
        createdAt: Date.now(),
      };
      setCustomOutfits((prev) => [...prev, record]);
      setActiveOutfitId(id);
    },
    [activeShirtSrc, activePantsSrc],
  );

  const handleDeleteCustomOutfit = useCallback(
    (id: string) => {
      setCustomOutfits((prev) => prev.filter((o) => o.id !== id));
      if (activeOutfitId === id) {
        const fallback = DEFAULT_OUTFITS[0];
        setActiveOutfitId(fallback.id);
        setActiveShirtSrc(fallback.shirtSrc);
        setActivePantsSrc(fallback.pantsSrc);
      }
    },
    [activeOutfitId],
  );

  const handleNavigate = useCallback(
    (next: AppMode) => {
      if (
        isGuestActive &&
        next !== 'home' &&
        next !== 'lobby' &&
        next !== 'arena' &&
        next !== 'about'
      ) {
        const labelMap: Record<AppMode, string> = {
          home: 'Home',
          lobby: 'Lobby',
          arena: 'Sakura City',
          about: 'About',
          dead: '/DEAD 40-Kill TDM',
          mall: 'Sakura Grand Mall',
          spellbound: 'Spellbound — Voice Magic Arena',
          character: 'Character Customization',
          profile: 'Battle Profile',
          studio: 'Vault & Outfit Studio',
          royale: 'Luck Royale',
          topup: 'Store & Top-Up',
          vikiki: 'Vikiki Coast City',
        };
        openGuestSignInPrompt(labelMap[next] ?? 'this feature');
        return;
      }
      if (
        !economy.isAdmin &&
        (next === 'royale' ||
          next === 'topup' ||
          next === 'vikiki' ||
          next === 'spellbound')
      ) {
        economy.showToast(
          next === 'vikiki'
            ? 'Vikiki Coast City is Admin-only!'
            : next === 'spellbound'
              ? 'Spellbound is Admin-only!'
              : 'Coming Soon in Public Beta!',
        );
        return;
      }
      if (next === 'topup') {
        setTopUpInitialTab('topup');
      }
      if (next === 'lobby') {
        setCameraPreset('threeQuarter');
        setCameraRequestNonce((n) => n + 1);
        setShowBones(false);
      }
      if (next === 'studio') {
        setDockCollapsed(false);
      }
      if (next === 'dead') {
        if (!isDeadPathname()) {
          window.history.pushState({}, '', '/dead');
        }
      } else if (next === 'vikiki') {
        if (!isVikikiPathname()) {
          window.history.pushState({}, '', '/vikiki');
        }
      } else if (next === 'mall') {
        if (!isMallPathname()) {
          window.history.pushState({}, '', '/mall');
        }
      } else if (next === 'spellbound') {
        if (!isSpellboundPathname()) {
          window.history.pushState({}, '', '/spellbound');
        }
      } else if (next === 'home') {
        if (window.location.pathname !== '/') {
          window.history.pushState({}, '', '/');
        }
      } else if (
        isDeadPathname() ||
        isVikikiPathname() ||
        isMallPathname() ||
        isSpellboundPathname()
      ) {
        window.history.pushState({}, '', '/play');
      }
      setAppMode(next);
    },
    [economy, isGuestActive, openGuestSignInPrompt],
  );

  const handlePlayAsGuest = useCallback(() => {
    saveGuestSession(true, guestName, guestUid);
    setIsGuest(true);
    setGuestPromptFeature(null);
    const isMobileTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ||
        (navigator.maxTouchPoints ?? 0) > 0);
    if (isMobileTouch && !fullscreen.isFullscreen) {
      void fullscreen.enterFullscreen(true);
    }
    setArenaMounted(false);
    setArenaSceneReady(false);
    setAppMode('arena');
  }, [fullscreen, guestName, guestUid]);

  const handleCycleTimeOfDay = useCallback(() => {
    setTimeOfDayMode((prev) => {
      const next: TimeOfDayMode =
        prev === 'auto' ? 'day' : prev === 'day' ? 'night' : 'auto';
      saveTimeOfDayMode(next);
      const st = evaluateDayNightState(next);
      economy.showToast(
        next === 'auto'
          ? `🕒 Real-Time Sky ON (${st.phaseLabel})`
          : next === 'day'
            ? '☀️ Day View ON (Sakura Daytime)'
            : '🌙 Night View ON (Sakura Starlight)',
      );
      return next;
    });
  }, [economy]);

  const activeDayNightPreview = evaluateDayNightState(timeOfDayMode);
  const arenaTimeLabel =
    timeOfDayMode === 'auto'
      ? `Auto · ${activeDayNightPreview.phaseLabel}`
      : timeOfDayMode === 'day'
        ? 'Day'
        : 'Night';

  useEffect(() => {
    const titles: Record<AppMode, string> = {
      home: 'PETALFALL — Free 3D Browser Game, Cashier Mall & FPS',
      lobby: 'Play PETALFALL — 3D Multiplayer Lobby & Sakura Village',
      arena: 'PETALFALL Live Arena — Sakura Village & Hospital PVP',
      dead: 'PETALFALL /DEAD — Abandoned Hospital 40-Kill Horror TDM',
      vikiki: 'VIKIKI — 2 km × 2 km Interactive Shiozaki Coastal Open World',
      mall: 'Sakura Grand Mall (₹) — Indian Rupees Shopping & Cashier Job',
      spellbound: 'SPELLBOUND — The Voice of Magic (1v1 Voice-Controlled Magic Arena)',
      about: 'About PETALFALL — Free 3D Browser Multiplayer Battle Arena',
      character: 'PETALFALL Character Select — Boy & Girl R15 Customization',
      profile: 'PETALFALL Battle Profile — Stats & Game ID',
      studio: 'PETALFALL Vault & Outfit Studio',
      royale: 'PETALFALL Luck Royale',
      topup: 'PETALFALL Store',
    };
    document.title = titles[appMode] ?? titles.home;
  }, [appMode]);

  const activeOutfitName =
    allOutfits.find((o) => o.id === activeOutfitId)?.name ?? 'Player 456 Tracksuit';

  const isRightStageOffset =
    (appMode === 'studio' && !dockCollapsed) || appMode === 'royale' || appMode === 'character';

  const needsAuthGate =
    appMode !== 'home' &&
    appMode !== 'dead' &&
    appMode !== 'vikiki' &&
    appMode !== 'mall' &&
    appMode !== 'spellbound' &&
    economy.authReady &&
    !economy.user &&
    !isGuest;
  const needsNameSetup =
    appMode !== 'home' &&
    appMode !== 'dead' &&
    appMode !== 'vikiki' &&
    appMode !== 'mall' &&
    appMode !== 'spellbound' &&
    economy.authReady &&
    Boolean(economy.user) &&
    economy.userDocReady &&
    !economy.profile.nameLocked;

  const displayProfile = isGuestActive
    ? { ...economy.profile, displayName: guestName }
    : economy.profile;

  // Render the fast, crawlable, zero-login-wall SEO Game Portal Homepage at /
  if (appMode === 'home') {
    return (
      <HomePortalPage
        signedInName={economy.user ? economy.profile.displayName : null}
        onLaunchPlay={() => launchFromPortal('lobby')}
        onLaunchMall={() => launchFromPortal('mall')}
        onLaunchDead={() => launchFromPortal('dead')}
      />
    );
  }

  return (
    <main className="fixed inset-0 w-full h-[100dvh] overflow-hidden bg-[#0a0d18] select-none">
      {/* Full-Viewport 3D WebGL Canvas (strictly one WebGL context mounted at a time) */}
      {appMode === 'arena' ? (
        <>
          {arenaMounted && (
            <BattleArenaViewport
              bodyType={bodyType}
              skinColor={skinColor}
              hairStyle={hairStyle}
              hairColor={hairColor}
              faceExpression={faceExpression}
              accessories={accessories}
              shirtSrc={activeShirtSrc}
              pantsSrc={activePantsSrc}
              hairPhysics={hairPhysics && graphicsSettings.preset !== 'low'}
              audioMuted={arenaAudioMuted}
              isAdmin={economy.isAdmin}
              isGuest={isGuestActive}
              onGuestBlocked={openGuestSignInPrompt}
              graphics={graphicsSettings}
              remotePlayersRef={areaMp.remotePlayersRef}
              onSyncLocalPose={areaMp.publishLocalPose}
              onSendPvpHit={areaMp.sendPvpHit}
              incomingHitQueueRef={incomingPvpHitsRef}
              gtaEnabled={effectiveGtaEnabled}
              gtaSnapshotRef={gta.worldSnapshotRef}
              gtaIncomingDamageQueueRef={gta.incomingDamageQueueRef}
              gtaStolenVehicleQueueRef={gta.stolenVehicleQueueRef}
              onGtaSyncPosition={gta.syncPosition}
              onGtaStealVehicle={gta.stealVehicle}
              onGtaAttackNpc={gta.attackNpc}
              onGtaAttackPolice={gta.attackPolice}
              onGtaPlayerDied={gta.reportDeath}
              onGtaNearbyStealChange={setGtaNearbySteal}
              timeOfDayMode={timeOfDayMode}
              localPlayerUid={isGuestActive ? guestUid : (social.myPublicProfile?.uid ?? economy.user?.uid ?? 'local')}
              chatMessages={social.globalMessages}
              onHudUpdate={setArenaHud}
              commandRef={arenaCommandRef}
              onReady={handleArenaSceneReady}
            />
          )}
          <ArenaHud
            hud={arenaHud}
            commands={arenaCommandRef.current}
            audioMuted={arenaAudioMuted}
            onToggleAudioMuted={() => setArenaAudioMuted((m) => !m)}
            roomLabel={areaMp.roomLabel}
            playerCount={areaMp.playerCount}
            maxPlayers={areaMp.maxPlayers}
            isAdmin={economy.isAdmin}
            isGuest={isGuestActive}
            guestName={guestName}
            onGuestBlocked={openGuestSignInPrompt}
            onSignIn={() => openGuestSignInPrompt('Full Multiplayer Access')}
            onExitGuest={handleExitGuest}
            playerLevel={social.myPublicProfile?.level ?? (economy.isAdmin ? 65 : 1)}
            gtaEnabled={effectiveGtaEnabled}
            onSendChatMessage={(text) => {
              arenaCommandRef.current?.pushLocalChatBubble?.(text);
              void social.sendGlobalMessage(text);
            }}
            recentChatMessages={social.globalMessages}
          />
          {effectiveGtaEnabled && !arenaHud.isPhotoMode && (
            <GtaHudOverlay
              gtaEnabled={effectiveGtaEnabled}
              wanted={gta.myWanted}
              bagItems={gta.bagItems}
              bagTotalValue={gta.bagTotalValue}
              toasts={gta.toasts}
              nearbySteal={gtaNearbySteal}
              activeVehicle={arenaHud.activeVehicle ?? null}
              isDead={arenaHud.isDead}
              onStealVehicle={() => arenaCommandRef.current?.triggerGtaSteal?.()}
              onMountStolenVehicle={(veh) => arenaCommandRef.current?.mountGtaStolenVehicle?.(veh)}
              onDismountVehicle={() => arenaCommandRef.current?.selectVehicle?.(null)}
              onDropBagItem={gta.dropBagItem}
              onClearBag={gta.clearBag}
            />
          )}
          {!arenaHud.isDead && !arenaHud.isPhotoMode && (
            <MobileControls
              onJump={() => arenaCommandRef.current?.triggerJump()}
              onToggleCamera={() => arenaCommandRef.current?.togglePerspective()}
              onSelectAnimation={(anim) => arenaCommandRef.current?.triggerShowcaseEmote(anim)}
              onStopAnimation={() => arenaCommandRef.current?.triggerShowcaseEmote(null)}
              activeAnimation={arenaHud.showcaseEmote}
              cameraMode={arenaHud.perspective}
              inPvpZone={arenaHud.inPvpZone && !arenaHud.activeVehicle && !arenaHud.isAdminFlying}
              activeWeapon={arenaHud.weapon}
              ammo={arenaHud.ammo}
              maxAmmo={arenaHud.maxAmmo}
              isAiming={arenaHud.isAiming}
              isReloading={arenaHud.isReloading}
              abilityCooldown={arenaHud.abilityCooldown}
              onFireHoldChange={(active) => arenaCommandRef.current?.setFireHeld(active)}
              onToggleAim={() => arenaCommandRef.current?.toggleAim()}
              onReload={() => arenaCommandRef.current?.triggerReload()}
              onSlide={() => arenaCommandRef.current?.triggerSlide()}
              onSurgeAbility={() => arenaCommandRef.current?.triggerSurgeAbility()}
              onSelectWeapon={(w) => arenaCommandRef.current?.selectWeapon(w)}
              onOpenChat={() => {
                if (document.pointerLockElement) {
                  document.exitPointerLock?.();
                }
                handleOpenWorldChat();
              }}
              chatOpen={chatModalOpen}
              allowEmotes={economy.isAdmin || (!isGuestActive && economy.profile.ownedEmotes.length > 0)}
              ownedEmotes={economy.isAdmin ? undefined : economy.profile.ownedEmotes}
              minimalMode={true}
              showLayoutEditor={true}
              drivingActive={Boolean(arenaHud.activeVehicle) && !arenaHud.isRidingMetro}
              onOpenGraphicsSettings={() => setGraphicsModalOpen(true)}
            />
          )}
          <DrivingControlsOverlay
            visible={
              Boolean(arenaHud.activeVehicle) &&
              !arenaHud.isDead &&
              !arenaHud.isRidingMetro &&
              !arenaHud.isPhotoMode
            }
            isCarPhysics={
              arenaHud.activeVehicle === 'gtr' ||
              arenaHud.activeVehicle === 'mustang' ||
              arenaHud.activeVehicle === 'supercar'
            }
            gear={arenaHud.carGear}
            speedKmh={arenaHud.vehicleSpeedKmh ?? 0}
            bottomOffsetPx={92}
          />
        </>
      ) : appMode === 'dead' ? (
        <>
          {deadMounted && (
            <DeadTdmViewport
              key={deadMp.activeMatch?.matchId ?? (deadMp.isOfflineSolo ? 'offline-solo' : 'dead-match')}
              localUid={economy.user?.uid ?? 'local_player'}
              localTeam={deadMp.localTeam}
              isMultiplayerMatch={!deadMp.isOfflineSolo && Boolean(deadMp.activeMatch)}
              isMatchHost={deadMp.isMatchHost}
              blueRealCount={deadMp.blueRealCount}
              redRealCount={deadMp.redRealCount}
              sharedScoresRef={deadMp.sharedScoresRef}
              remotePlayersRef={deadMp.remotePlayersRef}
              registerIncomingHitHandler={deadMp.registerIncomingHitHandler}
              registerRemoteKillHandler={deadMp.registerRemoteKillHandler}
              onPublishLocalPose={deadMp.publishLocalPose}
              onSendPlayerHit={deadMp.sendPlayerHit}
              onReportMatchKill={deadMp.reportMatchKill}
              playerName={economy.profile.displayName || 'Phantom'}
              bodyType={bodyType}
              skinColor={skinColor}
              hairStyle={hairStyle}
              hairColor={hairColor}
              faceExpression={faceExpression}
              accessories={accessories}
              shirtSrc={activeShirtSrc}
              pantsSrc={activePantsSrc}
              hairPhysics={hairPhysics && graphicsSettings.preset !== 'low'}
              audioMuted={arenaAudioMuted}
              graphics={graphicsSettings}
              onHudUpdate={setDeadHud}
              commandRef={deadCommandRef}
              onReady={handleDeadSceneReady}
            />
          )}
          <DeadTdmHud
            hud={deadHud}
            commands={deadCommandRef.current}
            audioMuted={arenaAudioMuted}
            onToggleAudioMuted={() => setArenaAudioMuted((m) => !m)}
            onOpenSettings={() => {
              if (document.pointerLockElement) {
                document.exitPointerLock?.();
              }
              setGraphicsModalOpen(true);
            }}
            onExitToLobby={() => {
              void deadMp.leaveMatch();
              handleNavigate('lobby');
            }}
            onPlayAgain={() => {
              void deadMp.leaveMatch().then(() => {
                handleNavigate('lobby');
                setDeadMatchmakingOpen(true);
              });
            }}
          />
          {!deadHud.isDead && !deadHud.winner && (
            <MobileControls
              onJump={() => deadCommandRef.current?.triggerJump()}
              onToggleCamera={() => deadCommandRef.current?.togglePerspective()}
              onSelectAnimation={() => {}}
              onStopAnimation={() => {}}
              activeAnimation={null}
              cameraMode={deadHud.perspective}
              inPvpZone={true}
              activeWeapon={deadHud.weapon}
              ammo={deadHud.ammo}
              maxAmmo={deadHud.maxAmmo}
              isAiming={deadHud.isAiming}
              isReloading={deadHud.isReloading}
              abilityCooldown={deadHud.abilityCooldown}
              onFireHoldChange={(active) => deadCommandRef.current?.setFireHeld(active)}
              onToggleAim={() => deadCommandRef.current?.toggleAim()}
              onReload={() => deadCommandRef.current?.triggerReload()}
              onSlide={() => deadCommandRef.current?.triggerSlide()}
              onSurgeAbility={() => deadCommandRef.current?.triggerSurgeAbility()}
              onSelectWeapon={(w) => deadCommandRef.current?.selectWeapon(w)}
              weaponSlots={[
                { id: deadHud.primarySlotWeapon, label: ARENA_WEAPONS[deadHud.primarySlotWeapon].mobileBadge },
                { id: deadHud.secondarySlotWeapon, label: ARENA_WEAPONS[deadHud.secondarySlotWeapon].mobileBadge },
                { id: 'scissors', label: 'MEL' },
              ]}
              grenades={deadHud.grenades}
              onThrowGrenade={() => deadCommandRef.current?.throwGrenade()}
              chatOpen={false}
              allowEmotes={false}
              minimalMode={true}
              showLayoutEditor={true}
              onOpenGraphicsSettings={() => setGraphicsModalOpen(true)}
            />
          )}
        </>
      ) : appMode === 'vikiki' && economy.isAdmin ? (
        <>
          {vikikiMounted && (
            <VikikiViewport
              bodyType={bodyType}
              skinColor={skinColor}
              hairStyle={hairStyle}
              hairColor={hairColor}
              faceExpression={faceExpression}
              accessories={accessories}
              shirtSrc={activeShirtSrc}
              pantsSrc={activePantsSrc}
              hairPhysics={hairPhysics && graphicsSettings.preset !== 'low'}
              audioMuted={arenaAudioMuted}
              timePreset={vikikiTimePreset}
              graphics={graphicsSettings}
              onHudUpdate={setVikikiHud}
              commandRef={vikikiCommandRef}
              onReady={handleVikikiSceneReady}
            />
          )}
          <VikikiHud
            hud={vikikiHud}
            commands={vikikiCommandRef.current}
            timePreset={vikikiTimePreset}
            onCycleTimePreset={handleCycleVikikiTime}
            audioMuted={arenaAudioMuted}
            onToggleAudioMuted={() => setArenaAudioMuted((m) => !m)}
            isFullscreen={fullscreen.isFullscreen}
            onToggleFullscreen={() => void fullscreen.toggleFullscreen()}
            onOpenGraphics={() => setGraphicsModalOpen(true)}
            onExitToLobby={() => handleNavigate('lobby')}
          />
          <MobileControls
            onJump={() => vikikiCommandRef.current?.triggerJump()}
            onToggleCamera={() => vikikiCommandRef.current?.togglePerspective()}
            onSelectAnimation={() => {}}
            onStopAnimation={() => {}}
            activeAnimation={null}
            cameraMode={vikikiHud.perspective}
            inPvpZone={false}
            activeWeapon="surgeGun"
            ammo={0}
            maxAmmo={0}
            isAiming={false}
            isReloading={false}
            abilityCooldown={0}
            onFireHoldChange={(active) => vikikiCommandRef.current?.setBoostHeld(active)}
            onToggleAim={() => vikikiCommandRef.current?.triggerInteract()}
            onReload={() => vikikiCommandRef.current?.ringBikeBell()}
            onSlide={() => {}}
            onSurgeAbility={() => {}}
            onSelectWeapon={() => {}}
            chatOpen={false}
            allowEmotes={false}
            minimalMode={true}
            showLayoutEditor={false}
            drivingActive={Boolean(vikikiHud.activeVehicle) && !vikikiHud.isRidingTrain}
            onOpenGraphicsSettings={() => setGraphicsModalOpen(true)}
          />
          <DrivingControlsOverlay
            visible={Boolean(vikikiHud.activeVehicle) && !vikikiHud.isRidingTrain}
            isCarPhysics={
              vikikiHud.activeVehicle === 'gtr' ||
              vikikiHud.activeVehicle === 'mustang' ||
              vikikiHud.activeVehicle === 'supercar'
            }
            gear={vikikiHud.carGear}
            speedKmh={vikikiHud.speedKmh}
            bottomOffsetPx={116}
          />
        </>
      ) : appMode === 'mall' ? (
        <SakuraGrandMallExperience
          playerId={economy.user?.uid || social.myPublicProfile.gameId || 'guest_mall'}
          displayName={economy.profile.displayName || 'Sakura Shopper'}
          outfit={
            allOutfits.find((o) => o.id === activeOutfitId) || DEFAULT_OUTFITS[0]
          }
          bodyType={bodyType}
          skinColor={skinColor}
          hairStyle={hairStyle}
          hairColor={hairColor}
          face={faceExpression}
          shirtSrc={activeShirtSrc}
          pantsSrc={activePantsSrc}
          accessories={accessories}
          hairPhysics={hairPhysics && graphicsSettings.preset !== 'low'}
          graphics={graphicsSettings}
          onExitMall={() => handleNavigate('lobby')}
          onShowToast={economy.showToast}
          onGrantWalletRewards={(gold, tokens, shards, reason) => {
            void economy.grantMallRewards(gold, tokens, shards, reason);
          }}
        />
      ) : appMode === 'spellbound' && economy.isAdmin ? (
        <SpellboundExperience
          playerId={economy.user?.uid || social.myPublicProfile.gameId || ''}
          playerName={displayProfile.displayName || 'Arcane Duelist'}
          onExit={() => handleNavigate('lobby')}
        />
      ) : (
        <Viewport3D
          animation={animation}
          isPlaying={isPlaying}
          speed={speed}
          customPose={customPose}
          hairPhysics={hairPhysics}
          showBones={appMode === 'studio' && showBones}
          selectedJoint={selectedJoint}
          onSelectJoint={handleSelectJoint}
          bodyType={bodyType}
          skinColor={skinColor}
          hairStyle={hairStyle}
          hairColor={hairColor}
          faceExpression={faceExpression}
          accessories={accessories}
          shirtSrc={activeShirtSrc}
          pantsSrc={activePantsSrc}
          equippedItem={equippedItem}
          itemHand={itemHand}
          cameraPreset={cameraPreset}
          cameraRequestNonce={cameraRequestNonce}
          turntableSpin={turntableSpin || appMode === 'royale'}
          studioTheme={studioTheme}
          vaultOpen={isRightStageOffset}
          timeOfDayMode={timeOfDayMode}
          graphics={graphicsSettings}
          onTemplatesComposited={({ shirtPreviewUrl: s, pantsPreviewUrl: p }) => {
            setShirtPreviewUrl(s);
            setPantsPreviewUrl(p);
          }}
          onReady={handleLobbySceneReady}
        />
      )}

      {/* Persistent Battle Royale Top Bar (Lobby, Character, Vault, Luck Royale, Top-Up, Profile) */}
      {appMode !== 'arena' &&
      appMode !== 'dead' &&
      appMode !== 'vikiki' &&
      appMode !== 'mall' &&
      appMode !== 'spellbound' ? (
        !needsAuthGate && (
          <LobbyTopBar
          appMode={appMode}
          onNavigate={handleNavigate}
          user={economy.user}
          isGuest={isGuestActive}
          authBusy={economy.authBusy}
          isAdmin={economy.isAdmin}
          hasUnlimitedCurrency={economy.hasUnlimitedCurrency}
          profile={displayProfile}
          gameId={social.myPublicProfile.gameId}
          guildName={social.myPublicProfile.guildName}
          unreadMailCount={social.unreadMailCount}
          pendingRequestCount={social.pendingRequestCount}
          friendsDrawerOpen={friendsDrawerOpen}
          onOpenProfile={handleOpenOwnProfile}
          onToggleFriendsDrawer={() => {
            if (isGuestActive) {
              openGuestSignInPrompt('Friends & Squads');
              return;
            }
            setFriendsDrawerOpen((o) => !o);
          }}
          onOpenMail={handleOpenMailInbox}
          onOpenChat={handleOpenWorldChat}
          beatEnabled={beatEnabled}
          onToggleBeat={() => setBeatEnabled((b) => !b)}
          isFullscreen={fullscreen.isFullscreen}
          onToggleFullscreen={() => void fullscreen.toggleFullscreen()}
          onOpenGraphics={() => setGraphicsModalOpen(true)}
          timeOfDayMode={timeOfDayMode}
          onCycleTimeOfDay={handleCycleTimeOfDay}
          onSignIn={() => void economy.signInWithGoogle()}
          onSignOut={() => void economy.signOutUser()}
          onExitGuest={handleExitGuest}
          onOpenAdminPanel={() => {
            if (!economy.isAdmin) return;
            setAdminDashboardOpen(true);
          }}
        />
        )
      ) : appMode === 'arena' ? (
        /* Ultra-Compact Battle Arena Top Header */
        <header
          className="fixed z-20 flex items-center justify-between gap-1.5 pointer-events-none"
          style={{
            top: 'calc(6px + env(safe-area-inset-top, 0px))',
            left: 'calc(8px + env(safe-area-inset-left, 0px))',
            right: 'calc(8px + env(safe-area-inset-right, 0px))',
          }}
        >
          <div className="pointer-events-auto flex items-center gap-1.5">
            <GameButton
              variant="glass"
              onClick={() => handleNavigate('lobby')}
              aria-label="Back to Lobby"
              className={
                isTouch
                  ? 'w-7 h-7 rounded-full flex items-center justify-center'
                  : 'flex items-center gap-1.5 px-3 h-8 rounded-full text-xs font-display font-bold tracking-wider uppercase whitespace-nowrap'
              }
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {!isTouch && <span>Lobby</span>}
            </GameButton>

            <GameButton
              variant="glass"
              onClick={() => {
                if (isGuestActive) {
                  openGuestSignInPrompt('Sakura Grand Mall');
                  return;
                }
                handleNavigate('mall');
              }}
              title={
                isGuestActive
                  ? 'Sign in to enter Sakura Grand Mall'
                  : 'Enter Sakura Grand Mall (Indian Rupees ₹ Shopping + Cashier Job)'
              }
              className={`flex items-center gap-1 rounded-full font-bold whitespace-nowrap ${
                isGuestActive
                  ? 'border-amber-300/40 text-slate-200'
                  : 'border-pink-400/60 text-pink-100'
              } ${isTouch ? 'px-2 h-7 text-[10px]' : 'px-3 h-8 text-xs'}`}
            >
              {isGuestActive ? (
                <Lock className="w-3 h-3 text-amber-300 shrink-0" />
              ) : (
                <ShoppingBag className="w-3 h-3 text-amber-300 shrink-0" />
              )}
              <span>Grand Mall ₹</span>
            </GameButton>
          </div>

          <div className="pointer-events-auto flex items-center gap-1 shrink-0">
            <GameButton
              variant={arenaHud.inPvpZone ? 'glass' : isGuestActive ? 'glass' : 'danger'}
              onClick={() => {
                if (isGuestActive) {
                  openGuestSignInPrompt('Hospital PVP Arena');
                  return;
                }
                arenaCommandRef.current?.teleportToSpot(arenaHud.inPvpZone ? 'village' : 'hosp_gate');
              }}
              className={`flex items-center gap-1 rounded-full font-bold whitespace-nowrap ${
                isGuestActive ? 'border-amber-300/40 text-amber-100' : ''
              } ${isTouch ? 'px-2 h-7 text-[10px]' : 'px-3 h-8 text-xs'}`}
            >
              {arenaHud.inPvpZone ? (
                <>
                  <Shield className="w-3 h-3 text-emerald-300" />
                  <span>Safe</span>
                </>
              ) : isGuestActive ? (
                <>
                  <Lock className="w-3 h-3 text-amber-300" />
                  <span>PVP</span>
                </>
              ) : (
                <>
                  <Swords className="w-3 h-3" />
                  <span>PVP</span>
                </>
              )}
            </GameButton>

            <GameButton
              variant={arenaHud.perspective === 'fpp' ? 'active' : 'glass'}
              onClick={() => arenaCommandRef.current?.togglePerspective()}
              aria-label="Toggle FPP / TPP"
              className={`flex items-center gap-1 rounded-full font-bold whitespace-nowrap ${
                isTouch ? 'px-2 h-7 text-[10px]' : 'px-2.5 h-8 text-xs'
              }`}
            >
              {arenaHud.perspective === 'fpp' ? (
                <Crosshair className="w-3 h-3" />
              ) : (
                <Eye className="w-3 h-3" />
              )}
              <span>{arenaHud.perspective === 'fpp' ? 'FPP' : 'TPP'}</span>
            </GameButton>

            <GameButton
              variant={timeOfDayMode === 'day' ? 'active' : 'glass'}
              onClick={handleCycleTimeOfDay}
              aria-label={`Sky mode: ${arenaTimeLabel}`}
              title={`Sky: ${arenaTimeLabel} — Tap to switch Auto / Day / Night`}
              className={`flex items-center gap-1 rounded-full font-bold whitespace-nowrap ${
                isTouch ? 'px-2 h-7 text-[10px]' : 'px-2.5 h-8 text-xs'
              }`}
            >
              {activeDayNightPreview.isDay ? (
                <Sun className="w-3 h-3 text-amber-300 shrink-0" />
              ) : (
                <Moon className="w-3 h-3 text-sky-300 shrink-0" />
              )}
              <span>{isTouch ? (timeOfDayMode === 'auto' ? 'Auto' : timeOfDayMode === 'day' ? 'Day' : 'Night') : arenaTimeLabel}</span>
            </GameButton>

            <GameButton
              variant="glass"
              onClick={() => {
                if (document.pointerLockElement) {
                  document.exitPointerLock?.();
                }
                setGraphicsModalOpen(true);
              }}
              aria-label="Graphics & FPS Settings"
              title="Graphics & FPS Settings"
              className={`${isTouch ? 'w-7 h-7' : 'w-8 h-8'} rounded-full flex items-center justify-center shrink-0`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </GameButton>

            <GameButton
              variant={fullscreen.isFullscreen ? 'active' : 'glass'}
              onClick={() => {
                if (document.pointerLockElement) {
                  document.exitPointerLock?.();
                }
                void fullscreen.toggleFullscreen();
              }}
              aria-label={fullscreen.isFullscreen ? 'Exit Fullscreen' : 'Maximize Fullscreen'}
              title={fullscreen.isFullscreen ? 'Exit Fullscreen' : 'Maximize Fullscreen'}
              className={`flex items-center justify-center gap-1 rounded-full font-bold whitespace-nowrap ${
                isTouch ? 'w-7 h-7' : 'px-2.5 h-8 text-xs'
              }`}
            >
              {fullscreen.isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 shrink-0" />
              )}
              {!isTouch && <span>{fullscreen.isFullscreen ? 'Exit' : 'Max'}</span>}
            </GameButton>
          </div>
        </header>
      ) : null}

      {/* Global Toast Feedback Banner */}
      {economy.statusToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-[4px] bg-[#111524]/95 border border-amber-400/60 text-amber-100 text-xs font-semibold shadow-[0_8px_28px_rgba(0,0,0,0.65)] pointer-events-none">
          {economy.statusToast}
        </div>
      )}

      {/* Auth Error Inline Notice */}
      {economy.authError && appMode !== 'arena' && appMode !== 'dead' && appMode !== 'vikiki' && appMode !== 'mall' && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-[4px] bg-rose-950/95 border border-rose-400/50 text-rose-100 text-xs">
          Sign-in notice: {economy.authError}
        </div>
      )}

      {/* SCREEN 1: GAME LOBBY MENU */}
      {appMode === 'lobby' && !needsAuthGate && (
        <LobbyOverlay
          profile={displayProfile}
          social={social}
          isSignedIn={Boolean(economy.user)}
          isAdmin={economy.isAdmin}
          hasUnlimitedCurrency={economy.hasUnlimitedCurrency}
          bodyType={bodyType}
          activeOutfitName={activeOutfitName}
          activeAnimation={animation}
          friendsDrawerOpen={friendsDrawerOpen}
          onToggleFriendsDrawer={() => {
            if (isGuestActive) {
              openGuestSignInPrompt('Friends & Squads');
              return;
            }
            setFriendsDrawerOpen((o) => !o);
          }}
          onOpenWorldChat={handleOpenWorldChat}
          onOpenDirectChat={handleOpenDirectChat}
          onInspectProfile={handleInspectProfile}
          onOpenSendGift={handleOpenSendGift}
          onInviteToDeadSquad={(friendUid, friendName) => {
            if (isGuestActive) {
              openGuestSignInPrompt('/DEAD 40-Kill TDM');
              return;
            }
            void deadMp.inviteFriend(friendUid, friendName);
          }}
          deadSquadMemberUids={deadMp.squad?.memberUids}
          onSignIn={() => void economy.signInWithGoogle()}
          onToast={economy.showToast}
          onPlayLobbyEmote={(anim) => {
            if (
              !economy.isAdmin &&
              anim !== 'idle' &&
              !economy.profile.ownedEmotes.includes(anim)
            ) {
              return;
            }
            setAnimation(anim);
            setIsPlaying(true);
          }}
          onNavigate={handleNavigate}
          onOpenVaultTab={(tab) => {
            if (isGuestActive) {
              openGuestSignInPrompt('Vault & Outfit Studio');
              return;
            }
            if (!economy.isAdmin && tab === 'items') {
              economy.showToast('Weapons Armory is Coming Soon in Public Beta!');
              return;
            }
            setActiveTab(tab);
            setDockCollapsed(false);
            setAppMode('studio');
          }}
          onStartBattle={() => {
            const isMobileTouch =
              typeof window !== 'undefined' &&
              (window.matchMedia?.('(pointer: coarse)').matches ||
                (navigator.maxTouchPoints ?? 0) > 0);
            if (isMobileTouch && !fullscreen.isFullscreen) {
              void fullscreen.enterFullscreen(true);
            }
            setArenaMounted(false);
            setArenaSceneReady(false);
            setAppMode('arena');
          }}
          onStartDeadTdm={() => {
            if (isGuestActive) {
              openGuestSignInPrompt('/DEAD 40-Kill TDM');
              return;
            }
            const isMobileTouch =
              typeof window !== 'undefined' &&
              (window.matchMedia?.('(pointer: coarse)').matches ||
                (navigator.maxTouchPoints ?? 0) > 0);
            if (isMobileTouch && !fullscreen.isFullscreen) {
              void fullscreen.enterFullscreen(true);
            }
            setDeadMatchmakingOpen(true);
          }}
          onStartVikiki={() => {
            if (isGuestActive) {
              openGuestSignInPrompt('Vikiki Coast City');
              return;
            }
            if (!economy.isAdmin) {
              economy.showToast('Vikiki Coast City is Admin-only!');
              return;
            }
            setVikikiMounted(false);
            setVikikiSceneReady(false);
            handleNavigate('vikiki');
          }}
          onStartMall={() => {
            if (isGuestActive) {
              openGuestSignInPrompt('Sakura Grand Mall');
              return;
            }
            handleNavigate('mall');
          }}
          onStartSpellbound={() => {
            if (isGuestActive) {
              openGuestSignInPrompt('Spellbound — Voice Magic Arena');
              return;
            }
            if (!economy.isAdmin) {
              economy.showToast('Spellbound is Admin-only!');
              return;
            }
            handleNavigate('spellbound');
          }}
          lobbyPerspective={lobbyPerspective}
          onChangeLobbyPerspective={setLobbyPerspective}
        />
      )}

      {/* SCREEN 1A: CHARACTER SELECT (BOY / GIRL BODY MESH) */}
      {appMode === 'character' && (
        <CharacterSelectPanel
          bodyType={bodyType}
          onSelectBodyType={handleSelectBodyType}
          outfits={allOutfits}
          activeOutfitId={activeOutfitId}
          ownedOutfits={economy.profile.ownedOutfits}
          isAdmin={economy.isAdmin}
          onSelectOutfit={handleSelectOutfit}
          skinColor={skinColor}
          onSkinColorChange={setSkinColor}
          hairStyle={hairStyle}
          onHairStyleChange={setHairStyle}
          hairColor={hairColor}
          onHairColorChange={setHairColor}
          faceExpression={faceExpression}
          onFaceExpressionChange={setFaceExpression}
          onOpenVault={() => {
            setActiveTab('outfits');
            setDockCollapsed(false);
            setAppMode('studio');
          }}
          onOpenRoyale={() => handleNavigate('royale')}
          onConfirm={() => {
            economy.showToast(
              `Saved ${bodyType === 'girl' ? 'Girl' : 'Boy'} character!`,
            );
            handleNavigate('lobby');
          }}
        />
      )}

      {/* SCREEN 1B: BATTLE PROFILE SCREEN */}
      {appMode === 'profile' && (
        <ProfilePanel
          social={social}
          economyProfile={economy.profile}
          isAdmin={economy.isAdmin}
          spinLogs={economy.spinLogs}
          allOutfits={allOutfits}
          activeOutfitId={activeOutfitId}
          onPreviewOutfit={(outfit) => {
            if (!economy.isAdmin && !economy.profile.ownedOutfits.includes(outfit.id)) return;
            handleSelectOutfit(outfit);
            economy.showToast(`Equipped ${outfit.name}`);
          }}
          onOpenDirectChat={handleOpenDirectChat}
          onOpenSendGift={handleOpenSendGift}
          onToast={economy.showToast}
          onRestoreLegacyAccount={() => restoreLegacyAccountForCurrentUser(economy.isAdmin)}
        />
      )}

      {/* SCREEN 1C: ABOUT PETALFALL & GAME GUIDE */}
      {appMode === 'about' && (
        <AboutGamePanel
          onBackToLobby={() => handleNavigate('lobby')}
          onStartBattle={() => {
            setArenaMounted(false);
            setArenaSceneReady(false);
            setAppMode('arena');
          }}
        />
      )}

      {/* SOCIAL MODALS: GLOBAL + INDIVIDUAL DM CHAT (Works in Lobby & Arena!) & MAIL CENTER */}
      <LobbyChatModal
        open={chatModalOpen}
        initialTab={chatModalTab}
        initialTargetUid={chatTargetUid}
        social={social}
        isSignedIn={Boolean(economy.user)}
        onClose={() => setChatModalOpen(false)}
        onInspectProfile={handleInspectProfile}
        onOpenSendGift={handleOpenSendGift}
        onSignIn={() => void economy.signInWithGoogle()}
      />

      {appMode !== 'arena' && appMode !== 'dead' && (
        <LobbyMailModal
          open={mailModalOpen}
          initialTab={mailModalTab}
          initialTargetGameId={mailTargetGameId}
          social={social}
          isSignedIn={Boolean(economy.user)}
          isAdmin={economy.isAdmin}
          onClose={() => setMailModalOpen(false)}
          onSignIn={() => void economy.signInWithGoogle()}
          onOpenVault={(tab) => {
            setMailModalOpen(false);
            setActiveTab(tab ?? 'outfits');
            setDockCollapsed(false);
            setAppMode('studio');
          }}
        />
      )}

      {/* SCREEN 2: LUCK ROYALE */}
      {appMode === 'royale' && (
        <LuckRoyalePanel
          profile={economy.profile}
          isAdmin={economy.isAdmin}
          hasUnlimitedCurrency={economy.hasUnlimitedCurrency}
          onSpin={economy.spinRoyale}
          onPreviewPrize={applyRoyalePrizeToRig}
          onEquipPrize={(prize) => {
            applyRoyalePrizeToRig(prize);
            economy.showToast(`Equipped ${prize.label}!`);
          }}
          onOpenTopUp={() => {
            setTopUpInitialTab('topup');
            setAppMode('topup');
          }}
        />
      )}

      {/* SCREEN 3: TOP-UP & ADMIN TREASURY STORE */}
      {appMode === 'topup' && (
        <TopUpStorePanel
          key={topUpInitialTab}
          initialTab={topUpInitialTab}
          profile={economy.profile}
          orders={economy.orders}
          isAdmin={economy.isAdmin}
          hasUnlimitedCurrency={economy.hasUnlimitedCurrency}
          onPurchasePack={economy.purchaseTopUpPack}
          onPurchaseMembership={economy.purchaseMembership}
          onClaimDailyMembership={economy.claimDailyMembershipDiamonds}
          onClaimMilestone={economy.claimTopUpMilestone}
          onToggleAdminUnlimited={economy.toggleAdminUnlimited}
          onAdminGrantCurrency={economy.adminGrantCurrency}
          onAdminUnlockAll={economy.adminUnlockAllItems}
          onAdminResetInventory={economy.adminResetInventory}
          gtaEnabled={gta.gtaEnabled}
          gtaToggling={gta.toggling}
          gtaWsConnected={gta.wsConnected}
          gtaCounts={gta.counts}
          gtaToggleError={gta.toggleError}
          onToggleGtaMode={handleToggleGtaMode}
        />
      )}

      {/* SCREEN 4: VAULT / CHARACTER INVENTORY */}
      {appMode === 'studio' && (
        <>
          {/* Compact Right-Stage Camera & Spin Utility Strip (bottom-right so character head/hat stays 100% unobstructed) */}
          <div className="fixed bottom-2.5 right-2 sm:right-4 z-20 flex items-center gap-1 sm:gap-1.5">
            <nav
              aria-label="Camera presets"
              className="flex items-center gap-0.5 sm:gap-1 p-0.5 sm:p-1 rounded-[4px] border bg-[#0e121e]/92 border-white/12 text-slate-300"
            >
              {CAMERA_BUTTONS.map((cam) => {
                const active = cameraPreset === cam.id;
                const hideOnSmall = cam.id === 'side' || cam.id === 'legsClose';
                return (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => {
                      setCameraPreset(cam.id);
                      setCameraRequestNonce((n) => n + 1);
                    }}
                    className={`px-1.5 sm:px-2 py-1 rounded-[3px] text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      hideOnSmall ? 'hidden lg:inline-flex' : ''
                    } ${
                      active
                        ? 'bg-[#f5b700] text-slate-950'
                        : 'hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    {cam.label}
                  </button>
                );
              })}
            </nav>

            {economy.isAdmin && (
              <button
                type="button"
                onClick={() => setShowBones((b) => !b)}
                className={`hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-[4px] border text-[11px] font-semibold transition-colors cursor-pointer ${
                  showBones
                    ? 'bg-sky-500 text-slate-950 border-sky-400'
                    : 'bg-[#0e121e]/92 border-white/12 text-slate-200 hover:bg-[#1a2233]'
                }`}
              >
                <Bone className="w-3.5 h-3.5" />
                <span>Bones</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setTurntableSpin((s) => !s)}
              className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-[4px] border text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer ${
                turntableSpin
                  ? 'bg-[#f5b700] text-slate-950 border-amber-400'
                  : 'bg-[#0e121e]/92 border-white/12 text-slate-200 hover:bg-[#1a2233]'
              }`}
            >
              <RotateCw className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>Spin</span>
            </button>
          </div>

          <ControlDock
            collapsed={dockCollapsed}
            onToggleCollapsed={() => setDockCollapsed((c) => !c)}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            animation={animation}
            onAnimationChange={handleAnimationChange}
            isPlaying={isPlaying}
            onTogglePlaying={() => setIsPlaying((p) => !p)}
            speed={speed}
            onSpeedChange={setSpeed}
            hairPhysics={hairPhysics}
            onToggleHairPhysics={() => setHairPhysics((p) => !p)}
            emoteCategory={emoteCategory}
            onEmoteCategoryChange={setEmoteCategory}
            beatEnabled={beatEnabled}
            onToggleBeat={() => setBeatEnabled((b) => !b)}
            equippedItem={equippedItem}
            onEquipItem={setEquippedItem}
            itemHand={itemHand}
            onItemHandChange={setItemHand}
            onTriggerItemAction={handleTriggerItemAction}
            selectedJoint={selectedJoint}
            onSelectJoint={handleSelectJoint}
            customPose={customPose}
            onJointAngleChange={handleJointAngleChange}
            onResetJoint={handleResetJoint}
            onResetAllPose={handleResetAllPose}
            onMirrorPose={handleMirrorPose}
            showBones={showBones}
            onToggleBones={() => setShowBones((b) => !b)}
            outfits={allOutfits}
            activeOutfitId={activeOutfitId}
            onSelectOutfit={handleSelectOutfit}
            activeShirtSrc={activeShirtSrc}
            activePantsSrc={activePantsSrc}
            shirtPreviewUrl={shirtPreviewUrl}
            pantsPreviewUrl={pantsPreviewUrl}
            onUploadShirt={handleUploadShirt}
            onUploadPants={handleUploadPants}
            onClearShirt={() => {
              setActiveOutfitId('unsaved-custom');
              setActiveShirtSrc(null);
            }}
            onClearPants={() => {
              setActiveOutfitId('unsaved-custom');
              setActivePantsSrc(null);
            }}
            onSaveCustomOutfit={handleSaveCustomOutfit}
            onDeleteCustomOutfit={handleDeleteCustomOutfit}
            skinColor={skinColor}
            onSkinColorChange={setSkinColor}
            hairStyle={hairStyle}
            onHairStyleChange={setHairStyle}
            hairColor={hairColor}
            onHairColorChange={setHairColor}
            accessories={accessories}
            onUpdateAccessories={handleUpdateAccessories}
            faceExpression={faceExpression}
            onFaceExpressionChange={setFaceExpression}
            headphones={accessories.headphoneStyle !== 'none'}
            onToggleHeadphones={() =>
              setAccessories((prev) => ({
                ...prev,
                headphoneStyle: prev.headphoneStyle === 'none' ? 'studio' : 'none',
              }))
            }
            studioTheme={studioTheme}
            onStudioThemeChange={setStudioTheme}
            cameraPreset={cameraPreset}
            onSelectCameraPreset={(preset) => {
              setCameraPreset(preset);
              setCameraRequestNonce((n) => n + 1);
            }}
            turntableSpin={turntableSpin}
            onToggleTurntable={() => setTurntableSpin((s) => !s)}
            ownedOutfits={economy.profile.ownedOutfits}
            ownedEmotes={economy.profile.ownedEmotes}
            isAdmin={economy.isAdmin}
            onOpenRoyale={economy.isAdmin ? () => handleNavigate('royale') : undefined}
          />
        </>
      )}

      {/* Global Live Graphics, FPS & Custom HUD Settings Modal (works in Lobby, Arena & /dead TDM) */}
      <GraphicsSettingsModal
        open={graphicsModalOpen}
        settings={graphicsSettings}
        onChange={handleUpdateGraphics}
        onOpenCustomHud={
          appMode === 'arena' || appMode === 'dead'
            ? () => {
                setGraphicsModalOpen(false);
                window.dispatchEvent(new CustomEvent('openCustomHudEditor'));
              }
            : undefined
        }
        onClose={() => setGraphicsModalOpen(false)}
      />

      {/* Admin-Only Player Directory & GTA Mode Dashboard */}
      {economy.isAdmin && (
        <AdminDashboardModal
          open={adminDashboardOpen}
          onClose={() => setAdminDashboardOpen(false)}
          user={economy.user}
          isAdmin={economy.isAdmin}
          gtaEnabled={gta.gtaEnabled}
          gtaToggling={gta.toggling}
          onToggleGtaMode={handleToggleGtaMode}
          onOpenTreasury={() => {
            setTopUpInitialTab('admin');
            setAppMode('topup');
          }}
        />
      )}

      {/* /DEAD 15-Second Matchmaking & Same-Team Friend Squad Modal */}
      {appMode !== 'dead' && !needsAuthGate && (
        <DeadMatchmakingModal
          open={deadMatchmakingOpen}
          onClose={() => setDeadMatchmakingOpen(false)}
          deadMp={deadMp}
          social={social}
          localUid={economy.user?.uid ?? ''}
          localDisplayName={economy.profile.displayName || 'Player'}
          onOpenFriendsDrawer={() => {
            setDeadMatchmakingOpen(false);
            setFriendsDrawerOpen(true);
          }}
          onSignIn={() => void economy.signInWithGoogle()}
        />
      )}

      {/* Floating Incoming /DEAD Same-Team Squad Invite Banner */}
      {appMode !== 'dead' && !needsAuthGate && deadMp.incomingInvites.length > 0 && (
        <DeadSquadInviteBanner
          invites={deadMp.incomingInvites}
          onAccept={(invite) => {
            void deadMp.acceptInvite(invite);
            setDeadMatchmakingOpen(true);
          }}
          onDecline={(invite) => void deadMp.declineInvite(invite)}
        />
      )}

      {/* Verified Real Google/Gmail Sign-In Gate + Zero-Sign-Up Guest Visitor Option */}
      {needsAuthGate && (
        <AuthGateModal
          authBusy={economy.authBusy}
          authError={economy.authError}
          guestName={guestName}
          onShuffleGuestName={handleShuffleGuestName}
          onPlayAsGuest={handlePlayAsGuest}
          onSignInWithGoogle={() => void economy.signInWithGoogle()}
        />
      )}

      {/* Guest Mode Sign-In Prompt (shown when guests tap Chat, Cycles, PVP, Photo Mode, Mall, etc.) */}
      <GuestSignInPromptModal
        open={isGuestActive && Boolean(guestPromptFeature)}
        featureLabel={guestPromptFeature}
        guestName={guestName}
        authBusy={economy.authBusy}
        authError={economy.authError}
        onSignInWithGoogle={() => void economy.signInWithGoogle()}
        onClose={() => setGuestPromptFeature(null)}
      />

      {/* First-Time Permanent Player Name Setup Modal (Locked Forever After Confirmation) */}
      {needsNameSetup && economy.user && (
        <SetPermanentNameModal
          suggestedName={
            economy.user.displayName || economy.user.email?.split('@')[0] || 'Player456'
          }
          email={economy.user.email || ''}
          onConfirmName={async (chosenName) => {
            const ok = await economy.lockPermanentDisplayName(chosenName);
            if (ok) {
              await social.syncPermanentName(chosenName);
            }
            return ok;
          }}
          onRestoreLegacyAccount={async () => {
            const res = await restoreLegacyAccountForCurrentUser(economy.isAdmin);
            if (res.ok) {
              economy.showToast(res.message);
            }
            return res;
          }}
        />
      )}
      {/* Branded PETALFALL Splash & Loading Overlay (initial boot + arena /dead /vikiki entry) */}
      <GameLoadingScreen
        visible={
          (!bootTimedOut &&
            appMode !== 'dead' &&
            appMode !== 'vikiki' &&
            appMode !== 'mall' &&
            appMode !== 'spellbound' &&
            (!economy.authReady || (!lobbySceneReady && appMode !== 'arena'))) ||
          (appMode === 'arena' && !arenaSceneReady) ||
          (appMode === 'dead' && !deadSceneReady) ||
          (appMode === 'vikiki' && !vikikiSceneReady)
        }
        stageLabel={
          appMode === 'vikiki'
            ? vikikiMounted
              ? 'Loading Vikiki Coastal City (1.6 km × 1.6 km)…'
              : 'Entering /vikiki Coastal Open World…'
            : appMode === 'dead'
              ? deadMounted
                ? 'Loading Abandoned Horror Hospital…'
                : 'Entering /DEAD · 40-Kill TDM…'
              : appMode === 'arena'
                ? arenaMounted
                  ? 'Loading Sakura Village & Hospital…'
                  : 'Entering PETALFALL…'
                : economy.authReady
                  ? 'Preparing 3D lobby…'
                  : 'Loading PETALFALL…'
        }
        progress={
          appMode === 'vikiki'
            ? vikikiSceneReady
              ? 100
              : vikikiMounted
                ? 82
                : 36
            : appMode === 'dead'
              ? deadSceneReady
                ? 100
                : deadMounted
                  ? 78
                  : 35
              : appMode === 'arena'
                ? arenaSceneReady
                  ? 100
                  : arenaMounted
                    ? 76
                    : 34
                : bootTimedOut || (economy.authReady && lobbySceneReady)
                  ? 100
                  : economy.authReady
                    ? 74
                    : 38
        }
      />
    </main>
  );
}
