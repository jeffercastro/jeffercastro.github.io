import { expect, test } from '@playwright/test';
import { PortfolioPage } from '../pages/portfolio.page';
import { StepTracker } from '../utils/step-tracker';

test.describe('QA Arcade Portfolio — Functional & Visual E2E Suite', () => {
  test('E2E-01: Zone navigation across all 5 portfolio sections', async ({ page }, testInfo) => {
    const portfolio = new PortfolioPage(page);
    const tracker = new StepTracker(page, testInfo, 'E2E-01');

    await tracker.run('Cargar escena 3D en Vista General', async () => {
      await portfolio.gotoAndWaitReady();
      await expect(portfolio.canvas).toBeVisible();
    });

    await tracker.run('Abrir zona Proyectos y verificar tarjetas', async () => {
      await portfolio.openZone('projects');
      await expect(portfolio.drawer).toHaveClass(/open/);
      await expect(page.locator('#drawer-title')).toContainText(/Proyectos|Projects/i);
      expect(await page.locator('#drawer-body .qa-card').count()).toBeGreaterThanOrEqual(2);
    });

    await tracker.run('Abrir zona Skills y expandir un item', async () => {
      await portfolio.openZone('skills');
      await expect(page.locator('#drawer-title')).toContainText(/Stack/i);
      const firstSkill = page.locator('#drawer-body .loadout-item').first();
      await firstSkill.click();
      await expect(firstSkill).toHaveClass(/expanded/);
    });

    await tracker.run('Abrir zona Sobre Mí y verificar trayectoria', async () => {
      await portfolio.openZone('about');
      await expect(page.locator('#drawer-title')).toContainText(/Perfil QA|QA Profile/i);
      await expect(page.locator('#drawer-body .stats-grid')).toBeVisible();
    });

    await tracker.run('Abrir zona Contacto y verificar enlaces', async () => {
      await portfolio.openZone('contact');
      await expect(page.locator('#drawer-title')).toContainText(/Contacto|Contact/i);
      expect(await page.locator('#drawer-body .contact-link').count()).toBeGreaterThanOrEqual(3);
    });

    await tracker.run('Cerrar drawer y volver a Vista General', async () => {
      await portfolio.drawerClose.click();
      await expect(portfolio.drawer).not.toHaveClass(/open/);
    });
  });

  test('E2E-02: Bilingual ES/EN switcher, SFX toggle & 2D Quick-Read mode', async ({ page }, testInfo) => {
    const portfolio = new PortfolioPage(page);
    const tracker = new StepTracker(page, testInfo, 'E2E-02');

    await tracker.run('Cargar portafolio en idioma inicial (ES)', async () => {
      await portfolio.gotoAndWaitReady();
      await expect(page.locator('#lang-label')).toHaveText('ES');
    });

    await tracker.run('Cambiar idioma a Inglés (EN) y validar UI', async () => {
      await page.locator('#btn-lang').click();
      await expect(page.locator('#lang-label')).toHaveText('EN');
      await expect(page.locator('.dock-btn[data-zone="projects"]')).toContainText('Projects');
    });

    await tracker.run('Activar y silenciar audio retro (SFX)', async () => {
      const btnAudio = page.locator('#btn-audio');
      await btnAudio.click();
      await expect(btnAudio).toHaveAttribute('aria-pressed', 'true');
      await btnAudio.click();
      await expect(btnAudio).toHaveAttribute('aria-pressed', 'false');
    });

    await tracker.run('Abrir modo lectura 2D accesible y verificar contenido', async () => {
      await portfolio.btnLite.click();
      await expect(portfolio.liteOverlay).toHaveClass(/open/);
      expect(await page.locator('#lite-content .qa-card').count()).toBeGreaterThanOrEqual(4);
    });

    await tracker.run('Volver de modo 2D a la escena 3D', async () => {
      await portfolio.liteClose.click();
      await expect(portfolio.liteOverlay).not.toHaveClass(/open/);
      await expect(portfolio.canvas).toBeVisible();
    });
  });

  test('E2E-03: Visual cycle of all 4 themes (CYBER, SYNTH, MATRIX, LIGHT)', async ({ page }, testInfo) => {
    const portfolio = new PortfolioPage(page);
    const tracker = new StepTracker(page, testInfo, 'E2E-03');

    await tracker.run('Tema 1: CYBER NEON (inicial)', async () => {
      await portfolio.gotoAndWaitReady();
      const t = await portfolio.readTelemetry();
      expect(t.theme).toBe('CYBER');
      return t;
    }, (t) => `DRAW ${t.draws} · TRIS ${t.trisText}`);

    await tracker.run('Tema 2: SYNTHWAVE SUNSET', async () => {
      await portfolio.btnTheme.click();
      await page.waitForTimeout(300);
      const t = await portfolio.readTelemetry();
      expect(t.theme).toBe('SYNTH');
      return t;
    }, (t) => `DRAW ${t.draws} · TRIS ${t.trisText}`);

    await tracker.run('Tema 3: MATRIX QA', async () => {
      await portfolio.btnTheme.click();
      await page.waitForTimeout(300);
      const t = await portfolio.readTelemetry();
      expect(t.theme).toBe('MATRIX');
      return t;
    }, (t) => `DRAW ${t.draws} · TRIS ${t.trisText}`);

    await tracker.run('Tema 4: LAB LIGHT (soleado sin lluvia)', async () => {
      await portfolio.btnTheme.click();
      await page.waitForTimeout(600);
      const t = await portfolio.readTelemetry();
      expect(t.theme).toBe('LIGHT');
      expect(t.themeIcon).toBe('☀️');
      expect(t.dataTheme).toBe('light');
      return t;
    }, (t) => `DRAW ${t.draws} · TRIS ${t.trisText} · ☀️ LIGHT`);
  });
});
