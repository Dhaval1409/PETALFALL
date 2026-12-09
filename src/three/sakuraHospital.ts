import * as THREE from 'three';
import {
  PI,
  TAU,
  type InstSpec,
  type SakuraBuildContext,
} from './sakuraTextures';

export function buildSakuraHospital(
  ctx: SakuraBuildContext,
  gT: THREE.CanvasTexture,
): void {
  const {
    root,
    rot,
    cvs,
    ct,
    M,
    E,
    FM,
    withTex,
    loadInto,
    TM,
    BOX,
    CYL,
    SPH,
    mesh,
    bx,
    cyl,
    cone,
    sph,
    flat,
    disc,
    ns,
    label,
    sign,
    inst,
    BOXES,
    RAY_SOLIDS,
    SURF,
    GLOWP,
    LAMPS,
    HOSP_ANIM,
    water,
    addB,
    addC,
    addBench,
    addTreeFn,
    STONEM,
  } = ctx;

  // ================= SAKURA GENERAL HOSPITAL + EXPANDED SOUTH AREA =================
  {
    const WT = 0.5;
    let hs = 4242;
    const hr = () => (hs = (hs * 16807) % 2147483647) / 2147483647;
    const hg = (a: number, b: number) => a + hr() * (b - a);

    // ---- expanded ground ----
    {
      const mapClone = gT.clone();
      mapClone.needsUpdate = true;
      mapClone.repeat.set(810 / 6.4, 465 / 6.4);
      const egm = new THREE.MeshStandardMaterial({ map: mapClone, roughness: 1 });
      loadInto(egm, 'grass_night', [810 / 8, 465 / 8], 0.14);
      mesh(
        new THREE.PlaneGeometry(810, 465).rotateX(-PI / 2),
        egm,
        -75,
        0,
        557.5,
      );
    }

    // ---- materials ----
    const WMAT = TM('hosp_tile_wall', 0xffffff, 0.55, [1, 1], 0.6);
    WMAT.emissive.set(0x9aa4ab);
    WMAT.emissiveIntensity = 0.55;
    const FUR = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
      emissive: 0x3d444c,
      emissiveIntensity: 0.55,
    });
    const glassM = new THREE.MeshStandardMaterial({
      color: 0x9be7ff,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      metalness: 0.5,
      emissive: 0x2a6a8a,
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const WL: InstSpec[] = [];
    const FA: InstSpec[] = [];
    const LP: InstSpec[] = [];
    const FL: InstSpec[] = [];
    const TBT: InstSpec[] = [];
    const TBS: InstSpec[] = [];

    const fb = (
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      c: number,
      ry = 0,
    ) => FA.push({ x, y, z, sx, sy, sz, c, ry });

    const hfc = cvs(256, 128);
    {
      const x = hfc.getContext('2d')!;
      x.fillStyle = '#e8eef2';
      x.fillRect(0, 0, 256, 128);
      x.fillStyle = '#2b7fd1';
      x.fillRect(0, 0, 256, 7);
      x.fillRect(0, 121, 256, 7);
      for (let i = 0; i < 3; i++) {
        const ox = i * 85 + 12;
        x.fillStyle = '#5b6b78';
        x.fillRect(ox, 20, 62, 84);
        const g = x.createLinearGradient(0, 22, 0, 102);
        g.addColorStop(0, '#c8f0ff');
        g.addColorStop(1, '#6ab8e0');
        x.fillStyle = g;
        x.fillRect(ox + 3, 23, 56, 78);
        x.fillStyle = '#5b6b78';
        x.fillRect(ox + 30, 23, 3, 78);
      }
    }

    const facMat = (w: number, h: number) => {
      const m = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.55,
        metalness: 0.1,
        emissive: 0xffffff,
        emissiveIntensity: 0.5,
      });
      const t = ct(hfc);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(Math.max(1, Math.round(w / 12)), Math.max(1, Math.round(h / 4.2)));
      m.map = m.emissiveMap = t;
      withTex('hospital_facade', (tt) => {
        const q = tt.clone();
        q.needsUpdate = true;
        q.wrapS = THREE.RepeatWrapping;
        q.wrapT = THREE.RepeatWrapping;
        q.repeat.set(Math.max(1, Math.round(w / 20)), Math.max(1, Math.round(h / 20)));
        m.map = m.emissiveMap = q;
        m.needsUpdate = true;
      });
      return m;
    };

    const HROOF = TM('hospital_roof', 0x8e99a3, 0.3, [6, 6], 0.8);
    const SIDEM = M(0xdfe6eb, 0.8);

    const mass = (
      x0: number,
      x1: number,
      z0: number,
      z1: number,
      y0: number,
      y1: number,
    ) => {
      const w = x1 - x0;
      const d = z1 - z0;
      const h = y1 - y0;
      const mx = facMat(d, h);
      const mz = facMat(w, h);
      bx(w, h, d, [mx, mx, HROOF, SIDEM, mz, mz], (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      // Register raycast solid so bullets cannot penetrate upper floors / ceilings
      RAY_SOLIDS.push({ minX: x0, maxX: x1, minY: y0, maxY: y1, minZ: z0, maxZ: z1 });
    };

    type DoorSpec = [number, number, string?, number?, string?];

    const split = (a: number, b: number, doors: DoorSpec[]) => {
      const ds = doors.slice().sort((p, q) => p[0] - q[0]);
      const segs: Array<[number, number]> = [];
      let cur = a;
      ds.forEach((d) => {
        const s0 = d[0] - d[1] / 2;
        if (s0 > cur) segs.push([cur, s0]);
        cur = d[0] + d[1] / 2;
      });
      if (cur < b) segs.push([cur, b]);
      return { segs, ds };
    };

    const ext = (
      ax: 'x' | 'z',
      f: number,
      a: number,
      b: number,
      doors: DoorSpec[],
      h = 5,
    ) => {
      const { segs } = split(a, b, doors);
      segs.forEach(([s0, s1]) => {
        const L = s1 - s0;
        const m = (s0 + s1) / 2;
        const big = facMat(L, h);
        if (ax === 'z') {
          bx(L, h, WT, [SIDEM, SIDEM, SIDEM, SIDEM, big, big], m, h / 2, f);
          addB(m, f, L, WT, h);
        } else {
          bx(WT, h, L, [big, big, SIDEM, SIDEM, SIDEM, SIDEM], f, h / 2, m);
          addB(f, m, WT, L, h);
        }
      });
    };

    const dlab = (ax: 'x' | 'z', f: number, d: DoorSpec, h: number) => {
      if (!d[2]) return;
      const side = d[3] || 1;
      const o = WT / 2 + 0.03;
      const w = Math.min(7, Math.max(5.2, d[1] + 0.6));
      const ey = h > 5 ? 6.2 : 4.5;
      const col = d[4] || '#0b4f8a';
      if (ax === 'z') {
        sign(d[2], w, w / 6.5, d[0], ey, f + side * o, side > 0 ? 0 : PI, col, '#ffffff');
      } else {
        sign(
          d[2],
          w,
          w / 6.5,
          f + side * o,
          ey,
          d[0],
          side > 0 ? PI / 2 : -PI / 2,
          col,
          '#ffffff',
        );
      }
    };

    const wall = (
      ax: 'x' | 'z',
      f: number,
      a: number,
      b: number,
      doors: DoorSpec[] = [],
      h = 5,
      c = 0xeaf1f5,
      sc = 0x2b7fd1,
    ) => {
      const { segs, ds } = split(a, b, doors);
      segs.forEach(([s0, s1]) => {
        const m = (s0 + s1) / 2;
        const L = s1 - s0;
        if (ax === 'z') {
          WL.push(
            { x: m, y: h / 2, z: f, sx: L, sy: h, sz: WT, c },
            { x: m, y: 1.1, z: f, sx: L, sy: 0.3, sz: WT + 0.08, c: sc },
          );
          addB(m, f, L, WT, h);
        } else {
          WL.push(
            { x: f, y: h / 2, z: m, sx: WT, sy: h, sz: L, c },
            { x: f, y: 1.1, z: m, sx: WT + 0.08, sy: 0.3, sz: L, c: sc },
          );
          addB(f, m, WT, L, h);
        }
      });
      ds.forEach((d) => {
        dlab(ax, f, d, h);
        if (d[1] <= 14) {
          const hy = h <= 5 ? 4.6 : (5.2 + h) / 2;
          const hh = h <= 5 ? 0.8 : h - 5.2;
          if (ax === 'z') {
            WL.push({ x: d[0], y: hy, z: f, sx: d[1], sy: hh, sz: WT, c });
          } else {
            WL.push({ x: f, y: hy, z: d[0], sx: WT, sy: hh, sz: d[1], c });
          }
        }
      });
    };

    // ---- furniture helpers ----
    const bedAt = (x: number, z: number, ry: number, col = 0x5aa7e8) => {
      const p = (lx: number, lz: number): [number, number] => {
        const r = rot(lx, lz, ry);
        return [x + r[0], z + r[1]];
      };
      let q = p(0, 0);
      fb(q[0], 0.55, q[1], 2, 0.5, 4.4, 0x9aa5ad, ry);
      fb(q[0], 0.93, q[1], 1.8, 0.26, 4.0, col, ry);
      q = p(0, -1.5);
      fb(q[0], 1.15, q[1], 1.2, 0.2, 0.8, 0xffffff, ry);
      q = p(0, -2.2);
      fb(q[0], 1.0, q[1], 2, 1.2, 0.15, 0x7a858d, ry);
      const sw = Math.abs(Math.sin(ry)) > 0.5;
      addB(x, z, sw ? 4.6 : 2.2, sw ? 2.2 : 4.6, 1.5);
    };

    const chairAt = (x: number, z: number, ry: number, col = 0x2f6fb5) => {
      fb(x, 0.5, z, 0.8, 0.12, 0.8, col, ry);
      const r = rot(0, -0.4, ry);
      fb(x + r[0], 0.95, z + r[1], 0.8, 0.8, 0.1, col, ry);
    };

    const benchAt = (x: number, z: number, len: number, ry = 0, col = 0x2f6fb5) => {
      fb(x, 0.55, z, len, 0.14, 0.9, col, ry);
      const r = rot(0, -0.45, ry);
      fb(x + r[0], 1, z + r[1], len, 0.7, 0.12, col, ry);
      const sw = Math.abs(Math.sin(ry)) > 0.5;
      addB(x, z, sw ? 1 : len, sw ? len : 1, 1.2);
    };

    const deskAt = (
      x: number,
      z: number,
      w: number,
      d: number,
      col = 0xf4f7f9,
      h = 1.1,
    ) => {
      fb(x, h / 2, z, w, h, d, col);
      addB(x, z, w, d, h);
    };

    const plant = (x: number, z: number, s = 1) => {
      cyl(0.5 * s, 0.7 * s, M(0x8a5a36, 0.8), x, 0.35 * s, z);
      sph(0.9 * s, M(0x2f8f4a, 0.9), x, 1.5 * s, z);
      addC(x, z, 0.7 * s);
    };

    const tableAt = (x: number, z: number) => {
      TBT.push({ x, y: 1.0, z, sx: 1.2, sy: 0.12, sz: 1.2, c: 0xf5f1e6 });
      TBS.push({ x, y: 0.5, z, sx: 0.18, sy: 1, sz: 0.18, c: 0x7a858d });
      chairAt(x + 1.7, z, -PI / 2, 0xe08a3c);
      chairAt(x - 1.7, z, PI / 2, 0xe08a3c);
      chairAt(x, z + 1.7, PI, 0xe08a3c);
      chairAt(x, z - 1.7, 0, 0xe08a3c);
      addC(x, z, 1.4);
    };

    const ln = (x0: number, z0: number, x1: number, z1: number, c: number) =>
      FL.push({
        x: (x0 + x1) / 2,
        y: 0.09,
        z: (z0 + z1) / 2,
        sx: Math.abs(x1 - x0) || 0.5,
        sy: 0.02,
        sz: Math.abs(z1 - z0) || 0.5,
        c,
      });

    // ---- shell: masses, slabs, floor ----
    const ceilM = TM('hospital_ceiling', 0xf2f5f7, 0.6, [24, 16], 0.8);
    ceilM.emissive.set(0xcfd6db);
    ceilM.emissiveIntensity = 0.6;
    const slab = (x0: number, x1: number, z0: number, z1: number, y: number) => {
      bx(x1 - x0, 0.4, z1 - z0, ceilM, (x0 + x1) / 2, y, (z0 + z1) / 2);
      RAY_SOLIDS.push({ minX: x0, maxX: x1, minY: y - 0.25, maxY: y + 0.25, minZ: z0, maxZ: z1 });
    };
    slab(-110.25, -30, 395.75, 560.25, 5.2);
    slab(30, 110.25, 395.75, 560.25, 5.2);
    slab(-30, 30, 440, 500, 5.2);
    slab(-30, 30, 395.75, 440, 11.2);
    mass(-110.25, -30, 395.75, 560.25, 5.4, 17);
    mass(30, 110.25, 395.75, 560.25, 5.4, 17);
    mass(-30, 30, 440, 500, 5.4, 17);
    mass(-22, 22, 398, 432, 11.4, 34);
    bx(46, 0.8, 36, HROOF, 0, 34.4, 415);
    cyl(0.2, 12, M(0xcfd8dc, 0.3, 0.6), 0, 41, 415);
    sph(0.5, E(0xff2020, 3), 0, 47.2, 415);
    GLOWP.push(0, 47, 415);
    sign('桜総合病院  SAKURA GENERAL HOSPITAL', 40, 5, 0, 29.5, 397.7, PI, '#0b3d7a', '#ffffff');
    bx(11, 11, 0.5, E(0xffffff, 0.8), 0, 20, 397.6);
    bx(3.2, 9, 0.6, E(0xe01b2b, 2), 0, 20, 397.3);
    bx(9, 3.2, 0.6, E(0xe01b2b, 2), 0, 20, 397.3);
    sign('EMERGENCY 救急', 12, 1.85, 77, 7.2, 395.7, PI, '#b3121a', '#ffffff');

    const flm = FM(0xffffff, -3);
    flm.roughness = 0.35;
    flm.emissive = new THREE.Color(0x7d8991);
    flm.emissiveIntensity = 0.5;
    {
      const c = cvs(64, 64);
      const x = c.getContext('2d')!;
      x.fillStyle = '#dde5ea';
      x.fillRect(0, 0, 64, 64);
      x.fillStyle = '#c9d4db';
      x.fillRect(0, 0, 32, 32);
      x.fillRect(32, 32, 32, 32);
      const t = ct(c);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(55, 41);
      flm.map = flm.emissiveMap = t;
    }
    loadInto(flm, 'hospital_floor', [55, 41], 0.45);
    flat(220.5, 164.5, 0, 0.06, 478, flm);

    // ---- exterior walls ----
    ext('z', 396, -110, -30, [], 5);
    ext('z', 396, -30, 30, [[0, 14]], 11);
    ext('z', 396, 30, 110, [[77, 8]], 5);
    ext('z', 560, -110, 110, [[0, 8]], 5);
    ext('x', -110, 396, 560, [[446, 6]], 5);
    ext('x', 110, 396, 560, [[412, 8], [446, 6]], 5);
    dlab('z', 396, [77, 8, 'EMERGENCY 救急', 1, '#b3121a'], 5);
    dlab('x', 110, [412, 8, 'AMBULANCE 救急搬送', -1, '#b3121a'], 5);
    dlab('x', 110, [446, 6, 'EXIT 出口', -1, '#1f8a4a'], 5);
    dlab('x', -110, [446, 6, 'EXIT 出口', 1, '#1f8a4a'], 5);
    dlab('z', 560, [0, 8, 'EXIT 出口', -1, '#1f8a4a'], 5);
    ns(bx(14, 5.6, 0.3, glassM, 0, 8.4, 396));
    [-5.6, 5.6].forEach((x) => ns(bx(3.2, 4.6, 0.12, glassM, x, 2.4, 396.1)));

    // ---- interior walls ----
    wall('z', 440, -110, -30, [[-70, 6, '食堂 CAFETERIA', 1]]);
    wall('z', 440, 30, 110, [[70, 6, 'ER 救急', 1, '#b3121a']], 5, 0xf9ecec, 0xd62839);
    wall('x', -30, 396, 440, [[418, 6, '食堂 CAFETERIA', 1]], 11);
    wall('x', 30, 396, 440, [[418, 6, 'ER 救急', -1, '#b3121a']], 11, 0xf9ecec, 0xd62839);
    wall('z', 452, -110, 110, [
      [-100, 5, 'WARD 101 病棟', 1],
      [-80, 5, 'WARD 102 病棟', 1],
      [-60, 5, 'WARD 103 病棟', 1],
      [-40, 5, 'WARD 104 病棟', 1],
      [-18, 5, 'PHARMACY 薬局', 1, '#1f8a4a'],
      [0, 12],
      [18, 5, 'DOCTORS 診察室', 1],
      [44, 5, 'LAB 検査室', 1, '#6a3fb0'],
      [72, 5, 'X-RAY 放射線', 1, '#0f7f9c'],
      [98, 5, 'MRI 画像診断', 1, '#0f7f9c'],
    ]);
    [-90, -70, -50, -6, 6, 58, 86].forEach((x) => wall('x', x, 452, 500));
    wall('x', -30, 452, 560, [[506, 6, '中庭 GARDEN', -1, '#2f7d3a']]);
    wall('x', 30, 452, 560, [[506, 6, '中庭 GARDEN', 1, '#2f7d3a']]);
    wall('z', 500, -110, -6);
    wall('z', 500, 6, 110);
    wall('z', 512, -110, -30, [
      [-90, 6, 'ICU 集中治療', -1, '#c25a12'],
      [-50, 6, 'SURGERY 手術室', -1, '#0f8a8a'],
    ]);
    wall('z', 512, 30, 110, [
      [50, 6, 'OT-2 手術室', -1, '#0f8a8a'],
      [90, 6, 'MATERNITY 産科', -1, '#c2407e'],
    ]);
    wall('x', -70, 512, 560);
    wall('x', 70, 512, 560);

    // ---- LOBBY ----
    deskAt(0, 421, 18, 2.2);
    fb(0, 0.6, 419.8, 18, 1.0, 0.2, 0xd62839);
    fb(0, 1.15, 421, 18.4, 0.1, 2.6, 0x3b4a58);
    [-3.5, 3.5].forEach((x) => fb(x, 1.45, 422.2, 0.9, 0.6, 0.08, 0x1a1f2a));
    [-6.5, 6.5].forEach((x) => cyl(0.15, 6, M(0xcfd8dc, 0.3, 0.6), x, 3, 421));
    sign('受付  RECEPTION', 12, 1.85, 0, 5.4, 421, 0, '#0b3d7a', '#ffffff');
    benchAt(-17, 406, 10);
    benchAt(17, 406, 10);
    benchAt(-17, 412, 10);
    benchAt(17, 412, 10);
    [-18, 18].forEach((x) => {
      cyl(0.9, 11, M(0xf3f6f8, 0.5), x, 5.5, 432);
      addC(x, 432, 0.9);
    });
    plant(-27, 400);
    plant(27, 400);
    plant(-27, 436);
    plant(27, 436);
    {
      const c = cvs(256, 256);
      const x = c.getContext('2d')!;
      x.fillStyle = '#ffffff';
      x.beginPath();
      x.arc(128, 128, 124, 0, TAU);
      x.fill();
      x.fillStyle = '#d62839';
      x.fillRect(100, 40, 56, 176);
      x.fillRect(40, 100, 176, 56);
      x.strokeStyle = '#0b3d7a';
      x.lineWidth = 8;
      x.beginPath();
      x.arc(128, 128, 118, 0, TAU);
      x.stroke();
      ns(
        mesh(
          new THREE.PlaneGeometry(10, 10).rotateX(-PI / 2),
          new THREE.MeshBasicMaterial({
            map: ct(c),
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -5,
            polygonOffsetUnits: -5,
          }),
          0,
          0.1,
          408,
        ),
      );
    }
    {
      const c = cvs(512, 640);
      const x = c.getContext('2d')!;
      x.fillStyle = '#0b3d7a';
      x.fillRect(0, 0, 512, 640);
      x.fillStyle = '#fff';
      x.font = 'bold 40px sans-serif';
      x.textAlign = 'center';
      x.fillText('DIRECTORY 案内', 256, 64);
      [
        ['ER 救急', 'East →'],
        ['Wards 病棟', '← West'],
        ['Pharmacy 薬局', 'Centre'],
        ['Lab / X-Ray / MRI', 'East'],
        ['Garden 中庭', 'Centre'],
        ['ICU / Surgery / OT', 'via Garden'],
        ['Cafeteria 食堂', '← West'],
      ].forEach((r, i) => {
        x.font = 'bold 28px sans-serif';
        x.fillStyle = '#fff';
        x.textAlign = 'left';
        x.fillText(r[0], 24, 140 + i * 68);
        x.textAlign = 'right';
        x.fillStyle = '#ffd98a';
        x.fillText(r[1], 488, 140 + i * 68);
        x.fillStyle = 'rgba(255,255,255,.5)';
        x.fillRect(20, 158 + i * 68, 472, 2);
      });
      const b = ns(
        mesh(
          new THREE.PlaneGeometry(6, 7.5),
          new THREE.MeshBasicMaterial({ map: ct(c) }),
          29.7,
          4.6,
          408,
        ),
      );
      b.rotation.y = -PI / 2;
    }

    // ---- CAFETERIA ----
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 3; j++) tableAt(-100 + i * 16, 404 + j * 12);
    }
    deskAt(-96, 436.2, 24, 2.2, 0xdfe6ea);
    bx(23, 0.9, 1.9, E(0xffd98a, 0.7), -96, 1.55, 436.2);
    sign('CAFETERIA 食堂', 8, 1.25, -96, 3.4, 439.7, PI, '#7a3a10', '#ffe0a0');
    plant(-106, 400);
    plant(-34, 400);

    // ---- ER ----
    deskAt(77, 406, 9, 1.8, 0xf9ecec);
    fb(77, 1.15, 406, 9.4, 0.1, 2.2, 0xd62839);
    fb(75, 1.5, 406.4, 0.9, 0.6, 0.08, 0x1a1f2a);
    [38, 46, 54, 62, 82, 90, 98].forEach((x, i) => {
      bedAt(x, 436.6, PI, i % 2 ? 0x7ad4e8 : 0xf2f5f7);
      bx(0.9, 0.55, 0.1, E(0x40ff90, 1.5), x, 2.6, 439.6);
    });
    [42, 50, 58, 86, 94].forEach((x) => fb(x, 2.0, 436.6, 0.08, 2.4, 4.6, 0xbfe6d0));
    fb(34, 0.7, 428, 1.2, 1.4, 0.8, 0xd62839);
    addB(34, 428, 1.2, 0.8, 1.4);
    benchAt(94, 404, 8, 0, 0xd62839);
    benchAt(60, 404, 8, 0, 0xd62839);

    // ---- WARDS ----
    [-100, -80, -60, -40].forEach((c) =>
      [465, 485].forEach((z) => {
        bedAt(c - 7.3, z, PI / 2);
        bedAt(c + 7.3, z, -PI / 2);
      }),
    );

    // ---- LAB / X-RAY / MRI ----
    deskAt(44, 497.3, 24, 1.8, 0xdfe6ea);
    deskAt(33.2, 475, 1.8, 24, 0xdfe6ea);
    deskAt(54.8, 475, 1.8, 24, 0xdfe6ea);
    [464, 472, 480, 488].forEach((z, i) => {
      fb(33.2, 1.35, z, 0.8, 0.5, 0.8, 0x58d0ff);
      fb(54.8, 1.35, z, 0.8, 0.5, 0.8, i % 2 ? 0x8a4fd1 : 0x58d0ff);
    });
    fb(72, 0.5, 478, 1.4, 1, 3.6, 0xdfe6ea);
    addB(72, 478, 1.6, 3.8, 1.2);
    fb(72, 2.5, 488, 0.8, 5, 0.8, 0xc9d1d6);
    addB(72, 488, 1, 1, 5);
    fb(72, 4.7, 483, 0.7, 0.6, 10, 0xc9d1d6);
    fb(72, 4.0, 478, 1.6, 0.9, 1.4, 0x7a858d);
    deskAt(80, 460, 4, 1.5);
    fb(80, 1.5, 460, 0.9, 0.6, 0.08, 0x1a1f2a);
    mesh(new THREE.TorusGeometry(2.3, 0.95, 12, 28), M(0xf2f5f7, 0.35, 0.1), 98, 3.2, 482);
    fb(98, 1.9, 477, 1.1, 0.2, 6.5, 0xdfe6ea);
    fb(98, 0.9, 474, 0.6, 1.8, 0.6, 0x7a858d);
    addC(98, 482, 3.4);
    addB(98, 477, 1.2, 6.5, 2);

    // ---- PHARMACY / DOCTORS ----
    fb(-29.4, 2.2, 476, 0.3, 4.2, 42, 0xcdd6dc);
    addB(-29, 476, 1.4, 42, 4);
    [1.2, 2.3, 3.4].forEach((y) => {
      for (let z = 457; z <= 495; z += 2) {
        fb(
          -28.8,
          y,
          z,
          0.6,
          0.8,
          1.5,
          [0xff5c93, 0xffd23f, 0x3bceac, 0x4cc9f0, 0xff9f1c][((z + y * 3) | 0) % 5],
        );
      }
    });
    deskAt(-17, 487, 14, 1.4);
    sign('PHARMACY 薬局', 9, 1.4, -18, 3.4, 499.7, PI, '#1f8a4a', '#ffffff');
    deskAt(14, 475, 6, 1.5);
    chairAt(14, 473.3, 0);
    chairAt(14, 477.2, PI);
    deskAt(14, 490, 6, 1.5);
    chairAt(14, 488.3, 0);
    chairAt(14, 492.2, PI);
    bedAt(27.4, 466, -PI / 2, 0xf2f5f7);

    // ---- SPINE corridor ----
    [-5, 5].forEach((x) => {
      benchAt(x, 462, 4, x > 0 ? -PI / 2 : PI / 2);
      benchAt(x, 486, 4, x > 0 ? -PI / 2 : PI / 2);
    });

    // ---- ICU / SURGERY / OT / MATERNITY ----
    [-105, -99, -81, -75].forEach((x) => {
      bedAt(x, 514.6, 0, 0xffa65a);
      bx(0.9, 0.55, 0.1, E(0x40ff90, 1.5), x, 2.4, 512.5);
    });
    [-105, -98, -91, -84, -77].forEach((x) => {
      bedAt(x, 557.4, PI, 0xffa65a);
      bx(0.9, 0.55, 0.1, E(0x40ff90, 1.5), x, 2.4, 559.6);
    });
    deskAt(-90, 537, 8, 2);
    chairAt(-90, 535.2, 0, 0x7a858d);
    const ot = (cx: number) => {
      fb(cx, 0.95, 536, 1.3, 0.15, 3, 0x9aa5ad);
      fb(cx, 0.45, 536, 0.5, 0.9, 0.5, 0x7a858d);
      addB(cx, 536, 1.5, 3.2, 1.2);
      cyl(1.3, 0.25, E(0xfffbe8, 2.2), cx, 4.0, 536);
      cyl(0.1, 1, M(0xcfd8dc, 0.3, 0.6), cx, 4.6, 536);
      fb(cx - 5, 0.9, 544, 1.4, 1.8, 1.2, 0x6aa3b8);
      addB(cx - 5, 544, 1.4, 1.2, 1.8);
      fb(cx + 3.5, 0.6, 532, 2, 1.2, 1, 0xdfe6ea);
      addB(cx + 3.5, 532, 2, 1, 1.2);
      deskAt(cx, 558.4, 10, 1.2, 0xcdd6dc);
      bx(1.6, 1, 0.1, E(0x58d0ff, 1.4), cx + 4, 2.6, 559.6);
    };
    ot(-50);
    ot(50);
    [522, 534, 546].forEach((z) => {
      bedAt(72.6, z, PI / 2, 0xffc2dc);
      bedAt(107.4, z, -PI / 2, 0xffc2dc);
      fb(75.8, 0.6, z, 1, 0.9, 1.8, 0xffd1e6);
      fb(104.2, 0.6, z, 1, 0.9, 1.8, 0xffd1e6);
    });

    // ---- GARDEN ----
    flat(60, 60, 0, 0.075, 530, loadInto(FM(0x6fa05a, -4), 'grass_night', [8, 8], 0.3));
    flat(5, 58, 0, 0.085, 531, loadInto(FM(0xb7aa9a, -5), 'plaza_stone', [1, 10], 0.15));
    ns(
      disc(
        6.5,
        -16,
        0.1,
        528,
        water(
          loadInto(
            new THREE.MeshStandardMaterial({
              color: 0x3a89a8,
              roughness: 0.1,
              metalness: 0.4,
              polygonOffset: true,
              polygonOffsetFactor: -6,
              polygonOffsetUnits: -6,
            }),
            'lake_water',
            [1.5, 1.5],
            0.45,
          ),
        ),
        32,
      ),
    );
    addC(-16, 528, 6.6);
    [
      [17, 514],
      [17, 546],
      [-20, 548],
      [-18, 510],
    ].forEach((a) => addTreeFn(a[0], a[1], 1.2));
    addBench(8, 520, PI / 2);
    addBench(-8, 540, -PI / 2);
    LAMPS.push([10, 508], [-10, 552], [10, 552], [-10, 508]);

    // ---- floor guide lines ----
    ln(0, 417, 70, 417, 0xd62839);
    ln(70, 417, 70, 410, 0xd62839);
    ln(0, 417, -60, 417, 0xf2a31b);
    ln(-100, 446, 100, 446, 0x2b7fd1);
    ln(0, 452, 0, 500, 0x2fa45a);

    // ---- ceiling lights ----
    const lgAuto = (x0: number, x1: number, z0: number, z1: number, y: number) => {
      const nx = Math.max(1, Math.round((x1 - x0) / 10));
      const nz = Math.max(1, Math.round((z1 - z0) / 10));
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < nz; j++) {
          LP.push({
            x: x0 + ((i + 0.5) * (x1 - x0)) / nx,
            y,
            z: z0 + ((j + 0.5) * (z1 - z0)) / nz,
            sx: 3,
            sy: 0.06,
            sz: 0.9,
          });
        }
      }
    };
    const RM: Array<[number, number, number, number]> = [
      [-110, -30, 396, 440],
      [30, 110, 396, 440],
      [-110, 110, 440, 452],
      [-6, 6, 452, 500],
      [-30, -6, 452, 500],
      [6, 30, 452, 500],
      [-110, -30, 500, 512],
      [30, 110, 500, 512],
      [-110, -70, 512, 560],
      [-70, -30, 512, 560],
      [30, 70, 512, 560],
      [70, 110, 512, 560],
      [30, 58, 452, 500],
      [58, 86, 452, 500],
      [86, 110, 452, 500],
    ];
    [-110, -90, -70, -50].forEach((x) => RM.push([x, x + 20, 452, 500]));
    RM.forEach((r) => lgAuto(r[0], r[1], r[2], r[3], 4.96));
    lgAuto(-30, 30, 396, 440, 10.96);

    inst(BOX, WMAT, WL);
    inst(BOX, FUR, FA);
    inst(BOX, FUR, FL, false);
    inst(BOX, E(0xfff6dc, 1.8), LP, false);
    inst(CYL, FUR, TBT);
    inst(CYL, FUR, TBS);

    // ================= EXTERIOR =================
    const sideM = loadInto(FM(0xb4a39a, -1), 'sidewalk', [3, 32], 0.15);
    flat(18, 185, 0, 0.03, 252.5, sideM);
    const am = FM(0x2f2d3a, -2);
    am.roughness = 0.6;
    loadInto(am, 'asphalt_wet', [1.5, 23], 0.22);
    flat(12, 185, 0, 0.06, 252.5, am);
    {
      const lm = FM(0xffffff, -3);
      lm.transparent = true;
      lm.roughness = 0.6;
      loadInto(lm, 'road_lanes', [1, 185 / 16], 0.2);
      flat(12, 185, 0, 0.075, 252.5, lm);
      const cw = FM(0xffffff, -4);
      cw.transparent = true;
      loadInto(cw, 'crosswalk', [1, 1], 0.25);
      flat(12, 3.4, 0, 0.09, 330, cw);
    }
    disc(20.5, 0, 0.062, 362, am, 48);
    flat(70, 14, 0, 0.064, 389, am);
    flat(120, 12, 90, 0.066, 388, am);
    flat(38, 50, 129, 0.068, 418, am);
    flat(92, 50, -92, 0.07, 368, am);
    disc(11, 0, 0.1, 362, loadInto(FM(0x6fa05a, -4), 'grass_night', [6, 6], 0.3), 40);

    // fountain
    cyl(6, 0.9, STONEM, 0, 0.45, 362);
    ns(
      disc(
        5.4,
        0,
        0.95,
        362,
        water(
          loadInto(
            new THREE.MeshStandardMaterial({
              color: 0x3a89a8,
              roughness: 0.1,
              metalness: 0.4,
              polygonOffset: true,
              polygonOffsetFactor: -6,
              polygonOffsetUnits: -6,
            }),
            'lake_water',
            [1.5, 1.5],
            0.45,
          ),
        ),
        32,
      ),
    );
    cyl(0.5, 4, STONEM, 0, 2.6, 362);
    sph(0.8, E(0x9be7ff, 2), 0, 5, 362);
    GLOWP.push(0, 5, 362);
    addC(0, 362, 6.6);

    // gate + fence + PVP zone gateway visual cue
    [-11.2, 11.2].forEach((x) => {
      bx(2.4, 7, 2.4, STONEM, x, 3.5, 336);
      addB(x, 336, 2.4, 2.4, 7);
      // Crimson PVP beacon sphere atop gate pillars
      sph(0.55, E(0xff2d55, 2.8), x, 7.55, 336);
      GLOWP.push(x, 7.6, 336);
    });
    bx(24.8, 3.4, 0.9, M(0x0b3d7a, 0.6), 0, 7.7, 336);
    sign(
      '桜総合病院 SAKURA GENERAL HOSPITAL',
      22,
      2.8,
      0,
      7.7,
      335.5,
      PI,
      '#0b3d7a',
      '#ffffff',
    );
    // PVP Zone overhead banner + glowing threshold line at z=336
    sign(
      '⚔️ PVP COMBAT ZONE · WEAPONS ACTIVE INSIDE ⚔️',
      20,
      1.65,
      0,
      5.5,
      335.4,
      PI,
      '#991b1b',
      '#fde047',
    );
    sign(
      '🛡️ EXITING TO SAFE ZONE · WEAPONS REMOVED',
      18,
      1.45,
      0,
      5.5,
      336.6,
      0,
      '#065f46',
      '#a7f3d0',
    );
    const pvpLineMat = new THREE.MeshStandardMaterial({
      color: 0xff2d55,
      emissive: 0xff2d55,
      emissiveIntensity: 2.2,
      roughness: 0.3,
    });
    bx(20, 0.08, 0.55, pvpLineMat, 0, 0.08, 336);
    HOSP_ANIM.push((_, t) => {
      pvpLineMat.emissiveIntensity = 1.5 + Math.sin(t * 4.5) * 0.9;
    });

    {
      const FP: InstSpec[] = [];
      const rail = M(0x3a3f4e, 0.5, 0.5);
      const fence = (x0: number, z0: number, x1: number, z1: number) => {
        const L = Math.hypot(x1 - x0, z1 - z0);
        const n = Math.ceil(L / 4);
        const ax = Math.abs(x1 - x0) > Math.abs(z1 - z0);
        const mx = (x0 + x1) / 2;
        const mz = (z0 + z1) / 2;
        for (let i = 0; i <= n; i++) {
          FP.push({
            x: x0 + ((x1 - x0) * i) / n,
            y: 0.9,
            z: z0 + ((z1 - z0) * i) / n,
            sx: 0.12,
            sy: 1.8,
            sz: 0.12,
          });
        }
        [0.6, 1.5].forEach((y) => bx(ax ? L : 0.08, 0.08, ax ? 0.08 : L, rail, mx, y, mz));
        addB(mx, mz, ax ? L : 0.4, ax ? 0.4 : L, 1.8);
      };
      fence(-150, 336, -10, 336);
      fence(10, 336, 150, 336);
      fence(-150, 336, -150, 690);
      fence(150, 336, 150, 690);
      fence(-150, 690, 150, 690);
      inst(BOX, rail, FP, false);

      // Perimeter PVP corner beacons
      [
        [-150, 336],
        [150, 336],
        [-150, 690],
        [150, 690],
      ].forEach(([cx, cz]) => {
        cyl(0.18, 4.4, rail, cx, 2.2, cz);
        sph(0.45, E(0xff2d55, 2.4), cx, 4.6, cz);
        GLOWP.push(cx, 4.6, cz);
      });
    }

    // entrance canopy
    {
      const cm = M(0xf3f6f8, 0.5, 0.2);
      bx(34, 0.6, 16, cm, 0, 6.2, 388);
      bx(34, 3.5, 0.6, M(0x0b3d7a, 0.6), 0, 7.95, 380);
      sign('桜総合病院 SAKURA GENERAL HOSPITAL', 28, 3.5, 0, 7.95, 379.65, PI, '#0b3d7a', '#ffffff');
      [-15, 15].forEach((x) => {
        cyl(0.45, 6, cm, x, 3, 381);
        addC(x, 381, 0.6);
      });
      bx(30, 0.06, 14, E(0xfff0cf, 1.6), 0, 5.85, 388);
    }

    // ER canopy + ambulance bay
    {
      const rm = M(0xb3121a, 0.6);
      bx(14, 0.4, 7, rm, 77, 5.6, 392.5);
      [71, 83].forEach((x) => {
        cyl(0.3, 5.6, M(0xcfd8dc, 0.3, 0.6), x, 2.8, 389);
      });
      bx(38, 0.5, 46, M(0xf3f6f8, 0.5, 0.2), 129, 6.2, 418);
      bx(38, 2.6, 0.4, rm, 129, 7.75, 395);
      sign('AMBULANCE 救急搬送', 18, 2.5, 129, 7.75, 394.7, PI, '#b3121a', '#ffffff');
      [396, 418, 440].forEach((z) => cyl(0.4, 6, M(0xcfd8dc, 0.3, 0.6), 146, 3, z));
      const ambu = (x: number, z: number) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        root.add(g);
        const wh = M(0xf5f5f5, 0.4, 0.2);
        const tyre = M(0x1b1d24, 0.5, 0.5);
        bx(2.5, 2.4, 3.8, wh, 0, 1.9, -0.8, g);
        bx(2.4, 1.7, 1.8, wh, 0, 1.45, 2.1, g);
        bx(2.52, 0.4, 5.6, M(0xd62839, 0.5), 0, 1.3, 0, g);
        bx(2.0, 0.8, 0.1, M(0x9fb7c9, 0.2, 0.5), 0, 1.9, 3.02, g);
        bx(0.7, 0.25, 0.4, E(0x2a6cff, 3), -0.6, 3.2, -1.6, g);
        bx(0.7, 0.25, 0.4, E(0xff2a2a, 3), 0.6, 3.2, -1.6, g);
        [-1, 1].forEach((s) => {
          bx(0.1, 1.2, 0.35, E(0xe01b2b, 2), s * 1.27, 2.3, -1, g);
          bx(0.1, 0.35, 1.2, E(0xe01b2b, 2), s * 1.27, 2.3, -1, g);
          [-1.8, 1.8].forEach((dz) => {
            cyl(0.5, 0.3, tyre, s * 1.25, 0.5, dz, g).rotation.z = PI / 2;
          });
        });
        addB(x, z, 3, 6.4, 3);
      };
      ambu(135, 402);
      ambu(135, 430);
    }

    // helipad
    {
      const c = cvs(256, 256);
      const x = c.getContext('2d')!;
      x.fillStyle = '#2a2f3a';
      x.beginPath();
      x.arc(128, 128, 126, 0, TAU);
      x.fill();
      x.strokeStyle = '#ffd23f';
      x.lineWidth = 10;
      x.beginPath();
      x.arc(128, 128, 112, 0, TAU);
      x.stroke();
      x.fillStyle = '#fff';
      x.font = 'bold 150px sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText('H', 128, 136);
      const t = ct(c);
      const hm = new THREE.MeshStandardMaterial({
        map: t,
        emissiveMap: t,
        emissive: 0xffffff,
        emissiveIntensity: 0.5,
        roughness: 0.6,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });
      ns(mesh(new THREE.CircleGeometry(8, 40).rotateX(-PI / 2), hm, -70, 17.05, 478));
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10;
        sph(0.25, E(0x55ffaa, 2), -70 + Math.cos(a) * 8.2, 17.25, 478 + Math.sin(a) * 8.2);
      }
      GLOWP.push(-70, 17.6, 478);
    }

    // parking
    {
      const CB: InstSpec[] = [];
      const CC: InstSpec[] = [];
      const PL: InstSpec[] = [];
      const COL = [0xd7263d, 0xf5f5f0, 0x1f6fd1, 0xffd23f, 0x2d3a4a, 0x3bceac, 0xff7a3d];
      for (let i = 0; i < 12; i++) {
        [352, 384].forEach((z) => {
          const x = -135 + i * 7.7;
          PL.push({ x, y: 0.1, z, sx: 0.15, sy: 0.02, sz: 5.4 });
          if (i < 11 && hr() > 0.35) {
            const cx = x + 3.85;
            CB.push({ x: cx, y: 0.75, z, sx: 2, sy: 0.8, sz: 4.4, c: COL[(hr() * 7) | 0] });
            CC.push({ x: cx, y: 1.45, z, sx: 1.7, sy: 0.7, sz: 2.3 });
            addB(cx, z, 2.2, 4.6, 1.8);
          }
        });
      }
      inst(BOX, M(0xf4efe6, 0.8), PL, false);
      inst(BOX, M(0xffffff, 0.35, 0.4), CB);
      inst(BOX, M(0x9fb7c9, 0.2, 0.5), CC);
    }

    // flags + lamps
    [-40, 40].forEach((x) => {
      cyl(0.12, 12, M(0xcfd8dc, 0.3, 0.6), x, 6, 372);
      sign('✚', 2.4, 1.5, x + 1.3, 11, 372, 0, '#ffffff', '#d62839');
    });
    for (let z = 172; z <= 332; z += 24) LAMPS.push([-8.5, z], [8.5, z]);
    LAMPS.push(
      [-24, 388],
      [24, 388],
      [-60, 388],
      [60, 388],
      [100, 388],
      [-100, 340],
      [-60, 340],
      [60, 340],
      [100, 340],
    );

    // trees
    for (let x = -140; x <= 140; x += 20) {
      if (Math.abs(x) < 26) continue;
      addTreeFn(x, 342, 1.2);
    }
    for (let z = 460; z <= 560; z += 25) {
      [-135, 135].forEach((x) => addTreeFn(x, z + hg(-3, 3), 1.3));
    }
    for (let z = 410; z <= 440; z += 25) addTreeFn(-135, z, 1.3);
    for (let x = -130; x <= 130; x += 26) {
      for (let z = 585; z <= 680; z += 24) {
        const tx = x + hg(-4, 4);
        const tz = z + hg(-4, 4);
        const ts = hg(1, 1.5);
        if (
          tz < 630 &&
          (Math.abs(tx) < 10 || (tx > -80 && tx < -30) || (tx > 65 && tx < 135))
        ) {
          continue;
        }
        addTreeFn(tx, tz, ts);
      }
    }
    for (let i = 0, k = 0; i < 90 && k < 900; k++) {
      const x = hg(-430, 290);
      const z = hg(330, 765);
      if (Math.abs(x) < 165 && z < 705) continue;
      addTreeFn(x, z, hg(0.8, 1.5));
      i++;
    }
    for (let x = -430; x <= 290; x += 11) addTreeFn(x + hg(-2, 2), 772, 1.4);
  }

  // ================= HOSPITAL ADD-ON: ROOFTOP + HELI + SKELETONS + PROPS + REAR ANNEX =================
  {
    const R = 17;
    const TOR = new THREE.TorusGeometry(1, 0.09, 6, 16);
    const addRB = (x: number, z: number, w: number, d: number) =>
      BOXES.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h: -1, r: 1 });
    const PM = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
      emissive: 0x3d444c,
      emissiveIntensity: 0.45,
    });
    const BONE = TM('hosp_bone', 0xf0e6cc, 0.25, [1, 1], 0.7);
    BONE.emissive.set(0x6b6454);
    BONE.emissiveIntensity = 0.5;
    const GL2 = new THREE.MeshStandardMaterial({
      color: 0x9be7ff,
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
      metalness: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const DK = M(0x22252e, 0.6, 0.4);
    const RAIL = M(0x3a3f4e, 0.5, 0.5);
    const AB: InstSpec[] = [];
    const AC: InstSpec[] = [];
    const AS: InstSpec[] = [];
    const BN: { sph: InstSpec[]; cyl: InstSpec[]; box: InstSpec[]; tor: InstSpec[] } = {
      sph: [],
      cyl: [],
      box: [],
      tor: [],
    };
    const STP: InstSpec[] = [];
    const ACU: InstSpec[] = [];

    const pb = (
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      c: number,
      ry = 0,
      rx = 0,
      rz = 0,
    ) => AB.push({ x, y, z, sx, sy, sz, c, ry, rx, rz });
    const pc = (
      x: number,
      y: number,
      z: number,
      r: number,
      h: number,
      c: number,
      rz = 0,
      rx = 0,
      ry = 0,
    ) => AC.push({ x, y, z, sx: r, sy: h, sz: r, c, rz, rx, ry });
    const ps = (
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      c: number,
    ) => AS.push({ x, y, z, sx, sy, sz, c });
    const poster = (
      key: string,
      txt: string,
      x: number,
      y: number,
      z: number,
      ry: number,
      w = 2.4,
      h = 3.2,
      bg = '#0b3d7a',
      fg = '#ffffff',
    ) => {
      const l = label(txt, w, h, bg, fg);
      l.position.set(x, y, z);
      l.rotation.y = ry;
      root.add(l);
      withTex(key, (t) => {
        (l.material as THREE.MeshBasicMaterial).map = t;
        (l.material as THREE.MeshBasicMaterial).needsUpdate = true;
      });
      return l;
    };

    // ---------- ROOFTOP: floors, stairs, parapet ----------
    SURF.push(
      { k: 'f', y: R, x0: -110.25, x1: -30, z0: 395.75, z1: 560.25 },
      { k: 'f', y: R, x0: 30, x1: 110.25, z0: 395.75, z1: 560.25 },
      { k: 'f', y: R, x0: -30, x1: 30, z0: 440, z1: 500 },
    );
    const stairM = TM('hosp_stairs_concrete', 0xb9b4c4, 0.3, [1, 1], 0.8);
    stairM.emissive.set(0x666b75);
    stairM.emissiveIntensity = 0.4;
    const stairs = (xc: number) => {
      const zA = 520;
      const zB = 548;
      const n = 34;
      const x0 = xc - 2.5;
      const x1 = xc + 2.5;
      const rise = (R - 0.3) / n;
      const rzz = (zB - zA) / n;
      const len = Math.hypot(zB - zA, R - 0.3);
      const ang = Math.atan2(R - 0.3, zB - zA);
      const lx = xc > 0 ? 114 : -114;
      const mid = (zA + zB) / 2;
      const ym = (0.3 + R) / 2;
      SURF.push(
        { k: 'r', ax: 'z', a0: zA, a1: zB, b: 0.3, H: R, n, x0, x1, z0: zA, z1: zB, dx: 0, dz: 0 },
        { k: 'f', y: R, x0: lx - 5, x1: lx + 5, z0: zB, z1: 560.5 },
      );
      for (let i = 0; i < n; i++) {
        const y = 0.3 + (i + 1) * rise;
        STP.push({ x: xc, y: y - 0.12, z: zA + (i + 0.5) * rzz, sx: 5, sy: 0.24, sz: rzz + 0.02 });
        pb(xc, y + 0.01, zA + i * rzz + 0.08, 5, 0.03, 0.14, 0xffd23f);
        if (i % 4 === 0) {
          [x0 + 0.06, x1 - 0.06].forEach((x) =>
            pb(x, y + 0.6, zA + (i + 0.5) * rzz, 0.07, 1.1, 0.07, 0x3a3f4e),
          );
        }
      }
      bx(5, 0.5, len, stairM, xc, ym - 0.38, mid).rotation.x = -ang;
      [x0 + 0.06, x1 - 0.06].forEach((x) => {
        bx(0.07, 0.07, len, RAIL, x, ym + 0.95, mid).rotation.x = -ang;
      });
      [x0 + 0.2, x1 - 0.2].forEach((x) =>
        [528, 538, 546].forEach((z) => {
          const h = 0.3 + ((z - zA) / (zB - zA)) * (R - 0.3) - 0.5;
          cyl(0.22, h, stairM, x, h / 2, z);
          addC(x, z, 0.35);
        }),
      );
      bx(10, 0.4, 12.5, stairM, lx, R - 0.2, 554.25);
      [
        [lx - 4.5, 550],
        [lx + 4.5, 550],
        [lx - 4.5, 559],
        [lx + 4.5, 559],
      ].forEach((a) => {
        cyl(0.3, R - 0.4, stairM, a[0], (R - 0.4) / 2, a[1]);
        addC(a[0], a[1], 0.4);
      });
      [xc - 3.2, xc + 3.2].forEach((px) => cyl(0.08, 3.6, RAIL, px, 1.8, 517.6));
      sign('屋上 ROOFTOP ↑', 6.5, 1, xc, 3.3, 517.6, PI, '#0b3d7a', '#ffffff');
      GLOWP.push(xc, 3, 517);
    };
    stairs(-116);
    stairs(116);

    const par = (
      ax: 'x' | 'z',
      f: number,
      a: number,
      b: number,
      gaps: Array<[number, number]> = [],
    ) => {
      let cur = a;
      gaps.concat([[b, b]]).forEach((g) => {
        if (g[0] > cur) {
          const m = (cur + g[0]) / 2;
          const L = g[0] - cur;
          if (ax === 'z') pb(m, R + 0.6, f, L, 1.2, 0.4, 0xcfd6dc);
          else pb(f, R + 0.6, m, 0.4, 1.2, L, 0xcfd6dc);
        }
        cur = g[1];
      });
    };
    par('z', 395.95, -110, -30);
    par('z', 560.05, -110, -30);
    par('x', -110.05, 396, 560, [[548, 560]]);
    par('x', -30.2, 396, 440);
    par('x', -30.2, 500, 560);
    par('z', 395.95, 30, 110);
    par('z', 560.05, 30, 110);
    par('x', 110.05, 396, 560, [[548, 560]]);
    par('x', 30.2, 396, 440);
    par('x', 30.2, 500, 560);
    par('z', 440.2, -30, 30);
    par('z', 499.8, -30, 30);

    // ---------- ROOF cover / equipment ----------
    const unit = (x: number, z: number, w: number, d: number, h: number, c: number) => {
      pb(x, R + h / 2, z, w, h, d, c);
      addRB(x, z, w, d);
    };
    const ACM = TM('hosp_ac', 0xaab2bd, 0.3, [1, 1], 0.6);
    ACM.emissive.set(0x555a62);
    ACM.emissiveIntensity = 0.4;
    [
      [-100, 405],
      [-88, 405],
      [-100, 425],
      [-60, 405],
      [-48, 405],
      [-100, 545],
      [-88, 545],
      [-48, 548],
      [-60, 548],
      [-100, 450],
      [-48, 455],
      [40, 405],
      [52, 405],
      [100, 410],
      [100, 425],
      [100, 545],
      [88, 545],
      [40, 548],
      [52, 548],
      [40, 470],
    ].forEach((a) => {
      ACU.push({ x: a[0], y: R + 1.1, z: a[1], sx: 4, sy: 2.2, sz: 3 });
      pc(a[0], R + 2.3, a[1], 1.1, 0.12, 0x2a2f3a);
      addRB(a[0], a[1], 4, 3);
    });
    [
      [-40, 420],
      [-40, 540],
      [100, 480],
    ].forEach((a) => {
      pc(a[0], R + 2.5, a[1], 2.2, 4, 0x7a5c40);
      pc(a[0], R + 4.6, a[1], 2.3, 0.3, 0x4a3a2c);
      [
        [-1.6, -1.6],
        [1.6, -1.6],
        [-1.6, 1.6],
        [1.6, 1.6],
      ].forEach((o) => pb(a[0] + o[0], R + 0.5, a[1] + o[1], 0.25, 1, 0.25, 0x4a3a2c));
      addRB(a[0], a[1], 4.6, 4.6);
    });
    [
      [80, 538, 0xd9822b],
      [96, 500, 0x2b78d9],
      [-50, 520, 0x2fa45a],
    ].forEach((a) => {
      unit(a[0], a[1], 6, 2.4, 2.6, a[2]);
      pb(a[0], R + 1.3, a[1] - 1.22, 5.6, 2.2, 0.05, 0x22252e);
    });
    [
      [-100, 520],
      [-97, 521.5],
      [-99, 524],
      [-45, 408],
      [-42, 409.5],
      [60, 540],
      [63, 541.5],
      [75, 422],
      [78, 423.5],
      [-50, 500],
      [-47, 502],
      [-60, 470],
      [60, 450],
      [64, 452],
    ].forEach((a, i) => {
      unit(a[0], a[1], 2.2, 2.2, 2.2, 0xc89b5a);
      if (i % 2) pb(a[0] + 0.3, R + 3.3, a[1], 1.6, 1.1, 1.6, 0xb98a4a);
    });
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < 6; i++) {
        pb(42 + i * 4.3, R + 1.0, 412 + r * 8, 4, 0.08, 2.2, 0x1b3a6b, 0, -0.5);
        pb(42 + i * 4.3, R + 0.5, 412 + r * 8, 0.1, 1, 0.1, 0x7a858d);
      }
      addRB(42 + 10.75, 412 + r * 8, 26, 2.2);
    }
    unit(0, 470, 6, 5, 3.2, 0xcfd6db);
    pb(0, R + 1.2, 467.45, 1.4, 2.4, 0.1, 0x2a2f3a);
    sign('ROOF ACCESS 屋上', 5, 0.8, 0, R + 2.7, 467.4, PI, '#0b3d7a', '#ffffff');
    pc(25, R + 1.3, 475, 0.12, 2.6, 0x7a858d);
    pc(25, R + 3.2, 475, 1.4, 0.15, 0xe8eef2, 0, 0.9);
    pb(25, R + 3.6, 474.3, 0.08, 0.08, 1, 0x7a858d);
    pc(100, R + 7, 450, 0.15, 14, 0xcfd8dc);
    sph(0.4, E(0xff2020, 3), 100, R + 14.2, 450);
    GLOWP.push(100, R + 14, 450);
    [
      [-104, 400],
      [-104, 556],
      [104, 400],
      [104, 556],
      [-34, 445],
      [34, 445],
    ].forEach((a) => {
      pc(a[0], R + 3, a[1], 0.1, 6, 0x3a3f4e);
      sph(0.35, E(0xfff0cf, 2.5), a[0], R + 6.2, a[1]);
      GLOWP.push(a[0], R + 6.2, a[1]);
    });
    [
      [-70, 420],
      [-70, 540],
      [70, 430],
      [70, 520],
    ].forEach((a) => {
      pc(a[0], R + 1.5, a[1], 0.6, 3, 0x8a939c);
      pc(a[0], R + 3.1, a[1], 0.8, 0.2, 0x5a636c);
      addRB(a[0], a[1], 1.2, 1.2);
    });

    // ---------- HELICOPTER ----------
    {
      const g = new THREE.Group();
      g.position.set(-70, R + 0.05, 478);
      root.add(g);
      const wh = M(0xf5f5f5, 0.35, 0.3);
      const rd = M(0xd62839, 0.5, 0.2);
      const gl = new THREE.MeshStandardMaterial({
        color: 0x1a2a3a,
        roughness: 0.1,
        metalness: 0.6,
        transparent: true,
        opacity: 0.75,
      });
      sph(1, wh, 0, 2.0, 0, g).scale.set(1.5, 1.35, 3.3);
      sph(1, gl, 0, 2.15, 2.2, g).scale.set(1.25, 1.0, 1.5);
      sph(1, rd, 0, 1.25, -0.2, g).scale.set(1.52, 0.45, 3.0);
      cone(0.62, 6.8, wh, 0, 2.3, -5.6, g).rotation.x = -PI / 2;
      bx(0.14, 2.0, 1.4, rd, 0, 3.1, -8.6, g);
      bx(2.6, 0.12, 0.8, wh, 0, 2.2, -8.3, g);
      cyl(0.18, 0.9, DK, 0, 3.55, 0, g);
      const rg = new THREE.Group();
      rg.position.set(0, 4.05, 0);
      g.add(rg);
      bx(9, 0.07, 0.38, DK, 0, 0, 0, rg);
      bx(0.38, 0.07, 9, DK, 0, 0, 0, rg);
      cyl(0.3, 0.22, DK, 0, 0.05, 0, rg);
      const tg = new THREE.Group();
      tg.position.set(0.25, 3.0, -8.7);
      g.add(tg);
      bx(0.05, 1.9, 0.16, DK, 0, 0, 0, tg);
      bx(0.05, 0.16, 1.9, DK, 0, 0, 0, tg);
      [-1, 1].forEach((s) => {
        cyl(0.07, 5.2, DK, s * 1.15, 0.3, 0.3, g).rotation.x = PI / 2;
        [-1.2, 1.4].forEach((z) => cyl(0.06, 1.3, DK, s * 1.05, 0.95, z, g));
        ns(bx(0.05, 0.7, 1.4, gl, s * 1.3, 2.35, 1.0, g));
        const l = label('✚ AIR AMBULANCE 救急ヘリ', 5, 1.8, null, '#d62839', '#ffffff');
        l.position.set(s * 1.56, 1.7, -0.6);
        l.rotation.y = (s * PI) / 2;
        g.add(l);
        withTex('hosp_heli_livery', (t) => {
          (l.material as THREE.MeshBasicMaterial).map = t;
          (l.material as THREE.MeshBasicMaterial).needsUpdate = true;
        });
      });
      addRB(-70, 475.4, 3.6, 12);
      HOSP_ANIM.push((dt, _t, _camX, camZ) => {
        if (typeof camZ === 'number' && camZ < 300) return;
        rg.rotation.y += dt * 1.2;
        tg.rotation.x += dt * 9;
      });
      pc(-60.5, R + 2, 470, 0.06, 4, 0xcfd8dc);
      const sk = new THREE.Group();
      sk.position.set(-60.5, R + 3.8, 470);
      root.add(sk);
      cone(0.4, 1.8, M(0xff7a1a, 0.7), 0.9, 0, 0, sk).rotation.z = -PI / 2;
      HOSP_ANIM.push((_, t, _camX, camZ) => {
        if (typeof camZ === 'number' && camZ < 300) return;
        sk.rotation.y = Math.sin(t * 0.7) * 0.6;
      });
    }

    // ---------- SKELETONS + ANATOMY ----------
    const skel = (x: number, z: number, ry = 0, s = 1, yo = 0) => {
      const W = (lx: number, ly: number, lz: number): [number, number, number] => {
        const r = rot(lx * s, lz * s, ry);
        return [x + r[0], yo + ly * s, z + r[1]];
      };
      const S = (lx: number, ly: number, lz: number, a: number, b: number, c: number, col?: number) => {
        const q = W(lx, ly, lz);
        BN.sph.push({ x: q[0], y: q[1], z: q[2], sx: a * s, sy: b * s, sz: c * s, c: col });
      };
      const C = (lx: number, ly: number, lz: number, r: number, h: number, col?: number) => {
        const q = W(lx, ly, lz);
        BN.cyl.push({ x: q[0], y: q[1], z: q[2], sx: r * s, sy: h * s, sz: r * s, ry, c: col });
      };
      const B = (
        lx: number,
        ly: number,
        lz: number,
        a: number,
        b: number,
        c: number,
        col?: number,
        rzv = 0,
      ) => {
        const q = W(lx, ly, lz);
        BN.box.push({ x: q[0], y: q[1], z: q[2], sx: a * s, sy: b * s, sz: c * s, ry, rz: rzv, c: col });
      };
      C(0, 0.04, -0.1, 0.42, 0.08, 0x555a62);
      C(0, 0.9, -0.26, 0.03, 1.8, 0x555a62);
      S(0, 1.69, 0, 0.1, 0.12, 0.11);
      S(0, 1.58, 0.05, 0.065, 0.04, 0.06);
      S(-0.04, 1.7, 0.09, 0.022, 0.028, 0.02, 0x151515);
      S(0.04, 1.7, 0.09, 0.022, 0.028, 0.02, 0x151515);
      S(0, 1.56, -0.03, 0.024, 0.03, 0.024);
      for (let i = 0; i < 10; i++) S(0, 1.1 + i * 0.045, -0.07, 0.028, 0.024, 0.028);
      for (let i = 0; i < 6; i++) {
        const q = W(0, 1.5 - i * 0.055, 0);
        BN.tor.push({
          x: q[0],
          y: q[1],
          z: q[2],
          sx: (0.19 - i * 0.012) * s,
          sy: (0.12 - i * 0.006) * s,
          sz: 0.5 * s,
          rx: PI / 2,
          ry,
        });
      }
      B(0, 1.42, 0.1, 0.035, 0.28, 0.02);
      S(0, 1.03, 0, 0.15, 0.07, 0.09);
      [-1, 1].forEach((d) => {
        B(d * 0.09, 1.53, 0.02, 0.18, 0.015, 0.02, undefined, d * 0.12);
        S(d * 0.12, 1.07, 0, 0.06, 0.09, 0.05);
        S(d * 0.19, 1.5, 0, 0.035, 0.03, 0.035);
        C(d * 0.2, 1.35, 0, 0.022, 0.3);
        S(d * 0.205, 1.2, 0, 0.025, 0.025, 0.025);
        C(d * 0.21, 1.05, 0, 0.018, 0.28);
        S(d * 0.21, 0.88, 0, 0.03, 0.05, 0.02);
        C(d * 0.08, 0.75, 0, 0.03, 0.42);
        S(d * 0.08, 0.53, 0, 0.04, 0.04, 0.04);
        C(d * 0.08, 0.3, 0, 0.024, 0.4);
        B(d * 0.08, 0.05, 0.05, 0.07, 0.04, 0.15);
      });
    };
    skel(8.6, 497.3, PI, 1);
    skel(27, 497.3, PI, 1);
    skel(60.5, 497, PI, 1);
    {
      const cx = -25.5;
      const cz = 428;
      bx(2.6, 0.3, 2.4, M(0x2a2f3a, 0.5), cx, 0.15, cz);
      ns(bx(2.6, 2.6, 2.4, GL2, cx, 1.6, cz));
      bx(2.7, 0.12, 2.5, M(0x2a2f3a, 0.5), cx, 2.95, cz);
      skel(cx, cz, PI / 2, 0.95, 0.3);
      addB(cx, cz, 2.8, 2.6, 3);
      sign('ANATOMY 人体模型', 4, 0.65, -29.7, 3.4, cz, PI / 2, '#0b3d7a', '#ffffff');
      poster('hosp_tv', 'WELCOME 桜総合病院', -29.65, 7.4, 428, PI / 2, 5, 2.8);
    }
    ps(12, 1.3, 475, 0.11, 0.14, 0.1, 0xd62839);
    ps(12.07, 1.42, 475, 0.04, 0.07, 0.04, 0x3a6fd6);
    ps(15, 1.3, 475, 0.12, 0.1, 0.09, 0xe8a0b0);
    ps(16.4, 1.27, 475, 0.09, 0.09, 0.09, 0xffffff);
    ps(16.4, 1.27, 475.08, 0.04, 0.04, 0.02, 0x3a6fd6);

    const viewbox = (x: number, y: number, z: number, ry: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      root.add(g);
      bx(1.6, 1.2, 0.14, E(0xdfefff, 1.3), 0, 0, 0, g);
      const f = label('X-RAY', 1.3, 0.9, '#0a0f14', '#9be7ff');
      f.position.z = 0.09;
      g.add(f);
      withTex('hosp_xray_film', (t) => {
        (f.material as THREE.MeshBasicMaterial).map = t;
        (f.material as THREE.MeshBasicMaterial).needsUpdate = true;
      });
    };
    viewbox(58.32, 2.6, 470, PI / 2);
    viewbox(29.68, 2.6, 482, -PI / 2);
    viewbox(58.32, 2.6, 488, PI / 2);
    poster('hosp_poster_anatomy', 'ANATOMY 人体', 29.7, 3.0, 493, -PI / 2);
    poster('hosp_poster_hygiene', '手洗い HAND WASH', -50, 3.0, 451.7, PI);
    poster('hosp_poster_hygiene', '手洗い HAND WASH', 31, 3.0, 451.7, PI);
    poster('hosp_poster_eye', 'EYE CARE 目', 106, 3.2, 439.65, PI);

    // ---------- PROPS ----------
    const iv = (x: number, z: number) => {
      pc(x, 1.15, z, 0.025, 2.3, 0xcfd8dc);
      pb(x, 0.05, z, 0.75, 0.05, 0.07, 0x7a858d);
      pb(x, 0.05, z, 0.07, 0.05, 0.75, 0x7a858d);
      pb(x, 2.3, z, 0.4, 0.03, 0.03, 0xcfd8dc);
      pb(x + 0.16, 2.05, z, 0.16, 0.3, 0.05, 0xbfe8ff);
    };
    [-100, -80, -60, -40].forEach((c) =>
      [465, 485].forEach((z) => {
        iv(c - 4.6, z + 1.6);
        iv(c + 4.6, z - 1.6);
      }),
    );
    [38, 46, 54, 62, 82, 90, 98].forEach((x) => iv(x + 1.5, 434));
    [-105, -99, -81, -75].forEach((x) => iv(x + 1.5, 517.6));
    [-105, -98, -91, -84, -77].forEach((x) => iv(x + 1.5, 554.8));

    const wchair = (x: number, z: number, ry = 0) => {
      const o = (lx: number, lz: number): [number, number] => {
        const r = rot(lx, lz, ry);
        return [x + r[0], z + r[1]];
      };
      let q = o(0, 0);
      pb(q[0], 0.55, q[1], 0.55, 0.08, 0.5, 0x2a3a4a, ry);
      q = o(0, -0.27);
      pb(q[0], 0.9, q[1], 0.55, 0.55, 0.06, 0x2a3a4a, ry);
      [-1, 1].forEach((s) => {
        q = o(s * 0.33, -0.1);
        pc(q[0], 0.33, q[1], 0.33, 0.05, 0x555a62, PI / 2, 0, ry);
        q = o(s * 0.3, 0.3);
        pc(q[0], 0.1, q[1], 0.1, 0.04, 0x555a62, PI / 2, 0, ry);
        q = o(s * 0.28, -0.3);
        pb(q[0], 1.0, q[1], 0.04, 0.04, 0.3, 0x555a62, ry);
      });
    };
    [
      [25.5, 410, PI],
      [-24, 414, PI],
      [-106, 441.8, 0],
      [106, 441.8, 0],
      [-20, 441.8, 0],
    ].forEach((a) => wchair(a[0], a[1], a[2]));

    const gurney = (x: number, z: number, ry = 0, col = 0x7ad4e8) => {
      pb(x, 0.75, z, ry ? 2.2 : 0.8, 0.12, ry ? 0.8 : 2.2, 0x9aa5ad);
      pb(x, 0.9, z, ry ? 2.1 : 0.74, 0.16, ry ? 0.74 : 2.1, col);
      pb(x + (ry ? -0.8 : 0), 1.04, z + (ry ? 0 : -0.8), 0.5, 0.14, 0.5, 0xffffff);
      [
        [-0.35, -0.9],
        [0.35, -0.9],
        [-0.35, 0.9],
        [0.35, 0.9],
      ].forEach((o) =>
        pc(x + (ry ? o[1] : o[0]), 0.1, z + (ry ? o[0] : o[1]), 0.1, 0.06, 0x333333, PI / 2),
      );
      addB(x, z, ry ? 2.4 : 1, ry ? 1 : 2.4, 1.1);
    };
    gurney(-50, 450.4, PI / 2);
    gurney(58, 450.4, PI / 2, 0xffb0b0);
    gurney(-90, 450.4, PI / 2);
    [
      [-34, 441.2],
      [34, 441.2],
    ].forEach((a) => {
      pb(a[0], 0.7, a[1], 1, 1.4, 0.7, 0xd62839);
      pb(a[0], 1.42, a[1], 0.9, 0.05, 0.6, 0xdfe6ea);
      addB(a[0], a[1], 1, 0.7, 1.4);
    });
    [-75, -25, 25, 75].forEach((x) => {
      pc(x, 0.75, 451.5, 0.09, 0.5, 0xd62839);
      pb(x, 1.05, 451.5, 0.05, 0.12, 0.05, 0x222222);
      pb(x, 0.5, 451.62, 0.22, 1.2, 0.04, 0xffffff);
    });
    [-100, -80, -60, -40, -18, 18, 44, 72, 98].forEach((x) =>
      pb(x + 3.2, 1.3, 451.6, 0.15, 0.35, 0.12, 0xffffff),
    );
    [-20, 20].forEach((x) => {
      pb(x, 1.5, 451.6, 0.5, 0.5, 0.15, 0xd62839);
      pb(x, 1.5, 451.52, 0.3, 0.08, 0.02, 0xffffff);
      pb(x, 1.5, 451.52, 0.08, 0.3, 0.02, 0xffffff);
    });
    [
      [-109.62, 446],
      [109.62, 446],
      [109.62, 412],
    ].forEach((a) => bx(0.1, 0.3, 1.1, E(0x30ff80, 2.2), a[0], 4.95, a[1]));
    bx(1.1, 0.3, 0.1, E(0x30ff80, 2.2), 0, 4.95, 559.62);
    (
      [
        [-45, '← WARDS 病棟 | PHARMACY →'],
        [45, 'LAB・X-RAY・MRI →'],
      ] as Array<[number, string]>
    ).forEach((a) => {
      sign(a[1], 7, 1.1, a[0], 4.3, 446, PI / 2, '#0b4f8a', '#ffffff');
      sign(a[1], 7, 1.1, a[0] + 0.05, 4.3, 446, -PI / 2, '#0b4f8a', '#ffffff');
    });
    const vend = (x: number, z: number, ry: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      root.add(g);
      bx(1.1, 1.9, 0.9, M(0xd7263d, 0.5, 0.3), 0, 0.95, 0, g);
      bx(1.0, 1.7, 0.05, TM('vending_front', 0xbfe8ff, 1.0), 0, 1.0, 0.48, g);
      addB(x, z, 0.9, 1.1, 1.9);
    };
    vend(-29.2, 404, PI / 2);
    vend(-109.2, 420, PI / 2);
    vend(-109.2, 424, PI / 2);
    [
      [104.5, 437.5],
      [104.5, 438.7],
    ].forEach((a) => pc(a[0], 0.65, a[1], 0.12, 1.3, 0x2f8f4a));
    [
      [-56, 547],
      [44, 547],
    ].forEach((a) => {
      pc(a[0], 0.65, a[1], 0.12, 1.3, 0x2f8f4a);
      pb(a[0] + 0.4, 0.4, a[1], 0.5, 0.8, 0.5, 0xd62839);
    });
    pc(-27, 0.55, 410, 0.22, 1.1, 0x4cc9f0);
    pc(27, 0.55, 436.5, 0.22, 1.1, 0x4cc9f0);
    {
      const c = cvs(128, 128);
      const x = c.getContext('2d')!;
      x.fillStyle = '#fff';
      x.beginPath();
      x.arc(64, 64, 61, 0, TAU);
      x.fill();
      x.strokeStyle = '#222';
      x.lineWidth = 6;
      x.stroke();
      x.lineWidth = 4;
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        x.beginPath();
        x.moveTo(64 + Math.sin(a) * 50, 64 - Math.cos(a) * 50);
        x.lineTo(64 + Math.sin(a) * 57, 64 - Math.cos(a) * 57);
        x.stroke();
      }
      x.lineWidth = 6;
      x.beginPath();
      x.moveTo(64, 64);
      x.lineTo(90, 46);
      x.stroke();
      x.lineWidth = 4;
      x.beginPath();
      x.moveTo(64, 64);
      x.lineTo(58, 20);
      x.stroke();
      const cl = ns(
        mesh(
          new THREE.PlaneGeometry(1.8, 1.8),
          new THREE.MeshBasicMaterial({ map: ct(c), transparent: true }),
          29.65,
          8.6,
          428,
        ),
      );
      cl.rotation.y = -PI / 2;
    }

    // ---------- ECG screens + ER pulse light ----------
    const ecgC = cvs(256, 128);
    const ecgX = ecgC.getContext('2d')!;
    const ecgT = ct(ecgC);
    let ecgA = 0;
    let ecgP = 0;
    const ecgDraw = () => {
      ecgX.fillStyle = '#04120a';
      ecgX.fillRect(0, 0, 256, 128);
      ecgX.strokeStyle = '#2cff7a';
      ecgX.lineWidth = 2;
      ecgX.beginPath();
      for (let i = 0; i < 256; i++) {
        const p = ((i + ecgP) % 64) / 64;
        let y = 0;
        if (p > 0.1 && p < 0.18) y = -10;
        else if (p > 0.2 && p < 0.24) y = 6;
        else if (p > 0.24 && p < 0.3) y = -46;
        else if (p > 0.3 && p < 0.34) y = 14;
        else if (p > 0.45 && p < 0.58) y = -12 * Math.sin(((p - 0.45) / 0.13) * PI);
        if (i) ecgX.lineTo(i, 80 - y);
        else ecgX.moveTo(i, 80 - y);
      }
      ecgX.stroke();
      ecgX.fillStyle = '#2cff7a';
      ecgX.font = 'bold 20px monospace';
      ecgX.fillText('HR 72  SpO2 98', 8, 22);
      ecgT.needsUpdate = true;
    };
    ecgDraw();
    HOSP_ANIM.push((dt, _t, _camX, camZ) => {
      if (typeof camZ === 'number' && camZ < 360) return;
      ecgA += dt;
      if (ecgA > 0.08) {
        ecgA = 0;
        ecgP = (ecgP + 3) % 64;
        ecgDraw();
      }
    });
    const ecgM = new THREE.MeshBasicMaterial({ map: ecgT });
    pb(-90, 1.75, 537.4, 1.8, 1.1, 0.08, 0x1a1f2a, 0);
    ns(mesh(new THREE.PlaneGeometry(1.6, 0.9), ecgM, -90, 1.8, 537.33)).rotation.y = PI;
    ns(mesh(new THREE.PlaneGeometry(3, 1.7), ecgM, -70.3, 3, 530)).rotation.y = -PI / 2;
    const pulseM = new THREE.MeshStandardMaterial({
      color: 0xff2020,
      emissive: 0xff2020,
      emissiveIntensity: 2,
    });
    bx(14, 0.25, 0.3, pulseM, 77, 5.5, 388.9);
    HOSP_ANIM.push((_, t) => {
      pulseM.emissiveIntensity = 1.2 + Math.sin(t * 6) * 1.1;
    });

    // ---------- REAR ANNEX: paths, morgue, ambulance garage ----------
    const gpath = (w: number, d: number, x: number, z: number) =>
      flat(
        w,
        d,
        x,
        0.07,
        z,
        loadInto(FM(0x9f938a, -2), 'gravel_path', [Math.max(1, w / 6), Math.max(1, d / 6)], 0.15),
      );
    gpath(5, 42, 0, 581);
    gpath(150, 4, 20, 598);
    LAMPS.push([-4, 570], [4, 586], [-20, 596], [30, 600], [70, 600]);
    const wseg = (
      ax: 'x' | 'z',
      f: number,
      a: number,
      b: number,
      gaps: Array<[number, number]>,
      h: number,
      m: THREE.Material,
    ) => {
      let cur = a;
      gaps.concat([[b, b]]).forEach((g) => {
        if (g[0] > cur) {
          const mm = (cur + g[0]) / 2;
          const L = g[0] - cur;
          if (ax === 'z') {
            bx(L, h, 0.5, m, mm, h / 2, f);
            addB(mm, f, L, 0.5, h);
          } else {
            bx(0.5, h, L, m, f, h / 2, mm);
            addB(f, mm, 0.5, L, h);
          }
        }
        cur = g[1];
      });
    };
    const tileM = TM('hosp_tile_wall', 0xd9e6ea, 0.5, [6, 1], 0.6);
    tileM.emissive.set(0x7d8991);
    tileM.emissiveIntensity = 0.5;
    const HR2 = M(0x8e99a3, 0.8);

    // Morgue
    {
      const fl = FM(0xcfd9de, -3);
      fl.emissive = new THREE.Color(0x7d8991);
      fl.emissiveIntensity = 0.5;
      loadInto(fl, 'hospital_floor', [8, 7], 0.45);
      flat(30, 26, -55, 0.07, 603, fl);
      wseg('z', 590, -70, -40, [[-58, -52]], 5, tileM);
      wseg('z', 616, -70, -40, [], 5, tileM);
      wseg('x', -70, 590, 616, [], 5, tileM);
      wseg('x', -40, 590, 616, [], 5, tileM);
      bx(31, 0.6, 27, HR2, -55, 5.3, 603);
      RAY_SOLIDS.push({ minX: -70.5, maxX: -39.5, minY: 5.0, maxY: 5.6, minZ: 589.5, maxZ: 616.5 });
      [596, 603, 610].forEach((z) => bx(24, 0.08, 0.5, E(0xcff6ff, 2), -55, 4.9, z));
      GLOWP.push(-55, 4, 603);
      {
        const c = cvs(768, 128);
        const x = c.getContext('2d')!;
        x.fillStyle = '#8a939c';
        x.fillRect(0, 0, 768, 128);
        for (let i = 0; i < 6; i++) {
          for (let j = 0; j < 2; j++) {
            x.fillStyle = '#b8c0c8';
            x.fillRect(i * 128 + 6, j * 64 + 5, 116, 54);
            x.fillStyle = '#4a525a';
            x.fillRect(i * 128 + 44, j * 64 + 26, 40, 8);
          }
        }
        const tex = ct(c);
        const m = new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: 0xffffff,
          emissiveIntensity: 0.4,
          roughness: 0.4,
          metalness: 0.4,
        });
        withTex('hosp_morgue_drawer', (t) => {
          m.map = m.emissiveMap = t;
          m.needsUpdate = true;
        });
        mesh(new THREE.PlaneGeometry(24, 4), m, -55, 2.4, 615.7).rotation.y = PI;
      }
      [-62, -55, -48].forEach((x) => {
        pb(x, 0.95, 600, 0.9, 0.1, 2.2, 0xcfd8dc);
        pb(x, 0.5, 600, 0.15, 0.9, 0.15, 0x7a858d);
        addB(x, 600, 1, 2.3, 1.1);
      });
      skel(-66, 611, 0, 1);
      sign('MORGUE 霊安室', 7, 1.1, -55, 4.4, 589.7, PI, '#1a1f2a', '#cfd8dc');
    }

    // Ambulance Garage
    {
      const fl = FM(0x6a6e78, -2);
      loadInto(fl, 'asphalt_wet', [6, 3], 0.2);
      flat(50, 24, 100, 0.07, 600, fl);
      wseg('z', 612, 75, 125, [], 5, HR2);
      wseg('x', 75, 588, 612, [], 5, HR2);
      wseg('x', 125, 588, 612, [], 5, HR2);
      bx(51, 0.6, 25, HR2, 100, 5.5, 600);
      RAY_SOLIDS.push({ minX: 74.5, maxX: 125.5, minY: 5.2, maxY: 5.8, minZ: 587.5, maxZ: 612.5 });
      [
        [76, 589],
        [124, 589],
        [100, 589],
      ].forEach((a) => {
        cyl(0.4, 5.4, M(0xcfd8dc, 0.3, 0.6), a[0], 2.7, a[1]);
        addC(a[0], a[1], 0.5);
      });
      const ambuG = (x: number, z: number) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        root.add(g);
        const wh = M(0xf5f5f5, 0.4, 0.2);
        const tyre = M(0x1b1d24, 0.5, 0.5);
        bx(2.5, 2.4, 3.8, wh, 0, 1.9, -0.8, g);
        bx(2.4, 1.7, 1.8, wh, 0, 1.45, 2.1, g);
        bx(2.52, 0.4, 5.6, M(0xd62839, 0.5), 0, 1.3, 0, g);
        bx(2.0, 0.8, 0.1, M(0x9fb7c9, 0.2, 0.5), 0, 1.9, 3.02, g);
        bx(0.7, 0.25, 0.4, E(0x2a6cff, 3), -0.6, 3.2, -1.6, g);
        bx(0.7, 0.25, 0.4, E(0xff2a2a, 3), 0.6, 3.2, -1.6, g);
        [-1, 1].forEach((s) =>
          [-1.8, 1.8].forEach((dz) => {
            cyl(0.5, 0.3, tyre, s * 1.25, 0.5, dz, g).rotation.z = PI / 2;
          }),
        );
        addB(x, z, 3, 6.4, 3);
      };
      ambuG(88, 598);
      ambuG(112, 598);
      for (let i = 0; i < 6; i++) {
        pb(80 + i * 8, 1.2, 610.8, 3, 2.4, 0.6, 0x5a636c);
        pb(80 + i * 8, 1.4, 610.4, 2.6, 0.12, 0.4, 0xd9822b);
      }
      addB(100, 610.8, 48, 0.8, 2.4);
      [
        [78, 604],
        [78, 606],
        [122, 604],
      ].forEach((a) => {
        pc(a[0], 0.4, a[1], 0.5, 0.8, 0x1a1d24);
        pc(a[0], 1.2, a[1], 0.5, 0.8, 0x1a1d24);
        addC(a[0], a[1], 0.6);
      });
      [
        [121, 592],
        [122.5, 594],
        [121.5, 596],
      ].forEach((a, i) => {
        pc(a[0], 0.6, a[1], 0.4, 1.2, i % 2 ? 0x2b78d9 : 0xd62839);
        addC(a[0], a[1], 0.5);
      });
      sign('AMBULANCE GARAGE 救急車庫', 12, 1.8, 100, 6.6, 587.6, PI, '#b3121a', '#ffffff');
    }

    // ---------- flush hospital add-on instances ----------
    inst(BOX, PM, AB);
    inst(CYL, PM, AC);
    inst(SPH, PM, AS);
    inst(BOX, ACM, ACU);
    inst(BOX, stairM, STP);
    inst(SPH, BONE, BN.sph);
    inst(CYL, BONE, BN.cyl);
    inst(BOX, BONE, BN.box);
    inst(TOR, BONE, BN.tor);
  }
}
