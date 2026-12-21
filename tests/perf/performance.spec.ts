import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { PortfolioPage } from '../pages/portfolio.page';
import { StepTracker } from '../utils/step-tracker';

interface PerfReportEntry {
  project: string;
  targetUrl: string;
  timestamp: string;
  load?: Record<string, unknown>;
  webgl?: Record<string, unknown>;
  idleThrottling?: Record<string, unknown>;
  themes?: Record<string, unknown>;
  responsive?: Record<string, unknown>;
}

const reportDir = path.resolve(process.cwd(), 'perf-reports');
const reportFile = path.join(reportDir, 'perf-summary.json');

function saveMetricSection(
  project: string,
  targetUrl: string,
  section: keyof Omit<PerfReportEntry, 'project' | 'targetUrl' | 'timestamp'>,
  data: Record<string, unknown>
): void {
  fs.mkdirSync(reportDir, { recursive: true });
  let existing: Record<string, PerfReportEntry> = {};
  if (fs.existsSync(reportFile)) {
    try {
      existing = JSON.parse(fs.readFileSync(reportFile, 'utf-8'));
    } catch {
      existing = {};
    }
  }
  const entry: PerfReportEntry = existing[project] ?? {
    project,
    targetUrl,
    timestamp: new Date().toISOString(),
  };
  entry.timestamp = new Date().toISOString();
  entry[section] = data;
  existing[project] = entry;
  fs.writeFileSync(reportFile, JSON.stringify(existing, null, 2), 'utf-8');
}

test.describe('QA Arcade Portfolio — Performance Automation Suite', () => {
  test('PERF-01: Cold load, Core Web Vitals & zero console errors', async ({ page }, testInfo) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const portfolio = new PortfolioPage(page);
    const tracker = new StepTracker(page, testInfo, 'PERF-01');

    const loaderReadyMs = await tracker.run('Cargar página y esperar fin del loader 3D', async () => {
      return portfolio.gotoAndWaitReady();
    }, (ms) => `Ready en ${ms} ms`);

    const metrics = await tracker.run(
      'Medir Core Web Vitals, peso JS y validar 0 errores',
      async () => {
        const m = await portfolio.readLoadPerformance(loaderReadyMs);
        saveMetricSection(testInfo.project.name, page.url(), 'load', { ...m });

        expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([]);
        expect(pageErrors, `Page errors: ${pageErrors.join('; ')}`).toEqual([]);
        expect(m.loaderReadyMs).toBeLessThan(8000);
        expect(m.domContentLoadedMs).toBeLessThan(5000);
        expect(m.jsTransferKb).toBeLessThan(900);
        return m;
      },
      (m) => `DCL ${m.domContentLoadedMs}ms · FCP ${m.fcpMs}ms · JS ${m.jsTransferKb}kB · Heap ${m.jsHeapUsedMb ?? '-'}MB`
    );

    console.log(`[${testInfo.project.name}] Load Metrics:`, metrics);
  });

  test('PERF-02: WebGL draw calls, triangles & frame pacing (ECO vs HIGH)', async ({ page }, testInfo) => {
    const portfolio = new PortfolioPage(page);
    const tracker = new StepTracker(page, testInfo, 'PERF-02');

    await portfolio.gotoAndWaitReady();

    const { initial, initialPacing } = await tracker.run(
      'Medir telemetría WebGL y frame pacing en modo inicial',
      async () => {
        await page.mouse.move(200, 200);
        const snap = await portfolio.readTelemetry();
        const pacing = await portfolio.measureFramePacing(1500);
        expect(snap.draws).toBeLessThanOrEqual(65);
        expect(snap.tris).toBeLessThanOrEqual(8500);
        expect(pacing.sampleCount).toBeGreaterThan(process.env.CI ? 5 : 15);
        return { initial: snap, initialPacing: pacing };
      },
      ({ initial: s, initialPacing: p }) => `${s.quality} · ${p.avgFps} FPS (p95 ${p.p95FrameMs}ms) · DRAW ${s.draws} · TRIS ${s.trisText}`
    );

    const { toggled, toggledPacing, immediateQuality } = await tracker.run(
      'Alternar calidad (ECO <-> HIGH) y validar frame pacing',
      async () => {
        const expectedToggled = initial.quality === 'HIGH' ? 'ECO' : 'HIGH';
        await portfolio.btnQuality.click();
        // Verify quality toggle fired (toast appears); on slow software CI GPUs Auto-ECO may immediately revert HIGH -> ECO
        await expect(page.locator('#toast')).toHaveClass(/visible/);
        const immediate = (await page.locator('#quality-label').textContent())?.trim() ?? '';
        if (!process.env.CI) {
          expect(immediate).toBe(expectedToggled);
        } else {
          expect(['HIGH', 'ECO']).toContain(immediate);
        }

        await page.waitForTimeout(700);
        await page.mouse.move(220, 220);
        const snap = await portfolio.readTelemetry();
        const pacing = await portfolio.measureFramePacing(1500);
        expect(snap.draws).toBeLessThanOrEqual(65);
        expect(pacing.sampleCount).toBeGreaterThan(process.env.CI ? 5 : 15);
        return { toggled: snap, toggledPacing: pacing, immediateQuality: immediate };
      },
      ({ toggled: s, toggledPacing: p, immediateQuality: imm }) =>
        `${imm}${s.quality !== imm ? ` → Auto-${s.quality}` : ''} · ${p.avgFps} FPS (p95 ${p.p95FrameMs}ms) · DRAW ${s.draws}`
    );

    const summary = {
      initialMode: initial.quality,
      initialDraws: initial.draws,
      initialTris: initial.tris,
      initialHudFps: initial.fps,
      initialRafFps: initialPacing.avgFps,
      initialP95Ms: initialPacing.p95FrameMs,
      toggledModeRequested: immediateQuality,
      toggledModeSettled: toggled.quality,
      toggledDraws: toggled.draws,
      toggledTris: toggled.tris,
      toggledHudFps: toggled.fps,
      toggledRafFps: toggledPacing.avgFps,
      toggledP95Ms: toggledPacing.p95FrameMs,
    };

    console.log(`[${testInfo.project.name}] WebGL Metrics:`, summary);
    saveMetricSection(testInfo.project.name, page.url(), 'webgl', summary);
  });

  test('PERF-03: Smart Idle FPS throttling while reading drawer', async ({ page }, testInfo) => {
    const portfolio = new PortfolioPage(page);
    const tracker = new StepTracker(page, testInfo, 'PERF-03');

    await portfolio.gotoAndWaitReady();

    await tracker.run('Abrir drawer de Proyectos para activar lectura', async () => {
      await portfolio.openZone('projects');
      await expect(portfolio.drawer).toHaveClass(/open/);
    });

    const idleTelemetry = await tracker.run(
      'Verificar reducción automática de FPS en reposo (<= 32 FPS)',
      async () => {
        await page.waitForTimeout(2400);
        const t = await portfolio.readTelemetry();
        expect(t.fps).toBeGreaterThanOrEqual(10);
        expect(t.fps).toBeLessThanOrEqual(32);
        return t;
      },
      (t) => `Idle ${t.fps} FPS · DRAW ${t.draws} · TRIS ${t.trisText}`
    );

    console.log(`[${testInfo.project.name}] Idle Drawer Telemetry:`, idleTelemetry);
    saveMetricSection(testInfo.project.name, page.url(), 'idleThrottling', {
      idleHudFps: idleTelemetry.fps,
      draws: idleTelemetry.draws,
      quality: idleTelemetry.quality,
    });
  });

  test('PERF-04: Theme cycle & LIGHT mode sunny draw-call reduction', async ({ page }, testInfo) => {
    const portfolio = new PortfolioPage(page);
    const tracker = new StepTracker(page, testInfo, 'PERF-04');

    await portfolio.gotoAndWaitReady();
    const darkTelemetry = await portfolio.readTelemetry();
    const visitedThemes: string[] = [darkTelemetry.theme];

    const lightTelemetry = await tracker.run(
      'Recorrer temas hasta LIGHT y validar ahorro de draw calls',
      async () => {
        for (let i = 0; i < 3; i++) {
          await portfolio.btnTheme.click();
          await page.waitForTimeout(250);
          visitedThemes.push((await portfolio.readTelemetry()).theme);
        }
        await page.waitForTimeout(600);
        const light = await portfolio.readTelemetry();
        expect(light.theme).toBe('LIGHT');
        expect(light.themeIcon).toBe('☀️');
        expect(light.dataTheme).toBe('light');
        expect(light.draws).toBeLessThan(darkTelemetry.draws);
        return light;
      },
      (light) => `Dark ${darkTelemetry.draws} → Light ${light.draws} DRAW (-${darkTelemetry.draws - light.draws})`
    );

    const summary = {
      visitedThemes,
      darkDraws: darkTelemetry.draws,
      lightDraws: lightTelemetry.draws,
      drawCallsSavedInLight: darkTelemetry.draws - lightTelemetry.draws,
      lightIcon: lightTelemetry.themeIcon,
      dataThemeAttr: lightTelemetry.dataTheme,
    };

    console.log(`[${testInfo.project.name}] Theme Metrics:`, summary);
    saveMetricSection(testInfo.project.name, page.url(), 'themes', summary);
  });

  test('PERF-05: Responsive HUD zero-overlap & 2D mode overflow audit', async ({ page }, testInfo) => {
    const portfolio = new PortfolioPage(page);
    const tracker = new StepTracker(page, testInfo, 'PERF-05');

    await portfolio.gotoAndWaitReady();

    const topCheck = await tracker.run(
      'Auditar barra superior HUD (0 traslapes y dentro del viewport)',
      async () => {
        const res = await portfolio.checkTopBarOverlaps();
        expect(res.overlaps).toEqual([]);
        expect(res.outOfViewport).toEqual([]);
        return res;
      },
      () => `0 overlaps · 0 out-of-viewport`
    );

    const overflowPx = await tracker.run(
      'Abrir Modo Lectura 2D y verificar 0px overflow horizontal',
      async () => {
        await portfolio.btnLite.click();
        await expect(portfolio.liteOverlay).toHaveClass(/open/);
        const ov = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(ov).toBeLessThanOrEqual(1);
        return ov;
      },
      (ov) => `Overflow horizontal: ${ov}px`
    );

    await portfolio.liteClose.click();

    const summary = {
      viewport: page.viewportSize(),
      topBarOverlaps: topCheck.overlaps,
      outOfViewport: topCheck.outOfViewport,
      liteModeHorizontalOverflowPx: overflowPx,
    };

    console.log(`[${testInfo.project.name}] Responsive Audit:`, summary);
    saveMetricSection(testInfo.project.name, page.url(), 'responsive', summary);
  });
});
