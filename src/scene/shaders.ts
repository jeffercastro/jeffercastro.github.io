import * as THREE from 'three';

/**
 * 1. Hologram Fresnel + Scanline + Micro-Glitch Shader
 * Used on the floating 3D Bug Specimen inside the QA Containment Tube.
 */
export function createHologramMaterial(colorHex = 0x00ff9d): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uGlitchColor: { value: new THREE.Color(0xff2e97) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      varying vec3 vWorldPos;
      varying float vGlitch;

      void main() {
        vec3 pos = position;
        float glitchPulse = step(0.92, sin(uTime * 3.7 + pos.y * 8.0));
        pos.x += glitchPulse * sin(uTime * 45.0) * 0.035;
        vGlitch = glitchPulse;

        vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPosition.xyz;
        vec4 mvPosition = viewMatrix * worldPosition;
        vViewPosition = -mvPosition.xyz;
        vNormal = normalize(normalMatrix * normal);

        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uGlitchColor;
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      varying vec3 vWorldPos;
      varying float vGlitch;

      void main() {
        vec3 viewDir = normalize(vViewPosition);
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), viewDir)), 2.2);
        float scan = sin(vWorldPos.y * 42.0 - uTime * 6.5) * 0.5 + 0.5;
        scan = smoothstep(0.15, 0.9, scan);

        vec3 col = mix(uColor, uGlitchColor, vGlitch * 0.65);
        float alpha = clamp(fresnel * 0.85 + scan * 0.35 + 0.14, 0.12, 0.95);
        gl_FragColor = vec4(col * (1.2 + fresnel * 0.9), alpha);
      }
    `,
  });
}

/**
 * 2. Retro CRT Monitor / Arcade Screen Shader
 * Adds subtle animated scanlines, phosphor bloom lift, and soft edge vignette.
 */
export function createCRTScreenMaterial(map: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uTime: { value: 0 },
      uHover: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uHover;
      varying vec2 vUv;

      void main() {
        vec2 uv = vUv;
        vec3 tex = texture2D(uMap, uv).rgb;

        // Subtle animated scanlines
        float scan = sin(uv.y * 190.0 + uTime * 4.0) * 0.055;
        // Soft CRT corner vignette
        vec2 centered = uv * 2.0 - 1.0;
        float vig = 1.0 - dot(centered, centered) * 0.22;

        // Phosphor brightness lift + hover accent
        vec3 col = (tex - scan) * vig * (1.18 + uHover * 0.24);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 3. Rising Coffee Steam Shader
 * Smooth procedural wispy noise rising above the QA tester's mug.
 */
export function createSteamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.x += sin(uv.y * 6.0 - uTime * 2.4) * 0.055 * uv.y;
        pos.z += cos(uv.y * 5.0 - uTime * 1.9) * 0.04 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        float wisp = sin(vUv.x * 9.0 + sin(vUv.y * 6.0 - uTime * 2.2)) * 0.5 + 0.5;
        float edgeX = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
        float fadeY = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float alpha = wisp * edgeX * fadeY * 0.42;
        gl_FragColor = vec4(0.82, 0.94, 1.0, alpha);
      }
    `,
  });
}

/**
 * 4. GPU-Driven Neon Data Motes / Cyberpunk Rain Particles
 * Animated entirely on the GPU in the vertex shader (zero CPU per-frame loop cost).
 */
export function createDataMotes(count = 140): { points: THREE.Points; material: THREE.ShaderMaterial } {
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  const palette = [
    new THREE.Color(0x00f0ff),
    new THREE.Color(0xff2e97),
    new THREE.Color(0x00ff9d),
    new THREE.Color(0xffb830),
  ];

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 14;
    positions[i * 3 + 1] = Math.random() * 7.5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 14;
    scales[i] = 0.6 + Math.random() * 1.6;
    phases[i] = Math.random() * Math.PI * 2;
    const c = palette[i % palette.length];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute float aScale;
      attribute float aPhase;
      attribute vec3 aColor;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec3 pos = position;
        // Gentle upward floating data motes
        pos.y = mod(pos.y + uTime * (0.18 + aScale * 0.08), 7.5);
        pos.x += sin(uTime * 0.7 + aPhase) * 0.18;
        pos.z += cos(uTime * 0.6 + aPhase) * 0.18;

        vColor = aColor;
        vAlpha = smoothstep(0.0, 1.0, pos.y) * smoothstep(7.5, 5.8, pos.y);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = (18.0 * aScale * uPixelRatio) / max(-mvPosition.z, 1.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.0);
        gl_FragColor = vec4(vColor * 1.4, glow * vAlpha * 0.75);
      }
    `,
  });

  return { points: new THREE.Points(geo, material), material };
}

/**
 * 5. GPU-Driven Cyberpunk Neon Rain Streaks (1 draw call, animated entirely in vertex shader)
 */
export function createNeonRain(count = 220): {
  lines: THREE.LineSegments;
  material: THREE.ShaderMaterial;
} {
  const positions = new Float32Array(count * 2 * 3);
  const speeds = new Float32Array(count * 2);
  const phases = new Float32Array(count * 2);
  const isTail = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * 14.5;
    const y = Math.random() * 9.5;
    const z = (Math.random() - 0.5) * 14.5;
    const spd = 4.6 + Math.random() * 3.2;
    const ph = Math.random() * 10.0;

    // Vertex 0 (head)
    positions[i * 6] = x;
    positions[i * 6 + 1] = y;
    positions[i * 6 + 2] = z;
    speeds[i * 2] = spd;
    phases[i * 2] = ph;
    isTail[i * 2] = 0.0;

    // Vertex 1 (tail)
    positions[i * 6 + 3] = x;
    positions[i * 6 + 4] = y;
    positions[i * 6 + 5] = z;
    speeds[i * 2 + 1] = spd;
    phases[i * 2 + 1] = ph;
    isTail[i * 2 + 1] = 1.0;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aTail', new THREE.BufferAttribute(isTail, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x66e8ff) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aSpeed;
      attribute float aPhase;
      attribute float aTail;
      varying float vAlpha;

      void main() {
        vec3 pos = position;
        float fall = mod(pos.y - uTime * aSpeed + aPhase, 9.5);
        pos.y = fall + aTail * 0.42;
        pos.x += aTail * 0.05; // slight wind slant

        float fadeTop = smoothstep(9.5, 7.8, pos.y);
        float fadeBot = smoothstep(0.0, 0.7, pos.y);
        vAlpha = fadeTop * fadeBot * (1.0 - aTail * 0.75);

        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;

      void main() {
        gl_FragColor = vec4(uColor, vAlpha * 0.34);
      }
    `,
  });

  return { lines: new THREE.LineSegments(geo, material), material };
}

/**
 * 6. Wet Asphalt Reflective Puddle Shader with Animated Raindrop Ripples
 */
export function createPuddleMaterial(
  colorA = 0x00f0ff,
  colorB = 0xff2e97
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        // Organic puddle silhouette distortion
        float angle = atan(p.y, p.x);
        float wobble = 0.76 + 0.14 * sin(angle * 3.0 + 0.6) + 0.08 * cos(angle * 5.0);
        float dist = length(p) / wobble;
        if (dist > 1.0) discard;

        // Animated concentric raindrop ripples
        float r1 = fract(uTime * 0.55);
        float ring1 = smoothstep(0.06, 0.0, abs(length(p - vec2(0.18, -0.12)) - r1 * 0.65)) * (1.0 - r1);

        float r2 = fract(uTime * 0.42 + 0.5);
        float ring2 = smoothstep(0.06, 0.0, abs(length(p + vec2(0.24, 0.15)) - r2 * 0.58)) * (1.0 - r2);

        float shimmer = sin(p.y * 16.0 + uTime * 2.5) * 0.5 + 0.5;
        vec3 neonRefl = mix(uColorA, uColorB, smoothstep(-0.7, 0.7, p.x + shimmer * 0.25));
        vec3 col = mix(vec3(0.04, 0.08, 0.16), neonRefl, 0.38 + shimmer * 0.18);
        col += (ring1 + ring2) * mix(uColorA, vec3(1.0), 0.5) * 0.9;

        float edgeFade = smoothstep(1.0, 0.55, dist);
        gl_FragColor = vec4(col, edgeFade * 0.62);
      }
    `,
  });
}
