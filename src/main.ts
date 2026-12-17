import './styles/main.css';
import { UI_STRINGS, type Lang, type ZoneId } from './data/portfolio';
import { sfx } from './audio/sfx';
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

  const scene = new SceneController(canvasRoot, {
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

  const navigateTo = (zone: ZoneId) => {
    sfx.playSelect();
    scene.focusZone(zone);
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

  // Theme Switcher (CYBER / SYNTH / MATRIX)
  const themeLabel = document.getElementById('theme-label')!;
  const switchTheme = () => {
    const id = scene.cycleTheme();
    themeLabel.textContent = id;
    sfx.playSelect();
    hud.showToast(UI_STRINGS[currentLang].themeNames[id]);
  };
  document.getElementById('btn-theme')!.addEventListener('click', switchTheme);

  // Quality Toggle (HIGH vs ECO)
  const qualityLabel = document.getElementById('quality-label')!;
  document.getElementById('btn-quality')!.addEventListener('click', () => {
    const preset = scene.toggleQuality();
    qualityLabel.textContent = preset;
    sfx.playHover();
    const s = UI_STRINGS[currentLang];
    hud.showToast(preset === 'HIGH' ? s.qualityHigh : s.qualityEco);
  });

  // 2D Quick-Read Toggle
  const setLite = (open: boolean) => {
    hud.setLiteMode(open);
    scene.setPaused(open);
    sfx.playHover();
  };
  document.getElementById('btn-lite')!.addEventListener('click', () => setLite(true));
  document.getElementById('lite-close')!.addEventListener('click', () => setLite(false));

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

  // Reveal scene smoothly once first frame is compiled
  loaderFill.style.width = '100%';
  loaderStatus.textContent = 'SYSTEM READY // 60 FPS TARGET';
  window.setTimeout(() => {
    loader.classList.add('hidden');
  }, 380);
}

bootstrap();
