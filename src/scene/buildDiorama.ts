import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PORTFOLIO, type ZoneId } from '../data/portfolio';
import {
  createArcadeMarqueeTexture,
  createArcadeSideArtTexture,
  createBladeSignTexture,
  createBugBoardTexture,
  createContactShadowTexture,
  createFloorTexture,
  createHazardStripeTexture,
  createLiveScreens,
  createOpenSignTexture,
  createPosterTexture,
  createRooftopSignTexture,
  createVendingFrontTexture,
  createWallPanelTexture,
  type LiveScreens,
} from './textures';
import {
  createCRTScreenMaterial,
  createDataMotes,
  createHologramMaterial,
  createNeonRain,
  createPuddleMaterial,
  createSteamMaterial,
} from './shaders';

export type ThemeId = 'CYBER' | 'SYNTH' | 'MATRIX' | 'LIGHT';

export interface ThemePalette {
  id: ThemeId;
  primary: number;
  secondary: number;
  tertiary: number;
  accent: number;
  bg: number;
  rain: number;
  cssPrimary: string;
  cssSecondary: string;
  cssTertiary: string;
  isLight?: boolean;
}

export const THEMES: Record<ThemeId, ThemePalette> = {
  CYBER: {
    id: 'CYBER',
    primary: 0x00f0ff,
    secondary: 0xff2e97,
    tertiary: 0x00ff9d,
    accent: 0xffb830,
    bg: 0x070914,
    rain: 0x66e8ff,
    cssPrimary: '#00f0ff',
    cssSecondary: '#ff2e97',
    cssTertiary: '#00ff9d',
  },
  SYNTH: {
    id: 'SYNTH',
    primary: 0xff8c2b,
    secondary: 0xc84bff,
    tertiary: 0xff2e88,
    accent: 0xffe066,
    bg: 0x11071c,
    rain: 0xff9ad5,
    cssPrimary: '#ff8c2b',
    cssSecondary: '#c84bff',
    cssTertiary: '#ff4da6',
  },
  MATRIX: {
    id: 'MATRIX',
    primary: 0x00ff66,
    secondary: 0x00d9a6,
    tertiary: 0x7dffb3,
    accent: 0xffd233,
    bg: 0x040d08,
    rain: 0x39ff88,
    cssPrimary: '#00ff66',
    cssSecondary: '#00d9a6',
    cssTertiary: '#7dffb3',
  },
  LIGHT: {
    id: 'LIGHT',
    primary: 0x0284c7,
    secondary: 0xdb2777,
    tertiary: 0x059669,
    accent: 0xd97706,
    bg: 0xe6f0fa,
    rain: 0x38bdf8,
    cssPrimary: '#0284c7',
    cssSecondary: '#db2777',
    cssTertiary: '#059669',
    isLight: true,
  },
};

export type InteractiveMeta =
  | { type: 'zone'; zone: ZoneId; tag: string; label: string }
  | { type: 'bug'; bugId: string; tag: string; label: string };

export interface HiddenBug {
  id: string;
  group: THREE.Group;
  baseY: number;
  squashed: boolean;
  squashProgress: number;
}

export interface DioramaHandles {
  root: THREE.Group;
  interactables: THREE.Object3D[];
  bugs: HiddenBug[];
  liveScreens: LiveScreens;
  update: (elapsed: number, delta: number, bugsFound: number, hoveredZone: ZoneId | null) => void;
  applyTheme: (palette: ThemePalette) => void;
  setEcoMode: (eco: boolean) => void;
  setPixelRatio: (dpr: number) => void;
  triggerVictoryMode: () => void;
  dispose: () => void;
}

const SHARED_HITBOX_MAT = new THREE.MeshBasicMaterial({ visible: false });

/**
 * Creates ONE lightweight invisible bounding-box hitbox per interactive zone.
 * Replaces ~80+ detailed mesh raycast checks with 1 simple Box3 primitive.
 */
function addZoneHitbox(
  obj: THREE.Object3D,
  meta: InteractiveMeta,
  bucket: THREE.Object3D[],
  root: THREE.Group,
  disposables: Array<{ dispose: () => void }>
): void {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const geo = new THREE.BoxGeometry(
    Math.max(size.x, 0.25),
    Math.max(size.y, 0.25),
    Math.max(size.z, 0.25)
  );
  disposables.push(geo);

  const hitMesh = new THREE.Mesh(geo, SHARED_HITBOX_MAT);
  hitMesh.position.copy(center);
  hitMesh.userData.interactive = meta;
  hitMesh.userData.dynamic = true; // never merge invisible hitboxes
  root.add(hitMesh);
  bucket.push(hitMesh);
}

/**
 * Merges all static non-instanced meshes sharing the same material into
 * single batched draw calls (~70% fewer draw calls while keeping theme re-tinting intact).
 */
function batchStaticMeshes(
  root: THREE.Group,
  disposables: Array<{ dispose: () => void }>
): void {
  root.updateMatrixWorld(true);

  const byMaterial = new Map<THREE.Material, THREE.Mesh[]>();

  const collect = (node: THREE.Object3D, inheritedDynamic: boolean) => {
    const isDynamic = inheritedDynamic || Boolean(node.userData.dynamic);
    if (
      !isDynamic &&
      (node as THREE.Mesh).isMesh &&
      !(node as THREE.InstancedMesh).isInstancedMesh
    ) {
      const mesh = node as THREE.Mesh;
      const mat = mesh.material;
      if (
        !Array.isArray(mat) &&
        !(mat as THREE.ShaderMaterial).isShaderMaterial &&
        mat.visible
      ) {
        const list = byMaterial.get(mat);
        if (list) list.push(mesh);
        else byMaterial.set(mat, [mesh]);
      }
    }
    for (let i = 0; i < node.children.length; i++) {
      collect(node.children[i], isDynamic);
    }
  };

  collect(root, false);

  for (const [material, meshes] of byMaterial.entries()) {
    if (meshes.length < 2) continue;

    const prepared: THREE.BufferGeometry[] = [];
    let hasUV = true;
    let hasNormal = true;

    for (const m of meshes) {
      if (!m.geometry.attributes.uv) hasUV = false;
      if (!m.geometry.attributes.normal) hasNormal = false;
    }

    for (const m of meshes) {
      const cloned = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      cloned.applyMatrix4(m.matrixWorld);
      if (!hasUV && cloned.attributes.uv) cloned.deleteAttribute('uv');
      if (!hasNormal && cloned.attributes.normal) cloned.deleteAttribute('normal');
      // Strip extra non-shared attributes if any
      for (const attrName of Object.keys(cloned.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          cloned.deleteAttribute(attrName);
        }
      }
      prepared.push(cloned);
    }

    const merged = mergeGeometries(prepared, false);
    prepared.forEach((g) => g.dispose());
    if (!merged) continue;

    disposables.push(merged);
    const batchedMesh = new THREE.Mesh(merged, material);
    batchedMesh.matrixAutoUpdate = false;
    batchedMesh.updateMatrix();
    root.add(batchedMesh);

    for (const m of meshes) {
      m.parent?.remove(m);
    }
  }
}

/**
 * Helper to merge multiple geometries with optional per-part baked transforms
 * and optional vertex colors into a single draw call.
 */
function mergeParts(
  parts: Array<{ geo: THREE.BufferGeometry; matrix?: THREE.Matrix4; color?: number }>,
  disposables: Array<{ dispose: () => void }>,
  useVertexColors = false
): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  const tmpColor = new THREE.Color();

  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    if (part.matrix) g.applyMatrix4(part.matrix);
    // Keep only position + normal (+ uv when not using vertex colors)
    for (const attr of Object.keys(g.attributes)) {
      if (attr !== 'position' && attr !== 'normal' && (useVertexColors || attr !== 'uv')) {
        g.deleteAttribute(attr);
      }
    }
    if (useVertexColors) {
      tmpColor.setHex(part.color ?? 0xffffff);
      const count = g.attributes.position.count;
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        colors[i * 3] = tmpColor.r;
        colors[i * 3 + 1] = tmpColor.g;
        colors[i * 3 + 2] = tmpColor.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }
    prepared.push(g);
  }

  const merged = mergeGeometries(prepared, false)!;
  prepared.forEach((g) => g.dispose());
  disposables.push(merged);
  return merged;
}

export function buildDiorama(): DioramaHandles {
  const root = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  // Shared Textures
  const floorTex = track(createFloorTexture());
  const wallPanelTex = track(createWallPanelTexture());
  const hazardTex = track(createHazardStripeTexture());
  const arcadeSideTex = track(createArcadeSideArtTexture());
  const openSignTex = track(createOpenSignTexture());
  const rooftopTex = track(createRooftopSignTexture());
  const bladeTex = track(createBladeSignTexture());
  const marqueeTex = track(createArcadeMarqueeTexture());
  const bugBoardTex = track(createBugBoardTexture());
  const vendingTex = track(createVendingFrontTexture(PORTFOLIO.contact));
  const contactShadowTex = track(createContactShadowTexture());
  const liveScreens = createLiveScreens();
  disposables.push(liveScreens);

  // Shared Lightweight Materials (Lambert/Phong/Basic -> ~3-5x faster fragment shaders on iGPU/mobile)
  const matDarkMetal = track(
    new THREE.MeshPhongMaterial({ color: 0x1e2640, specular: 0x5577aa, shininess: 42 })
  );
  const matWall = track(
    new THREE.MeshLambertMaterial({
      map: wallPanelTex,
    })
  );
  const matHazard = track(
    new THREE.MeshLambertMaterial({
      map: hazardTex,
    })
  );
  const matArcadeSide = track(
    new THREE.MeshPhongMaterial({
      map: arcadeSideTex,
      specular: 0x445577,
      shininess: 35,
    })
  );
  const matWallDark = track(
    new THREE.MeshLambertMaterial({ color: 0x171d36 })
  );
  const matFloor = track(
    new THREE.MeshLambertMaterial({ map: floorTex })
  );
  const matDesk = track(
    new THREE.MeshPhongMaterial({ color: 0x1e2846, specular: 0x6688bb, shininess: 48 })
  );
  const matArcadeBody = track(
    new THREE.MeshPhongMaterial({ color: 0x1c1738, specular: 0x664499, shininess: 40 })
  );
  const matCyanNeon = track(
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      toneMapped: false,
    })
  );
  const matMagentaNeon = track(
    new THREE.MeshBasicMaterial({
      color: 0xff2e97,
      toneMapped: false,
    })
  );
  const matEmeraldNeon = track(
    new THREE.MeshBasicMaterial({
      color: 0x00ff9d,
      toneMapped: false,
    })
  );
  const matAmberNeon = track(
    new THREE.MeshBasicMaterial({
      color: 0xffb830,
      toneMapped: false,
    })
  );
  const matGlass = track(
    new THREE.MeshLambertMaterial({
      color: 0x7ef9ff,
      emissive: 0x1a5566,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const matContactShadow = track(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
    })
  );

  // Custom Shaders
  const matHologram = track(createHologramMaterial(0x00ff9d));
  const matArcadeCRT = track(createCRTScreenMaterial(liveScreens.arcadeScreen.texture));
  const matMainCRT = track(createCRTScreenMaterial(liveScreens.mainMonitor.texture));
  const matTelemetryCRT = track(createCRTScreenMaterial(liveScreens.telemetryMonitor.texture));
  const matSteam = track(createSteamMaterial());

  // Helper to drop a soft contact shadow decal on the floor
  const shadowPlaneGeo = track(new THREE.PlaneGeometry(1, 1));
  const addContactShadow = (x: number, z: number, sx: number, sz: number, y = 0.008) => {
    const s = new THREE.Mesh(shadowPlaneGeo, matContactShadow);
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, y, z);
    s.scale.set(sx, sz, 1);
    root.add(s);
  };

  // =========================================================================
  // 1. DIORAMA PLATFORM BASE & SIDEWALK
  // =========================================================================
  const platformGeo = track(new THREE.BoxGeometry(8.6, 0.44, 7.6));
  const platform = new THREE.Mesh(platformGeo, matFloor);
  platform.position.set(0, -0.22, 0.25);
  platform.receiveShadow = true;
  root.add(platform);

  const subBaseGeo = track(new THREE.BoxGeometry(8.1, 0.28, 7.1));
  const subBase = new THREE.Mesh(subBaseGeo, matWallDark);
  subBase.position.set(0, -0.58, 0.25);
  root.add(subBase);

  // Industrial Yellow/Black QA Hazard Caution Curb Band on front edge
  const hazardCurb = new THREE.Mesh(track(new THREE.BoxGeometry(8.62, 0.14, 0.04)), matHazard);
  hazardCurb.position.set(0, -0.22, 4.05);
  root.add(hazardCurb);

  // Glowing perimeter trim strips on the curb
  const trimFront = new THREE.Mesh(track(new THREE.BoxGeometry(8.64, 0.06, 0.06)), matCyanNeon);
  trimFront.position.set(0, -0.04, 4.05);
  root.add(trimFront);

  const trimRight = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.06, 7.64)), matMagentaNeon);
  trimRight.position.set(4.3, -0.04, 0.25);
  root.add(trimRight);

  const trimLeft = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.06, 7.64)), matCyanNeon);
  trimLeft.position.set(-4.3, -0.04, 0.25);
  root.add(trimLeft);

  // Subtle floor mat under desk
  const matRug = track(new THREE.MeshLambertMaterial({ color: 0x1a1338 }));
  const rug = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.02, 2.2)), matRug);
  rug.position.set(-0.25, 0.01, -0.55);
  root.add(rug);
  const rugBorder = new THREE.Mesh(track(new THREE.BoxGeometry(3.26, 0.015, 2.26)), matMagentaNeon);
  rugBorder.position.set(-0.25, 0.005, -0.55);
  root.add(rugBorder);

  // =========================================================================
  // 2. MAIN BOOTH ARCHITECTURE (L-Shaped Cyberpunk Kiosk + Roof + Neon Signs)
  // =========================================================================
  // Back wall
  const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 3.6, 0.28)), matWall);
  backWall.position.set(0, 1.8, -2.35);
  backWall.receiveShadow = true;
  root.add(backWall);

  // Interior dark wainscoting strip
  const wainscot = new THREE.Mesh(track(new THREE.BoxGeometry(6.7, 1.0, 0.06)), matWallDark);
  wainscot.position.set(0, 0.5, -2.18);
  root.add(wainscot);

  // Back wall horizontal neon accent bar
  const wallNeonBar = new THREE.Mesh(track(new THREE.BoxGeometry(6.2, 0.055, 0.055)), matCyanNeon);
  wallNeonBar.position.set(0, 2.95, -2.18);
  root.add(wallNeonBar);

  // Left wall
  const leftWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 3.6, 4.4)), matWall);
  leftWall.position.set(-3.26, 1.8, -0.29);
  leftWall.receiveShadow = true;
  root.add(leftWall);

  // Right corner structural pillar (positioned back to keep clear sightline to Hologram Lab)
  const rightPillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 3.6, 0.3)), matDarkMetal);
  rightPillar.position.set(3.26, 1.8, 0.45);
  root.add(rightPillar);

  const pillarAccent = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 3.0, 0.05)), matMagentaNeon);
  pillarAccent.position.set(3.42, 1.8, 0.58);
  root.add(pillarAccent);

  // Roof Canopy Slab
  const roof = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.34, 4.9)), matDarkMetal);
  roof.position.set(0, 3.72, -0.15);
  root.add(roof);

  // Under-roof neon glow rim
  const roofUnderGlow = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 0.05, 0.06)), matCyanNeon);
  roofUnderGlow.position.set(0, 3.53, 2.25);
  root.add(roofUnderGlow);

  // Instanced Sloped Awning Slats along the front roof overhang (16 slats = 1 draw call!)
  const slatGeo = track(new THREE.BoxGeometry(0.36, 0.07, 1.05));
  const slatMat = track(
    new THREE.MeshLambertMaterial({ color: 0x22294a })
  );
  const awningCount = 16;
  const awningInst = new THREE.InstancedMesh(slatGeo, slatMat, awningCount);
  const dummy = new THREE.Object3D();
  const c1 = new THREE.Color(0x232a4d);
  const c2 = new THREE.Color(0x3a184a);
  for (let i = 0; i < awningCount; i++) {
    dummy.position.set(-3.18 + i * 0.425, 3.45, 2.52);
    dummy.rotation.set(0.42, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    awningInst.setMatrixAt(i, dummy.matrix);
    awningInst.setColorAt(i, i % 2 === 0 ? c1 : c2);
  }
  awningInst.instanceMatrix.needsUpdate = true;
  if (awningInst.instanceColor) awningInst.instanceColor.needsUpdate = true;
  root.add(awningInst);

  // Giant Rooftop Neon Sign ("QA ARCADE")
  const signGroup = new THREE.Group();
  signGroup.position.set(0, 4.72, 1.15);

  const signBack = new THREE.Mesh(track(new THREE.BoxGeometry(5.1, 1.42, 0.24)), matDarkMetal);
  signGroup.add(signBack);

  const signFaceMat = track(
    new THREE.MeshBasicMaterial({
      map: rooftopTex,
      color: 0xffffff,
      toneMapped: false,
    })
  );
  const signFace = new THREE.Mesh(track(new THREE.PlaneGeometry(4.92, 1.28)), signFaceMat);
  signFace.position.z = 0.13;
  signFace.userData.dynamic = true;
  signGroup.add(signFace);

  // Support struts + Industrial Steel Truss Frame behind sign
  for (const sx of [-1.9, 0, 1.9]) {
    const strut = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.9, 0.12)), matDarkMetal);
    strut.position.set(sx, -0.78, 0);
    signGroup.add(strut);
  }
  for (const sx of [-1.25, 1.25]) {
    const brace = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 1.15, 0.06)), matWallDark);
    brace.position.set(sx, -0.55, -0.22);
    brace.rotation.x = 0.45;
    signGroup.add(brace);
  }
  // Corner industrial bolt caps on sign frame
  for (const cx of [-2.48, 2.48]) {
    for (const cy of [-0.64, 0.64]) {
      const cap = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.16, 0.3)), matWallDark);
      cap.position.set(cx, cy, 0);
      signGroup.add(cap);
    }
  }
  root.add(signGroup);
  addZoneHitbox(
    signGroup,
    { type: 'zone', zone: 'overview', tag: 'HOME', label: 'Steven Castro · Vista General' },
    interactables,
    root,
    disposables
  );

  // Hanging Mini Neon Badge ("24H QA · OPEN") tucked under right roof beam
  const openSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.95, 0.36)),
    track(
      new THREE.MeshBasicMaterial({
        map: openSignTex,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    )
  );
  openSign.position.set(2.48, 3.12, 2.15);
  openSign.rotation.y = -0.22;
  root.add(openSign);

  // Hanging Vertical Blade Sign on Left Wall (clickable shortcut!)
  const bladeGroup = new THREE.Group();
  bladeGroup.position.set(-3.78, 2.25, 0.95);
  const bladeBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 2.3, 0.82)), matDarkMetal);
  bladeGroup.add(bladeBox);

  const bladeFaceMat = track(
    new THREE.MeshBasicMaterial({
      map: bladeTex,
      toneMapped: false,
    })
  );
  const bladePlaneGeo = track(new THREE.PlaneGeometry(0.76, 2.2));
  const bladeFront = new THREE.Mesh(bladePlaneGeo, bladeFaceMat);
  bladeFront.rotation.y = -Math.PI / 2;
  bladeFront.position.x = -0.09;
  bladeGroup.add(bladeFront);

  const bladeBack = new THREE.Mesh(bladePlaneGeo, bladeFaceMat);
  bladeBack.rotation.y = Math.PI / 2;
  bladeBack.position.x = 0.09;
  bladeGroup.add(bladeBack);

  // Mounting brackets
  for (const by of [-0.75, 0.75]) {
    const bracket = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.08, 0.08)), matDarkMetal);
    bracket.position.set(0.26, by, 0);
    bladeGroup.add(bracket);
  }
  root.add(bladeGroup);
  addZoneHitbox(
    bladeGroup,
    { type: 'zone', zone: 'projects', tag: 'MENU', label: 'Explorar Proyectos QA' },
    interactables,
    root,
    disposables
  );

  // Rooftop AC Unit with Spinning Fan
  const acGroup = new THREE.Group();
  acGroup.position.set(-2.15, 4.28, -1.25);
  const acBox = new THREE.Mesh(track(new THREE.BoxGeometry(1.25, 0.82, 0.76)), matWall);
  acGroup.add(acBox);
  const acRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.28, 0.035, 8, 20)),
    matDarkMetal
  );
  acRing.position.set(-0.2, 0, 0.39);
  acGroup.add(acRing);

  const fanGroup = new THREE.Group();
  fanGroup.userData.dynamic = true;
  fanGroup.position.set(-0.2, 0, 0.38);
  const bladeGeo = new THREE.BoxGeometry(0.48, 0.09, 0.02);
  const fanParts: Array<{ geo: THREE.BufferGeometry; matrix: THREE.Matrix4 }> = [];
  for (let i = 0; i < 3; i++) {
    fanParts.push({
      geo: bladeGeo,
      matrix: new THREE.Matrix4().makeRotationZ((i * Math.PI) / 3),
    });
  }
  const mergedFanGeo = mergeParts(fanParts, disposables);
  bladeGeo.dispose();
  fanGroup.add(new THREE.Mesh(mergedFanGeo, matWallDark));
  acGroup.add(fanGroup);
  root.add(acGroup);

  // Rooftop Telemetry Antenna + Blinking Beacon
  const antennaGroup = new THREE.Group();
  antennaGroup.position.set(2.45, 3.88, -1.35);
  const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.06, 1.55, 8)), matDarkMetal);
  mast.position.y = 0.78;
  antennaGroup.add(mast);
  const dish = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42)),
    matWall
  );
  dish.position.set(0, 1.05, 0.14);
  dish.rotation.x = Math.PI * 0.65;
  antennaGroup.add(dish);
  const beaconMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff2e97,
      toneMapped: false,
    })
  );
  const beacon = new THREE.Mesh(track(new THREE.SphereGeometry(0.08, 8, 8)), beaconMat);
  beacon.userData.dynamic = true;
  beacon.position.y = 1.6;
  antennaGroup.add(beacon);
  root.add(antennaGroup);

  // =========================================================================
  // 3. ZONE 1: RETRO ARCADE CABINET ("BUG HUNTER DX" -> PROJECTS)
  // =========================================================================
  const arcadeGroup = new THREE.Group();
  arcadeGroup.position.set(-2.35, 0, 1.75);
  arcadeGroup.rotation.y = 0.32;
  addContactShadow(-2.35, 1.75, 1.9, 1.9);

  // Lower base
  const arcBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 1.05, 0.96)), matArcadeBody);
  arcBase.position.y = 0.525;
  arcadeGroup.add(arcBase);

  // Upper CRT housing
  const arcTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 1.18, 0.76)), matArcadeBody);
  arcTop.position.set(0, 1.62, -0.1);
  arcadeGroup.add(arcTop);

  // Top marquee overhang
  const arcMarqueeBox = new THREE.Mesh(track(new THREE.BoxGeometry(1.14, 0.34, 0.98)), matArcadeBody);
  arcMarqueeBox.position.set(0, 2.26, 0.02);
  arcadeGroup.add(arcMarqueeBox);

  const marqueeFace = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.04, 0.27)),
    track(
      new THREE.MeshBasicMaterial({
        map: marqueeTex,
        toneMapped: false,
      })
    )
  );
  marqueeFace.position.set(0, 2.26, 0.52);
  arcadeGroup.add(marqueeFace);

  // Slanted Live CRT Arcade Screen
  const arcScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.92, 0.76)), matArcadeCRT);
  arcScreen.position.set(0, 1.56, 0.31);
  arcScreen.rotation.x = -0.22;
  arcadeGroup.add(arcScreen);

  // Control Deck
  const deck = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.14, 0.42)), matDarkMetal);
  deck.position.set(0, 1.08, 0.46);
  deck.rotation.x = 0.14;
  arcadeGroup.add(deck);

  // Joystick
  const stickShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8)), matCyanNeon);
  stickShaft.position.set(-0.3, 1.2, 0.48);
  arcadeGroup.add(stickShaft);
  const stickBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.045, 10, 10)), matMagentaNeon);
  stickBall.position.set(-0.3, 1.28, 0.48);
  arcadeGroup.add(stickBall);

  // 6 Instanced Arcade Buttons
  const btnGeo = track(new THREE.CylinderGeometry(0.032, 0.035, 0.03, 10));
  const btnMat = track(
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  const btnInst = new THREE.InstancedMesh(btnGeo, btnMat, 6);
  const btnColors = [0x00f0ff, 0x00ff9d, 0xff2e97, 0xffb830, 0x00f0ff, 0xff2e97];
  for (let i = 0; i < 6; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    dummy.position.set(0.05 + col * 0.11, 1.15 - row * 0.015, 0.43 + row * 0.1);
    dummy.rotation.set(0.14, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    btnInst.setMatrixAt(i, dummy.matrix);
    btnInst.setColorAt(i, new THREE.Color(btnColors[i]));
  }
  btnInst.instanceMatrix.needsUpdate = true;
  if (btnInst.instanceColor) btnInst.instanceColor.needsUpdate = true;
  arcadeGroup.add(btnInst);

  // Side Neon T-molding trims + Custom Retro Side-Art Decals
  for (const side of [-0.57, 0.57]) {
    const trim = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 2.35, 0.04)), matMagentaNeon);
    trim.position.set(side, 1.2, 0.46);
    arcadeGroup.add(trim);

    const sideDecal = new THREE.Mesh(track(new THREE.PlaneGeometry(0.84, 1.95)), matArcadeSide);
    sideDecal.position.set(side + (side > 0 ? 0.005 : -0.005), 1.16, -0.02);
    sideDecal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    arcadeGroup.add(sideDecal);
  }

  // Coin Return Glow Slots
  for (const cx of [-0.14, 0.14]) {
    const coin = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.14, 0.04)), matAmberNeon);
    coin.position.set(cx, 0.62, 0.49);
    arcadeGroup.add(coin);
  }

  // Arcade Stool nearby
  const stool = new THREE.Group();
  stool.position.set(0.05, 0, 1.12);
  const stoolLeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.05, 0.62, 10)), matDarkMetal);
  stoolLeg.position.y = 0.31;
  stool.add(stoolLeg);
  const stoolBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.26, 0.05, 14)), matDarkMetal);
  stoolBase.position.y = 0.025;
  stool.add(stoolBase);
  const matStoolSeat = track(new THREE.MeshLambertMaterial({ color: 0xff2e97 }));
  const stoolSeat = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.23, 0.23, 0.1, 14)),
    matStoolSeat
  );
  stoolSeat.position.y = 0.64;
  stool.add(stoolSeat);
  arcadeGroup.add(stool);

  root.add(arcadeGroup);
  addZoneHitbox(
    arcadeGroup,
    { type: 'zone', zone: 'projects', tag: 'ARCADE', label: 'Proyectos QA & Mini-Juego' },
    interactables,
    root,
    disposables
  );

  // =========================================================================
  // 4. ZONE 2: MULTI-MONITOR QA COMMAND DESK (SKILLS & STACK)
  // =========================================================================
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-0.35, 0, -1.15);
  addContactShadow(-0.35, -1.15, 3.2, 1.6);

  // Desk tabletop + neon edge
  const deskTop = new THREE.Mesh(track(new THREE.BoxGeometry(2.85, 0.09, 1.15)), matDesk);
  deskTop.position.set(0, 0.9, 0);
  deskGroup.add(deskTop);

  const deskNeonEdge = new THREE.Mesh(track(new THREE.BoxGeometry(2.87, 0.03, 0.03)), matCyanNeon);
  deskNeonEdge.position.set(0, 0.9, 0.58);
  deskGroup.add(deskNeonEdge);

  // Desk side legs
  for (const lx of [-1.3, 1.3]) {
    const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.88, 1.0)), matDarkMetal);
    leg.position.set(lx, 0.44, 0);
    deskGroup.add(leg);
  }

  // Center Wide QA Runner Monitor
  const centerMon = new THREE.Group();
  centerMon.position.set(0, 1.48, -0.32);
  centerMon.add(new THREE.Mesh(track(new THREE.BoxGeometry(1.26, 0.78, 0.06)), matDarkMetal));
  const centerFace = new THREE.Mesh(track(new THREE.PlaneGeometry(1.18, 0.7)), matMainCRT);
  centerFace.position.z = 0.035;
  centerMon.add(centerFace);
  const centerStand = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.34, 0.08)), matDarkMetal);
  centerStand.position.set(0, -0.42, -0.02);
  centerMon.add(centerStand);
  deskGroup.add(centerMon);

  // Left Vertical Bug Triage Monitor
  const leftMon = new THREE.Group();
  leftMon.position.set(-0.98, 1.5, -0.16);
  leftMon.rotation.y = 0.36;
  leftMon.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.86, 0.05)), matDarkMetal));
  const leftFace = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.5, 0.78)),
    track(
      new THREE.MeshBasicMaterial({
        map: bugBoardTex,
        toneMapped: false,
      })
    )
  );
  leftFace.position.z = 0.03;
  leftMon.add(leftFace);
  deskGroup.add(leftMon);

  // Right Telemetry Monitor
  const rightMon = new THREE.Group();
  rightMon.position.set(1.02, 1.46, -0.14);
  rightMon.rotation.y = -0.36;
  rightMon.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.82, 0.56, 0.05)), matDarkMetal));
  const rightFace = new THREE.Mesh(track(new THREE.PlaneGeometry(0.76, 0.5)), matTelemetryCRT);
  rightFace.position.z = 0.03;
  rightMon.add(rightFace);
  deskGroup.add(rightMon);

  // RGB Mechanical Keyboard + Mouse
  const kb = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.04, 0.24)), matDarkMetal);
  kb.position.set(-0.08, 0.965, 0.24);
  deskGroup.add(kb);
  const kbGlow = new THREE.Mesh(track(new THREE.BoxGeometry(0.64, 0.015, 0.2)), matCyanNeon);
  kbGlow.position.set(-0.08, 0.988, 0.24);
  deskGroup.add(kbGlow);

  const mouse = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.04, 0.16)), matDarkMetal);
  mouse.position.set(0.42, 0.965, 0.24);
  deskGroup.add(mouse);

  // 3D Gamepad Controller on Desk (Game QA signature prop!)
  const gamepad = new THREE.Group();
  gamepad.position.set(-0.78, 0.97, 0.26);
  gamepad.rotation.y = 0.25;
  const padBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.055, 0.17)), matWallDark);
  gamepad.add(padBody);
  for (const gx of [-0.14, 0.14]) {
    const grip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.035, 0.16, 8)), matWallDark);
    grip.rotation.x = Math.PI / 2;
    grip.rotation.z = gx < 0 ? 0.28 : -0.28;
    grip.position.set(gx, -0.01, 0.08);
    gamepad.add(grip);
  }
  const padBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.02, 0.02)), matCyanNeon);
  padBar.position.set(0, 0.02, -0.09);
  gamepad.add(padBar);
  const padStickL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 8)), matMagentaNeon);
  padStickL.position.set(-0.06, 0.04, 0.02);
  gamepad.add(padStickL);
  const padStickR = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 8)), matEmeraldNeon);
  padStickR.position.set(0.07, 0.04, -0.01);
  gamepad.add(padStickR);
  deskGroup.add(gamepad);

  // QA Coffee Mug + Rising GLSL Steam
  const mug = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.065, 0.058, 0.14, 10)),
    track(new THREE.MeshLambertMaterial({ color: 0xeaf4ff }))
  );
  mug.position.set(0.76, 1.015, 0.24);
  deskGroup.add(mug);

  const steamPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(0.24, 0.45, 4, 8)), matSteam);
  steamPlane.position.set(0.76, 1.32, 0.24);
  deskGroup.add(steamPlane);

  // Iconic Yellow QA Rubber Duck
  const duck = new THREE.Group();
  duck.position.set(0.95, 0.99, 0.16);
  duck.rotation.y = -0.6;
  const matYellow = track(new THREE.MeshLambertMaterial({ color: 0xffd233 }));
  const matOrange = track(new THREE.MeshLambertMaterial({ color: 0xff6b2b }));
  const duckBody = new THREE.Mesh(track(new THREE.SphereGeometry(0.065, 10, 10)), matYellow);
  duckBody.scale.set(1.2, 0.85, 0.9);
  duck.add(duckBody);
  const duckHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.046, 10, 10)), matYellow);
  duckHead.position.set(0.04, 0.07, 0);
  duck.add(duckHead);
  const duckBeak = new THREE.Mesh(track(new THREE.ConeGeometry(0.02, 0.045, 6)), matOrange);
  duckBeak.rotation.z = -Math.PI / 2;
  duckBeak.position.set(0.095, 0.065, 0);
  duck.add(duckBeak);
  deskGroup.add(duck);

  // DevKit / Test Server Tower under right desk with Instanced Blinking LEDs
  const pcTower = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.72, 0.62)), matWallDark);
  pcTower.position.set(1.0, 0.36, -0.05);
  deskGroup.add(pcTower);

  const ledGeo = track(new THREE.BoxGeometry(0.05, 0.025, 0.02));
  const ledMat = track(
    new THREE.MeshBasicMaterial({ color: 0x00ff9d })
  );
  const ledInst = new THREE.InstancedMesh(ledGeo, ledMat, 8);
  for (let i = 0; i < 8; i++) {
    dummy.position.set(0.88 + (i % 4) * 0.08, 0.58 - Math.floor(i / 4) * 0.09, 0.27);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ledInst.setMatrixAt(i, dummy.matrix);
    ledInst.setColorAt(i, new THREE.Color(i % 3 === 0 ? 0x00f0ff : i % 3 === 1 ? 0x00ff9d : 0xff2e97));
  }
  ledInst.instanceMatrix.needsUpdate = true;
  if (ledInst.instanceColor) ledInst.instanceColor.needsUpdate = true;
  deskGroup.add(ledInst);

  // Sleek Cyber Chair (pulled slightly to the side so monitors stay unobstructed)
  const chair = new THREE.Group();
  chair.position.set(-0.35, 0, 0.85);
  chair.rotation.y = 0.55;
  addContactShadow(-0.35, 0.0, 1.0, 1.0);
  const chairBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 5)), matDarkMetal);
  chairBase.position.y = 0.06;
  chair.add(chairBase);
  const chairStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 8)), matDarkMetal);
  chairStem.position.y = 0.28;
  chair.add(chairStem);
  const chairSeat = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.09, 0.56)), matArcadeBody);
  chairSeat.position.y = 0.5;
  chair.add(chairSeat);
  const chairBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.54, 0.78, 0.09)), matArcadeBody);
  chairBack.position.set(0, 0.9, 0.24);
  chairBack.rotation.x = 0.1;
  chair.add(chairBack);
  const chairStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.62, 0.11)), matCyanNeon);
  chairStripe.position.set(0, 0.92, 0.24);
  chairStripe.rotation.x = 0.1;
  chair.add(chairStripe);
  deskGroup.add(chair);

  root.add(deskGroup);
  addZoneHitbox(
    deskGroup,
    { type: 'zone', zone: 'skills', tag: 'WORKSTATION', label: 'Skills & Stack QA' },
    interactables,
    root,
    disposables
  );

  // =========================================================================
  // 5. ZONE 3: HOLOGRAPHIC BUG CONTAINMENT LAB ("SPECIMEN #404" -> ABOUT)
  // =========================================================================
  const labGroup = new THREE.Group();
  labGroup.position.set(2.05, 0, -1.05);
  addContactShadow(2.05, -1.05, 1.65, 1.65);

  const pedBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.68, 0.76, 0.55, 18)), matDarkMetal);
  pedBase.position.y = 0.275;
  labGroup.add(pedBase);

  const pedRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.62, 0.035, 8, 28)), matEmeraldNeon);
  pedRing.rotation.x = Math.PI / 2;
  pedRing.position.y = 0.56;
  labGroup.add(pedRing);

  // Hazard caution band around containment pedestal
  const pedHazard = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.71, 0.73, 0.12, 18, 1, true)),
    matHazard
  );
  pedHazard.position.y = 0.24;
  labGroup.add(pedHazard);

  // Glass Tube + 3 Vertical Structural Steel Ribs
  const tube = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.58, 0.58, 1.75, 22, 1, true)),
    matGlass
  );
  tube.position.y = 1.44;
  labGroup.add(tube);

  for (let r = 0; r < 3; r++) {
    const ang = (r * Math.PI * 2) / 3 + 0.4;
    const rib = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 1.82, 0.055)), matDarkMetal);
    rib.position.set(Math.cos(ang) * 0.61, 1.44, Math.sin(ang) * 0.61);
    labGroup.add(rib);
  }

  // Top Emitter Cap
  const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.66, 0.62, 0.22, 18)), matDarkMetal);
  cap.position.y = 2.4;
  labGroup.add(cap);

  const capRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.56, 0.03, 8, 28)), matCyanNeon);
  capRing.rotation.x = Math.PI / 2;
  capRing.position.y = 2.28;
  labGroup.add(capRing);

  // Floating 3D Hologram "Pixel Bug Specimen #404" inside the tube (merged into 1 draw call + ring!)
  const holoBug = new THREE.Group();
  holoBug.userData.dynamic = true;
  holoBug.position.y = 1.45;

  const holoParts: Array<{ geo: THREE.BufferGeometry; matrix: THREE.Matrix4 }> = [];
  const shellGeo = new THREE.IcosahedronGeometry(0.28, 1);
  holoParts.push({ geo: shellGeo, matrix: new THREE.Matrix4().makeScale(1.0, 0.72, 1.28) });

  const headGeo = new THREE.OctahedronGeometry(0.14, 0);
  holoParts.push({ geo: headGeo, matrix: new THREE.Matrix4().makeTranslation(0, -0.02, 0.34) });

  const legGeo = new THREE.BoxGeometry(0.28, 0.035, 0.035);
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    const idx = i % 3;
    dummy.position.set(side * 0.32, -0.06, -0.18 + idx * 0.18);
    dummy.rotation.set(0, 0, side * -0.45);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    holoParts.push({ geo: legGeo, matrix: dummy.matrix.clone() });
  }
  const antGeo = new THREE.BoxGeometry(0.03, 0.18, 0.03);
  for (const side of [-1, 1]) {
    dummy.position.set(side * 0.08, 0.12, 0.42);
    dummy.rotation.set(0.45, 0, side * -0.35);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    holoParts.push({ geo: antGeo, matrix: dummy.matrix.clone() });
  }
  const mergedHoloGeo = mergeParts(holoParts, disposables);
  shellGeo.dispose();
  headGeo.dispose();
  legGeo.dispose();
  antGeo.dispose();
  holoBug.add(new THREE.Mesh(mergedHoloGeo, matHologram));

  // Orbiting diagnostic ring around specimen
  const diagRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.44, 0.014, 6, 24)), matHologram);
  diagRing.rotation.x = Math.PI * 0.35;
  holoBug.add(diagRing);
  labGroup.add(holoBug);

  root.add(labGroup);
  addZoneHitbox(
    labGroup,
    { type: 'zone', zone: 'about', tag: 'BUG LAB', label: 'Sobre Mí · Perfil QA' },
    interactables,
    root,
    disposables
  );

  // =========================================================================
  // 6. ZONE 4: CYBERPUNK VENDING / COMMS TERMINAL (CONTACT)
  // =========================================================================
  const vendGroup = new THREE.Group();
  vendGroup.position.set(3.22, 0, 2.55);
  vendGroup.rotation.y = -0.52;
  addContactShadow(3.22, 2.55, 1.8, 1.6);

  const vendBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.22, 2.32, 0.86)), matDarkMetal);
  vendBody.position.y = 1.16;
  vendGroup.add(vendBody);

  const vendFront = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.12, 2.2)),
    track(
      new THREE.MeshBasicMaterial({
        map: vendingTex,
        toneMapped: false,
      })
    )
  );
  vendFront.position.set(0, 1.16, 0.435);
  vendGroup.add(vendFront);

  // Side glowing accent strips
  for (const sx of [-0.62, 0.62]) {
    const strip = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 2.15, 0.04)), matEmeraldNeon);
    strip.position.set(sx, 1.16, 0.42);
    vendGroup.add(strip);
  }

  // Stylized Crate beside Vending Machine
  const crate = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.45, 0.55)), matWall);
  crate.position.set(-0.92, 0.225, 0.25);
  crate.rotation.y = 0.22;
  vendGroup.add(crate);

  root.add(vendGroup);
  addZoneHitbox(
    vendGroup,
    { type: 'zone', zone: 'contact', tag: 'COMMS', label: 'Contacto & Redes' },
    interactables,
    root,
    disposables
  );

  // =========================================================================
  // 7. AMBIENT STREET DETAILS (Neon Lantern Bollard, Cables, Puddles, Chochin)
  // =========================================================================
  const postGroup = new THREE.Group();
  postGroup.position.set(-3.65, 0, 3.25);
  const postPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 8)), matDarkMetal);
  postPole.position.y = 1.2;
  postGroup.add(postPole);
  const postLamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.55, 0.24)), matMagentaNeon);
  postLamp.position.y = 2.45;
  postGroup.add(postLamp);
  const postCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.08, 0.32)), matDarkMetal);
  postCap.position.y = 2.75;
  postGroup.add(postCap);
  root.add(postGroup);

  // Floor cable bundle connecting Arcade to Desk
  const cable = new THREE.Mesh(track(new THREE.BoxGeometry(1.7, 0.035, 0.1)), matWallDark);
  cable.position.set(-1.35, 0.02, 0.65);
  cable.rotation.y = 0.65;
  root.add(cable);

  // Hanging Catenary Power Cables (curved Bezier tubes)
  const addCatenaryCable = (p0: THREE.Vector3, p1: THREE.Vector3, sag: number, radius = 0.022) => {
    const mid = p0.clone().lerp(p1, 0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
    const tubeGeo = track(new THREE.TubeGeometry(curve, 14, radius, 6, false));
    root.add(new THREE.Mesh(tubeGeo, matWallDark));
  };
  addCatenaryCable(new THREE.Vector3(-3.65, 2.72, 3.25), new THREE.Vector3(-3.35, 3.65, 1.95), 0.35);
  addCatenaryCable(new THREE.Vector3(2.45, 5.05, -1.35), new THREE.Vector3(2.15, 4.95, 1.05), 0.42);
  addCatenaryCable(new THREE.Vector3(-2.15, 4.55, -1.25), new THREE.Vector3(-1.95, 4.9, 1.05), 0.32);

  // Swaying Cyberpunk Paper Lanterns (Chochin) — caps + cord merged into 1 mesh per lantern!
  const lanternGroups: THREE.Group[] = [];
  const lanternGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 10));
  const lanternCapGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.04, 8);
  const lanternCordGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.24, 6);
  const mergedLanternFrameGeo = mergeParts(
    [
      { geo: lanternCordGeo, matrix: new THREE.Matrix4().makeTranslation(0, -0.12, 0) },
      { geo: lanternCapGeo, matrix: new THREE.Matrix4().makeTranslation(0, -0.18, 0) },
      { geo: lanternCapGeo, matrix: new THREE.Matrix4().makeTranslation(0, -0.5, 0) },
    ],
    disposables
  );
  lanternCapGeo.dispose();
  lanternCordGeo.dispose();

  const lanternPositions: Array<[number, number]> = [
    [-1.4, 2.86],
    [0.0, 2.86],
    [1.4, 2.86],
  ];
  lanternPositions.forEach(([lx, lz], idx) => {
    const pivot = new THREE.Group();
    pivot.userData.dynamic = true;
    pivot.position.set(lx, 3.24, lz);
    pivot.add(new THREE.Mesh(mergedLanternFrameGeo, matDarkMetal));
    const body = new THREE.Mesh(
      lanternGeo,
      idx === 1 ? matCyanNeon : matMagentaNeon
    );
    body.position.y = -0.34;
    pivot.add(body);
    root.add(pivot);
    lanternGroups.push(pivot);
  });

  // Wet Reflective Sidewalk Puddles (3 puddles merged into 1 single ShaderMaterial draw call!)
  const matPuddle = track(createPuddleMaterial(0x00f0ff, 0xff2e97));
  const puddlePlane = new THREE.PlaneGeometry(1, 1);
  const puddleSpecs: Array<[number, number, number, number, number]> = [
    [-0.75, 2.9, 1.85, 1.25, 0.25],
    [1.45, 3.15, 1.55, 1.15, -0.4],
    [0.55, 1.85, 1.25, 0.9, 0.65],
  ];
  const puddleParts = puddleSpecs.map(([px, pz, sx, sz, rot]) => {
    dummy.position.set(px, 0.012, pz);
    dummy.rotation.set(-Math.PI / 2, 0, rot);
    dummy.scale.set(sx, sz, 1);
    dummy.updateMatrix();
    return { geo: puddlePlane, matrix: dummy.matrix.clone() };
  });
  const mergedPuddlesGeo = mergeParts(puddleParts, disposables);
  puddlePlane.dispose();
  const puddlesMesh = new THREE.Mesh(mergedPuddlesGeo, matPuddle);
  puddlesMesh.matrixAutoUpdate = false;
  puddlesMesh.updateMatrix();
  root.add(puddlesMesh);

  // =========================================================================
  // 7B. RETRO CONSOLE & CARTRIDGE DISPLAY SHELF + PIXEL-ART WALL POSTERS
  // =========================================================================
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(-0.35, 2.38, -2.02);

  // Floating shelf board + under-glow strip
  shelfGroup.add(new THREE.Mesh(track(new THREE.BoxGeometry(2.35, 0.06, 0.36)), matDarkMetal));
  const shelfGlow = new THREE.Mesh(track(new THREE.BoxGeometry(2.28, 0.02, 0.025)), matEmeraldNeon);
  shelfGlow.position.set(0, -0.04, 0.16);
  shelfGroup.add(shelfGlow);

  // Retro Console 1: SNES-inspired Console
  const matRetroGray = track(
    new THREE.MeshLambertMaterial({ color: 0x9aa4bf })
  );
  const matRetroPurple = track(
    new THREE.MeshLambertMaterial({ color: 0x6c4de6 })
  );
  const snes = new THREE.Group();
  snes.position.set(-0.82, 0.09, 0.02);
  snes.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.11, 0.26)), matRetroGray));
  const snesTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.04, 0.14)), matRetroPurple);
  snesTrim.position.set(0, 0.06, -0.02);
  snes.add(snesTrim);
  const snesCart = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.12, 0.04)), matRetroGray);
  snesCart.position.set(0, 0.11, -0.03);
  snes.add(snesCart);
  const snesLed = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.02, 0.02)), matMagentaNeon);
  snesLed.position.set(-0.14, 0.02, 0.13);
  snes.add(snesLed);
  shelfGroup.add(snes);

  // Retro Console 2: PlayStation 1-inspired Compact Console
  const ps1 = new THREE.Group();
  ps1.position.set(-0.22, 0.08, 0.02);
  ps1.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.09, 0.26)), matRetroGray));
  const psLid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 16)), matWall);
  psLid.position.set(0, 0.05, 0);
  ps1.add(psLid);
  const psLed = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.02, 0.02)), matEmeraldNeon);
  psLed.position.set(-0.13, 0.02, 0.13);
  ps1.add(psLed);
  shelfGroup.add(ps1);

  // Retro Console 3: Handheld Game Boy-inspired Console on Stand
  const gb = new THREE.Group();
  gb.position.set(0.24, 0.17, 0.03);
  gb.rotation.x = -0.18;
  gb.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.15, 0.24, 0.045)), matRetroGray));
  const gbScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.11, 0.09)), matEmeraldNeon);
  gbScreen.position.set(0, 0.05, 0.025);
  gb.add(gbScreen);
  const gbBtn = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.02, 0.015)), matMagentaNeon);
  gbBtn.position.set(0.035, -0.05, 0.025);
  gb.add(gbBtn);
  shelfGroup.add(gb);

  // Instanced Row of 8 Vibrant Retro Game Cartridges (1 draw call!)
  const cartGeo = track(new THREE.BoxGeometry(0.045, 0.18, 0.14));
  const cartMat = track(
    new THREE.MeshLambertMaterial({ color: 0xffffff })
  );
  const cartInst = new THREE.InstancedMesh(cartGeo, cartMat, 8);
  const cartColors = [0x00f0ff, 0xff2e97, 0xffb830, 0x00ff9d, 0x8b5cf6, 0x38bdf8, 0xf43f5e, 0xa3e635];
  for (let i = 0; i < 8; i++) {
    dummy.position.set(0.5 + i * 0.072, 0.12, 0.02);
    dummy.rotation.set(0, 0, i === 7 ? 0.16 : 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cartInst.setMatrixAt(i, dummy.matrix);
    cartInst.setColorAt(i, new THREE.Color(cartColors[i]));
  }
  cartInst.instanceMatrix.needsUpdate = true;
  if (cartInst.instanceColor) cartInst.instanceColor.needsUpdate = true;
  shelfGroup.add(cartInst);

  root.add(shelfGroup);
  addZoneHitbox(
    shelfGroup,
    { type: 'zone', zone: 'skills', tag: 'RETRO LAB', label: 'Consolas & Hardware QA' },
    interactables,
    root,
    disposables
  );

  // 3 Framed Pixel-Art Gaming & QA Wall Posters
  const addPoster = (
    variant: 'fps' | 'wanted' | 'arcade',
    x: number,
    y: number,
    z: number,
    rotY = 0
  ) => {
    const tex = track(createPosterTexture(variant));
    const frameGroup = new THREE.Group();
    frameGroup.position.set(x, y, z);
    frameGroup.rotation.y = rotY;
    frameGroup.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 1.04, 0.04)), matDarkMetal));
    const face = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.68, 0.96)),
      track(
        new THREE.MeshBasicMaterial({
          map: tex,
        })
      )
    );
    face.position.z = 0.025;
    frameGroup.add(face);
    root.add(frameGroup);
  };
  addPoster('fps', -2.35, 2.05, -2.18, 0);
  addPoster('arcade', 2.92, 2.05, -2.18, 0);
  addPoster('wanted', -3.09, 2.05, -0.78, Math.PI / 2);

  // =========================================================================
  // 8. GPU-DRIVEN NEON DATA MOTES + CYBERPUNK RAIN (Atmosphere)
  // =========================================================================
  const motes = createDataMotes(120);
  disposables.push(motes.points.geometry, motes.material);
  root.add(motes.points);

  const rain = createNeonRain(220);
  disposables.push(rain.lines.geometry, rain.material);
  root.add(rain.lines);

  // =========================================================================
  // 8B. DISTANT NEO-TOKYO SKYLINE SILHOUETTE (2 Instanced Draw Calls!)
  // =========================================================================
  const bldgGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const bldgMat = track(
    new THREE.MeshBasicMaterial({ color: 0x0b1024, fog: true })
  );
  const skylineCount = 16;
  const skylineInst = new THREE.InstancedMesh(bldgGeo, bldgMat, skylineCount);
  const winGeo = track(new THREE.PlaneGeometry(0.24, 0.14));
  const winMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true }));
  const winCount = 32;
  const winInst = new THREE.InstancedMesh(winGeo, winMat, winCount);
  const winColors = [0x00f0ff, 0xff2e97, 0x00ff9d, 0xffb830];

  let wIdx = 0;
  for (let i = 0; i < skylineCount; i++) {
    const angle = -Math.PI * 0.88 + (i / (skylineCount - 1)) * Math.PI * 0.78;
    const dist = 16.5 + (i % 3) * 2.2;
    const bx = Math.cos(angle) * dist;
    const bz = Math.sin(angle) * dist - 2.0;
    const bw = 1.8 + ((i * 7) % 5) * 0.45;
    const bh = 6.0 + ((i * 11) % 7) * 1.45;
    const bd = 1.8 + (i % 3) * 0.5;

    dummy.position.set(bx, bh * 0.5 - 3.6, bz);
    dummy.rotation.set(0, -angle + Math.PI / 2, 0);
    dummy.scale.set(bw, bh, bd);
    dummy.updateMatrix();
    skylineInst.setMatrixAt(i, dummy.matrix);

    // 2 tiny glowing accent windows per distant tower
    for (let k = 0; k < 2 && wIdx < winCount; k++) {
      dummy.position.set(
        bx * 0.93 + (k - 0.5) * 0.4,
        bh * 0.55 - 2.2 - k * 1.1,
        bz * 0.93
      );
      dummy.rotation.set(0, Math.atan2(-bx, -bz), 0);
      dummy.scale.set(1.5, 1.2, 1);
      dummy.updateMatrix();
      winInst.setMatrixAt(wIdx, dummy.matrix);
      winInst.setColorAt(wIdx, new THREE.Color(winColors[(i + k) % winColors.length]));
      wIdx++;
    }
  }
  skylineInst.instanceMatrix.needsUpdate = true;
  winInst.instanceMatrix.needsUpdate = true;
  if (winInst.instanceColor) winInst.instanceColor.needsUpdate = true;
  skylineInst.matrixAutoUpdate = false;
  skylineInst.updateMatrix();
  winInst.matrixAutoUpdate = false;
  winInst.updateMatrix();
  awningInst.matrixAutoUpdate = false;
  awningInst.updateMatrix();
  root.add(skylineInst);
  root.add(winInst);

  // =========================================================================
  // 9. INTERACTIVE EASTER EGG: 5 HIDDEN 3D GLITCH-BEETLE BUGS TO HUNT
  //    Each bug's 7 parts are merged into 1 single vertex-colored draw call!
  // =========================================================================
  const bugLocations: Array<{ id: string; pos: [number, number, number]; hint: string }> = [
    { id: 'bug-ac', pos: [-2.1, 4.78, -1.15], hint: 'Glitch Bug en la unidad de A/C' },
    { id: 'bug-arcade', pos: [-1.62, 0.18, 2.38], hint: 'Glitch Bug junto a la cabina Arcade' },
    { id: 'bug-desk', pos: [0.85, 1.08, -0.78], hint: 'Glitch Bug acechando al patito QA' },
    { id: 'bug-vending', pos: [3.2, 2.45, 2.5], hint: 'Glitch Bug sobre la terminal Comms' },
    { id: 'bug-bollard', pos: [-3.3, 0.2, 3.35], hint: 'Glitch Bug en la esquina neón' },
  ];

  const bugThoraxGeo = new THREE.BoxGeometry(0.18, 0.1, 0.22);
  const bugHeadGeo = new THREE.BoxGeometry(0.11, 0.08, 0.09);
  const bugEyeGeo = new THREE.BoxGeometry(0.032, 0.032, 0.02);
  const bugLegGeo = new THREE.BoxGeometry(0.28, 0.024, 0.024);
  const bugRingGeo = new THREE.TorusGeometry(0.24, 0.016, 6, 16);

  const ringMat4 = new THREE.Matrix4()
    .makeTranslation(0, -0.04, 0)
    .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));

  const mergedBugGeo = mergeParts(
    [
      { geo: bugThoraxGeo, color: 0xff2e97 },
      { geo: bugHeadGeo, matrix: new THREE.Matrix4().makeTranslation(0, -0.01, 0.14), color: 0x171d36 },
      { geo: bugEyeGeo, matrix: new THREE.Matrix4().makeTranslation(-0.032, 0.01, 0.19), color: 0x00f0ff },
      { geo: bugEyeGeo, matrix: new THREE.Matrix4().makeTranslation(0.032, 0.01, 0.19), color: 0x00f0ff },
      { geo: bugLegGeo, matrix: new THREE.Matrix4().makeTranslation(0, -0.03, -0.06), color: 0x171d36 },
      { geo: bugLegGeo, matrix: new THREE.Matrix4().makeTranslation(0, -0.03, 0.04), color: 0x171d36 },
      { geo: bugRingGeo, matrix: ringMat4, color: 0xffb830 },
    ],
    disposables,
    true
  );
  bugThoraxGeo.dispose();
  bugHeadGeo.dispose();
  bugEyeGeo.dispose();
  bugLegGeo.dispose();
  bugRingGeo.dispose();

  const matBugMerged = track(
    new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  );
  const bugHitGeo = track(new THREE.SphereGeometry(0.3, 6, 6));
  const bugs: HiddenBug[] = [];

  bugLocations.forEach((loc) => {
    const g = new THREE.Group();
    g.userData.dynamic = true;
    g.position.set(loc.pos[0], loc.pos[1], loc.pos[2]);

    g.add(new THREE.Mesh(mergedBugGeo, matBugMerged));

    // Single lightweight hit sphere for fast raycasting
    const hitSphere = new THREE.Mesh(bugHitGeo, SHARED_HITBOX_MAT);
    hitSphere.userData.interactive = {
      type: 'bug',
      bugId: loc.id,
      tag: 'P0 GLITCH',
      label: 'Click para reportar y cerrar bug',
    } satisfies InteractiveMeta;
    g.add(hitSphere);
    interactables.push(hitSphere);

    root.add(g);

    bugs.push({
      id: loc.id,
      group: g,
      baseY: loc.pos[1],
      squashed: false,
      squashProgress: 0,
    });
  });

  // Batch all static meshes sharing the same material to slash draw calls!
  batchStaticMeshes(root, disposables);

  // =========================================================================
  // ANIMATION LOOP HOOK (lightweight & staggered dynamic textures)
  // =========================================================================
  let screenTimer = 0;
  let screenTurn = 0;
  let isEcoMode = false;
  const beaconOnColor = new THREE.Color(0xff2e97);
  const beaconOffColor = new THREE.Color(0x4a1030);
  const signLitColor = new THREE.Color(0xffffff);
  const signDimColor = new THREE.Color(0xb8c2d4);

  const update = (elapsed: number, delta: number, bugsFound: number, hoveredZone: ZoneId | null) => {
    // Shaders uniforms (skip weather shaders when hidden in sunny LIGHT mode)
    matHologram.uniforms.uTime.value = elapsed;
    matArcadeCRT.uniforms.uTime.value = elapsed;
    matMainCRT.uniforms.uTime.value = elapsed;
    matTelemetryCRT.uniforms.uTime.value = elapsed;
    matSteam.uniforms.uTime.value = elapsed;
    if (motes.points.visible) motes.material.uniforms.uTime.value = elapsed;
    if (rain.lines.visible) rain.material.uniforms.uTime.value = elapsed;
    if (puddlesMesh.visible) matPuddle.uniforms.uTime.value = elapsed;

    // Gently sway hanging lanterns in the night breeze
    for (let i = 0; i < lanternGroups.length; i++) {
      lanternGroups[i].rotation.z = Math.sin(elapsed * 1.65 + i * 1.3) * 0.08;
      lanternGroups[i].rotation.x = Math.cos(elapsed * 1.25 + i * 0.9) * 0.05;
    }

    // Subtle CRT glow lift on hover
    matArcadeCRT.uniforms.uHover.value = THREE.MathUtils.lerp(
      matArcadeCRT.uniforms.uHover.value,
      hoveredZone === 'projects' ? 1 : 0,
      Math.min(delta * 8, 1)
    );
    const deskHover = hoveredZone === 'skills' ? 1 : 0;
    matMainCRT.uniforms.uHover.value = THREE.MathUtils.lerp(
      matMainCRT.uniforms.uHover.value,
      deskHover,
      Math.min(delta * 8, 1)
    );
    matTelemetryCRT.uniforms.uHover.value = matMainCRT.uniforms.uHover.value;

    // Spin AC fan
    fanGroup.rotation.z -= delta * 5.2;

    // Blink antenna beacon
    beaconMat.color.copy(Math.sin(elapsed * 4.5) > 0 ? beaconOnColor : beaconOffColor);

    // Float & rotate Hologram Bug Specimen #404
    holoBug.position.y = 1.44 + Math.sin(elapsed * 2.1) * 0.09;
    holoBug.rotation.y = elapsed * 0.75;
    diagRing.rotation.z = -elapsed * 1.4;

    // Subtle living neon flicker on rooftop sign
    const flicker = Math.sin(elapsed * 27) * Math.sin(elapsed * 7.3) > 0.96;
    signFaceMat.color.copy(flicker ? signDimColor : signLitColor);

    // Animate hidden glitch bugs
    for (let i = 0; i < bugs.length; i++) {
      const b = bugs[i];
      if (!b.squashed) {
        b.group.position.y = b.baseY + Math.sin(elapsed * 3.8 + i * 1.7) * 0.06;
        b.group.rotation.y = elapsed * 2.2 + i;
      } else if (b.squashProgress < 1) {
        b.squashProgress = Math.min(1, b.squashProgress + delta * 4.5);
        const s = Math.max(0.001, 1 - b.squashProgress);
        b.group.scale.set(s * 1.4, s * 0.25, s * 1.4);
        b.group.rotation.y += delta * 12;
        if (b.squashProgress >= 1) {
          b.group.visible = false;
        }
      }
    }

    // Stagger CanvasTexture screen redraws (1 screen per tick -> zero GPU upload spikes)
    screenTimer += delta;
    const interval = isEcoMode ? 0.34 : 0.16;
    if (screenTimer >= interval) {
      screenTimer = 0;
      if (screenTurn === 0) liveScreens.mainMonitor.update(elapsed, bugsFound);
      else if (screenTurn === 1) liveScreens.arcadeScreen.update(elapsed);
      else liveScreens.telemetryMonitor.update(elapsed);
      screenTurn = (screenTurn + 1) % 3;
    }
  };

  const setEcoMode = (eco: boolean) => {
    isEcoMode = eco;
    motes.points.geometry.setDrawRange(0, eco ? 48 : 120);
    rain.lines.geometry.setDrawRange(0, (eco ? 90 : 220) * 2);
  };

  const setPixelRatio = (dpr: number) => {
    motes.material.uniforms.uPixelRatio.value = dpr;
  };

  const applyTheme = (palette: ThemePalette) => {
    matCyanNeon.color.setHex(palette.primary);
    matMagentaNeon.color.setHex(palette.secondary);
    matEmeraldNeon.color.setHex(palette.tertiary);
    matAmberNeon.color.setHex(palette.accent);
    beaconOnColor.setHex(palette.secondary);

    matHologram.uniforms.uColor.value.setHex(palette.tertiary);
    matHologram.uniforms.uGlitchColor.value.setHex(palette.secondary);
    matPuddle.uniforms.uColorA.value.setHex(palette.primary);
    matPuddle.uniforms.uColorB.value.setHex(palette.secondary);
    rain.material.uniforms.uColor.value.setHex(palette.rain);

    // Sunny clear weather in LIGHT mode: disable rain, wet puddles & night motes (saves 3 draw calls!)
    const isLight = Boolean(palette.isLight);
    rain.lines.visible = !isLight;
    puddlesMesh.visible = !isLight;
    motes.points.visible = !isLight;

    // Adapt full diorama interior & architecture palette for Daylight Lab vs Night Cyberpunk
    if (isLight) {
      matWall.emissive.setHex(0x8aa4c2);
      matWall.emissiveIntensity = 0.65;
      matFloor.emissive.setHex(0xa3b7cc);
      matFloor.emissiveIntensity = 0.72;
      matArcadeBody.color.setHex(0xe2ebf7);
      matDesk.color.setHex(0xcbd5e1);
      matDarkMetal.color.setHex(0x64748b);
      matWallDark.color.setHex(0x94a3b8);
      matRug.color.setHex(0xc7d2fe);
      matStoolSeat.color.setHex(0xf43f5e);
      slatMat.color.setHex(0xe2e8f0);
      bldgMat.color.setHex(0xc8d9ec);
      matGlass.color.setHex(0x38bdf8);
      matGlass.emissive.setHex(0xbae6fd);
    } else {
      matWall.emissive.setHex(0x000000);
      matWall.emissiveIntensity = 0;
      matFloor.emissive.setHex(0x000000);
      matFloor.emissiveIntensity = 0;
      matArcadeBody.color.setHex(0x1c1738);
      matDesk.color.setHex(0x1e2846);
      matDarkMetal.color.setHex(0x1e2640);
      matWallDark.color.setHex(0x171d36);
      matRug.color.setHex(0x1a1338);
      matStoolSeat.color.setHex(0xff2e97);
      slatMat.color.setHex(0x22294a);
      bldgMat.color.setHex(0x0b1024);
      matGlass.color.setHex(0x7ef9ff);
      matGlass.emissive.setHex(0x1a5566);
    }
  };

  const triggerVictoryMode = () => {
    // Turn perimeter accents into celebratory QA PASS Emerald!
    matMagentaNeon.color.setHex(0x00ff9d);
    matHologram.uniforms.uColor.value.setHex(0x00f0ff);
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    interactables,
    bugs,
    liveScreens,
    update,
    applyTheme,
    setEcoMode,
    setPixelRatio,
    triggerVictoryMode,
    dispose,
  };
}
