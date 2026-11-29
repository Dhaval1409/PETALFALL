import type { SakuraVehicleId } from './arena';

export type GtaNpcKind = 'pedestrian' | 'cyclist' | 'scooterist';

export type GtaNpcStateKind =
  | 'walking'
  | 'entering_shop'
  | 'in_shop'
  | 'exiting_shop'
  | 'idle'
  | 'riding'
  | 'fleeing'
  | 'fallen'
  | 'dead';

export interface GtaNpcSnapshot {
  id: string;
  kind: GtaNpcKind;
  name: string;
  state: GtaNpcStateKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  hp: number;
  maxHp: number;
  skinHex: number;
  shirtHex: number;
  pantsHex: number;
  hairHex: number;
  vehicleType: 'cycle' | 'scooter' | null;
  vehicleColorHex: number;
  shopId: string | null;
  /** 0 = fully hidden inside shop, 1 = fully visible outside */
  visibility: number;
}

export type GtaPoliceUnitType = 'foot' | 'cycle' | 'car' | 'helicopter';

export type GtaPoliceStateKind = 'chasing' | 'engaging' | 'arresting' | 'orbiting' | 'dead';

export interface GtaPoliceSnapshot {
  id: string;
  unitType: GtaPoliceUnitType;
  targetPlayerId: string;
  state: GtaPoliceStateKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  sirenOn: boolean;
  lastFireAt: number;
}

export interface GtaProjectileSnapshot {
  id: string;
  kind: 'bullet' | 'rocket';
  ownerUnitId: string;
  targetPlayerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface GtaExplosionEvent {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  createdAt: number;
}

export type GtaBagItemCategory = 'vehicle_key' | 'cash' | 'loot' | 'contraband';

export interface GtaBagItem {
  id: string;
  name: string;
  category: GtaBagItemCategory;
  icon: string;
  value: number;
  quantity: number;
  vehicleType?: 'cycle' | 'scooter';
  stolenAt: number;
}

export interface GtaPlayerWantedSnapshot {
  playerId: string;
  displayName: string;
  crimePoints: number;
  stars: 0 | 1 | 2 | 3 | 4 | 5;
  evading: boolean;
  /** 0..1 progress toward dropping 1 star while hidden from police */
  decayProgress: number;
  bustedCount: number;
  policeKills: number;
  civilianKills: number;
  thefts: number;
}

export interface GtaSettings {
  gtaMode: boolean;
  updatedBy: string;
  updatedAt: number;
}

export interface GtaWorldSnapshot {
  serverTime: number;
  gtaMode: boolean;
  npcs: GtaNpcSnapshot[];
  police: GtaPoliceSnapshot[];
  projectiles: GtaProjectileSnapshot[];
  explosions: GtaExplosionEvent[];
  wantedByPlayer: Record<string, GtaPlayerWantedSnapshot>;
  counts: {
    pedestrians: number;
    riders: number;
    police: number;
    wantedPlayers: number;
  };
}

export interface GtaCrimeToast {
  id: number;
  title: string;
  detail: string;
  tone: 'crime' | 'wanted' | 'loot' | 'escaped' | 'busted';
  createdAt: number;
}

export interface GtaDamageIncomingEvent {
  amount: number;
  sourceKind: 'police_bullet' | 'police_arrest' | 'heli_bullet' | 'heli_rocket';
  sourceUnitId: string;
  attackerName: string;
  weaponName: string;
  explosionX?: number;
  explosionY?: number;
  explosionZ?: number;
}

export interface GtaStolenVehicleEvent {
  vehicleType: Extract<SakuraVehicleId, 'cycle' | 'scooter'>;
  npcId: string;
  npcName: string;
  x: number;
  z: number;
  yaw: number;
}

// Client -> Server WebSocket messages
export type GtaClientMessage =
  | {
      type: 'gta:join';
      playerId: string;
      displayName: string;
      x: number;
      y: number;
      z: number;
      yaw: number;
    }
  | {
      type: 'gta:pos';
      x: number;
      y: number;
      z: number;
      yaw: number;
      isDead: boolean;
      activeVehicle: SakuraVehicleId | null;
    }
  | {
      type: 'gta:steal_vehicle';
      npcId: string;
    }
  | {
      type: 'gta:attack_npc';
      npcId: string;
      damage: number;
      weaponName: string;
      isMelee?: boolean;
    }
  | {
      type: 'gta:attack_police';
      policeId: string;
      damage: number;
      weaponName: string;
      isMelee?: boolean;
    }
  | {
      type: 'gta:player_died';
    }
  | {
      type: 'gta:drop_bag_item';
      itemId: string;
    }
  | {
      type: 'gta:clear_bag';
    };

// Server -> Client WebSocket messages
export type GtaServerMessage =
  | {
      type: 'gta:settings';
      settings: GtaSettings;
    }
  | {
      type: 'gta:snapshot';
      snapshot: GtaWorldSnapshot;
    }
  | {
      type: 'gta:bag_sync';
      items: GtaBagItem[];
      totalValue: number;
    }
  | {
      type: 'gta:vehicle_stolen';
      event: GtaStolenVehicleEvent;
    }
  | {
      type: 'gta:player_damage';
      event: GtaDamageIncomingEvent;
    }
  | {
      type: 'gta:crime_notice';
      title: string;
      detail: string;
      tone: 'crime' | 'wanted' | 'loot' | 'escaped' | 'busted';
    }
  | {
      type: 'gta:error';
      message: string;
    };
