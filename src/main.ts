import './styles/main.css';
import { UI_STRINGS, type Lang, type ZoneId } from './data/portfolio';
import { sfx } from './audio/sfx';
import { THEMES, type ThemeId } from './scene/buildDiorama';
import { SceneController } from './scene/sceneController';
import { HudController } from './ui/hud';

function bootstrap(): void {
  const canvasRoot = document.getElementById('canvas-root')!;
  const loader = document.getElementById('loader')!;
  const loaderFill = document.getElementById('loader-fill')!;
  const loaderStatus = document.getElementById('loader-status')!;

  const telFps = document.getElementById('tel-fps')!;
  const telDraws = document.getElementById('tel-draws')!;
  const telTris = document.getElementById('tel-tris')!;

  loaderFill.style.width = '45%';
  loaderStatus.textContent = 'COMPILING GLSL SHADERS & NEON SIGNS...';

  const savedLang = localStorage.getItem('qa-portfolio-lang');
  let currentLang: Lang = savedLang === 'en' ? 'en' : 'es';
  const langLabel = document.getElementById('lang-label')!;
  langLabel.textContent = currentLang.toUpperCase();

  const hud = new HudController(currentLang);
  let lastHoverKey = '';
  let scene: SceneController | null = null;
  let webglAvailable = true;

  try {
    scene = new SceneController(canvasRoot, {
      onZoneSelect: (zone) => {
        sfx.playSelect();
        hud.setActiveZone(zone);
      },
      onBugSquash: (_bugId, found, total) => {
        const s = UI_STRINGS[currentLang];
        if (found >= total) {
          sfx.playVictory();
          hud.showToast(s.bugVictoryToast);
        } else {
          sfx.playBugSquash();
          hud.showToast(s.bugFoundToast(found, total));
        }
        hud.updateBugCount(found, total);
      },
      onHoverChange: (meta, x, y) => {
        canvasRoot.classList.toggle('is-hovering', Boolean(meta));
        if (!meta) {
          lastHoverKey = '';
          hud.updateTooltip(null, null, false, x, y);
          return;
        }
        const key = meta.type === 'bug' ? meta.bugId : meta.zone;
        if (key !== lastHoverKey) {
          lastHoverKey = key;
          sfx.playHover();
        }
        hud.updateTooltip(meta.tag, meta.label, meta.type === 'bug', x, y);
      },
      onTelemetry: (fps, draws, tris) => {
        telFps.textContent = String(fps);
        telDraws.textContent = String(draws);
        telTris.textContent = tris > 999 ? `${(tris / 1000).toFixed(1)}k` : String(tris);
      },
      onAutoOptimize: (preset, reason) => {
        document.getElementById('quality-label')!.textContent = preset;
        hud.showToast(`⚡ Auto-QA: ${reason}`);
      },
    });
  } catch (err) {
    webglAvailable = false;
    console.warn('WebGL unavailable, falling back to 2D Quick-Read mode:', err);
  }

  const navigateTo = (zone: ZoneId) => {
    sfx.playSelect();
    scene?.focusZone(zone);
    hud.setActiveZone(zone);
  };

  // Bottom Dock Navigation + Auto-Hide on Cursor Idle
  const dockEl = document.querySelector<HTMLElement>('.hud-dock')!;
  const hintEl = document.getElementById('hint-bar')!;
  let dockHideTimer = 0;
  let dockPinned = false;

  const scheduleDockHide = (delayMs = 2200) => {
    window.clearTimeout(dockHideTimer);
    if (dockPinned) return;
    dockHideTimer = window.setTimeout(() => {
      if (!dockPinned) {
        dockEl.classList.add('dock-hidden');
        hintEl.classList.add('dock-hidden');
      }
    }, delayMs);
  };

  const revealDock = (delayMs = 2200) => {
    dockEl.classList.remove('dock-hidden');
    hintEl.classList.remove('dock-hidden');
    scheduleDockHide(delayMs);
  };

  dockEl.addEventListener('pointerenter', () => {
    dockPinned = true;
    window.clearTimeout(dockHideTimer);
    dockEl.classList.remove('dock-hidden');
    hintEl.classList.remove('dock-hidden');
  });

  dockEl.addEventListener('pointerleave', () => {
    dockPinned = false;
    scheduleDockHide(1400);
  });

  window.addEventListener(
    'pointermove',
    (e) => {
      const nearBottom = e.clientY >= window.innerHeight - 135;
      if (nearBottom) {
        dockPinned = true;
        window.clearTimeout(dockHideTimer);
        dockEl.classList.remove('dock-hidden');
        hintEl.classList.remove('dock-hidden');
      } else {
        if (dockPinned && !dockEl.matches(':hover')) {
          dockPinned = false;
        }
        revealDock(2200);
      }
    },
    { passive: true }
  );

  window.addEventListener('touchstart', () => revealDock(3200), { passive: true });
  scheduleDockHide(2600);

  document.querySelectorAll<HTMLButtonElement>('.dock-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const zone = (btn.dataset.zone as ZoneId) || 'overview';
      navigateTo(zone);
      revealDock(2200);
    });
  });

  // Top-left Home Pill & Drawer Close
  document.getElementById('btn-home')!.addEventListener('click', () => navigateTo('overview'));
  document.getElementById('drawer-close')!.addEventListener('click', () => navigateTo('overview'));

  // Bug Counter hint button
  document.getElementById('btn-bugs')!.addEventListener('click', () => {
    sfx.playHover();
    hud.showToast(UI_STRINGS[currentLang].bugHintToast);
  });

  // Audio Toggle
  const btnAudio = document.getElementById('btn-audio')!;
  const audioIcon = document.getElementById('audio-icon')!;
  btnAudio.addEventListener('click', () => {
    const enabled = sfx.toggle();
    audioIcon.textContent = enabled ? '🔊' : '🔇';
    btnAudio.setAttribute('aria-pressed', String(enabled));
    const s = UI_STRINGS[currentLang];
    hud.showToast(enabled ? s.audioOn : s.audioOff);
  });

  // Language Toggle (ES / EN)
  const toggleLanguage = () => {
    currentLang = currentLang === 'es' ? 'en' : 'es';
    localStorage.setItem('qa-portfolio-lang', currentLang);
    langLabel.textContent = currentLang.toUpperCase();
    hud.setLang(currentLang);
    sfx.playSelect();
    hud.showToast(UI_STRINGS[currentLang].langSwitched, 1300);
  };
  document.getElementById('btn-lang')!.addEventListener('click', toggleLanguage);

  // Theme Switcher (CYBER / SYNTH / MATRIX / LIGHT) with persistence + 2D fallback support
  const themeOrder: ThemeId[] = ['CYBER', 'SYNTH', 'MATRIX', 'LIGHT'];
  const themeLabel = document.getElementById('theme-label')!;
  const themeIcon = document.getElementById('theme-icon')!;
  const savedTheme = localStorage.getItem('qa-portfolio-theme') as ThemeId | null;
  let currentTheme: ThemeId =
    savedTheme && themeOrder.includes(savedTheme) ? savedTheme : 'CYBER';

  const applyThemeUi = (id: ThemeId) => {
    currentTheme = id;
    localStorage.setItem('qa-portfolio-theme', id);
    themeLabel.textContent = id;
    themeIcon.textContent = id === 'LIGHT' ? '☀️' : '🎨';
    if (!scene) {
      const palette = THEMES[id];
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty('--cyan', palette.cssPrimary);
      rootStyle.setProperty('--magenta', palette.cssSecondary);
      rootStyle.setProperty('--emerald', palette.cssTertiary);
      if (palette.isLight) document.documentElement.dataset.theme = 'light';
      else delete document.documentElement.dataset.theme;
    }
  };

  if (currentTheme !== 'CYBER') {
    const applied = scene ? scene.setTheme(currentTheme) : currentTheme;
    applyThemeUi(applied);
  }

  const switchTheme = () => {
    const id = scene
      ? scene.cycleTheme()
      : themeOrder[(themeOrder.indexOf(currentTheme) + 1) % themeOrder.length];
    applyThemeUi(id);
    sfx.playSelect();
    hud.showToast(UI_STRINGS[currentLang].themeNames[id]);
  };
  document.getElementById('btn-theme')!.addEventListener('click', switchTheme);

  // Quality Toggle (HIGH vs ECO) — sync initial label with smart hardware detection
  const qualityLabel = document.getElementById('quality-label')!;
  qualityLabel.textContent = scene ? scene.getQuality() : '2D';
  document.getElementById('btn-quality')!.addEventListener('click', () => {
    if (!scene) return;
    const preset = scene.toggleQuality();
    qualityLabel.textContent = preset;
    sfx.playHover();
    const s = UI_STRINGS[currentLang];
    hud.showToast(preset === 'HIGH' ? s.qualityHigh : s.qualityEco);
  });

  // 2D Quick-Read Toggle
  const liteCloseBtn = document.getElementById('lite-close')!;
  const setLite = (open: boolean) => {
    hud.setLiteMode(open);
    scene?.setPaused(open);
    sfx.playHover();
  };
  document.getElementById('btn-lite')!.addEventListener('click', () => setLite(true));
  liteCloseBtn.addEventListener('click', () => {
    if (!webglAvailable) return;
    setLite(false);
  });

  // Keyboard shortcuts (1-5 for zones, Esc for overview)
  const keyMap: Record<string, ZoneId> = {
    '1': 'overview',
    '2': 'projects',
    '3': 'skills',
    '4': 'about',
    '5': 'contact',
    Escape: 'overview',
  };
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    scene?.wakeActivity();
    if (e.key === 't' || e.key === 'T') {
      switchTheme();
      return;
    }
    if (e.key === 'l' || e.key === 'L') {
      toggleLanguage();
      return;
    }
    const zone = keyMap[e.key];
    if (zone) {
      navigateTo(zone);
      revealDock(2200);
    }
  });

  // Reveal scene smoothly once first frame is compiled (or open 2D mode if WebGL failed)
  if (!webglAvailable) {
    loader.classList.add('hidden');
    liteCloseBtn.style.display = 'none';
    hud.setLiteMode(true);
    hud.showToast(UI_STRINGS[currentLang].webglFallbackToast, 5000);
  } else {
    loaderFill.style.width = '100%';
    loaderStatus.textContent = 'SYSTEM READY // 60 FPS TARGET';
    window.setTimeout(() => {
      loader.classList.add('hidden');
    }, 380);
  }
}

// Let the browser paint the initial loader frame immediately before WebGL init
requestAnimationFrame(() => bootstrap());
