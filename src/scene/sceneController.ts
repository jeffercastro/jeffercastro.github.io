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
  private postLoading = false;
  private lowFpsStreak = 0;
  private dprSteppedDown = false;
  private disposed = false;
  private canvasRect: DOMRect;
  private bgColor = new THREE.Color(0x070914);
  private themeIndex = 0;
  private readonly themeOrder: ThemeId[] = ['CYBER', 'SYNTH', 'MATRIX', 'LIGHT'];
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private cyanFill: THREE.PointLight;
  private magentaFill: THREE.PointLight;
  private emeraldFill: THREE.PointLight;
  private bugsFound = 0;
  private activeZone: ZoneId = 'overview';

  // Smart Idle FPS Throttling (saves laptop battery & fan noise while reading)
  private lastInteractionTime = performance.now();
  private lastRenderTime = 0;
  private readonly idleDelayMs = 4500;
  private readonly idleFrameIntervalMs = 1000 / 24;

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

    // 1. Renderer (stencil disabled to save VRAM & framebuffer bandwidth)
    const isMobileViewport =
      window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 768;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isMobileViewport,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });

    // Smart hardware detection so recruiters on office laptops / phones start lag-free
    this.quality = this.detectInitialQuality(isMobileViewport);
    const initialDpr = this.computeTargetDpr();
    this.renderer.setPixelRatio(initialDpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);
    this.canvasRect = this.renderer.domElement.getBoundingClientRect();

    // 2. Scene & Atmospheric Night Fog
    this.scene = new THREE.Scene();
    this.scene.background = this.bgColor;
    this.scene.fog = new THREE.FogExp2(0x070914, 0.032);

    // 3. Camera (with adaptive portrait FOV for mobile screens)
    const initialAspect = window.innerWidth / Math.max(window.innerHeight, 1);
    this.camera = new THREE.PerspectiveCamera(
      this.computeFovForAspect(initialAspect),
      initialAspect,
      0.1,
      80
    );
    this.camera.position.copy(CAMERA_PRESETS.overview.pos);
    if (initialAspect < 1) {
      this.camera.position.multiplyScalar(1.14);
    }

    // 4. OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.overview.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 20;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minPolarAngle = Math.PI * 0.14;
    this.controls.enablePan = false;
    this.controls.update();

    // Cancel camera auto-glide if user manually grabs the orbit view
    this.controls.addEventListener('start', () => {
      this.isTransitioning = false;
      this.wakeActivity();
    });

    // 5. Lean 5-Light Neon Rig (folded rim into hemisphere to save 1 light/pixel globally)
    this.hemiLight = new THREE.HemisphereLight(0xb0d0ff, 0x2c1c4d, 1.55);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xd8eeff, 1.55);
    this.keyLight.position.set(7, 11, 8);
    this.scene.add(this.keyLight);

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
    this.diorama.setEcoMode(this.quality === 'ECO');
    this.diorama.setPixelRatio(initialDpr);
    this.scene.add(this.diorama.root);

    // 7. Only lazy-load Postprocessing chunk if HIGH quality is active
    if (this.quality === 'HIGH') {
      this.ensurePostPipeline();
    }

    this.bindEvents();
    this.animate();
  }

  private detectInitialQuality(isMobileViewport: boolean): QualityPreset {
    if (isMobileViewport) return 'ECO';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'ECO';
    const cores = navigator.hardwareConcurrency || 8;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    if (cores <= 4 || (typeof mem === 'number' && mem <= 4)) return 'ECO';

    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const gpu = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        if (/SwiftShader|llvmpipe|Software|Microsoft Basic|Intel\(R\) HD|Intel\(R\) UHD|Mali-G5|Adreno \(TM\) 5|PowerVR/i.test(gpu)) {
          return 'ECO';
        }
      }
    } catch {
      // Ignore WebGL debug info restrictions
    }
    return 'HIGH';
  }

  private computeTargetDpr(): number {
    if (this.quality === 'ECO' || this.dprSteppedDown) return 1;
    const isMobile = window.innerWidth <= 768;
    return Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
  }

  private ensurePostPipeline(): void {
    if (this.post || this.postLoading) return;
    this.postLoading = true;
    void import('./postprocessing').then(({ createPostPipeline }) => {
      this.postLoading = false;
      if (this.disposed) return;
      this.post = createPostPipeline(this.renderer, this.scene, this.camera, (calls, tris) => {
        this.lastSceneCalls = calls;
        this.lastSceneTriangles = tris;
      });
      this.post.bloomPass.enabled = this.quality === 'HIGH';
      this.post.resize(window.innerWidth, window.innerHeight);
    });
  }

  public getQuality(): QualityPreset {
    return this.quality;
  }

  public focusZone(zone: ZoneId): void {
    this.wakeActivity();
    this.activeZone = zone;
    const preset = CAMERA_PRESETS[zone];
    this.startCamPos.copy(this.camera.position);
    this.startTarget.copy(this.controls.target);
    this.endCamPos.copy(preset.pos);
    if (this.camera.aspect < 1 && zone === 'overview') {
      this.endCamPos.multiplyScalar(1.14);
    }
    this.endTarget.copy(preset.target);
    this.transitionProgress = 0;
    this.isTransitioning = true;
  }

  private computeFovForAspect(aspect: number): number {
    if (aspect >= 1) return 42;
    return THREE.MathUtils.clamp(42 + (1 - aspect) * 34, 42, 62);
  }

  public wakeActivity(): void {
    this.lastInteractionTime = performance.now();
  }

  public getActiveZone(): ZoneId {
    return this.activeZone;
  }

  public toggleQuality(): QualityPreset {
    this.quality = this.quality === 'HIGH' ? 'ECO' : 'HIGH';
    this.lowFpsStreak = 0;
    this.dprSteppedDown = false;
    this.frameCount = 0;
    this.fpsAccum = 0;
    this.wakeActivity();
    const isHigh = this.quality === 'HIGH';
    const dpr = this.computeTargetDpr();
    this.renderer.setPixelRatio(dpr);
    this.diorama.setEcoMode(!isHigh);
    this.diorama.setPixelRatio(dpr);
    if (isHigh) {
      this.ensurePostPipeline();
      if (this.post) this.post.bloomPass.enabled = true;
    } else if (this.post) {
      this.post.bloomPass.enabled = false;
    }
    this.onResize();
    return this.quality;
  }

  public setTheme(id: ThemeId): ThemeId {
    const idx = this.themeOrder.indexOf(id);
    this.themeIndex = idx >= 0 ? idx : 0;
    const resolvedId = this.themeOrder[this.themeIndex];
    const palette = THEMES[resolvedId];
    this.wakeActivity();

    this.diorama.applyTheme(palette);
    this.cyanFill.color.setHex(palette.primary);
    this.magentaFill.color.setHex(palette.secondary);
    this.emeraldFill.color.setHex(palette.tertiary);

    this.bgColor.setHex(palette.bg);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.bgColor);
      this.scene.fog.density = palette.isLight ? 0.018 : 0.032;
    }

    if (palette.isLight) {
      this.hemiLight.color.setHex(0xf2f8ff);
      this.hemiLight.groundColor.setHex(0xcbd5e1);
      this.hemiLight.intensity = 2.05;
      this.keyLight.color.setHex(0xfff4e0);
      this.keyLight.intensity = 2.15;
      this.cyanFill.intensity = 2.4;
      this.magentaFill.intensity = 2.1;
      this.emeraldFill.intensity = 2.0;
      document.documentElement.dataset.theme = 'light';
    } else {
      this.hemiLight.color.setHex(0xb0d0ff);
      this.hemiLight.groundColor.setHex(0x2c1c4d);
      this.hemiLight.intensity = 1.55;
      this.keyLight.color.setHex(0xd8eeff);
      this.keyLight.intensity = 1.55;
      this.cyanFill.intensity = 6.2;
      this.magentaFill.intensity = 5.4;
      this.emeraldFill.intensity = 4.8;
      delete document.documentElement.dataset.theme;
    }

    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--cyan', palette.cssPrimary);
    rootStyle.setProperty('--magenta', palette.cssSecondary);
    rootStyle.setProperty('--emerald', palette.cssTertiary);

    return resolvedId;
  }

  public cycleTheme(): ThemeId {
    const nextId = this.themeOrder[(this.themeIndex + 1) % this.themeOrder.length];
    return this.setTheme(nextId);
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
    dom.addEventListener('wheel', this.onUserWake, { passive: true });
    dom.addEventListener('touchstart', this.onUserWake, { passive: true });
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

  private onUserWake = (): void => {
    this.wakeActivity();
  };

  private onResize = (): void => {
    this.wakeActivity();
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = this.computeFovForAspect(aspect);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.canvasRect = this.renderer.domElement.getBoundingClientRect();
    this.post?.resize(w, h);
  };

  private updatePointer(e: PointerEvent): void {
    const rect = this.canvasRect;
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
    this.wakeActivity();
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
    this.wakeActivity();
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

  private animate = (now = performance.now()): void => {
    this.rafId = requestAnimationFrame(this.animate);
    if (this.isPaused) return;

    // Smart Idle FPS Throttling: drop to ~24 FPS while reading a drawer or after idle delay
    const isReadingDrawer = this.activeZone !== 'overview' && !this.isTransitioning;
    const isIdleThrottled =
      !this.isPointerDown &&
      !this.isTransitioning &&
      (isReadingDrawer || now - this.lastInteractionTime > this.idleDelayMs);

    if (isIdleThrottled && now - this.lastRenderTime < this.idleFrameIntervalMs) {
      return;
    }
    this.lastRenderTime = now;

    const delta = Math.min(this.clock.getDelta(), 0.08);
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

      if (!isIdleThrottled && this.quality === 'HIGH' && fps < 45) {
        this.lowFpsStreak += fps < 28 ? 2 : 1;
        if (this.lowFpsStreak >= 2) {
          this.lowFpsStreak = 0;
          if (!this.dprSteppedDown && this.renderer.getPixelRatio() > 1 && fps >= 28) {
            this.dprSteppedDown = true;
            this.renderer.setPixelRatio(1);
            this.diorama.setPixelRatio(1);
            this.onResize();
            this.callbacks.onAutoOptimize?.('HIGH', 'DPR ajustado a 1x para mantener fluidez');
          } else {
            this.quality = 'ECO';
            if (this.post) this.post.bloomPass.enabled = false;
            this.renderer.setPixelRatio(1);
            this.diorama.setEcoMode(true);
            this.diorama.setPixelRatio(1);
            this.onResize();
            this.callbacks.onAutoOptimize?.('ECO', 'Modo ECO activado automáticamente');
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
    dom.removeEventListener('wheel', this.onUserWake);
    dom.removeEventListener('touchstart', this.onUserWake);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.controls.dispose();
    this.diorama.dispose();
    this.post?.dispose();
    this.renderer.dispose();
  }
}
