import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  AccessoriesState,
  BodyType,
  FaceExpression,
  HairStyle,
  OutfitRecord,
} from '../types/rig';
import { createZeroPose } from '../types/rig';
import type { CameraPerspective } from '../types/arena';
import { computeEffectivePixelRatio, type GraphicsSettings } from '../types/graphics';
import type {
  MallItem,
  MallRemotePlayer,
  MallServerWsMessage,
} from '../types/mall';
import { MALL_FLOOR_HEIGHT } from '../types/mall';
import { RobloxCharacterRig } from '../three/robloxRig';
import { evaluateAnimationFrame } from '../three/animations';
import { mobileInput, computeTouchSensitivityRad } from '../three/mobileInputBus';
import {
  drawMallMinimap,
  MALL_FAST_TRAVEL_SPOTS,
  SakuraGrandMallWorld,
  type MallInteractable,
} from '../three/mallWorld';

const AVATAR_SCALE = 0.38;

export interface MallHudSnapshot {
  floor: 0 | 1 | 2;
  zoneEn: string;
  zoneHi: string;
  perspective: CameraPerspective;
  nearbyInteractable: MallInteractable | null;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  onlineShoppers: number;
  toastMessage: string | null;
}

export interface MallCommandBridge {
  teleportToSpot: (spotId: string) => void;
  teleportToFloor: (floor: 0 | 1 | 2) => void;
  togglePerspective: () => void;
  triggerInteract: () => void;
  triggerJump: () => void;
  drawMinimap: (canvas: HTMLCanvasElement) => void;
}

interface MallViewportProps {
  catalog: MallItem[];
  playerId: string;
  displayName: string;
  outfit: OutfitRecord;
  bodyType: BodyType;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  face: FaceExpression;
  shirtSrc: string | null;
  pantsSrc: string | null;
  accessories: AccessoriesState;
  hairPhysics: boolean;
  graphics: GraphicsSettings;
  activeActivity: 'browsing' | 'shopping' | 'cashier' | 'learning';
  modalOpen: boolean;
  onHudUpdate: (snap: MallHudSnapshot) => void;
  onBridgeReady: (bridge: MallCommandBridge | null) => void;
  onInteract: (target: MallInteractable) => void;
}

export function MallViewport({
  catalog,
  playerId,
  displayName,
  outfit,
  bodyType,
  skinColor,
  hairStyle,
  hairColor,
  face,
  shirtSrc,
  pantsSrc,
  accessories,
  hairPhysics,
  graphics,
  activeActivity,
  modalOpen,
  onHudUpdate,
  onBridgeReady,
  onInteract,
}: MallViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({
    outfit,
    bodyType,
    skinColor,
    hairStyle,
    hairColor,
    face,
    shirtSrc,
    pantsSrc,
    accessories,
    hairPhysics,
    graphics,
    activeActivity,
    modalOpen,
    onHudUpdate,
    onInteract,
  });
  propsRef.current = {
    outfit,
    bodyType,
    skinColor,
    hairStyle,
    hairColor,
    face,
    shirtSrc,
    pantsSrc,
    accessories,
    hairPhysics,
    graphics,
    activeActivity,
    modalOpen,
    onHudUpdate,
    onInteract,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container || catalog.length === 0) return;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: graphics.preset !== 'low',
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(computeEffectivePixelRatio(graphics.resolutionScale, false));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8ec5fc);
    scene.fog = new THREE.Fog(0xd8e8f8, 105, 235);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.36;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(66, width / height, 0.12, 260);

    // Rich Warm Luxury Mall Lighting (balanced shadow contrast — never washed out!)
    const hemi = new THREE.HemisphereLight(0xfff6e5, 0x5c4b40, 1.05);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.25);
    sunLight.position.set(28, 56, 36);
    scene.add(sunLight);

    const rimFill = new THREE.DirectionalLight(0xdbeafe, 0.42);
    rimFill.position.set(-34, 24, -28);
    scene.add(rimFill);

    // Golden Atrium Chandelier Glow Lights illuminating the Giant Sakura Tree & 3 Floors
    const chandelierLight1 = new THREE.PointLight(0xffe8b5, 2.2, 85, 1.4);
    chandelierLight1.position.set(0, 22, -8);
    scene.add(chandelierLight1);

    const chandelierLight2 = new THREE.PointLight(0xffd6e8, 1.8, 80, 1.4);
    chandelierLight2.position.set(0, 20, 14);
    scene.add(chandelierLight2);

    // Build 132m × 104m 3-Story Sakura Grand Mega-Mall
    const world = new SakuraGrandMallWorld(catalog);
    scene.add(world.root);

    // Player Character Rig — properly scaled to AVATAR_SCALE = 0.38 (~1.8m human height!)
    const playerRig = new RobloxCharacterRig();
    playerRig.root.scale.setScalar(AVATAR_SCALE);
    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    void playerRig.applyAppearance(
      {
        bodyType: propsRef.current.bodyType,
        skinColor: propsRef.current.skinColor,
        hairStyle: propsRef.current.hairStyle,
        hairColor: propsRef.current.hairColor,
        faceExpression: propsRef.current.face,
        shirtSrc: propsRef.current.shirtSrc || propsRef.current.outfit.shirtSrc,
        pantsSrc: propsRef.current.pantsSrc || propsRef.current.outfit.pantsSrc,
      },
      maxAniso,
    );
    playerRig.setAccessories(propsRef.current.accessories);
    scene.add(playerRig.root);

    // Multiplayer Remote Shoppers Group (/ws/mall)
    const remoteGroup = new THREE.Group();
    scene.add(remoteGroup);
    const remoteMeshes = new Map<
      string,
      { group: THREE.Group; targetPos: THREE.Vector3; targetYaw: number }
    >();
    let remotePlayersList: MallRemotePlayer[] = [];

    const sharedRemoteBodyGeo = new THREE.CapsuleGeometry(0.28, 0.72, 6, 10);
    const sharedRemoteHeadGeo = new THREE.SphereGeometry(0.24, 10, 10);

    const syncRemoteMeshes = (players: MallRemotePlayer[]) => {
      remotePlayersList = players.filter((p) => p.playerId !== playerId);
      const activeIds = new Set(remotePlayersList.map((p) => p.playerId));

      for (const [id, entry] of remoteMeshes.entries()) {
        if (!activeIds.has(id)) {
          remoteGroup.remove(entry.group);
          remoteMeshes.delete(id);
        }
      }

      for (const p of remotePlayersList) {
        let entry = remoteMeshes.get(p.playerId);
        if (!entry) {
          const g = new THREE.Group();
          const hue = (p.playerId.charCodeAt(0) * 47 + p.playerId.length * 29) % 360;
          const bodyMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(`hsl(${hue}, 68%, 55%)`),
            roughness: 0.45,
          });
          const headMat = new THREE.MeshStandardMaterial({ color: 0xf5d0b5, roughness: 0.55 });
          const body = new THREE.Mesh(sharedRemoteBodyGeo, bodyMat);
          body.position.y = 0.84;
          const head = new THREE.Mesh(sharedRemoteHeadGeo, headMat);
          head.position.y = 1.52;
          g.add(body, head);
          g.position.set(p.x, p.y, p.z);
          remoteGroup.add(g);
          entry = {
            group: g,
            targetPos: new THREE.Vector3(p.x, p.y, p.z),
            targetYaw: p.yaw,
          };
          remoteMeshes.set(p.playerId, entry);
        } else {
          entry.targetPos.set(p.x, p.y, p.z);
          entry.targetYaw = p.yaw;
        }
      }
    };

    // Connect Multiplayer Presence WebSocket (/ws/mall)
    let ws: WebSocket | null = null;
    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws/mall`);
      ws.addEventListener('open', () => {
        ws?.send(
          JSON.stringify({
            type: 'mall:join',
            playerId,
            displayName,
            floor: 0,
            x: 0,
            y: 0,
            z: 44,
            yaw: Math.PI,
            outfitId: propsRef.current.outfit.id,
            bodyType: propsRef.current.bodyType,
          }),
        );
      });
      ws.addEventListener('message', (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as MallServerWsMessage;
          if (msg.type === 'mall:players' && Array.isArray(msg.players)) {
            syncRemoteMeshes(msg.players);
          }
        } catch {
          // ignore
        }
      });
    } catch {
      // Offline / ws blocked gracefully ignored
    }

    // Spawn inside the Grand Entrance Lobby looking directly into the soaring 3-Story Sakura Fountain Atrium!
    const playerPos = new THREE.Vector3(0, 0, 44);
    let currentFloor: 0 | 1 | 2 = 0;
    let velY = 0;
    let isGrounded = true;
    let yaw = Math.PI;
    let pitch = 0.1;
    let bodyYaw = Math.PI;
    let perspective: CameraPerspective = 'tpp';
    let animTime = 0;
    let nearby: MallInteractable | null = null;
    let toastMessage: string | null = null;
    let toastUntil = 0;

    const showLocalToast = (msg: string) => {
      toastMessage = msg;
      toastUntil = performance.now() + 2600;
    };

    const keys = new Set<string>();
    let isDraggingMouse = false;
    let lastMouseX = 0;
    let lastMouseY = 0;

    const handleTriggerInteract = () => {
      if (nearby) {
        propsRef.current.onInteract(nearby);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (propsRef.current.modalOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      keys.add(e.code);
      if (e.code === 'Space' && isGrounded) {
        velY = 8.4;
        isGrounded = false;
      } else if (e.code === 'KeyE') {
        handleTriggerInteract();
      } else if (e.code === 'KeyV') {
        perspective = perspective === 'tpp' ? 'fpp' : 'tpp';
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (propsRef.current.modalOpen) return;
      if (e.button === 0 || e.button === 2) {
        isDraggingMouse = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingMouse || propsRef.current.modalOpen) return;
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      yaw -= dx * 0.0046;
      pitch = THREE.MathUtils.clamp(pitch + dy * 0.0036, -0.5, 0.8);
    };

    const handleMouseUp = () => {
      isDraggingMouse = false;
    };

    const dom = renderer.domElement;
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    dom.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Expose command bridge to MallHud
    const bridge: MallCommandBridge = {
      teleportToSpot(spotId: string) {
        const spot = MALL_FAST_TRAVEL_SPOTS.find((s) => s.id === spotId);
        if (!spot) return;
        world.ensureFloorLoaded(spot.floor);
        currentFloor = spot.floor;
        playerPos.set(spot.x, spot.floor * MALL_FLOOR_HEIGHT, spot.z);
        yaw = spot.yaw;
        bodyYaw = spot.yaw;
        velY = 0;
        isGrounded = true;
        showLocalToast(`${spot.nameEn} · ${spot.nameHi}`);
      },
      teleportToFloor(floor: 0 | 1 | 2) {
        world.ensureFloorLoaded(floor);
        currentFloor = floor;
        playerPos.set(0, floor * MALL_FLOOR_HEIGHT, 29.5);
        yaw = Math.PI;
        bodyYaw = Math.PI;
        velY = 0;
        isGrounded = true;
        const label =
          floor === 0
            ? 'Ground Floor · भूतल'
            : floor === 1
              ? 'Floor 1 · पहली मंज़िल'
              : 'Floor 2 · दूसरी मंज़िल';
        showLocalToast(`Glass Lift Arrived: ${label}`);
      },
      togglePerspective() {
        perspective = perspective === 'tpp' ? 'fpp' : 'tpp';
      },
      triggerInteract() {
        handleTriggerInteract();
      },
      triggerJump() {
        if (isGrounded) {
          velY = 8.4;
          isGrounded = false;
        }
      },
      drawMinimap(canvas: HTMLCanvasElement) {
        drawMallMinimap(canvas, playerPos.x, playerPos.z, yaw, currentFloor, remotePlayersList);
      },
    };
    onBridgeReady(bridge);

    // Zero-GC scratch vectors
    const _zeroPose = createZeroPose();
    const _camFwd = new THREE.Vector3();
    const _camRight = new THREE.Vector3();
    const _moveWish = new THREE.Vector3();
    const _camTarget = new THREE.Vector3();
    const _camPos = new THREE.Vector3();
    const _smoothCamPos = new THREE.Vector3(0, 2.5, 49.5);

    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0;
    let hudTimer = 0;
    let wsSendTimer = 0;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      // Consume mobile touch camera drag
      if (!propsRef.current.modalOpen && (mobileInput.lookDeltaX !== 0 || mobileInput.lookDeltaY !== 0)) {
        const radPerPx = computeTouchSensitivityRad(propsRef.current.graphics.cameraSensitivity);
        yaw -= mobileInput.lookDeltaX * radPerPx;
        pitch = THREE.MathUtils.clamp(pitch + mobileInput.lookDeltaY * radPerPx * 0.78, -0.5, 0.8);
        mobileInput.lookDeltaX = 0;
        mobileInput.lookDeltaY = 0;
      }

      // Movement Input
      let inFwd = 0;
      let inRight = 0;
      if (!propsRef.current.modalOpen) {
        if (keys.has('KeyW') || keys.has('ArrowUp')) inFwd += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) inFwd -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) inRight += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) inRight -= 1;
        if (Math.abs(mobileInput.moveY) > 0.04 || Math.abs(mobileInput.moveX) > 0.04) {
          inFwd += mobileInput.moveY;
          inRight += mobileInput.moveX;
        }
      }

      const sprintHeld = keys.has('ShiftLeft') || keys.has('ShiftRight') || mobileInput.sprinting;
      const moveSpeed = sprintHeld ? 14.2 : 8.6;

      _camFwd.set(Math.sin(yaw), 0, Math.cos(yaw)).normalize();
      _camRight.set(-Math.cos(yaw), 0, Math.sin(yaw)).normalize();
      _moveWish.set(0, 0, 0).addScaledVector(_camFwd, inFwd).addScaledVector(_camRight, inRight);
      if (_moveWish.lengthSq() > 1) _moveWish.normalize();

      let speedMps = 0;
      if (_moveWish.lengthSq() > 0.01) {
        const wishYaw = Math.atan2(_moveWish.x, _moveWish.z);
        let diff = wishYaw - bodyYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        bodyYaw += diff * Math.min(1, 12 * dt);
        playerPos.x += _moveWish.x * moveSpeed * dt;
        playerPos.z += _moveWish.z * moveSpeed * dt;
        speedMps = moveSpeed * _moveWish.length();
      }

      // Gravity + Escalator Elevation + Collision
      velY -= 21 * dt;
      playerPos.y += velY * dt;
      const groundInfo = world.getGroundHeightAt(playerPos.x, playerPos.z, playerPos.y);
      currentFloor = groundInfo.floor;

      if (playerPos.y <= groundInfo.y || (groundInfo.onEscalator && Math.abs(playerPos.y - groundInfo.y) < 1.25)) {
        playerPos.y = groundInfo.y;
        velY = 0;
        isGrounded = true;
      } else {
        isGrounded = false;
      }

      world.resolveMovementCollision(playerPos, currentFloor, 0.5);

      // Update Character Rig Animation (scaled accurately at 0.38!)
      animTime += dt;
      playerRig.root.position.copy(playerPos);
      playerRig.root.rotation.set(0, bodyYaw, 0);
      const animName = !isGrounded ? 'jump' : speedMps > 10.5 ? 'run' : speedMps > 0.5 ? 'walk' : 'idle';
      const frame = evaluateAnimationFrame(animName, animTime, _zeroPose, 'right');
      playerRig.applyPose(frame.pose, frame.rootOffsetY, dt, propsRef.current.hairPhysics, false);
      playerRig.root.visible = perspective === 'tpp';

      // Smoothly interpolate Multiplayer Shoppers
      for (const entry of remoteMeshes.values()) {
        entry.group.position.lerp(entry.targetPos, Math.min(1, dt * 8));
        entry.group.rotation.y = entry.targetYaw;
      }

      // Camera Placement (TPP or FPP) with smooth chase & full-body framing
      if (perspective === 'fpp') {
        _camPos.set(playerPos.x, playerPos.y + 1.55, playerPos.z);
        _camTarget.set(
          playerPos.x + Math.sin(yaw) * Math.cos(pitch) * 8,
          playerPos.y + 1.55 - Math.sin(pitch) * 8,
          playerPos.z + Math.cos(yaw) * Math.cos(pitch) * 8,
        );
        camera.position.copy(_camPos);
      } else {
        const camDist = 5.4;
        _camTarget.set(playerPos.x, playerPos.y + 1.5, playerPos.z);
        _camPos.set(
          playerPos.x - Math.sin(yaw) * Math.cos(pitch) * camDist,
          playerPos.y + 2.0 + Math.sin(pitch) * camDist,
          playerPos.z - Math.cos(yaw) * Math.cos(pitch) * camDist,
        );
        // Clamp camera nicely below wing ceiling when under side galleries (free height in open Atrium!)
        const inOpenAtrium =
          Math.abs(playerPos.x) < 21 && playerPos.z > -17 && playerPos.z < 21;
        if (!inOpenAtrium && playerPos.z < 47.5) {
          const ceilingMax = (currentFloor + 1) * MALL_FLOOR_HEIGHT - 1.1;
          if (_camPos.y > ceilingMax) _camPos.y = ceilingMax;
        }
        // Keep camera inside outer walls
        _camPos.x = THREE.MathUtils.clamp(_camPos.x, -world.halfWidth + 1.5, world.halfWidth - 1.5);
        _camPos.z = THREE.MathUtils.clamp(_camPos.z, world.minZ + 1.5, world.maxZ - 1.2);
        if (_camPos.y < playerPos.y + 0.55) _camPos.y = playerPos.y + 0.55;

        const damp = 1 - Math.exp(-12 * dt);
        _smoothCamPos.lerp(_camPos, damp);
        camera.position.copy(_smoothCamPos);
      }
      camera.lookAt(_camTarget);

      // Update Mega-Mall World (Escalators, Glass Capsule Lifts, Fountain, Chandeliers, ₹ Tags)
      world.update(dt, elapsed, currentFloor, camera.position);
      nearby = world.getNearestInteractable(playerPos, currentFloor);

      // Broadcast player presence to /ws/mall every 150ms
      wsSendTimer += dt;
      if (wsSendTimer >= 0.15 && ws && ws.readyState === WebSocket.OPEN) {
        wsSendTimer = 0;
        ws.send(
          JSON.stringify({
            type: 'mall:pos',
            floor: currentFloor,
            x: Number(playerPos.x.toFixed(2)),
            y: Number(playerPos.y.toFixed(2)),
            z: Number(playerPos.z.toFixed(2)),
            yaw: Number(bodyYaw.toFixed(2)),
            activity: propsRef.current.activeActivity,
          }),
        );
      }

      // Push HUD Snapshot at ~10Hz
      hudTimer += dt;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        const zone = world.getZoneLabel(playerPos, currentFloor);
        if (toastMessage && now > toastUntil) toastMessage = null;
        propsRef.current.onHudUpdate({
          floor: currentFloor,
          zoneEn: zone.en,
          zoneHi: zone.hi,
          perspective,
          nearbyInteractable: nearby,
          playerX: playerPos.x,
          playerY: playerPos.y,
          playerZ: playerPos.z,
          playerYaw: yaw,
          onlineShoppers: remotePlayersList.length + 1,
          toastMessage,
        });
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      onBridgeReady(null);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      dom.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('resize', handleResize);
      if (ws && ws.readyState <= WebSocket.OPEN) ws.close();
      sharedRemoteBodyGeo.dispose();
      sharedRemoteHeadGeo.dispose();
      world.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [
    catalog,
    displayName,
    graphics.preset,
    graphics.resolutionScale,
    onBridgeReady,
    playerId,
    skinColor,
    hairStyle,
    hairColor,
    shirtSrc,
    pantsSrc,
    bodyType,
    face,
  ]);

  return <div ref={containerRef} className="fixed inset-0 w-full h-full touch-none select-none" />;
}
