import type { Locator, Page } from '@playwright/test';

export interface TelemetrySnapshot {
  fps: number;
  draws: number;
  trisText: string;
  tris: number;
  quality: string;
  theme: string;
  themeIcon: string;
  dataTheme: string | null;
}

export interface FramePacingMetrics {
  sampleCount: number;
  avgFps: number;
  avgFrameMs: number;
  p95FrameMs: number;
  maxFrameMs: number;
  droppedFramesOver33ms: number;
}

export interface LoadPerformanceMetrics {
  ttfbMs: number;
  domContentLoadedMs: number;
  loadEventMs: number;
  fcpMs: number;
  loaderReadyMs: number;
  totalTransferKb: number;
  jsTransferKb: number;
  resourceCount: number;
  jsHeapUsedMb: number | null;
}

export interface RectBox {
  label: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export class PortfolioPage {
  readonly page: Page;
  readonly loader: Locator;
  readonly canvas: Locator;
  readonly btnHome: Locator;
  readonly btnTheme: Locator;
  readonly btnQuality: Locator;
  readonly btnLite: Locator;
  readonly liteOverlay: Locator;
  readonly liteClose: Locator;
  readonly drawer: Locator;
  readonly drawerClose: Locator;
  readonly dock: Locator;

  constructor(page: Page) {
    this.page = page;
    this.loader = page.locator('#loader');
    this.canvas = page.locator('#canvas-root canvas');
    this.btnHome = page.locator('#btn-home');
    this.btnTheme = page.locator('#btn-theme');
    this.btnQuality = page.locator('#btn-quality');
    this.btnLite = page.locator('#btn-lite');
    this.liteOverlay = page.locator('#lite-overlay');
    this.liteClose = page.locator('#lite-close');
    this.drawer = page.locator('#zone-drawer');
    this.drawerClose = page.locator('#drawer-close');
    this.dock = page.locator('.hud-dock');
  }

  async gotoAndWaitReady(): Promise<number> {
    const start = Date.now();
    await this.page.goto('/', { waitUntil: 'domcontentloaded' });
    await this.canvas.waitFor({ state: 'visible', timeout: 15000 });
    await this.page.waitForFunction(
      () => document.getElementById('loader')?.classList.contains('hidden') === true,
      { timeout: 15000 }
    );
    const loaderReadyMs = Date.now() - start;
    // Wait for first telemetry tick (>= 0.45s)
    await this.page.waitForFunction(
      () => Number(document.getElementById('tel-draws')?.textContent || '0') > 0,
      { timeout: 10000 }
    );
    return loaderReadyMs;
  }

  async readTelemetry(): Promise<TelemetrySnapshot> {
    return this.page.evaluate(() => {
      const fps = Number(document.getElementById('tel-fps')?.textContent || '0');
      const draws = Number(document.getElementById('tel-draws')?.textContent || '0');
      const trisText = (document.getElementById('tel-tris')?.textContent || '0').trim();
      const tris = trisText.endsWith('k')
        ? Math.round(parseFloat(trisText) * 1000)
        : Number(trisText) || 0;
      const quality = (document.getElementById('quality-label')?.textContent || '').trim();
      const theme = (document.getElementById('theme-label')?.textContent || '').trim();
      const themeIcon = (document.getElementById('theme-icon')?.textContent || '').trim();
      const dataTheme = document.documentElement.dataset.theme ?? null;
      return { fps, draws, trisText, tris, quality, theme, themeIcon, dataTheme };
    });
  }

  async measureFramePacing(durationMs = 1800): Promise<FramePacingMetrics> {
    return this.page.evaluate((ms) => {
      return new Promise<FramePacingMetrics>((resolve) => {
        const deltas: number[] = [];
        let last = performance.now();
        const start = last;

        const tick = (now: number) => {
          const dt = now - last;
          last = now;
          if (dt > 0 && dt < 500) {
            deltas.push(dt);
          }
          if (now - start < ms) {
            requestAnimationFrame(tick);
          } else {
            const sorted = [...deltas].sort((a, b) => a - b);
            const sum = deltas.reduce((acc, v) => acc + v, 0);
            const avgFrameMs = deltas.length ? sum / deltas.length : 0;
            const avgFps = avgFrameMs > 0 ? Math.round(1000 / avgFrameMs) : 0;
            const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
            const p95FrameMs = sorted[p95Idx] ?? 0;
            const maxFrameMs = sorted[sorted.length - 1] ?? 0;
            const droppedFramesOver33ms = deltas.filter((d) => d > 33.4).length;

            resolve({
              sampleCount: deltas.length,
              avgFps,
              avgFrameMs: Number(avgFrameMs.toFixed(2)),
              p95FrameMs: Number(p95FrameMs.toFixed(2)),
              maxFrameMs: Number(maxFrameMs.toFixed(2)),
              droppedFramesOver33ms,
            });
          }
        };

        requestAnimationFrame(tick);
      });
    }, durationMs);
  }

  async readLoadPerformance(loaderReadyMs: number): Promise<LoadPerformanceMetrics> {
    return this.page.evaluate((readyMs) => {
      const nav = performance.getEntriesByType('navigation')[0] as
        | PerformanceNavigationTiming
        | undefined;
      const paintEntries = performance.getEntriesByType('paint');
      const fcp = paintEntries.find((p) => p.name === 'first-contentful-paint');
      const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];

      let totalBytes = nav?.transferSize || 0;
      let jsBytes = 0;
      for (const r of resources) {
        const bytes = r.transferSize || r.encodedBodySize || 0;
        totalBytes += bytes;
        if (r.initiatorType === 'script' || r.name.endsWith('.js')) {
          jsBytes += bytes;
        }
      }

      const mem = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
      const jsHeapUsedMb = mem ? Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(2)) : null;

      return {
        ttfbMs: Math.round(nav ? nav.responseStart - nav.requestStart : 0),
        domContentLoadedMs: Math.round(nav ? nav.domContentLoadedEventEnd - nav.startTime : 0),
        loadEventMs: Math.round(nav ? nav.loadEventEnd - nav.startTime : 0),
        fcpMs: Math.round(fcp ? fcp.startTime : 0),
        loaderReadyMs: readyMs,
        totalTransferKb: Number((totalBytes / 1024).toFixed(1)),
        jsTransferKb: Number((jsBytes / 1024).toFixed(1)),
        resourceCount: resources.length,
        jsHeapUsedMb,
      };
    }, loaderReadyMs);
  }

  async openZone(zone: 'overview' | 'projects' | 'skills' | 'about' | 'contact'): Promise<void> {
    // Move pointer near bottom so auto-hide dock is visible
    const vp = this.page.viewportSize();
    if (vp) {
      await this.page.mouse.move(vp.width / 2, vp.height - 20);
    }
    const btn = this.page.locator(`.dock-btn[data-zone="${zone}"]`);
    await btn.click();
  }

  async checkTopBarOverlaps(): Promise<{ overlaps: string[]; outOfViewport: string[] }> {
    return this.page.evaluate(() => {
      const vw = window.innerWidth;
      const getBox = (el: Element, label: string): RectBox => {
        const r = el.getBoundingClientRect();
        return {
          label,
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
        };
      };

      const brand = document.querySelector('#btn-home');
      const controls = Array.from(document.querySelectorAll('.hud-top-right .hud-btn'));
      const boxes: RectBox[] = [];
      if (brand) boxes.push(getBox(brand, 'brand-pill'));
      controls.forEach((c, idx) => boxes.push(getBox(c, c.id || `btn-${idx}`)));

      const overlaps: string[] = [];
      const outOfViewport: string[] = [];

      for (const b of boxes) {
        if (b.left < -1 || b.right > vw + 1) {
          outOfViewport.push(`${b.label} (${b.left.toFixed(1)}..${b.right.toFixed(1)} vs ${vw})`);
        }
      }

      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          const xOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const yOverlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (xOverlap > 1 && yOverlap > 1) {
            overlaps.push(`${a.label} <-> ${b.label}`);
          }
        }
      }

      return { overlaps, outOfViewport };
    });
  }
}
