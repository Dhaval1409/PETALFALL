import * as THREE from 'three';

export type SurfaceType =
  | 'Street'
  | 'Rooftop'
  | 'Retaining Wall'
  | 'Balcony'
  | 'Parkour Bridge'
  | 'Stairs'
  | 'Terrain';

export interface OrientedBoxCollider {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  cosA: number;
  sinA: number;
  minY: number;
  maxY: number;
  surface: SurfaceType;
  noHorizontalBlock?: boolean;
}

export interface PitchedRoofCollider {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  cosA: number;
  sinA: number;
  eaveY: number;
  ridgeY: number;
  ridgeAlongZ: boolean;
}

export interface FloorHit {
  y: number;
  surface: SurfaceType;
}

const CELL_SIZE = 24;

export class CollisionWorld {
  private boxes: OrientedBoxCollider[] = [];
  private roofs: PitchedRoofCollider[] = [];
  private boxGrid = new Map<number, number[]>();
  private roofGrid = new Map<number, number[]>();

  // Scratch sets / arrays to keep per-frame queries GC-free
  private visitedBoxStamp = new Uint32Array(0);
  private visitedRoofStamp = new Uint32Array(0);
  private queryStamp = 0;

  private cellKey(ix: number, iz: number): number {
    return ((ix + 2048) << 12) | ((iz + 2048) & 0xfff);
  }

  private registerBounds(
    grid: Map<number, number[]>,
    idx: number,
    cx: number,
    cz: number,
    halfW: number,
    halfD: number,
    cosA: number,
    sinA: number,
  ): void {
    const absCos = Math.abs(cosA);
    const absSin = Math.abs(sinA);
    const extentX = halfW * absCos + halfD * absSin + 0.5;
    const extentZ = halfW * absSin + halfD * absCos + 0.5;
    const minIx = Math.floor((cx - extentX) / CELL_SIZE);
    const maxIx = Math.floor((cx + extentX) / CELL_SIZE);
    const minIz = Math.floor((cz - extentZ) / CELL_SIZE);
    const maxIz = Math.floor((cz + extentZ) / CELL_SIZE);

    for (let iz = minIz; iz <= maxIz; iz++) {
      for (let ix = minIx; ix <= maxIx; ix++) {
        const key = this.cellKey(ix, iz);
        let list = grid.get(key);
        if (!list) {
          list = [];
          grid.set(key, list);
        }
        list.push(idx);
      }
    }
  }

  public addBox(box: OrientedBoxCollider): void {
    const idx = this.boxes.length;
    this.boxes.push(box);
    this.registerBounds(
      this.boxGrid,
      idx,
      box.cx,
      box.cz,
      box.halfW,
      box.halfD,
      box.cosA,
      box.sinA,
    );
  }

  public addPitchedRoof(roof: PitchedRoofCollider): void {
    const idx = this.roofs.length;
    this.roofs.push(roof);
    this.registerBounds(
      this.roofGrid,
      idx,
      roof.cx,
      roof.cz,
      roof.halfW,
      roof.halfD,
      roof.cosA,
      roof.sinA,
    );
  }

  private ensureStampBuffers(): void {
    if (this.visitedBoxStamp.length < this.boxes.length) {
      this.visitedBoxStamp = new Uint32Array(Math.max(256, this.boxes.length + 128));
    }
    if (this.visitedRoofStamp.length < this.roofs.length) {
      this.visitedRoofStamp = new Uint32Array(Math.max(128, this.roofs.length + 64));
    }
    this.queryStamp++;
    if (this.queryStamp >= 0xffffff00) {
      this.visitedBoxStamp.fill(0);
      this.visitedRoofStamp.fill(0);
      this.queryStamp = 1;
    }
  }

  /**
   * Returns highest walkable floor surface (box top or pitched roof slope)
   * at (x, z) that is reachable from currentY + stepUpHeight.
   */
  public getFloorAt(
    x: number,
    z: number,
    baseTerrainY: number,
    currentY: number,
    stepUpHeight = 1.15,
  ): FloorHit {
    let bestY = baseTerrainY;
    let bestSurface: SurfaceType = 'Terrain';

    this.ensureStampBuffers();
    const stamp = this.queryStamp;
    const ix = Math.floor(x / CELL_SIZE);
    const iz = Math.floor(z / CELL_SIZE);
    const maxReachY = currentY + stepUpHeight;

    const boxIndices = this.boxGrid.get(this.cellKey(ix, iz));
    if (boxIndices) {
      for (let i = 0; i < boxIndices.length; i++) {
        const bIdx = boxIndices[i];
        if (this.visitedBoxStamp[bIdx] === stamp) continue;
        this.visitedBoxStamp[bIdx] = stamp;

        const b = this.boxes[bIdx];
        if (b.maxY <= bestY || b.maxY > maxReachY) continue;

        const dx = x - b.cx;
        const dz = z - b.cz;
        // Inverse of Three.js rotation.y = angle: dx = lx*cos + lz*sin, dz = -lx*sin + lz*cos
        const lx = dx * b.cosA - dz * b.sinA;
        const lz = dx * b.sinA + dz * b.cosA;

        if (Math.abs(lx) <= b.halfW + 0.12 && Math.abs(lz) <= b.halfD + 0.12) {
          bestY = b.maxY;
          bestSurface = b.surface;
        }
      }
    }

    const roofIndices = this.roofGrid.get(this.cellKey(ix, iz));
    if (roofIndices) {
      for (let i = 0; i < roofIndices.length; i++) {
        const rIdx = roofIndices[i];
        if (this.visitedRoofStamp[rIdx] === stamp) continue;
        this.visitedRoofStamp[rIdx] = stamp;

        const r = this.roofs[rIdx];
        if (r.ridgeY <= bestY) continue;

        const dx = x - r.cx;
        const dz = z - r.cz;
        const lx = dx * r.cosA - dz * r.sinA;
        const lz = dx * r.sinA + dz * r.cosA;

        if (Math.abs(lx) <= r.halfW + 0.12 && Math.abs(lz) <= r.halfD + 0.12) {
          const slopeT = r.ridgeAlongZ
            ? 1 - Math.min(1, Math.abs(lx) / Math.max(0.05, r.halfW))
            : 1 - Math.min(1, Math.abs(lz) / Math.max(0.05, r.halfD));
          const roofY = r.eaveY + (r.ridgeY - r.eaveY) * slopeT;
          if (roofY > bestY && roofY <= maxReachY) {
            bestY = roofY;
            bestSurface = 'Rooftop';
          }
        }
      }
    }

    return { y: bestY, surface: bestSurface };
  }

  /**
   * Pushes a vertical cylinder (player or vehicle) horizontally out of solid walls/buildings
   * whose vertical span overlaps [feetY + stepUpHeight, feetY + bodyHeight].
   */
  public resolveHorizontal(
    pos: THREE.Vector3,
    radius: number,
    feetY: number,
    bodyHeight = 1.75,
    stepUpHeight = 0.72,
  ): void {
    this.ensureStampBuffers();
    const stamp = this.queryStamp;

    const minIx = Math.floor((pos.x - radius - 0.5) / CELL_SIZE);
    const maxIx = Math.floor((pos.x + radius + 0.5) / CELL_SIZE);
    const minIz = Math.floor((pos.z - radius - 0.5) / CELL_SIZE);
    const maxIz = Math.floor((pos.z + radius + 0.5) / CELL_SIZE);

    const feetClear = feetY + stepUpHeight;
    const headTop = feetY + bodyHeight;

    for (let iz = minIz; iz <= maxIz; iz++) {
      for (let ix = minIx; ix <= maxIx; ix++) {
        const boxIndices = this.boxGrid.get(this.cellKey(ix, iz));
        if (!boxIndices) continue;

        for (let i = 0; i < boxIndices.length; i++) {
          const bIdx = boxIndices[i];
          if (this.visitedBoxStamp[bIdx] === stamp) continue;
          this.visitedBoxStamp[bIdx] = stamp;

          const b = this.boxes[bIdx];
          if (b.noHorizontalBlock) continue;
          // Ignore boxes we are standing on top of or completely underneath
          if (b.maxY <= feetClear || b.minY >= headTop) continue;

          const dx = pos.x - b.cx;
          const dz = pos.z - b.cz;
          // Rotate world offset into box local space (inverse of Three.js rotation.y)
          const lx = dx * b.cosA - dz * b.sinA;
          const lz = dx * b.sinA + dz * b.cosA;

          const clampX = Math.max(-b.halfW, Math.min(b.halfW, lx));
          const clampZ = Math.max(-b.halfD, Math.min(b.halfD, lz));
          const ox = lx - clampX;
          const oz = lz - clampZ;
          const distSq = ox * ox + oz * oz;

          if (distSq < radius * radius) {
            let pushLX = 0;
            let pushLZ = 0;
            if (distSq > 1e-6) {
              const d = Math.sqrt(distSq);
              const pen = radius - d;
              pushLX = (ox / d) * pen;
              pushLZ = (oz / d) * pen;
            } else {
              // Center is inside box: push out along shallowest local axis
              const penX = b.halfW - Math.abs(lx) + radius;
              const penZ = b.halfD - Math.abs(lz) + radius;
              if (penX < penZ) {
                pushLX = lx >= 0 ? penX : -penX;
              } else {
                pushLZ = lz >= 0 ? penZ : -penZ;
              }
            }
            // Rotate local push back into world XZ (forward Three.js rotation.y)
            pos.x += pushLX * b.cosA + pushLZ * b.sinA;
            pos.z += -pushLX * b.sinA + pushLZ * b.cosA;
          }
        }
      }
    }
  }
}
