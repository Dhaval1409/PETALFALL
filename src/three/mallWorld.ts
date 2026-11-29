import * as THREE from 'three';
import {
  MALL_DEPARTMENTS,
  MALL_FLOOR_HEIGHT,
  type MallDepartmentId,
  type MallItem,
  type MallRemotePlayer,
} from '../types/mall';
import {
  createMallSignTexture,
  createShelfPriceTagTexture,
  getMallTexture,
} from './mallTextures';

export type MallInteractKind =
  | 'item_shelf'
  | 'checkout'
  | 'cashier_job'
  | 'learning_kiosk'
  | 'lift'
  | 'directory'
  | 'atm_refill';

export interface MallInteractable {
  id: string;
  kind: MallInteractKind;
  floor: 0 | 1 | 2;
  x: number;
  y: number;
  z: number;
  radius: number;
  titleEn: string;
  titleHi: string;
  subtitle: string;
  item?: MallItem;
  department?: MallDepartmentId;
}

export interface MallFastTravelSpot {
  id: string;
  nameEn: string;
  nameHi: string;
  floor: 0 | 1 | 2;
  x: number;
  z: number;
  yaw: number;
  badge: string;
}

export const MALL_FAST_TRAVEL_SPOTS: MallFastTravelSpot[] = [
  { id: 'plaza', nameEn: 'Grand Entrance Boulevard', nameHi: 'मुख्य प्रवेश द्वार', floor: 0, x: 0, z: 62, yaw: Math.PI, badge: 'G' },
  { id: 'atrium', nameEn: 'Sakura Fountain Atrium', nameHi: 'सेंट्रल एट्रियम', floor: 0, x: 0, z: 34, yaw: Math.PI, badge: 'G' },
  { id: 'grocery', nameEn: 'Fresh Grocery Hypermarket', nameHi: 'किराना व सब्ज़ी', floor: 0, x: -24, z: -24, yaw: -Math.PI * 0.5, badge: 'G' },
  { id: 'pharmacy', nameEn: 'Sakura Pharmacy', nameHi: 'मेडिकल स्टोर', floor: 0, x: 24, z: -24, yaw: Math.PI * 0.5, badge: 'G' },
  { id: 'stationery', nameEn: 'Study & Stationery', nameHi: 'स्टेशनरी व किताबें', floor: 0, x: 24, z: 18, yaw: Math.PI * 0.5, badge: 'G' },
  { id: 'cashier', nameEn: 'Checkout & Cashier Job', nameHi: 'बिलिंग व कैशियर जॉब', floor: 0, x: -25, z: 18, yaw: -Math.PI * 0.5, badge: 'G' },
  { id: 'clothing', nameEn: 'Sakura Fashion Flagship', nameHi: 'कपड़े व फ़ैशन', floor: 1, x: -24, z: -14, yaw: -Math.PI * 0.5, badge: 'F1' },
  { id: 'electronics', nameEn: 'Electro Hub Megastore', nameHi: 'इलेक्ट्रॉनिक्स', floor: 1, x: 24, z: -24, yaw: Math.PI * 0.5, badge: 'F1' },
  { id: 'toys', nameEn: 'Toy Planet', nameHi: 'खिलौनों की दुनिया', floor: 1, x: 24, z: 18, yaw: Math.PI * 0.5, badge: 'F1' },
  { id: 'foodcourt', nameEn: 'Sky Food Court Terrace', nameHi: 'स्काई फ़ूड कोर्ट', floor: 2, x: 0, z: -20, yaw: Math.PI, badge: 'F2' },
  { id: 'academy', nameEn: 'Money Academy Lounge', nameHi: 'पैसे सीखो केंद्र', floor: 2, x: 0, z: 32, yaw: 0, badge: 'F2' },
];

interface MallCollisionRect {
  floor: 0 | 1 | 2;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// Central 3-story open atrium void bounds on Floors 1 & 2
const ATRIUM_MIN_X = -22;
const ATRIUM_MAX_X = 22;
const ATRIUM_MIN_Z = -18;
const ATRIUM_MAX_Z = 22;

// Interior front facade line (Outdoor Boulevard starts at Z > 48)
const FRONT_FACADE_Z = 48;

export class SakuraGrandMallWorld {
  public readonly root = new THREE.Group();
  public readonly interactables: MallInteractable[] = [];
  private readonly floorGroups: Record<0 | 1 | 2, THREE.Group> = {
    0: new THREE.Group(),
    1: new THREE.Group(),
    2: new THREE.Group(),
  };
  private readonly floorDetailBuilt: Record<0 | 1 | 2, boolean> = {
    0: false,
    1: false,
    2: false,
  };
  private readonly collisions: MallCollisionRect[] = [];
  private readonly catalog: MallItem[];
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private readonly ownedTexs: THREE.Texture[] = [];

  private escalatorTex: THREE.Texture | null = null;
  private fountainRings: THREE.Mesh[] = [];
  private elevatorCabins: Array<{ mesh: THREE.Group; phase: number }> = [];
  private chandeliers: THREE.Group[] = [];
  private floatingTags: THREE.Object3D[] = [];
  private npcCashierShoppers: THREE.Group[] = [];
  private activeFloor: 0 | 1 | 2 = 0;

  // Massive Mega-Mall dimensions: 132m wide × 104m interior + 34m Outdoor Entrance Boulevard
  public readonly halfWidth = 66;
  public readonly minZ = -56;
  public readonly maxZ = 82;

  constructor(catalog: MallItem[]) {
    this.catalog = catalog;
    this.root.add(this.floorGroups[0], this.floorGroups[1], this.floorGroups[2]);

    this.buildMegaShellAndOutdoorPlaza();
    this.buildGrandAtriumCenterpiece();
    this.buildTwinEscalatorsAndCapsuleLifts();

    // Load Ground & Floor 1 immediately so looking up from Ground Atrium shows bustling flagship stores!
    this.ensureFloorLoaded(0);
    this.ensureFloorLoaded(1);
    this.ensureFloorLoaded(2);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.ownedGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.ownedMats.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.ownedTexs.push(t);
    return t;
  }

  private buildMegaShellAndOutdoorPlaza(): void {
    const floorGroundTex = getMallTexture('mall_marble_floor_ground', 22, 18);
    const floorUpperTex = getMallTexture('mall_marble_floor_upper', 20, 16);
    const foodCourtTex = getMallTexture('mall_foodcourt_tile', 18, 14);
    const plazaTex = getMallTexture('mall_plaza_paving', 16, 8);
    const wallTex = getMallTexture('mall_wall_panel_cream', 18, 4);
    const skylightTex = getMallTexture('mall_skylight_glass', 10, 14);

    const groundMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: floorGroundTex, roughness: 0.28, metalness: 0.08 }),
    );
    const upperMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: floorUpperTex, roughness: 0.3, metalness: 0.08 }),
    );
    const foodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: foodCourtTex, roughness: 0.42, metalness: 0.05 }),
    );
    const plazaMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.72, metalness: 0.05 }),
    );
    const wallMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.55, metalness: 0.06 }),
    );
    const walnutMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4a2f21, roughness: 0.48, metalness: 0.08 }),
    );
    const bronzeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2c2520, roughness: 0.35, metalness: 0.72 }),
    );
    const goldMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd4a03a, roughness: 0.26, metalness: 0.82 }),
    );
    const sakuraGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0xdb2777,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      }),
    );
    const warmCoveMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.55,
        roughness: 0.2,
      }),
    );
    const glassRailMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.28,
        roughness: 0.12,
        metalness: 0.12,
      }),
    );
    const exteriorStoneMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc9b9a6, roughness: 0.58, metalness: 0.06 }),
    );

    // 1. Ground Floor Mega-Slab (132m × 104m: X -66..66, Z -56..48)
    const gSlab = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(132, 0.6, 104)), groundMat);
    gSlab.position.set(0, -0.3, -4);
    gSlab.receiveShadow = true;
    this.root.add(gSlab);

    // Luxury Central Promenade Carpet & Gold Inlay leading from Grand Entrance to Atrium
    const redCarpetMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.78 }),
    );
    const carpetStrip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(10.5, 0.04, 48)), redCarpetMat);
    carpetStrip.position.set(0, 0.02, 42);
    const carpetBorderL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.35, 0.05, 48)), goldMat);
    carpetBorderL.position.set(-5.35, 0.025, 42);
    const carpetBorderR = carpetBorderL.clone();
    carpetBorderR.position.x = 5.35;
    this.root.add(carpetStrip, carpetBorderL, carpetBorderR);

    // 2. Outdoor Grand Entrance Boulevard Plaza (144m × 38m: Z 48..86)
    const plazaSlab = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(144, 0.56, 38)), plazaMat);
    plazaSlab.position.set(0, -0.28, 67);
    plazaSlab.receiveShadow = true;
    this.root.add(plazaSlab);

    // Iconic Grand Mall Exterior Facade & Cantilevered Canopy at Z = 48
    const totalWallH = 31.5;
    // Left & Right monumental exterior wings flanking the 28m wide Grand Glass Entrance Portal
    const frontLeft = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(52, totalWallH, 1.4)), exteriorStoneMat);
    frontLeft.position.set(-40, totalWallH * 0.5, FRONT_FACADE_Z);
    const frontRight = frontLeft.clone();
    frontRight.position.x = 40;
    this.root.add(frontLeft, frontRight);

    // Gold vertical architectural fins along the exterior stone wings
    const finGeo = this.trackGeo(new THREE.BoxGeometry(0.45, totalWallH - 2, 0.9));
    const finXs = [-60, -52, -44, -36, -28, -20, 20, 28, 36, 44, 52, 60];
    const finInst = new THREE.InstancedMesh(finGeo, goldMat, finXs.length);
    const dummy = new THREE.Object3D();
    finXs.forEach((fx, i) => {
      dummy.position.set(fx, totalWallH * 0.5, FRONT_FACADE_Z + 0.85);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      finInst.setMatrixAt(i, dummy.matrix);
    });
    finInst.instanceMatrix.needsUpdate = true;
    this.root.add(finInst);

    // Panoramic Upper Curtain Glass Wall above the 28m wide open Grand Entrance Portal
    const portalGlass = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(28, 22, 0.45)), glassRailMat);
    portalGlass.position.set(0, 20.5, FRONT_FACADE_Z);
    this.root.add(portalGlass);
    for (const mx of [-14, -7, 0, 7, 14]) {
      const mullion = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.45, 22, 0.7)), bronzeMat);
      mullion.position.set(mx, 20.5, FRONT_FACADE_Z);
      this.root.add(mullion);
    }

    // Grand Entrance Cantilevered Canopy & Illuminated Roof Marquee
    const canopy = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(36, 1.1, 8.5)), bronzeMat);
    canopy.position.set(0, 9.6, FRONT_FACADE_Z + 3.8);
    const canopyTrim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(36.3, 0.25, 8.8)), goldMat);
    canopyTrim.position.set(0, 9.0, FRONT_FACADE_Z + 3.8);
    const canopyGlow = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(34, 0.16, 6.5)), warmCoveMat);
    canopyGlow.position.set(0, 8.95, FRONT_FACADE_Z + 3.8);
    this.root.add(canopy, canopyTrim, canopyGlow);

    // Grand Rooftop & Canopy Marquee Signs
    const marqueeTex = this.trackTex(
      createMallSignTexture(
        'SAKURA GRAND MALL ₹',
        'सकुरा ग्रैंड मॉल · शॉपिंग, फ़ूड कोर्ट व कैशियर जॉब',
        '#831843',
        '#fde047',
      ),
    );
    const marqueeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: marqueeTex,
        emissiveMap: marqueeTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.45,
        roughness: 0.25,
      }),
    );
    const canopySign = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(28, 3.4, 0.5)), marqueeMat);
    canopySign.position.set(0, 11.8, FRONT_FACADE_Z + 7.8);
    const roofCrown = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(44, 5.2, 0.8)), marqueeMat);
    roofCrown.position.set(0, 33.8, FRONT_FACADE_Z + 0.5);
    this.root.add(canopySign, roofCrown);

    // Outdoor Sakura Boulevard Trees & Lamp Posts (10 lush trees framing the plaza!)
    const trunkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.88 }));
    const blossomMat1 = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.65 }));
    const blossomMat2 = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.65 }));
    const outdoorTreeCoords: Array<[number, number]> = [
      [-18, 56], [-18, 68], [-32, 60], [-46, 66], [-32, 74],
      [18, 56], [18, 68], [32, 60], [46, 66], [32, 74],
    ];
    for (let i = 0; i < outdoorTreeCoords.length; i++) {
      const [tx, tz] = outdoorTreeCoords[i];
      const planter = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(2.1, 2.3, 0.65, 12)), exteriorStoneMat);
      planter.position.set(tx, 0.325, tz);
      const trunk = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.52, 4.6, 8)), trunkMat);
      trunk.position.set(tx, 2.6, tz);
      const crown = new THREE.Mesh(
        this.trackGeo(new THREE.IcosahedronGeometry(3.2, 1)),
        i % 2 === 0 ? blossomMat1 : blossomMat2,
      );
      crown.scale.set(1.2, 0.82, 1.2);
      crown.position.set(tx, 5.8, tz);
      this.root.add(planter, trunk, crown);
    }

    // 3. Upper Floors (Floor 1 @ Y=10.0m, Floor 2 @ Y=20.0m) wrapping the giant 44m×40m Central Atrium
    const buildUpperFloorDeck = (floor: 1 | 2, deckMat: THREE.Material) => {
      const yBase = floor * MALL_FLOOR_HEIGHT;
      const slabThick = 0.72;

      // North Gallery Slab: X -66..66, Z -56..-18 (132m × 38m)
      const slabNorth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(132, slabThick, 38)), deckMat);
      slabNorth.position.set(0, yBase - slabThick * 0.5, -37);
      slabNorth.receiveShadow = true;

      // South Gallery Slab: X -66..66, Z 22..48 (132m × 26m)
      const slabSouth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(132, slabThick, 26)), deckMat);
      slabSouth.position.set(0, yBase - slabThick * 0.5, 35);
      slabSouth.receiveShadow = true;

      // West Gallery Slab: X -66..-22, Z -18..22 (44m × 40m)
      const slabWest = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(44, slabThick, 40)), deckMat);
      slabWest.position.set(-44, yBase - slabThick * 0.5, 2);
      slabWest.receiveShadow = true;

      // East Gallery Slab: X 22..66, Z -18..22 (44m × 40m)
      const slabEast = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(44, slabThick, 40)), deckMat);
      slabEast.position.set(44, yBase - slabThick * 0.5, 2);
      slabEast.receiveShadow = true;

      this.root.add(slabNorth, slabSouth, slabWest, slabEast);

      // Rich Walnut & Gold Fascia Apron + Sakura Pink LED Under-Cove around Atrium Void Edge
      const apronH = 1.05;
      const apronY = yBase - apronH * 0.5;
      const addApronSegment = (w: number, d: number, cx: number, cz: number, isPink = true) => {
        const apron = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w, apronH, d)), walnutMat);
        apron.position.set(cx, apronY, cz);
        const brassBand = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08)), goldMat);
        brassBand.position.set(cx, yBase - 0.08, cz);
        const ledStrip = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(w + 0.06, 0.12, d + 0.06)),
          isPink ? sakuraGlowMat : warmCoveMat,
        );
        ledStrip.position.set(cx, yBase - apronH + 0.1, cz);
        this.root.add(apron, brassBand, ledStrip);
      };

      addApronSegment(44.4, 0.36, 0, ATRIUM_MIN_Z, true);
      addApronSegment(44.4, 0.36, 0, ATRIUM_MAX_Z, true);
      addApronSegment(0.36, 40.4, ATRIUM_MIN_X, 2, false);
      addApronSegment(0.36, 40.4, ATRIUM_MAX_X, 2, false);

      // Tempered Glass Balustrades with Openings ONLY where Escalators land!
      // Escalator landings:
      //  - Floor 1 North edge (Z = -18): open at West Escalators X: -21.2 .. -13.2
      //  - Floor 1 South edge (Z = +22): open at East Escalators X: +13.2 .. +21.2
      //  - Floor 2 North edge (Z = -18): open at East Escalators X: +13.2 .. +21.2
      const railH = 1.25;
      const addRailRun = (x1: number, z1: number, x2: number, z2: number) => {
        const len = Math.hypot(x2 - x1, z2 - z1);
        if (len < 0.5) return;
        const cx = (x1 + x2) * 0.5;
        const cz = (z1 + z2) * 0.5;
        const horizontal = Math.abs(x2 - x1) > Math.abs(z2 - z1);

        const glass = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(horizontal ? len : 0.12, railH, horizontal ? 0.12 : len)),
          glassRailMat,
        );
        glass.position.set(cx, yBase + railH * 0.5, cz);

        const cap = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(horizontal ? len : 0.18, 0.1, horizontal ? 0.18 : len)),
          goldMat,
        );
        cap.position.set(cx, yBase + railH + 0.04, cz);

        const base = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(horizontal ? len : 0.22, 0.16, horizontal ? 0.22 : len)),
          bronzeMat,
        );
        base.position.set(cx, yBase + 0.08, cz);

        this.root.add(glass, cap, base);
      };

      // West & East rails (full 40m runs)
      addRailRun(ATRIUM_MIN_X, ATRIUM_MIN_Z, ATRIUM_MIN_X, ATRIUM_MAX_Z);
      addRailRun(ATRIUM_MAX_X, ATRIUM_MIN_Z, ATRIUM_MAX_X, ATRIUM_MAX_Z);

      // North rail (Z = -18) with clean escalator gate openings
      if (floor === 1) {
        addRailRun(-13.2, ATRIUM_MIN_Z, ATRIUM_MAX_X, ATRIUM_MIN_Z);
      } else {
        addRailRun(ATRIUM_MIN_X, ATRIUM_MIN_Z, 13.2, ATRIUM_MIN_Z);
      }

      // South rail (Z = +22) with escalator entry opening on Floor 1 East
      if (floor === 1) {
        addRailRun(ATRIUM_MIN_X, ATRIUM_MAX_Z, 13.2, ATRIUM_MAX_Z);
      } else {
        addRailRun(ATRIUM_MIN_X, ATRIUM_MAX_Z, ATRIUM_MAX_X, ATRIUM_MAX_Z);
      }
    };

    buildUpperFloorDeck(1, upperMat);
    buildUpperFloorDeck(2, foodMat);

    // 4. Exterior Perimeter Walls (North, West, East) + Coffered Wing Ceilings + Curved Barrel-Vault Skylight Dome!
    const backWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(132, totalWallH, 1.2)), wallMat);
    backWall.position.set(0, totalWallH * 0.5, -56);
    const westWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.2, totalWallH, 104)), wallMat);
    westWall.position.set(-66, totalWallH * 0.5, -4);
    const eastWall = westWall.clone();
    eastWall.position.x = 66;
    this.root.add(backWall, westWall, eastWall);

    // Warm Architectural Wing Ceilings over West (X -66..-22) and East (X 22..66) Galleries
    const ceilingMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3b312a, roughness: 0.72, metalness: 0.08 }),
    );
    const westCeiling = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(44, 0.8, 104)), ceilingMat);
    westCeiling.position.set(-44, totalWallH, -4);
    const eastCeiling = westCeiling.clone();
    eastCeiling.position.x = 44;
    this.root.add(westCeiling, eastCeiling);

    // Recessed Warm Ceiling Light Panels under Wing Ceilings (instanced for speed!)
    const lightPanelGeo = this.trackGeo(new THREE.BoxGeometry(8, 0.14, 2.2));
    const lightPanelPositions: Array<[number, number, number]> = [];
    for (const fl of [0, 1, 2]) {
      const cy = (fl + 1) * MALL_FLOOR_HEIGHT - 0.55;
      for (const lx of [-44, -27, 27, 44]) {
        for (const lz of [-42, -22, 0, 22, 38]) {
          if (Math.abs(lx) < 23 && lz > -18 && lz < 22) continue;
          lightPanelPositions.push([lx, cy, lz]);
        }
      }
    }
    const lightInst = new THREE.InstancedMesh(lightPanelGeo, warmCoveMat, lightPanelPositions.length);
    lightPanelPositions.forEach(([lx, ly, lz], i) => {
      dummy.position.set(lx, ly, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      lightInst.setMatrixAt(i, dummy.matrix);
    });
    lightInst.instanceMatrix.needsUpdate = true;
    this.root.add(lightInst);

    // Curved Barrel-Vault Glass Skylight Dome spanning the 44m wide Central Hall (Z -56..48, rising up to Y = 40.5m!)
    const vaultRadius = 22.8;
    const vaultGeo = this.trackGeo(
      new THREE.CylinderGeometry(vaultRadius, vaultRadius, 104, 20, 1, true, 0, Math.PI),
    );
    const skylightMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: skylightTex, side: THREE.DoubleSide }),
    );
    const vaultMesh = new THREE.Mesh(vaultGeo, skylightMat);
    vaultMesh.rotation.z = Math.PI / 2;
    vaultMesh.rotation.x = Math.PI / 2;
    // Cylinder lies along Z axis with arch peaking upward (+Y)
    vaultMesh.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
    // Let's orient accurately with a simple curved arch group:
    vaultMesh.rotation.set(0, 0, 0);
    // Build clean arched skylight ribs + glass segments using exact parametric arc so orientation is 100% guaranteed!
    vaultGeo.dispose();

    const arcSegs = 8;
    const vaultHalfW = 22.5;
    const vaultBaseY = totalWallH - 0.3;
    const vaultRise = 8.8;

    for (let s = 0; s < arcSegs; s++) {
      const a0 = (s / arcSegs) * Math.PI;
      const a1 = ((s + 1) / arcSegs) * Math.PI;
      const x0 = -Math.cos(a0) * vaultHalfW;
      const y0 = vaultBaseY + Math.sin(a0) * vaultRise;
      const x1 = -Math.cos(a1) * vaultHalfW;
      const y1 = vaultBaseY + Math.sin(a1) * vaultRise;
      const segW = Math.hypot(x1 - x0, y1 - y0);
      const midX = (x0 + x1) * 0.5;
      const midY = (y0 + y1) * 0.5;
      const tilt = Math.atan2(y1 - y0, x1 - x0);

      const glassStrip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(segW + 0.15, 0.18, 104)), skylightMat);
      glassStrip.position.set(midX, midY, -4);
      glassStrip.rotation.z = tilt;
      this.root.add(glassStrip);

      // Longitudinal bronze purlin beam along the vault
      const purlin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.42, 104)), bronzeMat);
      purlin.position.set(x0, y0 - 0.15, -4);
      this.root.add(purlin);
    }

    // 9 Monumental Arched Steel Trusses across the Vault Ceiling
    for (const tz of [-48, -36, -24, -12, 0, 12, 24, 36, 46]) {
      for (let s = 0; s < arcSegs; s++) {
        const a0 = (s / arcSegs) * Math.PI;
        const a1 = ((s + 1) / arcSegs) * Math.PI;
        const x0 = -Math.cos(a0) * vaultHalfW;
        const y0 = vaultBaseY + Math.sin(a0) * vaultRise - 0.35;
        const x1 = -Math.cos(a1) * vaultHalfW;
        const y1 = vaultBaseY + Math.sin(a1) * vaultRise - 0.35;
        const segW = Math.hypot(x1 - x0, y1 - y0);
        const rib = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(segW + 0.12, 0.55, 0.48)), bronzeMat);
        rib.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, tz);
        rib.rotation.z = Math.atan2(y1 - y0, x1 - x0);
        this.root.add(rib);
      }
    }

    // 5. Monumental 3-Story Marble & Walnut Fluted Columns framing the Atrium (Instanced)
    const colGeo = this.trackGeo(new THREE.CylinderGeometry(0.82, 0.95, totalWallH, 14));
    const colMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd9cbb8, roughness: 0.34, metalness: 0.1 }));
    const colBaseGeo = this.trackGeo(new THREE.CylinderGeometry(1.15, 1.28, 1.4, 14));
    const colPositions: Array<[number, number]> = [
      [-23.2, -19.2], [23.2, -19.2],
      [-23.2, 2.0], [23.2, 2.0],
      [-23.2, 23.2], [23.2, 23.2],
      [-23.2, 38.0], [23.2, 38.0],
      [-48.0, -19.2], [48.0, -19.2],
      [-48.0, 23.2], [48.0, 23.2],
    ];
    const colInst = new THREE.InstancedMesh(colGeo, colMat, colPositions.length);
    const baseInst = new THREE.InstancedMesh(colBaseGeo, walnutMat, colPositions.length);
    colPositions.forEach(([cx, cz], idx) => {
      dummy.position.set(cx, totalWallH * 0.5, cz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      colInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(cx, 0.7, cz);
      dummy.updateMatrix();
      baseInst.setMatrixAt(idx, dummy.matrix);
    });
    colInst.instanceMatrix.needsUpdate = true;
    baseInst.instanceMatrix.needsUpdate = true;
    this.root.add(colInst, baseInst);
  }

  /**
   * Builds the breathtaking 3-Story Atrium Centerpiece:
   * - 14m tiered marble & gold water fountain at (0, 0, 2)
   * - Giant 15m blooming indoor Sakura Tree rising through Floors G -> F1 -> F2
   * - Curved marble & walnut lounge benches + indoor palm planters
   * - 2 Hanging Golden Ring Chandeliers + Huge Hanging Atrium LED Jumbotron
   */
  private buildGrandAtriumCenterpiece(): void {
    const marbleMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe6dac9, roughness: 0.25, metalness: 0.08 }));
    const goldMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd4a03a, roughness: 0.24, metalness: 0.85 }));
    const walnutMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x4a2f21, roughness: 0.48 }));
    const waterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x0284c7,
        emissiveIntensity: 0.42,
        roughness: 0.08,
        metalness: 0.2,
      }),
    );
    const sakuraLightMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf9a8d4,
        emissive: 0xec4899,
        emissiveIntensity: 0.22,
        roughness: 0.55,
      }),
    );
    const sakuraDeepMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0xdb2777,
        emissiveIntensity: 0.18,
        roughness: 0.6,
      }),
    );
    const barkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.88 }));

    const cx = 0;
    const cz = 2;

    // Outer 14m Fountain Basin & Brass Rim
    const outerBasin = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(6.8, 7.3, 0.9, 32)), marbleMat);
    outerBasin.position.set(cx, 0.45, cz);
    const outerRim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(6.85, 0.16, 10, 36)), goldMat);
    outerRim.rotation.x = Math.PI / 2;
    outerRim.position.set(cx, 0.92, cz);
    const outerWater = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(6.4, 6.4, 0.16, 32)), waterMat);
    outerWater.position.set(cx, 0.78, cz);

    // Inner Raised Tier Island holding the Giant Sakura Tree
    const innerIsland = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(3.4, 3.8, 1.5, 24)), marbleMat);
    innerIsland.position.set(cx, 0.95, cz);
    const innerGold = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(3.45, 0.12, 8, 28)), goldMat);
    innerGold.rotation.x = Math.PI / 2;
    innerGold.position.set(cx, 1.72, cz);
    this.root.add(outerBasin, outerRim, outerWater, innerIsland, innerGold);

    // Animated Floating Glowing Fountain Rings
    for (let r = 0; r < 2; r++) {
      const ring = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(4.6 + r * 1.15, 0.08, 8, 32)),
        this.trackMat(
          new THREE.MeshStandardMaterial({
            color: r === 0 ? 0xf472b6 : 0x38bdf8,
            emissive: r === 0 ? 0xdb2777 : 0x0284c7,
            emissiveIntensity: 0.7,
          }),
        ),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(cx, 1.4 + r * 0.6, cz);
      this.root.add(ring);
      this.fountainRings.push(ring);
    }

    // Colossal 16.5m Sculpted Indoor Blooming Sakura Tree (Visible from ALL 3 Floors!)
    const mainTrunk = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.85, 1.35, 9.2, 12)), barkMat);
    mainTrunk.position.set(cx, 6.0, cz);
    this.root.add(mainTrunk);

    const branchDefs: Array<[number, number, number, number, number, number, number]> = [
      // [dx, y, dz, tiltX, tiltZ, radius, canopyScale]
      [-3.4, 11.4, -2.2, -0.35, 0.45, 0.42, 4.4],
      [3.6, 11.8, -1.8, -0.25, -0.48, 0.42, 4.6],
      [-2.8, 12.2, 3.0, 0.42, 0.38, 0.38, 4.2],
      [3.1, 11.5, 2.8, 0.38, -0.42, 0.38, 4.3],
      [0.0, 14.2, 0.0, 0.0, 0.0, 0.48, 5.4],
      [-4.8, 13.6, 0.6, 0.1, 0.6, 0.32, 3.6],
      [4.9, 13.8, -0.4, -0.1, -0.58, 0.32, 3.7],
    ];
    branchDefs.forEach(([dx, by, dz, tx, tz, rad, cScale], idx) => {
      const limb = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(rad * 0.65, rad, 5.2, 8)), barkMat);
      limb.position.set(cx + dx * 0.55, by - 1.8, cz + dz * 0.55);
      limb.rotation.set(tx, 0, tz);
      const canopy = new THREE.Mesh(
        this.trackGeo(new THREE.IcosahedronGeometry(cScale, 1)),
        idx % 2 === 0 ? sakuraLightMat : sakuraDeepMat,
      );
      canopy.scale.set(1.25, 0.68, 1.25);
      canopy.position.set(cx + dx, by + 1.0, cz + dz);
      this.root.add(limb, canopy);
    });

    // Collision box for Central Fountain Plaza
    this.collisions.push({
      floor: 0,
      minX: cx - 7.4,
      maxX: cx + 7.4,
      minZ: cz - 7.4,
      maxZ: cz + 7.4,
    });

    // 4 Luxury Curved Marble & Walnut Atrium Seating Benches + Planters around the Fountain
    const benchAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    for (const ang of benchAngles) {
      const bx = cx + Math.cos(ang) * 10.6;
      const bz = cz + Math.sin(ang) * 10.6;
      const bench = new THREE.Group();
      bench.position.set(bx, 0, bz);
      bench.rotation.y = -ang + Math.PI / 2;
      const seat = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.2, 0.48, 1.1)), walnutMat);
      seat.position.y = 0.45;
      const plinth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.8, 0.35, 0.9)), marbleMat);
      plinth.position.y = 0.18;
      bench.add(seat, plinth);
      this.root.add(bench);
    }

    // 2 Soaring Multi-Ring Gold & Crystal Chandeliers hanging from the Barrel-Vault Skylight
    const crystalGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: 0xfde68a,
        emissiveIntensity: 0.9,
        roughness: 0.15,
      }),
    );
    const cableMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8 }));
    for (const chZ of [-8, 13]) {
      const chGroup = new THREE.Group();
      chGroup.position.set(0, 27.5, chZ);

      // Suspension cable up to skylight apex (Y = 39.5)
      const cable = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 12.2, 6)), cableMat);
      cable.position.y = 6.1;
      chGroup.add(cable);

      const radii = [4.6, 3.1, 1.7];
      radii.forEach((rad, ri) => {
        const ring = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(rad, 0.14, 10, 32)), goldMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -ri * 1.5;
        const glowRing = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(rad - 0.14, 0.08, 8, 28)), crystalGlowMat);
        glowRing.rotation.x = Math.PI / 2;
        glowRing.position.y = -ri * 1.5 - 0.08;
        chGroup.add(ring, glowRing);
      });

      this.root.add(chGroup);
      this.chandeliers.push(chGroup);
    }

    // Huge Hanging Double-Sided Mall Atrium LED Jumbotron (Y = 26.8, Z = -17)
    const jumboTex = this.trackTex(
      createMallSignTexture(
        'SAKURA GRAND MALL · ₹ MEGA FESTIVAL',
        '3 FLOORS · 7 FLAGSHIP STORES · CASHIER JOB & MONEY ACADEMY',
        '#1e1b4b',
        '#fde047',
      ),
    );
    const jumboMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: jumboTex,
        emissiveMap: jumboTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.55,
        roughness: 0.22,
      }),
    );
    const jumboFrame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(20.6, 4.6, 0.8)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.3 })),
    );
    jumboFrame.position.set(0, 26.6, -17.2);
    const jumboFront = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(19.8, 3.9)), jumboMat);
    jumboFront.position.set(0, 26.6, -16.78);
    const jumboBack = jumboFront.clone();
    jumboBack.rotation.y = Math.PI;
    jumboBack.position.z = -17.62;
    this.root.add(jumboFrame, jumboFront, jumboBack);
  }

  /**
   * Builds flush, properly grounded Twin Steel-Truss Escalators (ZERO floating planks!)
   * and Twin Animated Panoramic Glass Capsule Elevators at the South Atrium Tower.
   */
  private buildTwinEscalatorsAndCapsuleLifts(): void {
    this.escalatorTex = getMallTexture('mall_escalator_steps', 1, 14);
    const stepMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: this.escalatorTex, roughness: 0.42, metalness: 0.58 }),
    );
    const trussMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.65 }),
    );
    const goldMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd4a03a, roughness: 0.25, metalness: 0.85 }),
    );
    const sideGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.35, roughness: 0.1 }),
    );
    const handrailMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42 }));
    const landingPlateMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.7 }),
    );

    const buildEscalatorPair = (
      centerX: number,
      yStart: number,
      yEnd: number,
      zStart: number,
      zEnd: number,
      labelEn: string,
    ) => {
      const dz = zEnd - zStart;
      const dy = yEnd - yStart;
      const len = Math.hypot(dz, dy);
      const angle = Math.atan2(dy, Math.abs(dz));

      // Two side-by-side escalator lanes (twin pair = 7.0m total width!)
      for (const offset of [-1.7, 1.7]) {
        const lx = centerX + offset;
        const grp = new THREE.Group();
        grp.position.set(lx, (yStart + yEnd) * 0.5, (zStart + zEnd) * 0.5);
        grp.rotation.x = dz < 0 ? angle : -angle;

        // Solid steel box-truss belly underneath so it looks rock-solid from every angle!
        const truss = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.9, 1.15, len + 0.6)), trussMat);
        truss.position.y = -0.62;
        grp.add(truss);

        // Moving ribbed escalator steps
        const tread = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.5, 0.22, len)), stepMat);
        tread.position.y = 0.02;
        grp.add(tread);

        // Brushed gold skirt trim + glass balustrades + black rubber moving handrails
        for (const sx of [-1.35, 1.35]) {
          const skirt = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 0.45, len)), goldMat);
          skirt.position.set(sx, 0.15, 0);
          const glass = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.09, 1.05, len)), sideGlassMat);
          glass.position.set(sx, 0.78, 0);
          const rail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 0.15, len)), handrailMat);
          rail.position.set(sx, 1.34, 0);
          grp.add(skirt, glass, rail);
        }

        this.root.add(grp);
      }

      // Grounded Bottom & Top Metal Comb Landing Plates flush with floor decks!
      const bottomLanding = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.2, 0.12, 2.6)), landingPlateMat);
      bottomLanding.position.set(centerX, yStart + 0.04, zStart + 1.1);
      const topLanding = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.2, 0.12, 2.6)), landingPlateMat);
      topLanding.position.set(centerX, yEnd + 0.04, zEnd - 1.1);
      this.root.add(bottomLanding, topLanding);

      // Overhead directional glowing escalator sign at bottom entry
      const escSignTex = this.trackTex(createMallSignTexture(labelEn, 'एस्केलेटर · ESCALATOR', '#0f172a', '#fde047'));
      const escSign = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(6.8, 1.15, 0.25)),
        this.trackMat(new THREE.MeshStandardMaterial({ map: escSignTex, emissiveMap: escSignTex, emissive: 0xffffff, emissiveIntensity: 0.35 })),
      );
      escSign.position.set(centerX, yStart + 4.0, zStart + 1.2);
      this.root.add(escSign);
    };

    // Bank 1 (West Atrium, centerX = -17.2): Ground (Z = +16, Y = 0) -> Floor 1 North Deck (Z = -18, Y = 10)
    buildEscalatorPair(-17.2, 0, MALL_FLOOR_HEIGHT, 16.0, ATRIUM_MIN_Z, 'TO FLOOR 1 · पहली मंज़िल ▲');

    // Bank 2 (East Atrium, centerX = +17.2): Floor 1 South Deck (Z = +22, Y = 10) -> Floor 2 North Deck (Z = -18, Y = 20)
    buildEscalatorPair(17.2, MALL_FLOOR_HEIGHT, MALL_FLOOR_HEIGHT * 2, ATRIUM_MAX_Z, ATRIUM_MIN_Z, 'TO FLOOR 2 · फ़ूड कोर्ट ▲');

    // Twin Animated Panoramic Glass Capsule Elevators at South Atrium Tower (X = -3.8 & +3.8, Z = +24.2)
    const shaftGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.24, roughness: 0.08 }),
    );
    const cabinGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.6,
        roughness: 0.2,
      }),
    );

    const towerH = 31.2;
    for (const [idx, lx] of [-3.6, 3.6].entries()) {
      // Glass lift shaft enclosure
      const shaft = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.2, towerH, 3.8)), shaftGlassMat);
      shaft.position.set(lx, towerH * 0.5, 24.4);
      this.root.add(shaft);

      // 4 Golden Art-Deco vertical corner columns
      for (const cx of [-2.1, 2.1]) {
        for (const cz of [22.5, 26.3]) {
          const post = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, towerH + 0.2, 0.28)), goldMat);
          post.position.set(lx + cx, towerH * 0.5, cz);
          this.root.add(post);
        }
      }

      // Animated Glowing Panoramic Elevator Cabin
      const cabin = new THREE.Group();
      const cabBody = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1.75, 1.75, 3.2, 16)), shaftGlassMat);
      const cabTop = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1.85, 1.85, 0.35, 16)), goldMat);
      cabTop.position.y = 1.75;
      const cabBot = cabTop.clone();
      cabBot.position.y = -1.75;
      const cabLight = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1.4, 1.4, 0.2, 16)), cabinGlowMat);
      cabLight.position.y = 1.45;
      cabin.add(cabBody, cabTop, cabBot, cabLight);
      cabin.position.set(lx, 2.0 + idx * 10, 24.4);
      this.root.add(cabin);
      this.elevatorCabins.push({ mesh: cabin, phase: idx * Math.PI });

      // Collision around lift tower on all 3 floors
      for (const fl of [0, 1, 2] as const) {
        this.collisions.push({
          floor: fl,
          minX: lx - 2.3,
          maxX: lx + 2.3,
          minZ: 22.2,
          maxZ: 26.5,
        });
      }
    }

    const liftSignTex = this.trackTex(
      createMallSignTexture('PANORAMIC GLASS LIFTS · लिफ्ट', 'GROUND · FLOOR 1 · FLOOR 2', '#92400e', '#fef08a'),
    );
    const liftSignMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: liftSignTex,
        emissiveMap: liftSignTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.35,
      }),
    );

    for (const floor of [0, 1, 2] as const) {
      const y = floor * MALL_FLOOR_HEIGHT;
      const sign = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(11.4, 1.4, 0.35)), liftSignMat);
      sign.position.set(0, y + 4.4, 26.5);
      this.root.add(sign);

      this.interactables.push({
        id: `lift_f${floor}`,
        kind: 'lift',
        floor,
        x: 0,
        y,
        z: 28.4,
        radius: 4.2,
        titleEn: 'Panoramic Glass Lift',
        titleHi: 'मॉल लिफ्ट (मंज़िल बदलें)',
        subtitle: 'Instant travel between Ground, Floor 1 & Floor 2',
      });
    }
  }

  public ensureFloorLoaded(floor: 0 | 1 | 2): void {
    if (this.floorDetailBuilt[floor]) return;
    this.floorDetailBuilt[floor] = true;

    const grp = this.floorGroups[floor];
    const yBase = floor * MALL_FLOOR_HEIGHT;

    const deptsOnFloor = MALL_DEPARTMENTS.filter((d) => d.floor === floor);
    for (const dept of deptsOnFloor) {
      this.buildFlagshipStore(grp, dept, yBase);
    }

    if (floor === 0) {
      this.buildGroundHypermarketCheckoutAndKiosks(grp);
    } else if (floor === 2) {
      this.buildSkyFoodCourtAndMoneyAcademy(grp, yBase);
    }
  }

  /**
   * Builds a REAL architectural luxury flagship store for each department:
   * - Recessed polished accent floor + brass threshold
   * - Partition walls, glass display shopfront windows, bronze columns, wide open entry portal
   * - Backlit colored bulkhead fascia + large bilingual Hindi+English glowing sign
   * - Multi-tier wooden/metal gondola shelves, colorful product stacks & floating ₹ price tags
   */
  private buildFlagshipStore(
    parent: THREE.Group,
    dept: (typeof MALL_DEPARTMENTS)[number],
    yBase: number,
  ): void {
    const storeH = 8.4;
    const halfW = dept.width * 0.5;
    const halfD = dept.depth * 0.5;

    const wallPanelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe7dfd5, roughness: 0.55, metalness: 0.04 }),
    );
    const accentBandMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: dept.signColor,
        emissive: dept.signColor,
        emissiveIntensity: 0.18,
        roughness: 0.35,
      }),
    );
    const bronzeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2c2520, roughness: 0.34, metalness: 0.72 }),
    );
    const goldMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd4a03a, roughness: 0.25, metalness: 0.82 }),
    );
    const shopGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.22, roughness: 0.08 }),
    );

    // 1. Store Interior Floor Inlay + Brass Border
    const floorInlayMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: dept.signColor,
        roughness: 0.65,
        transparent: true,
        opacity: 0.18,
      }),
    );
    const floorInlay = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(dept.width, dept.depth)), floorInlayMat);
    floorInlay.rotation.x = -Math.PI / 2;
    floorInlay.position.set(dept.x, yBase + 0.04, dept.z);
    parent.add(floorInlay);

    // 2. Store Architectural Shell & Storefront Portal facing the Main Concourse
    const isFoodCourt = dept.id === 'foodcourt';
    const facesEast = !isFoodCourt && dept.x < 0; // West wing stores face +X (East toward atrium)
    const facesWest = !isFoodCourt && dept.x > 0; // East wing stores face -X (West toward atrium)

    if (!isFoodCourt) {
      const frontX = facesEast ? dept.x + halfW : dept.x - halfW;
      const backX = facesEast ? dept.x - halfW : dept.x + halfW;

      // Side partition walls (North & South walls of shop)
      const sideWallN = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(dept.width, storeH, 0.45)), wallPanelMat);
      sideWallN.position.set(dept.x, yBase + storeH * 0.5, dept.z - halfD);
      const sideWallS = sideWallN.clone();
      sideWallS.position.z = dept.z + halfD;
      // Back interior feature wall
      const backWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.45, storeH, dept.depth)), wallPanelMat);
      backWall.position.set(backX, yBase + storeH * 0.5, dept.z);
      parent.add(sideWallN, sideWallS, backWall);

      // Storefront Overhead Bulkhead Fascia (leaves generous 5.2m tall open walk-in height!)
      const fascia = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.9, 3.2, dept.depth)), accentBandMat);
      fascia.position.set(frontX, yBase + 6.8, dept.z);
      const fasciaTrim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.05, 0.18, dept.depth + 0.2)), goldMat);
      fasciaTrim.position.set(frontX, yBase + 5.2, dept.z);
      parent.add(fascia, fasciaTrim);

      // Glass Display Showcase Windows flanking the wide 14m open Storefront Entrance
      const wingGlassLen = Math.max(4, (dept.depth - 14) * 0.5);
      for (const side of [-1, 1]) {
        const gz = dept.z + side * (7 + wingGlassLen * 0.5);
        const glassWin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 5.1, wingGlassLen)), shopGlassMat);
        glassWin.position.set(frontX, yBase + 2.55, gz);
        const pillar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.75, storeH, 0.75)), bronzeMat);
        pillar.position.set(frontX, yBase + storeH * 0.5, dept.z + side * 7.0);
        const cornerPillar = pillar.clone();
        cornerPillar.position.z = dept.z + side * (halfD - 0.35);
        parent.add(glassWin, pillar, cornerPillar);
      }

      // Large Glowing Bilingual Flagship Signboard mounted on Storefront Bulkhead
      const signTex = this.trackTex(
        createMallSignTexture(dept.nameEn, dept.nameHi, dept.colorHex, '#ffffff'),
      );
      const signMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: signTex,
          emissiveMap: signTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.42,
          roughness: 0.25,
        }),
      );
      const signMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(14.5, 2.6, 0.35)), signMat);
      signMesh.position.set(frontX + (facesEast ? 0.55 : -0.55), yBase + 6.8, dept.z);
      signMesh.rotation.y = facesEast ? Math.PI / 2 : -Math.PI / 2;
      parent.add(signMesh);
    } else {
      // Sky Food Court Panoramic Glowing Arch Header facing South over the Atrium!
      const headerBeam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(dept.width, 3.0, 1.1)), accentBandMat);
      headerBeam.position.set(dept.x, yBase + 6.8, dept.z + halfD);
      const signTex = this.trackTex(
        createMallSignTexture(dept.nameEn, dept.nameHi, dept.colorHex, '#fef08a'),
      );
      const signMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: signTex,
          emissiveMap: signTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.48,
        }),
      );
      const signMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(22, 2.8, 0.35)), signMat);
      signMesh.position.set(dept.x, yBase + 6.8, dept.z + halfD + 0.65);
      parent.add(headerBeam, signMesh);
    }

    // 3. Instanced Luxury Gondola Shelves & Colorful Merch Displays for all Items in Department
    const deptItems = this.catalog.filter((i) => i.department === dept.id);
    if (deptItems.length === 0) return;

    const shelfBodyGeo = this.trackGeo(new THREE.BoxGeometry(3.4, 2.1, 1.35));
    const shelfWoodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.48, metalness: 0.08 }),
    );
    const shelfTopGeo = this.trackGeo(new THREE.BoxGeometry(3.55, 0.14, 1.48));
    const shelfTopMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf1e7da, roughness: 0.25, metalness: 0.08 }),
    );
    const shelfInst = new THREE.InstancedMesh(shelfBodyGeo, shelfWoodMat, deptItems.length);
    const topInst = new THREE.InstancedMesh(shelfTopGeo, shelfTopMat, deptItems.length);
    const dummy = new THREE.Object3D();

    const cols = isFoodCourt ? Math.min(6, deptItems.length) : 2;
    const spacingX = isFoodCourt ? 11.0 : 10.5;
    const spacingZ = isFoodCourt ? 8.0 : 8.2;
    const rows = Math.ceil(deptItems.length / cols);

    deptItems.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const sx = dept.x + (col - (cols - 1) * 0.5) * spacingX;
      const sz = dept.z + (row - (rows - 1) * 0.5) * spacingZ;

      dummy.position.set(sx, yBase + 1.05, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      shelfInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(sx, yBase + 2.16, sz);
      dummy.updateMatrix();
      topInst.setMatrixAt(idx, dummy.matrix);

      // Rich colorful 3D product cluster on top of display counter
      const prodMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: item.colorHex, roughness: 0.34, metalness: 0.15 }),
      );
      const p1 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.72, 0.75)), prodMat);
      p1.position.set(sx - 0.85, yBase + 2.58, sz);
      const p2 = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.34, 0.38, 0.82, 10)), prodMat);
      p2.position.set(sx, yBase + 2.62, sz);
      const p3 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.82, 0.58, 0.68)), prodMat);
      p3.position.set(sx + 0.85, yBase + 2.5, sz);
      parent.add(p1, p2, p3);

      // Crisp Readable ₹ Price Tag Billboard right above shelf
      const tagTex = this.trackTex(
        createShelfPriceTagTexture(item.emoji, item.nameEn, item.price, dept.colorHex),
      );
      const tagMat = this.trackMat(
        new THREE.MeshBasicMaterial({ map: tagTex, side: THREE.DoubleSide }),
      );
      const tagMesh = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(2.65, 1.32)), tagMat);
      tagMesh.position.set(sx, yBase + 3.65, sz);
      parent.add(tagMesh);
      this.floatingTags.push(tagMesh);

      this.interactables.push({
        id: `shelf_${item.id}`,
        kind: 'item_shelf',
        floor: dept.floor,
        x: sx,
        y: yBase,
        z: sz + 1.8,
        radius: 3.4,
        titleEn: `${item.emoji} ${item.nameEn}`,
        titleHi: item.nameHi,
        subtitle: `₹${item.price} · ${item.unitLabel} (Pick / Trolley)`,
        item,
        department: dept.id,
      });
    });

    shelfInst.instanceMatrix.needsUpdate = true;
    topInst.instanceMatrix.needsUpdate = true;
    parent.add(shelfInst, topInst);
  }

  private buildGroundHypermarketCheckoutAndKiosks(parent: THREE.Group): void {
    // 1. Grand 5-Lane Hypermarket Checkout & Cashier Job Hall (West-South Wing: X = -44, Z = +18)
    const counterMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe2d8cc, roughness: 0.32 }));
    const graniteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.25 }));
    const tealGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x14b8a6, emissive: 0x0f766e, emissiveIntensity: 0.48 }),
    );
    const goldMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd4a03a, roughness: 0.25, metalness: 0.8 }));

    // Checkout Zone Overhead Grand Fascia Arch
    const signTex = this.trackTex(
      createMallSignTexture('CHECKOUT & CASHIER JOB', 'बिलिंग काउंटर · कैशियर की नौकरी (₹)', '#0f766e', '#fde047'),
    );
    const signMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(18.0, 2.8, 0.4)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.42 })),
    );
    signMesh.position.set(-27.5, 6.8, 18);
    signMesh.rotation.y = Math.PI / 2;
    parent.add(signMesh);

    // 5 Numbered POS Lanes with Conveyor Belts, Glowing Monitors & Queuing NPC Shoppers!
    const npcColors = [0x38bdf8, 0xf472b6, 0x22c55e, 0xf59e0b, 0xa855f7];
    for (let lane = 0; lane < 5; lane++) {
      const lz = 6.5 + lane * 5.6;
      const desk = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.6, 1.1, 1.45)), counterMat);
      desk.position.set(-40, 0.55, lz);
      const belt = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.4, 0.1, 0.85)), graniteMat);
      belt.position.set(-39.1, 1.14, lz);
      const trim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.68, 0.18, 1.52)), tealGlowMat);
      trim.position.set(-40, 0.22, lz);
      const monitor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.16, 0.62, 0.82)), graniteMat);
      monitor.position.set(-41.6, 1.5, lz);
      const lanePole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8)), goldMat);
      lanePole.position.set(-42.1, 2.2, lz);
      const laneLight = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.55, 0.45, 0.55)), tealGlowMat);
      laneLight.position.set(-42.1, 3.35, lz);
      parent.add(desk, belt, trim, monitor, lanePole, laneLight);

      // Stylized Animated NPC Customer with Chrome Trolley
      const npc = new THREE.Group();
      npc.position.set(-35.2, 0, lz);
      const body = new THREE.Mesh(
        this.trackGeo(new THREE.CapsuleGeometry(0.28, 0.72, 6, 10)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: npcColors[lane], roughness: 0.48 })),
      );
      body.position.y = 0.84;
      const head = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.24, 10, 10)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf5d0b5, roughness: 0.55 })),
      );
      head.position.y = 1.52;
      const trolleyBasket = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.72, 0.52, 0.58)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.25 })),
      );
      trolleyBasket.position.set(-0.85, 0.58, 0);
      npc.add(body, head, trolleyBasket);
      parent.add(npc);
      this.npcCashierShoppers.push(npc);
    }

    this.interactables.push(
      {
        id: 'checkout_main',
        kind: 'checkout',
        floor: 0,
        x: -31.5,
        y: 0,
        z: 12.0,
        radius: 5.0,
        titleEn: 'Hypermarket Checkout Counter',
        titleHi: 'बिल भुगतान काउंटर (Cash / UPI / Card)',
        subtitle: 'Pay for items in your trolley with ₹ notes, UPI or Card',
      },
      {
        id: 'cashier_job_desk',
        kind: 'cashier_job',
        floor: 0,
        x: -31.5,
        y: 0,
        z: 23.0,
        radius: 5.0,
        titleEn: 'Part-Time Cashier Job',
        titleHi: 'कैशियर की नौकरी शुरू करें',
        subtitle: 'Scan NPC trolleys, return exact change & earn salary + bonus!',
      },
    );

    // 2. Grand Atrium Concierge & Directory Kiosk (X = 0, Z = 16)
    const dirBase = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.2, 2.8, 1.1)), graniteMat);
    dirBase.position.set(0, 1.4, 15.8);
    const dirTex = this.trackTex(
      createMallSignTexture('MALL DIRECTORY · नक्शा', 'G: किराना/मेडिकल · F1: फ़ैशन/टेक · F2: फ़ूड कोर्ट', '#1d4ed8', '#fef08a'),
    );
    const dirScreen = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(3.7, 1.9)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: dirTex })),
    );
    dirScreen.position.set(0, 1.72, 16.38);
    parent.add(dirBase, dirScreen);

    // 3. Practice Money ATM Pavilion (X = 11.5, Z = 26)
    const atmBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.2, 3.0, 1.4)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.35 })),
    );
    atmBody.position.set(11.5, 1.5, 25.4);
    const atmTex = this.trackTex(createMallSignTexture('PRACTICE ATM', '₹ प्रैक्टिस पैसे निकालें', '#047857', '#fef08a'));
    const atmFace = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.9, 1.15)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: atmTex })),
    );
    atmFace.position.set(11.5, 2.0, 26.12);
    parent.add(atmBody, atmFace);

    this.interactables.push(
      {
        id: 'directory_kiosk',
        kind: 'directory',
        floor: 0,
        x: 0,
        y: 0,
        z: 18.0,
        radius: 3.8,
        titleEn: 'Grand Mall Directory & Map',
        titleHi: 'मॉल डायरेक्टरी और मैप',
        subtitle: 'Jump to any floor or flagship store instantly',
      },
      {
        id: 'atm_practice_money',
        kind: 'atm_refill',
        floor: 0,
        x: 11.5,
        y: 0,
        z: 27.6,
        radius: 3.4,
        titleEn: 'Practice Money ATM (₹)',
        titleHi: 'प्रैक्टिस मनी ATM',
        subtitle: 'Refill Practice Cash & UPI balance anytime',
      },
    );
  }

  private buildSkyFoodCourtAndMoneyAcademy(parent: THREE.Group, yBase: number): void {
    // 18 Instanced Luxury Cafe Tables + Dining Chairs overlooking the Atrium on Floor 2!
    const tableGeo = this.trackGeo(new THREE.CylinderGeometry(1.15, 1.15, 0.12, 16));
    const tableMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.32 }));
    const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.14, 0.32, 0.92, 10));
    const legMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 }));
    const chairGeo = this.trackGeo(new THREE.BoxGeometry(0.58, 0.56, 0.58));
    const chairMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.5 }));

    const tableCoords: Array<[number, number]> = [
      [-46, -12], [-46, -2], [-46, 8], [-46, 18],
      [-34, -12], [-34, -2], [-34, 8], [-34, 18],
      [34, -12], [34, -2], [34, 8], [34, 18],
      [46, -12], [46, -2], [46, 8], [46, 18],
      [-10, -21], [10, -21],
    ];
    const tops = new THREE.InstancedMesh(tableGeo, tableMat, tableCoords.length);
    const legs = new THREE.InstancedMesh(legGeo, legMat, tableCoords.length);
    const chairs = new THREE.InstancedMesh(chairGeo, chairMat, tableCoords.length * 2);
    const dummy = new THREE.Object3D();

    tableCoords.forEach(([tx, tz], i) => {
      dummy.position.set(tx, yBase + 0.92, tz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      tops.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, yBase + 0.45, tz);
      dummy.updateMatrix();
      legs.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx - 1.35, yBase + 0.45, tz);
      dummy.updateMatrix();
      chairs.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(tx + 1.35, yBase + 0.45, tz);
      dummy.updateMatrix();
      chairs.setMatrixAt(i * 2 + 1, dummy.matrix);
    });
    tops.instanceMatrix.needsUpdate = true;
    legs.instanceMatrix.needsUpdate = true;
    chairs.instanceMatrix.needsUpdate = true;
    parent.add(tops, legs, chairs);

    // Grand Money Academy Lounge Pavilion on Floor 2 South Gallery (X = 0, Z = +38)
    const academyTex = this.trackTex(
      createMallSignTexture(
        'MONEY ACADEMY LOUNGE ₹',
        'पैसे गिनना, डिस्काउंट व GST सीखें (Easy → Hard)',
        '#3730a3',
        '#fde047',
      ),
    );
    const academyStage = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(18, 4.2, 0.7)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          map: academyTex,
          emissiveMap: academyTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.48,
        }),
      ),
    );
    academyStage.position.set(0, yBase + 3.4, 41.5);
    academyStage.rotation.y = Math.PI;
    parent.add(academyStage);

    this.interactables.push({
      id: 'money_academy_f2',
      kind: 'learning_kiosk',
      floor: 2,
      x: 0,
      y: yBase,
      z: 36.5,
      radius: 5.5,
      titleEn: 'Money Academy & Quests',
      titleHi: 'पैसे सीखो केंद्र (Tutorial & Quests)',
      subtitle: 'Learn ₹ notes/coins, discounts, GST & earn rewards!',
    });
  }

  /**
   * Exact elevation solver for Ground, Floor 1, Floor 2 & Twin Escalators.
   * Escalator Bank 1 (West X: -20.8 .. -13.6): Ground (Z=+16, Y=0) -> Floor 1 (Z=-18, Y=10)
   * Escalator Bank 2 (East X: +13.6 .. +20.8): Floor 1 (Z=+22, Y=10) -> Floor 2 (Z=-18, Y=20)
   */
  public getGroundHeightAt(x: number, z: number, currentY: number): { y: number; floor: 0 | 1 | 2; onEscalator: boolean } {
    // Bank 1 (West Twin Escalators): G <-> F1
    if (x >= -20.8 && x <= -13.6 && z >= ATRIUM_MIN_Z - 0.6 && z <= 16.6 && currentY < MALL_FLOOR_HEIGHT + 2.5) {
      const t = THREE.MathUtils.clamp((16.0 - z) / (16.0 - ATRIUM_MIN_Z), 0, 1);
      const escY = t * MALL_FLOOR_HEIGHT;
      return { y: escY, floor: escY > MALL_FLOOR_HEIGHT * 0.55 ? 1 : 0, onEscalator: true };
    }

    // Bank 2 (East Twin Escalators): F1 <-> F2
    if (
      x >= 13.6 &&
      x <= 20.8 &&
      z >= ATRIUM_MIN_Z - 0.6 &&
      z <= ATRIUM_MAX_Z + 0.6 &&
      currentY >= MALL_FLOOR_HEIGHT - 2.4
    ) {
      const t = THREE.MathUtils.clamp((ATRIUM_MAX_Z - z) / (ATRIUM_MAX_Z - ATRIUM_MIN_Z), 0, 1);
      const escY = MALL_FLOOR_HEIGHT + t * MALL_FLOOR_HEIGHT;
      return { y: escY, floor: escY > MALL_FLOOR_HEIGHT * 1.55 ? 2 : 1, onEscalator: true };
    }

    const nearestFloor: 0 | 1 | 2 =
      currentY >= MALL_FLOOR_HEIGHT * 1.5
        ? 2
        : currentY >= MALL_FLOOR_HEIGHT * 0.5
          ? 1
          : 0;

    return {
      y: nearestFloor * MALL_FLOOR_HEIGHT,
      floor: nearestFloor,
      onEscalator: false,
    };
  }

  public resolveMovementCollision(pos: THREE.Vector3, floor: 0 | 1 | 2, radius = 0.5): void {
    const maxZForFloor = floor === 0 ? this.maxZ - radius : FRONT_FACADE_Z - 1.0 - radius;
    pos.x = THREE.MathUtils.clamp(pos.x, -this.halfWidth + radius + 1.0, this.halfWidth - radius - 1.0);
    pos.z = THREE.MathUtils.clamp(pos.z, this.minZ + radius + 1.0, maxZForFloor);

    // Keep players safely behind upper-floor Atrium glass railings (except when riding the Twin Escalators!)
    if (floor >= 1) {
      const inAtriumX = pos.x > ATRIUM_MIN_X + 0.4 && pos.x < ATRIUM_MAX_X - 0.4;
      const inAtriumZ = pos.z > ATRIUM_MIN_Z + 0.4 && pos.z < ATRIUM_MAX_Z - 0.4;
      const onEsc1 = floor === 1 && pos.x >= -20.8 && pos.x <= -13.6 && pos.z <= 16.6;
      const onEsc2 = pos.x >= 13.6 && pos.x <= 20.8;
      if (inAtriumX && inAtriumZ && !onEsc1 && !onEsc2) {
        const dWest = Math.abs(pos.x - (ATRIUM_MIN_X - 0.5));
        const dEast = Math.abs(pos.x - (ATRIUM_MAX_X + 0.5));
        const dNorth = Math.abs(pos.z - (ATRIUM_MIN_Z - 0.5));
        const dSouth = Math.abs(pos.z - (ATRIUM_MAX_Z + 0.5));
        const m = Math.min(dWest, dEast, dNorth, dSouth);
        if (m === dWest) pos.x = ATRIUM_MIN_X - 0.5;
        else if (m === dEast) pos.x = ATRIUM_MAX_X + 0.5;
        else if (m === dNorth) pos.z = ATRIUM_MIN_Z - 0.5;
        else pos.z = ATRIUM_MAX_Z + 0.5;
      }
    }

    // Ground floor front facade stone wings (leave huge 28m central glass portal X: -14..+14 wide open!)
    if (floor === 0 && Math.abs(pos.z - FRONT_FACADE_Z) < 1.1 && Math.abs(pos.x) > 13.5) {
      pos.z = pos.z > FRONT_FACADE_Z ? FRONT_FACADE_Z + 1.1 : FRONT_FACADE_Z - 1.1;
    }

    for (const box of this.collisions) {
      if (box.floor !== floor) continue;
      if (
        pos.x > box.minX - radius &&
        pos.x < box.maxX + radius &&
        pos.z > box.minZ - radius &&
        pos.z < box.maxZ + radius
      ) {
        const dx1 = Math.abs(pos.x - (box.minX - radius));
        const dx2 = Math.abs(pos.x - (box.maxX + radius));
        const dz1 = Math.abs(pos.z - (box.minZ - radius));
        const dz2 = Math.abs(pos.z - (box.maxZ + radius));
        const m = Math.min(dx1, dx2, dz1, dz2);
        if (m === dx1) pos.x = box.minX - radius;
        else if (m === dx2) pos.x = box.maxX + radius;
        else if (m === dz1) pos.z = box.minZ - radius;
        else pos.z = box.maxZ + radius;
      }
    }
  }

  public getNearestInteractable(pos: THREE.Vector3, floor: 0 | 1 | 2): MallInteractable | null {
    let best: MallInteractable | null = null;
    let bestDistSq = Infinity;
    for (const inter of this.interactables) {
      if (inter.floor !== floor) continue;
      const dx = pos.x - inter.x;
      const dz = pos.z - inter.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= inter.radius * inter.radius && d2 < bestDistSq) {
        bestDistSq = d2;
        best = inter;
      }
    }
    return best;
  }

  public getZoneLabel(pos: THREE.Vector3, floor: 0 | 1 | 2): { en: string; hi: string } {
    if (floor === 0 && pos.z > FRONT_FACADE_Z) {
      return { en: 'Grand Entrance Plaza', hi: 'मुख्य प्रवेश द्वार' };
    }
    if (floor === 0 && pos.x < -24 && pos.z > 2) {
      return { en: 'Hypermarket Checkout', hi: 'बिलिंग व कैशियर' };
    }
    for (const dept of MALL_DEPARTMENTS) {
      if (dept.floor !== floor) continue;
      if (
        Math.abs(pos.x - dept.x) <= dept.width * 0.56 &&
        Math.abs(pos.z - dept.z) <= dept.depth * 0.56
      ) {
        return { en: dept.nameEn, hi: dept.nameHi };
      }
    }
    if (floor === 2 && pos.z > 22) {
      return { en: 'Money Academy Lounge', hi: 'पैसे सीखो केंद्र' };
    }
    return {
      en: floor === 0 ? 'Sakura Fountain Atrium' : floor === 1 ? 'Floor 1 Grand Gallery' : 'Floor 2 Sky Terrace',
      hi: floor === 0 ? 'भूतल एट्रियम' : floor === 1 ? 'पहली मंज़िल' : 'दूसरी मंज़िल',
    };
  }

  public update(dt: number, elapsed: number, playerFloor: 0 | 1 | 2, cameraPos: THREE.Vector3): void {
    if (playerFloor !== this.activeFloor) {
      this.activeFloor = playerFloor;
      this.ensureFloorLoaded(playerFloor);
    }

    // Keep all 3 floors visible so looking across the 3-story mega-atrium feels truly gigantic!
    this.floorGroups[0].visible = true;
    this.floorGroups[1].visible = true;
    this.floorGroups[2].visible = true;

    // Scroll ribbed escalator steps continuously
    if (this.escalatorTex) {
      this.escalatorTex.offset.y = (this.escalatorTex.offset.y - dt * 0.72) % 1;
    }

    // Animate glowing fountain water rings
    this.fountainRings.forEach((ring, i) => {
      ring.rotation.z = elapsed * (i === 0 ? 0.55 : -0.4);
      ring.position.y = 1.35 + i * 0.55 + Math.sin(elapsed * 2.3 + i * 1.4) * 0.16;
    });

    // Smoothly glide the twin Panoramic Glass Capsule Elevators up & down 3 floors
    for (const cab of this.elevatorCabins) {
      const wave = 0.5 + 0.5 * Math.sin(elapsed * 0.34 + cab.phase);
      cab.mesh.position.y = 2.1 + wave * (MALL_FLOOR_HEIGHT * 2 + 0.4);
    }

    // Slow luxury chandelier shimmer rotation
    for (let i = 0; i < this.chandeliers.length; i++) {
      this.chandeliers[i].rotation.y = elapsed * (i === 0 ? 0.14 : -0.12);
    }

    // Gentle idle bob on NPC cashier shoppers
    for (let i = 0; i < this.npcCashierShoppers.length; i++) {
      this.npcCashierShoppers[i].position.y = Math.sin(elapsed * 2.2 + i * 1.2) * 0.04;
    }

    // Billboard ₹ price tags smoothly on active floor
    const targetTagY = playerFloor * MALL_FLOOR_HEIGHT + 3.65;
    for (const tag of this.floatingTags) {
      if (Math.abs(tag.position.y - targetTagY) < 2.2) {
        tag.lookAt(cameraPos.x, tag.position.y, cameraPos.z);
      }
    }
  }

  public dispose(): void {
    for (const g of this.ownedGeos) g.dispose();
    for (const m of this.ownedMats) m.dispose();
    for (const t of this.ownedTexs) t.dispose();
  }
}

/**
 * Renders a crisp floor-aware 2D Mega-Mall Minimap scaled to X: -68..+68, Z: -58..+84.
 */
export function drawMallMinimap(
  canvas: HTMLCanvasElement,
  playerX: number,
  playerZ: number,
  playerYaw: number,
  floor: 0 | 1 | 2,
  remotePlayers: MallRemotePlayer[],
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);

  const mapX = (wx: number) => ((wx + 68) / 136) * w;
  const mapZ = (wz: number) => ((wz + 58) / 142) * h;

  // Mall interior footprint
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(mapX(-66), mapZ(-56), mapX(66) - mapX(-66), mapZ(48) - mapZ(-56));

  // Outdoor Entrance Boulevard on Ground floor
  if (floor === 0) {
    ctx.fillStyle = '#283548';
    ctx.fillRect(mapX(-52), mapZ(48), mapX(52) - mapX(-52), mapZ(80) - mapZ(48));
  }

  // Grand 3-Story Central Atrium
  ctx.fillStyle = floor === 0 ? '#0ea5e933' : '#020617';
  ctx.strokeStyle = '#f472b699';
  ctx.lineWidth = 1.4;
  ctx.fillRect(mapX(ATRIUM_MIN_X), mapZ(ATRIUM_MIN_Z), mapX(ATRIUM_MAX_X) - mapX(ATRIUM_MIN_X), mapZ(ATRIUM_MAX_Z) - mapZ(ATRIUM_MIN_Z));
  ctx.strokeRect(mapX(ATRIUM_MIN_X), mapZ(ATRIUM_MIN_Z), mapX(ATRIUM_MAX_X) - mapX(ATRIUM_MIN_X), mapZ(ATRIUM_MAX_Z) - mapZ(ATRIUM_MIN_Z));

  // Sakura Fountain circle on Ground
  if (floor === 0) {
    ctx.fillStyle = '#f472b6aa';
    ctx.beginPath();
    ctx.arc(mapX(0), mapZ(2), 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flagship Departments on current floor
  for (const d of MALL_DEPARTMENTS) {
    if (d.floor !== floor) continue;
    const x1 = mapX(d.x - d.width * 0.5);
    const z1 = mapZ(d.z - d.depth * 0.5);
    const dw = mapX(d.x + d.width * 0.5) - x1;
    const dh = mapZ(d.z + d.depth * 0.5) - z1;
    ctx.fillStyle = `${d.colorHex}55`;
    ctx.strokeStyle = d.colorHex;
    ctx.lineWidth = 1.3;
    ctx.fillRect(x1, z1, dw, dh);
    ctx.strokeRect(x1, z1, dw, dh);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 7.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.nameEn.split(' ')[0], x1 + dw * 0.5, z1 + dh * 0.5 + 3);
  }

  // Hypermarket Checkout / Cashier Hall on Ground Floor
  if (floor === 0) {
    const cx = mapX(-60);
    const cz = mapZ(4);
    ctx.fillStyle = '#0f766e66';
    ctx.strokeStyle = '#2dd4bf';
    ctx.fillRect(cx, cz, mapX(-28) - cx, mapZ(32) - cz);
    ctx.strokeRect(cx, cz, mapX(-28) - cx, mapZ(32) - cz);
    ctx.fillStyle = '#99f6e4';
    ctx.font = 'bold 7.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CASHIER', mapX(-44), mapZ(19));
  }

  // Glass Capsule Lift Tower Marker
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(mapX(-6), mapZ(22.5), 11, 5);

  // Remote multiplayer shoppers on same floor
  for (const rp of remotePlayers) {
    if (rp.floor !== floor) continue;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(mapX(rp.x), mapZ(rp.z), 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player directional heading arrow
  const px = mapX(playerX);
  const pz = mapZ(playerZ);
  ctx.save();
  ctx.translate(px, pz);
  ctx.rotate(-playerYaw + Math.PI);
  ctx.fillStyle = '#f472b6';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, -5.5);
  ctx.lineTo(4, 4.5);
  ctx.lineTo(0, 2);
  ctx.lineTo(-4, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
