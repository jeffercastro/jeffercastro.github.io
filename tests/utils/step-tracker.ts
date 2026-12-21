/**
 * Step-by-Step Screenshot Tracker & Interactive QA HTML Report Generator
 * ======================================================================
 * Wraps Playwright test steps to:
 *  - Capture a screenshot after every step (both on PASS and on FAIL)
 *  - Attach every screenshot + failure diagnostics to Playwright's HTML report
 *  - Generate a standalone step-by-step HTML & JSON report (step-reports/qa-steps-report.html)
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, type Page, type TestInfo } from '@playwright/test';

export interface TrackedStepLog {
  project: string;
  testId: string;
  testTitle: string;
  stepNumber: number;
  stepName: string;
  status: 'PASS' | 'FAIL';
  timestamp: string;
  durationMs: number;
  screenshotPath: string;
  metrics?: string;
  errorMessage?: string;
}

const REPORT_DIR = path.resolve(process.cwd(), 'step-reports');
const SCREENSHOT_DIR = path.join(REPORT_DIR, 'screenshots');
const JSON_LOG_PATH = path.join(REPORT_DIR, 'qa-steps-report.json');
const HTML_REPORT_PATH = path.join(REPORT_DIR, 'qa-steps-report.html');

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function appendStepLog(entry: TrackedStepLog): TrackedStepLog[] {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  let records: TrackedStepLog[] = [];
  if (fs.existsSync(JSON_LOG_PATH)) {
    const stat = fs.statSync(JSON_LOG_PATH);
    // Reset stale logs from previous runs (> 3 minutes old)
    if (Date.now() - stat.mtimeMs < 180_000) {
      try {
        records = JSON.parse(fs.readFileSync(JSON_LOG_PATH, 'utf-8'));
      } catch {
        records = [];
      }
    }
  }
  records.push(entry);
  fs.writeFileSync(JSON_LOG_PATH, JSON.stringify(records, null, 2), 'utf-8');
  return records;
}

export function renderStepReport(records: TrackedStepLog[]): void {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const passCount = records.filter((l) => l.status === 'PASS').length;
  const failLogs = records.filter((l) => l.status === 'FAIL');
  const failCount = failLogs.length;

  const failureBanner =
    failCount > 0
      ? `<div class="alert-fail">
           <strong>⚠️ ${failCount} fallo(s) detectado(s) durante la ejecución:</strong>
           <ul>
             ${failLogs
               .map(
                 (f) =>
                   `<li><strong>[${escapeHtml(f.project)}] ${escapeHtml(f.testId)} — Paso ${f.stepNumber} (${escapeHtml(f.stepName)})</strong> · <code>${escapeHtml(f.timestamp)}</code>: ${escapeHtml(f.errorMessage || '')}</li>`
               )
               .join('')}
           </ul>
         </div>`
      : `<div class="alert-pass">✅ Todos los pasos ejecutados (${passCount}) pasaron sin errores.</div>`;

  const rows = records
    .map(
      (l) => `
      <tr class="${l.status === 'FAIL' ? 'row-fail' : ''}" data-project="${escapeHtml(l.project)}" data-status="${l.status}">
        <td><span class="proj-pill">${escapeHtml(l.project)}</span></td>
        <td><strong>${escapeHtml(l.testId)}</strong></td>
        <td>Paso ${l.stepNumber}: ${escapeHtml(l.stepName)}${l.metrics ? `<div class="metrics-sub">${escapeHtml(l.metrics)}</div>` : ''}</td>
        <td><span class="badge ${l.status === 'PASS' ? 'pass' : 'fail'}">${l.status}</span></td>
        <td>${l.durationMs} ms</td>
        <td>
          <button type="button" class="btn-shot" onclick="openShot('${escapeHtml(l.screenshotPath)}', '[${escapeHtml(l.project)}] ${escapeHtml(l.testId)} — Paso ${l.stepNumber}: ${escapeHtml(l.stepName)}')">
            📸 Ver captura
          </button>
        </td>
        <td class="err">${l.errorMessage ? escapeHtml(l.errorMessage) : '—'}</td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>QA Arcade Portfolio — Reporte Paso a Paso</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #070b16; color: #e2e8f0; max-width: 1280px; margin: 28px auto; padding: 0 20px 60px; }
    h1 { color: #00f0ff; margin: 0 0 4px; font-size: 26px; }
    .sub { color: #94a3b8; margin: 0 0 18px; font-size: 14px; }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin: 16px 0; }
    .kpi { background: #0f172a; border: 1px solid #1e293b; border-radius: 12px; padding: 14px 16px; }
    .kpi small { color: #94a3b8; text-transform: uppercase; font-size: 11px; display: block; letter-spacing: 0.06em; }
    .kpi strong { font-size: 24px; color: #fff; margin-top: 4px; display: block; }
    .filters { display: flex; gap: 8px; flex-wrap: wrap; margin: 14px 0; }
    .filter-btn { background: #0f172a; color: #cbd5e1; border: 1px solid #334155; border-radius: 8px; padding: 6px 12px; font-size: 12px; cursor: pointer; font-weight: 600; }
    .filter-btn.active { background: rgba(0, 240, 255, 0.14); border-color: #00f0ff; color: #00f0ff; }
    .alert-pass { background: rgba(16,185,129,0.12); border: 1px solid rgba(16,185,129,0.35); color: #6ee7b7; padding: 13px 16px; border-radius: 12px; margin-bottom: 16px; font-size: 13px; }
    .alert-fail { background: rgba(244,63,94,0.12); border: 1px solid rgba(244,63,94,0.35); color: #fda4af; padding: 13px 16px; border-radius: 12px; margin-bottom: 16px; font-size: 13px; }
    .alert-fail ul { margin: 8px 0 0 18px; padding: 0; }
    table { width: 100%; border-collapse: collapse; background: #0f172a; border-radius: 12px; overflow: hidden; font-size: 13px; border: 1px solid #1e293b; }
    th, td { padding: 10px 12px; border-bottom: 1px solid #1e293b; text-align: left; vertical-align: middle; }
    th { background: #131c33; color: #94a3b8; text-transform: uppercase; font-size: 11px; letter-spacing: 0.05em; }
    .proj-pill { font-family: ui-monospace, monospace; font-size: 11px; padding: 2px 7px; border-radius: 6px; background: rgba(56,189,248,0.14); color: #38bdf8; white-space: nowrap; }
    .metrics-sub { font-family: ui-monospace, monospace; font-size: 11px; color: #94a3b8; margin-top: 3px; }
    .badge { padding: 3px 9px; border-radius: 999px; font-weight: 700; font-size: 11px; }
    .pass { background: rgba(16,185,129,0.15); color: #34d399; }
    .fail { background: rgba(244,63,94,0.2); color: #fb7185; }
    .row-fail { background: rgba(244,63,94,0.08); }
    .err { color: #fda4af; max-width: 280px; word-break: break-word; font-size: 12px; }
    .btn-shot { background: #1e293b; color: #38bdf8; border: 1px solid #334155; border-radius: 8px; padding: 5px 10px; font-size: 12px; cursor: pointer; font-weight: 600; white-space: nowrap; }
    .btn-shot:hover { background: #334155; color: #fff; }
    .modal-backdrop { display: none; position: fixed; inset: 0; background: rgba(2, 6, 23, 0.88); z-index: 999; align-items: center; justify-content: center; padding: 20px; }
    .modal-backdrop.open { display: flex; }
    .modal-box { background: #0f172a; border: 1px solid #334155; border-radius: 14px; max-width: 960px; width: 100%; overflow: hidden; box-shadow: 0 25px 60px rgba(0,0,0,0.7); }
    .modal-header { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-bottom: 1px solid #1e293b; background: #131c33; gap: 12px; }
    .modal-title { font-weight: 600; font-size: 14px; color: #f8fafc; }
    .modal-close { background: #f43f5e; color: #fff; border: none; border-radius: 8px; padding: 6px 12px; font-weight: 700; cursor: pointer; font-size: 12px; }
    .modal-body { padding: 16px; text-align: center; background: #020617; max-height: 82vh; overflow: auto; }
    .modal-body img { max-width: 100%; border-radius: 8px; border: 1px solid #1e293b; }
  </style>
</head>
<body>
  <h1>QA Arcade Portfolio — Reporte Visual Paso a Paso</h1>
  <p class="sub">Capturas automáticas por cada paso ejecutado (E2E + Performance) y diagnóstico exacto en caso de fallo.</p>

  <div class="kpis">
    <div class="kpi"><small>Total Pasos</small><strong>${records.length}</strong></div>
    <div class="kpi"><small>Aprobados</small><strong style="color:#34d399">${passCount}</strong></div>
    <div class="kpi"><small>Fallidos</small><strong style="color:${failCount > 0 ? '#fb7185' : '#94a3b8'}">${failCount}</strong></div>
  </div>

  ${failureBanner}

  <div class="filters">
    <button class="filter-btn active" onclick="filterRows('all', this)">Todos</button>
    <button class="filter-btn" onclick="filterRows('desktop-chrome', this)">Desktop Chrome</button>
    <button class="filter-btn" onclick="filterRows('mobile-chrome', this)">Mobile Chrome</button>
    <button class="filter-btn" onclick="filterRows('FAIL', this)">Solo Fallos</button>
  </div>

  <table>
    <thead>
      <tr>
        <th>Entorno</th>
        <th>Caso</th>
        <th>Paso Ejecutado &amp; Métricas</th>
        <th>Estado</th>
        <th>Duración</th>
        <th>Evidencia</th>
        <th>Detalle de Error</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <div id="shot-modal" class="modal-backdrop" onclick="if (event.target === this) closeShot()">
    <div class="modal-box">
      <div class="modal-header">
        <span id="modal-title" class="modal-title"></span>
        <button type="button" class="modal-close" onclick="closeShot()">✕ Cerrar</button>
      </div>
      <div class="modal-body">
        <img id="modal-img" src="" alt="Step screenshot" />
      </div>
    </div>
  </div>

  <script>
    function openShot(src, title) {
      document.getElementById('modal-title').textContent = title;
      document.getElementById('modal-img').src = src;
      document.getElementById('shot-modal').classList.add('open');
    }
    function closeShot() {
      document.getElementById('shot-modal').classList.remove('open');
    }
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeShot(); });
    function filterRows(mode, btn) {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('tbody tr').forEach(tr => {
        if (mode === 'all') tr.style.display = '';
        else if (mode === 'FAIL') tr.style.display = tr.dataset.status === 'FAIL' ? '' : 'none';
        else tr.style.display = tr.dataset.project === mode ? '' : 'none';
      });
    }
  </script>
</body>
</html>`;

  fs.writeFileSync(HTML_REPORT_PATH, html, 'utf-8');
}

export class StepTracker {
  private stepCount = 0;

  constructor(
    private readonly page: Page,
    private readonly testInfo: TestInfo,
    private readonly testId: string
  ) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }

  async run<T>(
    stepName: string,
    action: () => Promise<T>,
    formatMetrics?: (result: T) => string
  ): Promise<T> {
    this.stepCount += 1;
    const stepNumber = this.stepCount;
    const project = this.testInfo.project.name;
    const fileName = `${project}-${this.testId}-step-${stepNumber}.png`.replace(/[^a-zA-Z0-9._-]/g, '_');
    const absShotPath = path.join(SCREENSHOT_DIR, fileName);
    const relShotPath = `screenshots/${fileName}`;

    return test.step(`Paso ${stepNumber}: ${stepName}`, async () => {
      const started = Date.now();
      try {
        const result = await action();
        const durationMs = Date.now() - started;
        const shotBuffer = await this.page.screenshot({ path: absShotPath, animations: 'allow' });
        await this.testInfo.attach(`Paso ${stepNumber} — ${stepName}`, {
          body: shotBuffer,
          contentType: 'image/png',
        });

        const metrics = formatMetrics ? formatMetrics(result) : undefined;
        const records = appendStepLog({
          project,
          testId: this.testId,
          testTitle: this.testInfo.title,
          stepNumber,
          stepName,
          status: 'PASS',
          timestamp: new Date().toISOString(),
          durationMs,
          screenshotPath: relShotPath,
          metrics,
        });
        renderStepReport(records);
        return result;
      } catch (err) {
        const durationMs = Date.now() - started;
        const errorMessage = err instanceof Error ? err.message : String(err);

        try {
          const failBuffer = await this.page.screenshot({ path: absShotPath, fullPage: true });
          await this.testInfo.attach(`FALLO Paso ${stepNumber} — ${stepName}`, {
            body: failBuffer,
            contentType: 'image/png',
          });
        } catch {
          // Page may already be closed
        }

        await this.testInfo.attach(`Diagnóstico de fallo (Paso ${stepNumber})`, {
          body: Buffer.from(
            JSON.stringify(
              {
                project,
                testId: this.testId,
                stepNumber,
                stepName,
                url: this.page.url(),
                timestamp: new Date().toISOString(),
                errorMessage,
              },
              null,
              2
            ),
            'utf-8'
          ),
          contentType: 'application/json',
        });

        const records = appendStepLog({
          project,
          testId: this.testId,
          testTitle: this.testInfo.title,
          stepNumber,
          stepName,
          status: 'FAIL',
          timestamp: new Date().toISOString(),
          durationMs,
          screenshotPath: relShotPath,
          errorMessage,
        });
        renderStepReport(records);
        throw err;
      }
    });
  }
}
