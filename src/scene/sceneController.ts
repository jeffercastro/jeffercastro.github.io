import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { ZoneId } from '../data/portfolio';
import {
  buildDiorama,
  THEMES,
  type DioramaHandles,
  type InteractiveMeta,
  type ThemeId,
} from './buildDiorama';
import type { PostPipeline } from './postprocessing';

export type QualityPreset = 'HIGH' | 'ECO';

interface CameraPreset {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<ZoneId, CameraPreset> = {
  overview: {
    pos: new THREE.Vector3(6.6, 5.4, 9.8),
    target: new THREE.Vector3(0.05, 1.65, 0.3),
  },
  projects: {
    pos: new THREE.Vector3(0.5, 1.95, 5.35),
    target: new THREE.Vector3(-1.0, 1.4, 1.6),
  },
  skills: {
    pos: new THREE.Vector3(0.75, 2.15, 2.95),
    target: new THREE.Vector3(0.85, 1.32, -1.05),
  },
  about: {
    pos: new THREE.Vector3(1.75, 2.05, 2.35),
    target: new THREE.Vector3(2.95, 1.45, -1.05),
  },
  contact: {
    pos: new THREE.Vector3(1.55, 1.95, 6.15),
    target: new THREE.Vector3(4.0, 1.25, 2.35),
  },
};

export interface SceneCallbacks {
  onZoneSelect: (zone: ZoneId) => void;
  onBugSquash: (bugId: string, totalFound: number, totalBugs: number) => void;
  onHoverChange: (meta: InteractiveMeta | null, clientX: number, clientY: number) => void;
  onTelemetry: (fps: number, drawCalls: number, triangles: number) => void;
  onAutoOptimize?: (preset: QualityPreset, reason: string) => void;
}

export class SceneController {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private post: PostPipeline | null = null;
  private diorama: DioramaHandles;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(-99, -99);
  private pointerClient = new THREE.Vector2(0, 0);
  private pointerDownPos = new THREE.Vector2();
  private isPointerDown = false;
  private pointerDirty = false;
  private lastHoverMeta: InteractiveMeta | null = null;
  private hoveredZone: ZoneId | null = null;

  private quality: QualityPreset = 'HIGH';
  private lowFpsStreak = 0;
  private dprSteppedDown = false;
  private disposed = false;
  private themeIndex = 0;
  private readonly themeOrder: ThemeId[] = ['CYBER', 'SYNTH', 'MATRIX'];
  private cyanFill: THREE.PointLight;
  private magentaFill: THREE.PointLight;
  private emeraldFill: THREE.PointLight;
  private bugsFound = 0;
  private activeZone: ZoneId = 'overview';

  // Camera transition state
  private isTransitioning = false;
  private transitionProgress = 0;
  private readonly transitionDuration = 0.85;
  private startCamPos = new THREE.Vector3();
  private startTarget = new THREE.Vector3();
  private endCamPos = new THREE.Vector3();
  private endTarget = new THREE.Vector3();

  // Loop + telemetry state
  private clock = new THREE.Clock();
  private rafId = 0;
  private frameCount = 0;
  private fpsAccum = 0;
  private lastSceneCalls = 0;
  private lastSceneTriangles = 0;
  private isPaused = false;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    // 1. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    // 2. Scene & Atmospheric Night Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070914);
    this.scene.fog = new THREE.FogExp2(0x070914, 0.032);

    // 3. Camera
    this.camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / window.innerHeight,
      0.1,
      80
    );
    this.camera.position.copy(CAMERA_PRESETS.overview.pos);

    // 4. OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.overview.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 17.5;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minPolarAngle = Math.PI * 0.14;
    this.controls.enablePan = false;
    this.controls.update();

    // Cancel camera auto-glide if user manually grabs the orbit view
    this.controls.addEventListener('start', () => {
      this.isTransitioning = false;
    });

    // 5. Balanced Low-Cost Neon Lighting Rig (crisp silhouette separation + neon accents)
    const hemi = new THREE.HemisphereLight(0xa4c8ff, 0x241740, 1.35);
    this.scene.add(hemi);

    const keyDir = new THREE.DirectionalLight(0xd8eeff, 1.55);
    keyDir.position.set(7, 11, 8);
    this.scene.add(keyDir);

    const rimDir = new THREE.DirectionalLight(0x7aa2ff, 0.85);
    rimDir.position.set(-7, 9, -8);
    this.scene.add(rimDir);

    this.cyanFill = new THREE.PointLight(0x00f0ff, 6.2, 11, 1.6);
    this.cyanFill.position.set(-0.2, 2.8, 0.3);
    this.scene.add(this.cyanFill);

    this.magentaFill = new THREE.PointLight(0xff2e97, 5.4, 10, 1.6);
    this.magentaFill.position.set(-3.1, 2.6, 2.7);
    this.scene.add(this.magentaFill);

    this.emeraldFill = new THREE.PointLight(0x00ff9d, 4.8, 8, 1.6);
    this.emeraldFill.position.set(2.2, 1.9, -0.5);
    this.scene.add(this.emeraldFill);

    // 6. Build QA Arcade Diorama
    this.diorama = buildDiorama();
    this.scene.add(this.diorama.root);

    // 7. Lazy-load Postprocessing chunk so frame 0 paints immediately
    void import('./postprocessing').then(({ createPostPipeline }) => {
      if (this.disposed) return;
      this.post = createPostPipeline(this.renderer, this.scene, this.camera, (calls, tris) => {
        this.lastSceneCalls = calls;
        this.lastSceneTriangles = tris;
      });
      this.post.bloomPass.enabled = this.quality === 'HIGH';
    });

    this.bindEvents();
    this.animate();
  }

  public focusZone(zone: ZoneId): void {
    this.activeZone = zone;
    const preset = CAMERA_PRESETS[zone];
    this.startCamPos.copy(this.camera.position);
    this.startTarget.copy(this.controls.target);
    this.endCamPos.copy(preset.pos);
    this.endTarget.copy(preset.target);
    this.transitionProgress = 0;
    this.isTransitioning = true;
  }

  public getActiveZone(): ZoneId {
    return this.activeZone;
  }

  public toggleQuality(): QualityPreset {
    this.quality = this.quality === 'HIGH' ? 'ECO' : 'HIGH';
    this.lowFpsStreak = 0;
    this.dprSteppedDown = false;
    const isHigh = this.quality === 'HIGH';
    this.renderer.setPixelRatio(isHigh ? Math.min(window.devicePixelRatio, 2) : 1);
    if (this.post) {
      this.post.bloomPass.enabled = isHigh;
    }
    this.onResize();
    return this.quality;
  }

  public cycleTheme(): ThemeId {
    this.themeIndex = (this.themeIndex + 1) % this.themeOrder.length;
    const id = this.themeOrder[this.themeIndex];
    const palette = THEMES[id];

    this.diorama.applyTheme(palette);
    this.cyanFill.color.setHex(palette.primary);
    this.magentaFill.color.setHex(palette.secondary);
    this.emeraldFill.color.setHex(palette.tertiary);

    const bgColor = new THREE.Color(palette.bg);
    this.scene.background = bgColor;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(bgColor);
    }

    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--cyan', palette.cssPrimary);
    rootStyle.setProperty('--magenta', palette.cssSecondary);
    rootStyle.setProperty('--emerald', palette.cssTertiary);

    return id;
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (!paused) {
      this.clock.getDelta();
    }
  }

  public getTotalBugs(): number {
    return this.diorama.bugs.length;
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.onResize);
    dom.addEventListener('pointermove', this.onPointerMove, { passive: true });
    dom.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
    dom.addEventListener('pointerdown', this.onPointerDown, { passive: true });
    dom.addEventListener('pointerup', this.onPointerUp, { passive: true });
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private onPointerLeave = (): void => {
    this.pointerDirty = false;
    this.hoveredZone = null;
    if (this.lastHoverMeta) {
      this.lastHoverMeta = null;
      this.callbacks.onHoverChange(null, 0, 0);
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.setPaused(true);
  };

  private onContextRestored = (): void => {
    this.setPaused(false);
    this.onResize();
  };

  private onVisibilityChange = (): void => {
    this.setPaused(document.hidden);
  };

  private onResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.post?.resize(w, h);
  };

  private updatePointer(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private raycastInteractive(): InteractiveMeta | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.diorama.interactables, false);
    for (const hit of hits) {
      if (!hit.object.visible) continue;
      // Check if parent bug group was already squashed/hidden
      let curr: THREE.Object3D | null = hit.object;
      let hidden = false;
      while (curr) {
        if (!curr.visible) {
          hidden = true;
          break;
        }
        curr = curr.parent;
      }
      if (hidden) continue;

      const meta = hit.object.userData.interactive as InteractiveMeta | undefined;
      if (meta) return meta;
    }
    return null;
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (this.isPointerDown) return; // Skip raycasting completely while dragging orbit camera
    this.updatePointer(e);
    this.pointerClient.set(e.clientX, e.clientY);
    this.pointerDirty = true;
  };

  private processHoverRaycast(): void {
    if (!this.pointerDirty || this.isPointerDown) return;
    this.pointerDirty = false;

    const rawMeta = this.raycastInteractive();
    // Hide redundant zone tooltip if that zone's drawer is already open (keep bug tooltips active!)
    const meta =
      rawMeta && rawMeta.type === 'zone' && rawMeta.zone === this.activeZone && this.activeZone !== 'overview'
        ? null
        : rawMeta;
    this.hoveredZone = meta && meta.type === 'zone' ? meta.zone : null;

    const changed =
      meta?.type !== this.lastHoverMeta?.type ||
      (meta?.type === 'zone' && this.lastHoverMeta?.type === 'zone' && meta.zone !== this.lastHoverMeta.zone) ||
      (meta?.type === 'bug' && this.lastHoverMeta?.type === 'bug' && meta.bugId !== this.lastHoverMeta.bugId);

    if (changed || meta) {
      this.lastHoverMeta = meta;
      this.callbacks.onHoverChange(meta, this.pointerClient.x, this.pointerClient.y);
    }
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.isPointerDown = true;
    this.pointerDownPos.set(e.clientX, e.clientY);
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.isPointerDown = false;
    // Ignore drag gestures
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 6) return;

    this.updatePointer(e);
    const meta = this.raycastInteractive();
    if (!meta) return;

    if (meta.type === 'bug') {
      const bug = this.diorama.bugs.find((b) => b.id === meta.bugId);
      if (bug && !bug.squashed) {
        bug.squashed = true;
        this.bugsFound += 1;
        if (this.bugsFound >= this.diorama.bugs.length) {
          this.diorama.triggerVictoryMode();
        }
        this.callbacks.onBugSquash(bug.id, this.bugsFound, this.diorama.bugs.length);
      }
    } else if (meta.type === 'zone') {
      this.focusZone(meta.zone);
      this.callbacks.onZoneSelect(meta.zone);
    }
  };

  private animate = (): void => {
    this.rafId = requestAnimationFrame(this.animate);
    if (this.isPaused) return;

    const delta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    // Smooth Cubic-Out Camera Transition
    if (this.isTransitioning) {
      this.transitionProgress = Math.min(1, this.transitionProgress + delta / this.transitionDuration);
      const ease = 1 - Math.pow(1 - this.transitionProgress, 3);
      this.camera.position.lerpVectors(this.startCamPos, this.endCamPos, ease);
      this.controls.target.lerpVectors(this.startTarget, this.endTarget, ease);
      if (this.transitionProgress >= 1) {
        this.isTransitioning = false;
      }
    }

    this.controls.update();
    this.processHoverRaycast();
    this.diorama.update(elapsed, delta, this.bugsFound, this.hoveredZone);

    // Render via lazy-loaded composer in HIGH mode, or direct WebGLRenderer in ECO mode
    if (this.quality === 'HIGH' && this.post) {
      this.post.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
      this.lastSceneCalls = this.renderer.info.render.calls;
      this.lastSceneTriangles = this.renderer.info.render.triangles;
    }

    // Update QA Telemetry every 0.45s + Auto-Adaptive FPS Watchdog
    this.frameCount += 1;
    this.fpsAccum += delta;
    if (this.fpsAccum >= 0.45) {
      const fps = Math.round(this.frameCount / this.fpsAccum);
      this.callbacks.onTelemetry(fps, this.lastSceneCalls, this.lastSceneTriangles);

      if (this.quality === 'HIGH' && fps < 40) {
        this.lowFpsStreak += 1;
        if (this.lowFpsStreak >= 3) {
          this.lowFpsStreak = 0;
          if (!this.dprSteppedDown && this.renderer.getPixelRatio() > 1) {
            this.dprSteppedDown = true;
            this.renderer.setPixelRatio(1);
            this.onResize();
            this.callbacks.onAutoOptimize?.('HIGH', 'DPR ajustado a 1x para mantener fluidez');
          } else {
            this.quality = 'ECO';
            if (this.post) this.post.bloomPass.enabled = false;
            this.renderer.setPixelRatio(1);
            this.onResize();
            this.callbacks.onAutoOptimize?.('ECO', 'Modo ECO activado automáticamente (<40 FPS)');
          }
        }
      } else {
        this.lowFpsStreak = 0;
      }

      this.frameCount = 0;
      this.fpsAccum = 0;
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.controls.dispose();
    this.diorama.dispose();
    this.post?.dispose();
    this.renderer.dispose();
  }
}
