import * as THREE from 'three';

function makeCanvas(
  width: number,
  height: number,
  alpha = false
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha })!;
  return [canvas, ctx];
}

function toTexture(
  canvas: HTMLCanvasElement,
  repeat = false,
  dynamic = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (dynamic) {
    // Dynamic live screens: skip mipmap regeneration on every GPU upload
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 1;
  } else {
    tex.anisotropy = 2;
  }
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

export interface LiveScreens {
  mainMonitor: { texture: THREE.CanvasTexture; update: (t: number, bugsFound: number) => void };
  arcadeScreen: { texture: THREE.CanvasTexture; update: (t: number) => void };
  telemetryMonitor: { texture: THREE.CanvasTexture; update: (t: number) => void };
  dispose: () => void;
}

/** Rooftop billboard: QA ARCADE / BUG LAB */
export function createRooftopSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(768, 210);
  ctx.scale(0.75, 0.75);

  // Dark brushed metal backing
  const bg = ctx.createLinearGradient(0, 0, 0, 280);
  bg.addColorStop(0, '#0a0f24');
  bg.addColorStop(1, '#120a24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 280);

  // Subtle horizontal grid
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let y = 16; y < 280; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Outer neon border
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 8;
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 22;
  ctx.strokeRect(18, 18, 988, 244);

  // Inner magenta accent border
  ctx.strokeStyle = '#ff2e97';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#ff2e97';
  ctx.shadowBlur = 14;
  ctx.strokeRect(32, 32, 960, 216);

  // Main neon headline
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 94px "Space Grotesk", "Segoe UI", sans-serif';
  ctx.fillStyle = '#e8fdff';
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 26;
  ctx.fillText('STEVEN CASTRO', 512, 114);

  // Sub-banner
  ctx.font = '700 30px "JetBrains Mono", monospace';
  ctx.fillStyle = '#ff72bc';
  ctx.shadowColor = '#ff2e97';
  ctx.shadowBlur = 16;
  ctx.fillText('QA AI ENGINEER  •  ARCADE LAB  •  品質保証', 512, 204);

  return toTexture(canvas);
}

/** Vertical Tokyo-style hanging neon blade sign */
export function createBladeSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 768);
  ctx.fillStyle = '#090d20';
  ctx.fillRect(0, 0, 256, 768);

  ctx.strokeStyle = '#ff2e97';
  ctx.lineWidth = 8;
  ctx.shadowColor = '#ff2e97';
  ctx.shadowBlur = 18;
  ctx.strokeRect(12, 12, 232, 744);

  const items = [
    { label: 'ARCADE', sub: 'PROYECTOS', color: '#00f0ff' },
    { label: 'SKILLS', sub: 'QA STACK', color: '#00ff9d' },
    { label: 'LAB', sub: 'SOBRE MÍ', color: '#ff5eb8' },
    { label: 'COMMS', sub: 'CONTACTO', color: '#ffb830' },
  ];

  ctx.textAlign = 'center';
  items.forEach((item, idx) => {
    const y = 110 + idx * 175;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.shadowBlur = 0;
    if (idx > 0) {
      ctx.beginPath();
      ctx.moveTo(36, y - 78);
      ctx.lineTo(220, y - 78);
      ctx.stroke();
    }

    ctx.fillStyle = item.color;
    ctx.shadowColor = item.color;
    ctx.shadowBlur = 18;
    ctx.font = '700 40px "Space Grotesk", sans-serif';
    ctx.fillText(item.label, 128, y);

    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillStyle = '#dce8ff';
    ctx.shadowBlur = 6;
    ctx.fillText(item.sub, 128, y + 38);
  });

  return toTexture(canvas);
}

/** Arcade Cabinet Header Marquee */
export function createArcadeMarqueeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 140);
  const grad = ctx.createLinearGradient(0, 0, 512, 140);
  grad.addColorStop(0, '#2a0845');
  grad.addColorStop(0.5, '#ff2e97');
  grad.addColorStop(1, '#00a8c6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 140);

  ctx.fillStyle = 'rgba(8, 10, 22, 0.55)';
  ctx.fillRect(10, 10, 492, 120);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 50px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#fff5c0';
  ctx.shadowColor = '#ffb830';
  ctx.shadowBlur = 16;
  ctx.fillText('BUG HUNTER DX', 256, 62);

  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillStyle = '#00f0ff';
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 8;
  ctx.fillText('CLICK TO INSPECT PROJECTS', 256, 108);

  return toTexture(canvas);
}

/** Left vertical Jira / Bug Board Monitor */
export function createBugBoardTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(320, 512);
  ctx.fillStyle = '#0b1022';
  ctx.fillRect(0, 0, 320, 512);

  // Header
  ctx.fillStyle = '#151e3d';
  ctx.fillRect(0, 0, 320, 54);
  ctx.fillStyle = '#00f0ff';
  ctx.font = '700 19px "JetBrains Mono", monospace';
  ctx.fillText('BUG TRIAGE // SPRINT', 18, 34);

  const tickets = [
    { id: 'BUG-404', title: 'Hitbox clip lvl 3', sev: 'P0', color: '#ff2e97' },
    { id: 'BUG-398', title: 'Gamepad remap save', sev: 'P1', color: '#ffb830' },
    { id: 'BUG-391', title: 'FPS dip on particle', sev: 'P1', color: '#ffb830' },
    { id: 'QA-210', title: 'E2E Checkout suite', sev: 'OK', color: '#00ff9d' },
    { id: 'QA-205', title: 'REST Auth contract', sev: 'OK', color: '#00ff9d' },
  ];

  tickets.forEach((t, i) => {
    const y = 74 + i * 82;
    ctx.fillStyle = '#121a35';
    ctx.fillRect(16, y, 288, 68);
    ctx.fillStyle = t.color;
    ctx.fillRect(16, y, 6, 68);

    ctx.fillStyle = '#9bb2de';
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillText(t.id, 34, y + 25);

    ctx.fillStyle = '#eef4ff';
    ctx.font = '600 16px "Space Grotesk", sans-serif';
    ctx.fillText(t.title, 34, y + 50);

    ctx.fillStyle = t.color;
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.fillText(t.sev, 260, y + 25);
  });

  return toTexture(canvas);
}

/** 3D Contact Terminal Front: 3 clean glowing rows (Email, GitHub, LinkedIn) */
export function createVendingFrontTexture(contact: {
  email: string;
  github: string;
  linkedin: string;
}): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(384, 576);
  ctx.scale(0.75, 0.75);
  ctx.fillStyle = '#0c1124';
  ctx.fillRect(0, 0, 512, 768);

  // Subtle scanline texture
  ctx.fillStyle = 'rgba(0, 240, 255, 0.03)';
  for (let y = 0; y < 768; y += 8) {
    ctx.fillRect(0, y, 512, 2);
  }

  // Outer glowing border
  ctx.strokeStyle = 'rgba(0, 255, 157, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 484, 740);

  // Header
  ctx.fillStyle = '#131c3a';
  ctx.fillRect(28, 28, 456, 86);
  ctx.strokeStyle = '#00ff9d';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 456, 86);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#00ff9d';
  ctx.shadowColor = '#00ff9d';
  ctx.shadowBlur = 12;
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.fillText('CONTACTO // LINKS', 256, 82);
  ctx.shadowBlur = 0;

  const cleanUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

  const rows: Array<{
    type: 'mail' | 'github' | 'linkedin';
    label: string;
    value: string;
    color: string;
  }> = [
    { type: 'mail', label: 'EMAIL', value: contact.email, color: '#00f0ff' },
    { type: 'github', label: 'GITHUB', value: cleanUrl(contact.github), color: '#c084fc' },
    { type: 'linkedin', label: 'LINKEDIN', value: cleanUrl(contact.linkedin), color: '#38bdf8' },
  ];

  rows.forEach((row, i) => {
    const y = 148 + i * 166;
    // Card background
    ctx.fillStyle = '#111833';
    ctx.fillRect(32, y, 448, 140);
    ctx.strokeStyle = row.color;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(32, y, 448, 140);

    // Left icon box
    const ix = 52;
    const iy = y + 28;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(ix, iy, 84, 84);
    ctx.strokeStyle = row.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(ix, iy, 84, 84);

    // Crisp vector icons
    ctx.save();
    ctx.strokeStyle = row.color;
    ctx.fillStyle = row.color;
    ctx.lineWidth = 4;
    if (row.type === 'mail') {
      // Envelope logo
      ctx.strokeRect(ix + 16, iy + 24, 52, 36);
      ctx.beginPath();
      ctx.moveTo(ix + 16, iy + 26);
      ctx.lineTo(ix + 42, iy + 46);
      ctx.lineTo(ix + 68, iy + 26);
      ctx.stroke();
    } else if (row.type === 'github') {
      // Stylized GitHub cat silhouette
      ctx.beginPath();
      ctx.arc(ix + 42, iy + 44, 24, 0, Math.PI * 2);
      ctx.fill();
      // Ears
      ctx.beginPath();
      ctx.moveTo(ix + 22, iy + 32);
      ctx.lineTo(ix + 26, iy + 16);
      ctx.lineTo(ix + 37, iy + 24);
      ctx.moveTo(ix + 62, iy + 32);
      ctx.lineTo(ix + 58, iy + 16);
      ctx.lineTo(ix + 47, iy + 24);
      ctx.fill();
      // Cutout code eyes
      ctx.fillStyle = '#111833';
      ctx.fillRect(ix + 32, iy + 40, 7, 7);
      ctx.fillRect(ix + 46, iy + 40, 7, 7);
    } else {
      // LinkedIn "in" badge
      ctx.strokeRect(ix + 16, iy + 16, 52, 52);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 34px "Space Grotesk", sans-serif';
      ctx.fillText('in', ix + 42, iy + 44);
    }
    ctx.restore();

    // Right text (Label + Value)
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = row.color;
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText(row.label, 156, y + 58);

    ctx.fillStyle = '#eef5ff';
    ctx.font = '600 16.5px "JetBrains Mono", monospace';
    const maxW = 312;
    let display = row.value;
    while (ctx.measureText(display).width > maxW && display.length > 10) {
      display = display.slice(0, -2) + '…';
    }
    ctx.fillText(display, 156, y + 96);
  });

  // Footer CTA bar
  ctx.fillStyle = '#131d3d';
  ctx.fillRect(32, 654, 448, 74);
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 654, 448, 74);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#00f0ff';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText('▶ CLICK PARA ABRIR ENLACES', 256, 699);

  return toTexture(canvas);
}

/** Urban Sidewalk with weathered concrete slabs, QA hazard stripe & painted stencil */
export function createFloorTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.scale(0.5, 0.5);
  ctx.fillStyle = '#121728';
  ctx.fillRect(0, 0, 512, 512);

  // Weathered concrete slab panels
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      const shade = 16 + ((x * 7 + y * 13) % 10);
      ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 22})`;
      ctx.fillRect(x + 3, y + 3, 122, 122);
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 3, y + 3, 122, 122);
    }
  }

  // Subtle industrial drain grates at corners
  ctx.fillStyle = '#090d1a';
  ctx.fillRect(28, 28, 52, 52);
  ctx.fillStyle = '#1e2845';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(34, 34 + i * 9, 40, 4);
  }

  // Subtle asphalt grain & wet micro-speckles
  for (let i = 0; i < 480; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const alpha = Math.random() * 0.09;
    ctx.fillStyle = i % 3 === 0 ? `rgba(0,240,255,${alpha})` : `rgba(255,255,255,${alpha * 0.7})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = toTexture(canvas, true);
  tex.repeat.set(2.5, 2.5);
  return tex;
}

/** Cyberpunk Architectural Paneled Wall Texture (seams, rivets, vents, subtle grime) */
export function createWallPanelTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.scale(0.5, 0.5);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#2a345c');
  grad.addColorStop(0.55, '#202847');
  grad.addColorStop(1, '#151b33');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Horizontal & vertical metal plate seams
  ctx.strokeStyle = 'rgba(8, 11, 24, 0.72)';
  ctx.lineWidth = 3;
  for (let y = 64; y < 512; y += 96) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(130, 170, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y + 3);
    ctx.lineTo(512, y + 3);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(8, 11, 24, 0.72)';
    ctx.lineWidth = 3;
  }
  for (let x = 128; x < 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Corner rivets on each plate
  ctx.fillStyle = 'rgba(160, 195, 255, 0.22)';
  for (let y = 74; y < 480; y += 96) {
    for (let x = 12; x < 512; x += 128) {
      ctx.fillRect(x, y, 4, 4);
      ctx.fillRect(x + 104, y, 4, 4);
    }
  }

  // Industrial vent louvers near bottom band
  ctx.fillStyle = 'rgba(6, 9, 20, 0.65)';
  for (let vx = 24; vx < 512; vx += 128) {
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(vx, 380 + i * 12, 78, 5);
    }
  }

  const tex = toTexture(canvas, true);
  tex.repeat.set(2, 1);
  return tex;
}

/** Yellow/Black Industrial QA Hazard Stripe Texture */
export function createHazardStripeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#141826';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#f5b727';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 24, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = toTexture(canvas, true);
  tex.repeat.set(6, 1);
  return tex;
}

/** Retro Arcade Cabinet Side-Art Decal */
export function createArcadeSideArtTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#16112b';
  ctx.fillRect(0, 0, 256, 512);

  // Diagonal retro 80s neon stripes
  const stripes = ['#ff2e97', '#ff8c2b', '#00f0ff'];
  stripes.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, 170 + i * 34);
    ctx.lineTo(256, 90 + i * 34);
    ctx.lineTo(256, 112 + i * 34);
    ctx.lineTo(0, 192 + i * 34);
    ctx.closePath();
    ctx.fill();
  });

  // Bold vertical stencil
  ctx.save();
  ctx.translate(128, 345);
  ctx.rotate(-0.18);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eef7ff';
  ctx.font = '700 44px "Space Grotesk", sans-serif';
  ctx.fillText('QA-DX', 0, 0);
  ctx.fillStyle = '#00ff9d';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText('ZERO BLOCKER', 0, 28);
  ctx.restore();

  return toTexture(canvas);
}

/** Hanging mini neon sign ("24H QA · OPEN") */
export function createOpenSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 96);
  ctx.fillStyle = '#0d081c';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#ff2e97';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 80);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#00ff9d';
  ctx.shadowColor = '#00ff9d';
  ctx.shadowBlur = 12;
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillText('24H QA · OPEN', 128, 49);
  return toTexture(canvas);
}

/** Soft radial contact shadow decal (zero shadow-map overhead) */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128, true);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(2, 4, 12, 0.72)');
  grad.addColorStop(0.6, 'rgba(2, 4, 12, 0.34)');
  grad.addColorStop(1, 'rgba(2, 4, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Framed Retro Pixel-Art Wall Posters (3 unique QA/Gaming designs) */
export function createPosterTexture(variant: 'fps' | 'wanted' | 'arcade'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 360);

  if (variant === 'fps') {
    // Synthwave "60 FPS OR BUST" poster
    const bg = ctx.createLinearGradient(0, 0, 0, 360);
    bg.addColorStop(0, '#1a0836');
    bg.addColorStop(0.62, '#3d1054');
    bg.addColorStop(1, '#090d22');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 360);

    // Striped synthwave sun
    ctx.save();
    ctx.beginPath();
    ctx.arc(128, 140, 62, 0, Math.PI * 2);
    ctx.clip();
    const sun = ctx.createLinearGradient(0, 78, 0, 202);
    sun.addColorStop(0, '#ffe066');
    sun.addColorStop(0.55, '#ff5e8e');
    sun.addColorStop(1, '#9d2eff');
    ctx.fillStyle = sun;
    ctx.fillRect(60, 78, 136, 130);
    ctx.fillStyle = '#2d0c46';
    for (let y = 148; y < 205; y += 12) {
      ctx.fillRect(60, y, 136, 4);
    }
    ctx.restore();

    // Horizon grid
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2;
    for (let y = 212; y <= 300; y += 18) {
      ctx.beginPath();
      ctx.moveTo(14, y);
      ctx.lineTo(242, y);
      ctx.stroke();
    }
    for (let x = -40; x <= 296; x += 42) {
      ctx.beginPath();
      ctx.moveTo(128 + (x - 128) * 0.25, 212);
      ctx.lineTo(x, 300);
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#00f0ff';
    ctx.font = '700 28px "Space Grotesk", sans-serif';
    ctx.fillText('60 FPS', 128, 46);
    ctx.fillStyle = '#fff3b0';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText('NO FRAME DROPS', 128, 332);
  } else if (variant === 'wanted') {
    // "WANTED: P0 BLOCKER" pixel bug bounty poster
    ctx.fillStyle = '#120b1f';
    ctx.fillRect(0, 0, 256, 360);
    ctx.strokeStyle = '#ff2e97';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, 232, 336);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff2e97';
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText('WANTED', 128, 54);
    ctx.fillStyle = '#ffb830';
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillText('SEVERITY: P0 BLOCKER', 128, 82);

    // Pixel beetle icon
    ctx.fillStyle = '#1f1436';
    ctx.fillRect(38, 102, 180, 150);
    ctx.fillStyle = '#ff2e97';
    const px = 88;
    const py = 138;
    ctx.fillRect(px + 16, py, 48, 14);
    ctx.fillRect(px + 8, py + 14, 64, 44);
    ctx.fillRect(px + 20, py + 58, 40, 14);
    // Legs
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(px - 8, py + 18, 16, 8);
    ctx.fillRect(px + 72, py + 18, 16, 8);
    ctx.fillRect(px - 10, py + 38, 18, 8);
    ctx.fillRect(px + 72, py + 38, 18, 8);
    // Eyes
    ctx.fillStyle = '#fff5c0';
    ctx.fillRect(px + 24, py + 24, 10, 10);
    ctx.fillRect(px + 46, py + 24, 10, 10);

    ctx.fillStyle = '#00ff9d';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText('REWARD: 1UP', 128, 294);
    ctx.fillStyle = '#b9c8ec';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText('SQUASH ON SIGHT', 128, 322);
  } else {
    // "PLAY · BREAK · SHIP" Japanese QA badge poster
    ctx.fillStyle = '#091426';
    ctx.fillRect(0, 0, 256, 360);
    ctx.strokeStyle = '#00ff9d';
    ctx.lineWidth = 5;
    ctx.strokeRect(14, 14, 228, 332);

    // Glowing emerald circle emblem
    ctx.fillStyle = 'rgba(0, 255, 157, 0.14)';
    ctx.beginPath();
    ctx.arc(128, 150, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#00ff9d';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Checkmark + Gamepad D-pad
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(118, 114, 20, 72);
    ctx.fillRect(92, 140, 72, 20);
    ctx.fillStyle = '#091426';
    ctx.fillRect(122, 144, 12, 12);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#00ff9d';
    ctx.font = '700 22px "Space Grotesk", sans-serif';
    ctx.fillText('PLAY · BREAK', 128, 266);
    ctx.fillStyle = '#00f0ff';
    ctx.fillText('SHIP CLEAN', 128, 296);
    ctx.fillStyle = '#ff72bc';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.fillText('テスト完了 // QA', 128, 326);
  }

  return toTexture(canvas);
}

/**
 * Live-updating dynamic CanvasTextures throttled in the render loop (~6-10 Hz)
 * for authentic animated screens at negligible CPU cost.
 */
export function createLiveScreens(): LiveScreens {
  // 1. Center QA Test Runner Monitor (no mipmaps -> zero GPU mip regen overhead)
  const [mCanvas, mCtx] = makeCanvas(320, 200);
  mCtx.scale(320 / 512, 200 / 320);
  const mTex = toTexture(mCanvas, false, true);

  const updateMain = (t: number, bugsFound: number) => {
    mCtx.fillStyle = '#07101f';
    mCtx.fillRect(0, 0, 512, 320);

    // Top bar
    mCtx.fillStyle = '#0f1c36';
    mCtx.fillRect(0, 0, 512, 40);
    mCtx.fillStyle = '#00ff9d';
    mCtx.font = '700 16px "JetBrains Mono", monospace';
    mCtx.fillText('● QA_RUNNER v4.2 // LIVE TEST SUITE', 16, 25);

    const tests = [
      'PASS  [0.11s]  game_physics_bounds.spec.ts',
      'PASS  [0.08s]  gamepad_haptics_input.spec.ts',
      'PASS  [0.14s]  e2e_checkout_flow.spec.ts',
      'PASS  [0.06s]  api_auth_schema.spec.ts',
      'PASS  [0.19s]  fps_frame_pacing_60hz.spec.ts',
      `SCAN  [LIVE ]  scene_bugs_squashed: ${bugsFound}/5`,
    ];

    const activeRow = Math.floor(t * 1.4) % tests.length;
    tests.forEach((line, i) => {
      const y = 76 + i * 32;
      if (i === activeRow) {
        mCtx.fillStyle = 'rgba(0, 240, 255, 0.14)';
        mCtx.fillRect(10, y - 20, 492, 26);
      }
      mCtx.fillStyle = line.startsWith('PASS') ? '#00ff9d' : '#00f0ff';
      mCtx.font = '600 15px "JetBrains Mono", monospace';
      mCtx.fillText(line, 18, y);
    });

    // Progress bar at bottom
    const progress = (Math.sin(t * 0.9) * 0.5 + 0.5) * 0.15 + 0.85;
    mCtx.fillStyle = '#142342';
    mCtx.fillRect(18, 276, 476, 20);
    mCtx.fillStyle = bugsFound >= 5 ? '#00ff9d' : '#00f0ff';
    mCtx.fillRect(18, 276, 476 * progress, 20);
    mCtx.fillStyle = '#07101f';
    mCtx.font = '700 12px "JetBrains Mono", monospace';
    mCtx.fillText(
      bugsFound >= 5 ? '100% COVERAGE · RELEASE APPROVED' : 'COVERAGE 98.4% · ZERO P0 BLOCKERS',
      112,
      290
    );

    mTex.needsUpdate = true;
  };

  // 2. Retro Arcade CRT Screen (no mipmaps -> instant GPU upload)
  const [aCanvas, aCtx] = makeCanvas(256, 214);
  aCtx.scale(256 / 384, 214 / 320);
  const aTex = toTexture(aCanvas, false, true);

  const updateArcade = (t: number) => {
    aCtx.fillStyle = '#090418';
    aCtx.fillRect(0, 0, 384, 320);

    // Starfield
    aCtx.fillStyle = 'rgba(0, 240, 255, 0.5)';
    for (let i = 0; i < 18; i++) {
      const sx = (i * 73) % 384;
      const sy = ((i * 47 + t * 55) % 320);
      aCtx.fillRect(sx, sy, 3, 3);
    }

    // Score HUD
    aCtx.fillStyle = '#00ff9d';
    aCtx.font = '700 16px "JetBrains Mono", monospace';
    aCtx.fillText('1UP  094200', 18, 28);
    aCtx.fillStyle = '#ff2e97';
    aCtx.fillText('QA MODE', 284, 28);

    // Invader "Bugs" rows
    const offsetX = Math.sin(t * 2.2) * 28;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) {
        const bx = 66 + col * 58 + offsetX;
        const by = 64 + row * 40;
        aCtx.fillStyle = row === 0 ? '#ff2e97' : row === 1 ? '#ffb830' : '#00f0ff';
        // Cute pixel bug silhouette
        aCtx.fillRect(bx, by, 24, 14);
        aCtx.fillRect(bx + 4, by - 5, 4, 5);
        aCtx.fillRect(bx + 16, by - 5, 4, 5);
        aCtx.fillRect(bx - 4, by + 4, 4, 6);
        aCtx.fillRect(bx + 24, by + 4, 4, 6);
        aCtx.fillStyle = '#090418';
        aCtx.fillRect(bx + 5, by + 4, 4, 4);
        aCtx.fillRect(bx + 15, by + 4, 4, 4);
      }
    }

    // Player QA Ship + Laser
    const shipX = 180 + Math.sin(t * 1.6) * 85;
    aCtx.fillStyle = '#00ff9d';
    aCtx.fillRect(shipX, 246, 28, 12);
    aCtx.fillRect(shipX + 10, 236, 8, 10);

    const laserY = 230 - ((t * 240) % 160);
    aCtx.fillStyle = '#00f0ff';
    aCtx.fillRect(shipX + 12, laserY, 4, 18);

    // Blinking prompt
    if (Math.floor(t * 2) % 2 === 0) {
      aCtx.textAlign = 'center';
      aCtx.fillStyle = '#fff5c0';
      aCtx.font = '700 18px "JetBrains Mono", monospace';
      aCtx.fillText('► CLICK PARA VER PROYECTOS ◄', 192, 294);
      aCtx.textAlign = 'left';
    }

    aTex.needsUpdate = true;
  };

  // 3. Right Monitor: Frame-time Telemetry Graph (no mipmaps)
  const [tCanvas, tCtx] = makeCanvas(256, 170);
  tCtx.scale(256 / 384, 170 / 256);
  const tTex = toTexture(tCanvas, false, true);

  const updateTelemetry = (t: number) => {
    tCtx.fillStyle = '#090f20';
    tCtx.fillRect(0, 0, 384, 256);

    tCtx.fillStyle = '#00f0ff';
    tCtx.font = '700 16px "JetBrains Mono", monospace';
    tCtx.fillText('FRAME PACING // 16.6ms TARGET', 16, 30);

    // Grid
    tCtx.strokeStyle = 'rgba(0, 240, 255, 0.14)';
    tCtx.lineWidth = 1;
    for (let y = 56; y <= 200; y += 36) {
      tCtx.beginPath();
      tCtx.moveTo(16, y);
      tCtx.lineTo(368, y);
      tCtx.stroke();
    }

    // Live green waveform
    tCtx.strokeStyle = '#00ff9d';
    tCtx.lineWidth = 3;
    tCtx.beginPath();
    for (let x = 16; x <= 368; x += 8) {
      const wave =
        Math.sin(x * 0.045 + t * 5) * 14 +
        Math.cos(x * 0.11 - t * 3) * 6 +
        132;
      if (x === 16) tCtx.moveTo(x, wave);
      else tCtx.lineTo(x, wave);
    }
    tCtx.stroke();

    // Footer badges
    tCtx.fillStyle = '#00ff9d';
    tCtx.font = '700 15px "JetBrains Mono", monospace';
    tCtx.fillText('GPU: OPTIMAL', 16, 236);
    tCtx.fillStyle = '#ff2e97';
    tCtx.fillText('GAMEPAD: READY', 220, 236);

    tTex.needsUpdate = true;
  };

  // Render initial frame immediately
  updateMain(0, 0);
  updateArcade(0);
  updateTelemetry(0);

  return {
    mainMonitor: { texture: mTex, update: updateMain },
    arcadeScreen: { texture: aTex, update: updateArcade },
    telemetryMonitor: { texture: tTex, update: updateTelemetry },
    dispose: () => {
      mTex.dispose();
      aTex.dispose();
      tTex.dispose();
    },
  };
}
