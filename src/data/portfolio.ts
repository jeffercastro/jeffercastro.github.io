export type ZoneId = 'overview' | 'projects' | 'skills' | 'about' | 'contact';
export type Lang = 'es' | 'en';

export interface ProjectItem {
  id: string;
  code: string;
  title: string;
  category: string;
  verdict: string;
  reproRate: string;
  summary: string;
  stack: string[];
  bugsCaught: string[];
  repoUrl: string;
  liveUrl?: string;
}

export type LoadoutTierKey = 'core' | 'daily' | 'familiar';

export interface SkillGroup {
  title: string;
  accent: 'cyan' | 'magenta' | 'emerald' | 'amber';
  items: { name: string; tierKey: LoadoutTierKey; tierLabel: string; impact: string }[];
}

export interface ExperienceItem {
  company: string;
  role: string;
  focus: string;
}

export interface PortfolioConfig {
  brandName: string;
  callsign: string;
  role: string;
  tagline: string;
  location: string;
  availability: string;
  aboutBio: string[];
  experience: ExperienceItem[];
  certifications: string[];
  stats: { label: string; value: string }[];
  projects: ProjectItem[];
  skillGroups: SkillGroup[];
  contact: {
    email: string;
    github: string;
    linkedin: string;
    portfolioNote: string;
  };
}

export interface UiStrings {
  dock: Record<ZoneId, string>;
  hintBar: string;
  zoneMeta: Record<Exclude<ZoneId, 'overview'>, { kicker: string; title: string }>;
  experienceTitle: string;
  viewGithub: string;
  liveReport: string;
  contactHeading: string;
  copyLabel: string;
  openLabel: string;
  githubLinkLabel: string;
  linkedinLinkLabel: string;
  qaReportLinkLabel: string;
  qaStepsLinkLabel: string;
  backTo3d: string;
  emailCopied: string;
  bugHintToast: string;
  bugFoundToast: (found: number, total: number) => string;
  bugVictoryToast: string;
  audioOn: string;
  audioOff: string;
  qualityHigh: string;
  qualityEco: string;
  themeNames: { CYBER: string; SYNTH: string; MATRIX: string; LIGHT: string };
  webglFallbackToast: string;
  langSwitched: string;
  directChannel: string;
}

const SHARED_CONTACT = {
  email: 'jeffercastro0219@gmail.com',
  github: 'https://github.com/jeffercastro',
  linkedin: 'https://www.linkedin.com/in/jeffercastro/',
};

export const UI_STRINGS: Record<Lang, UiStrings> = {
  es: {
    dock: {
      overview: 'Vista General',
      projects: 'Proyectos',
      skills: 'Skills',
      about: 'Sobre Mí',
      contact: 'Contacto',
    },
    hintBar: 'Arrastra para rotar · Rueda para zoom · Haz clic en la cabina, monitores, cápsula o terminal',
    zoneMeta: {
      projects: { kicker: '01 // PROYECTOS', title: 'Proyectos QA' },
      skills: { kicker: '02 // SKILLS', title: 'Stack Tecnológico' },
      about: { kicker: '03 // SOBRE MÍ', title: 'Perfil QA' },
      contact: { kicker: '04 // CONTACTO', title: 'Contacto' },
    },
    experienceTitle: 'Trayectoria',
    viewGithub: 'Ver en GitHub ↗',
    liveReport: 'Demo en Vivo ↗',
    contactHeading: 'Hablemos de tu próximo release',
    copyLabel: 'COPIAR',
    openLabel: 'ABRIR ↗',
    githubLinkLabel: '💻 GitHub · Suites & Repos QA',
    linkedinLinkLabel: '💼 LinkedIn · Experiencia QA',
    qaReportLinkLabel: '📊 Reporte Playwright QA (CI/CD en vivo)',
    qaStepsLinkLabel: '📸 Evidencia Visual Paso a Paso (CI/CD)',
    backTo3d: '← Volver al 3D',
    emailCopied: 'Email copiado al portapapeles',
    bugHintToast: '🔎 Pista: hay 5 glitch-bugs ocultos (techo A/C, Arcade, escritorio, Comms y esquina neón)',
    bugFoundToast: (found, total) => `🐞 Bug corregido (${found}/${total}) · ¡Sigue explorando la escena!`,
    bugVictoryToast: '🏆 100% TEST COVERAGE — ¡TODOS LOS BUGS CORREGIDOS! QA APPROVED',
    audioOn: '🔊 Efectos arcade activados',
    audioOff: '🔇 Audio silenciado',
    qualityHigh: '⚡ Calidad HIGH: Bloom Neón + DPR adaptativo',
    qualityEco: '🔋 Modo ECO: Máximo rendimiento sin postprocesado',
    themeNames: {
      CYBER: '🌌 Tema CYBER NEON activado',
      SYNTH: '🌆 Tema SYNTHWAVE SUNSET activado',
      MATRIX: '🧪 Tema MATRIX QA activado',
      LIGHT: '☀️ Tema LAB LIGHT (Claro) activado',
    },
    webglFallbackToast: '📄 WebGL no disponible — Modo Lectura 2D activado automáticamente',
    langSwitched: '🌐 Idioma cambiado a Español',
    directChannel: 'Canal Directo',
  },
  en: {
    dock: {
      overview: 'Overview',
      projects: 'Projects',
      skills: 'Skills',
      about: 'About',
      contact: 'Contact',
    },
    hintBar: 'Drag to orbit · Scroll to zoom · Click the arcade, monitors, lab, or terminal',
    zoneMeta: {
      projects: { kicker: '01 // PROJECTS', title: 'QA Projects' },
      skills: { kicker: '02 // SKILLS', title: 'Tech Stack' },
      about: { kicker: '03 // ABOUT', title: 'QA Profile' },
      contact: { kicker: '04 // CONTACT', title: 'Contact' },
    },
    experienceTitle: 'Experience',
    viewGithub: 'View on GitHub ↗',
    liveReport: 'Live Demo ↗',
    contactHeading: "Let's talk about your next release",
    copyLabel: 'COPY',
    openLabel: 'OPEN ↗',
    githubLinkLabel: '💻 GitHub · QA Frameworks & Repos',
    linkedinLinkLabel: '💼 LinkedIn · QA Experience',
    qaReportLinkLabel: '📊 Live Playwright QA Report (CI/CD)',
    qaStepsLinkLabel: '📸 Step-by-Step Visual Evidence (CI/CD)',
    backTo3d: '← Back to 3D',
    emailCopied: 'Email copied to clipboard',
    bugHintToast: '🔎 Hint: 5 glitch-bugs are hidden around the scene (AC roof, Arcade, desk, Comms & neon corner)',
    bugFoundToast: (found, total) => `🐞 Bug squashed (${found}/${total}) · Keep exploring the scene!`,
    bugVictoryToast: '🏆 100% TEST COVERAGE — ALL BUGS SQUASHED! QA APPROVED',
    audioOn: '🔊 Retro arcade SFX enabled',
    audioOff: '🔇 Audio muted',
    qualityHigh: '⚡ HIGH Quality: Neon Bloom + Adaptive DPR',
    qualityEco: '🔋 ECO Mode: Max performance without postprocessing',
    themeNames: {
      CYBER: '🌌 CYBER NEON theme active',
      SYNTH: '🌆 SYNTHWAVE SUNSET theme active',
      MATRIX: '🧪 MATRIX QA theme active',
      LIGHT: '☀️ LAB LIGHT theme active',
    },
    webglFallbackToast: '📄 WebGL unavailable — 2D Quick-Read mode enabled automatically',
    langSwitched: '🌐 Language switched to English',
    directChannel: 'Direct Contact',
  },
};

export const PORTFOLIO_BY_LANG: Record<Lang, PortfolioConfig> = {
  es: {
    brandName: 'Steven Castro',
    callsign: 'STEVEN CASTRO',
    role: 'QA AI Engineer',
    tagline: 'Aseguro la calidad en software, videojuegos y sistemas con IA antes de que lleguen a producción.',
    location: 'Colombia · Remoto / Global',
    availability: 'OPEN TO CONNECT',
    aboutBio: [
      'Ingeniero de Software con experiencia combinada en desarrollo web y aseguramiento de calidad (QA). Actualmente soy Sr QA Tester en Electronic Arts (EA), donde diseño y ejecuto pruebas funcionales, de rendimiento y cross-browser, optimizando procesos con automatización de regresión.',
      'Mi camino inició en desarrollo web (JavaScript, React y Java), evolucionó hacia QA Analyst con Azure DevOps y hoy une ingeniería de calidad, IA y videojuegos en entornos ágiles.',
    ],
    experience: [
      {
        company: 'Electronic Arts (EA)',
        role: 'Sr QA Tester',
        focus: 'Pruebas funcionales, rendimiento, cross-browser y automatización de regresión.',
      },
      {
        company: 'Cámara de Comercio de Bogotá',
        role: 'QA Analyst',
        focus: 'Aseguramiento de calidad y gestión de ciclos de prueba con Azure DevOps.',
      },
      {
        company: 'Neurona Tecnología Financiera',
        role: 'Web Developer & UI/UX',
        focus: 'Desarrollo web (JavaScript, React, Java), documentación y rediseño UI/UX.',
      },
    ],
    certifications: [
      'Scrum Foundation (CertiProf)',
      'Oracle Next Education · Java + Spring Boot',
    ],
    stats: [
      { label: 'Actual', value: 'Sr QA Tester @ EA' },
      { label: 'Base Técnica', value: 'QA · JS · React · Java' },
      { label: 'Gestión & CI', value: 'Azure DevOps · Jira' },
      { label: 'Interés', value: 'QA AI · Automation · Gaming' },
    ],
    projects: [
      {
        id: 'llm-wiretap-guardrails',
        code: 'REPO-01',
        title: 'LLM Wiretap & Guardrails QA Studio',
        category: 'AI Security QA · OWASP LLM Top 10',
        verdict: '0% ASR · 0% FPR',
        reproRate: 'OWASP LLM',
        summary:
          'Interceptor (wiretap) de tráfico LLM en tiempo real y suite Red-Team de 20 casos (Prompt Injection, PII/Secrets, XSS y Excessive Agency) con modo dual Protected vs Vulnerable y pipeline CI/CD de 5 etapas.',
        stack: ['TypeScript', 'OWASP LLM', 'Vitest', 'Playwright', 'Docker'],
        bugsCaught: [
          'Bloqueo y redacción determinista (0% ASR, 0% FPR) sobre ataques LLM01, LLM02, LLM05 y LLM06.',
          'Inspector en vivo (Input → Raw LLM → Output/Tool Firewall) con demo interactiva en GitHub Pages.',
        ],
        repoUrl: 'https://github.com/jeffercastro/llm-wiretap-guardrails',
        liveUrl: 'https://jeffercastro.github.io/llm-wiretap-guardrails/',
      },
      {
        id: 'qa-release-tracker-cicd',
        code: 'REPO-02',
        title: 'QA Release Gatekeeper · 5-Stage CI/CD',
        category: 'Full-Stack QA · CI/CD Quality Gates & Docker',
        verdict: '5-STAGE CI/CD',
        reproRate: '100% COVERAGE',
        summary:
          'App full-stack (API REST Node 22 + Vite) para evaluar Quality Gates GO/NO-GO de releases, respaldada por un pipeline CI/CD encadenado de 5 etapas (Typecheck, Lint, Unit 100%, API, Playwright E2E, Docker y CD).',
        stack: ['TypeScript', 'GitHub Actions', 'Vitest', 'Playwright', 'Docker'],
        bugsCaught: [
          'Quality Gates encadenados: cualquier fallo en tests unitarios, API o E2E bloquea el build Docker y el despliegue.',
          'Incluye PR #1 documentado demostrando un bloqueo real de CI por regresión P0 y su corrección automática.',
        ],
        repoUrl: 'https://github.com/jeffercastro/qa-release-tracker-cicd',
        liveUrl: 'https://jeffercastro.github.io/qa-release-tracker-cicd/',
      },
      {
        id: 'pulsecrm-qa-studio',
        code: 'REPO-03',
        title: 'PulseCRM QA Studio · Self-Healing Engine',
        category: 'Full-Stack QA · Playwright & OpenAPI',
        verdict: 'SELF-HEALING',
        reproRate: 'FULL-STACK',
        summary:
          'CRM full-stack (SQLite, Auth, Kanban, OpenAPI, uploads) integrado con un motor propio de Self-Healing Locators en Playwright.',
        stack: ['TypeScript', 'Playwright', 'SQLite', 'OpenAPI'],
        bugsCaught: [
          'Recuperación automática de selectores rotos en tiempo real sin detener la suite E2E.',
          'Cobertura integrada de flujos auth, carga de imágenes, tablero Kanban y contratos API.',
        ],
        repoUrl: 'https://github.com/jeffercastro/pulsecrm-qa-studio',
      },
      {
        id: 'playwright-e2e-framework',
        code: 'REPO-04',
        title: 'Playwright E2E & Visual Testing Framework',
        category: 'UI Automation · WCAG · Network Chaos',
        verdict: 'LIVE REPORT',
        reproRate: 'CROSS-BROWSER',
        summary:
          'Framework POM en TypeScript con regresión visual pixel-by-pixel, auditoría WCAG 2.1 (axe-core), Network Chaos y reportes HTML en GitHub Pages.',
        stack: ['Playwright', 'TypeScript', 'axe-core', 'GitHub Actions'],
        bugsCaught: [
          'NetworkChaosEngine para inyectar latencia 3G, errores 500/503 y mocking determinista HAR.',
          'Motor Self-Healing heurístico (Levenshtein) con reporte paso a paso y evidencia automática.',
        ],
        repoUrl: 'https://github.com/jeffercastro/playwright-e2e-framework',
        liveUrl: 'https://jeffercastro.github.io/playwright-e2e-framework/',
      },
      {
        id: 'api-health-summarizer',
        code: 'REPO-05',
        title: 'API Health Summarizer · Diagnóstico con IA',
        category: 'QA AI · Python Async Monitoring',
        verdict: 'AI POWERED',
        reproRate: 'ASYNC CLI',
        summary:
          'Herramienta CLI en Python para monitoreo asíncrono de salud de APIs con resumen y análisis automatizado de fallas mediante IA.',
        stack: ['Python', 'AsyncIO', 'AI Analysis', 'REST APIs'],
        bugsCaught: [
          'Monitoreo concurrente de múltiples endpoints con detección temprana de degradación y errores.',
          'Diagnóstico resumido con IA para acelerar el triage de incidentes en producción.',
        ],
        repoUrl: 'https://github.com/jeffercastro/api-health-summarizer',
      },
      {
        id: 'hybrid-fullstack-testing',
        code: 'REPO-06',
        title: 'Hybrid Full-Stack Testing · API + UI + SQL',
        category: 'SDET Shift-Left · PostgreSQL & Docker',
        verdict: 'SHIFT-LEFT',
        reproRate: 'SQL ROLLBACK',
        summary:
          'Arquitectura SDET híbrida: preparación de datos vía API (~30 ms), validación UI en Playwright y verificación directa en PostgreSQL con rollback atómico.',
        stack: ['TypeScript', 'Playwright', 'PostgreSQL', 'Docker'],
        bugsCaught: [
          'Elimina flakiness y contaminación de BD usando transacciones SQL (BEGIN → ROLLBACK).',
          'Combina seeding HTTP ultrarrápido con network chaos (page.route) en GitHub Actions.',
        ],
        repoUrl: 'https://github.com/jeffercastro/hybrid-fullstack-testing',
      },
      {
        id: 'api-automation-framework',
        code: 'REPO-07',
        title: 'API Automation Framework · Contract CI/CD',
        category: 'Backend QA · JSON Schema & CI',
        verdict: 'SCHEMA LOCKED',
        reproRate: 'CI/CD READY',
        summary:
          'Framework de automatización de APIs listo para producción con TypeScript, Playwright API, validación estricta de JSON Schema y GitHub Actions.',
        stack: ['TypeScript', 'Playwright API', 'JSON Schema', 'GitHub Actions'],
        bugsCaught: [
          'Validación estricta de contratos y payloads para detectar breaking changes antes del release.',
          'Ejecución automatizada continua en pipeline de GitHub Actions.',
        ],
        repoUrl: 'https://github.com/jeffercastro/api-automation-framework',
      },
    ],
    skillGroups: [
      {
        title: 'AI & LLM Quality',
        accent: 'cyan',
        items: [
          {
            name: 'Evaluación de LLMs & Prompt Testing',
            tierKey: 'core',
            tierLabel: 'PRINCIPAL',
            impact: 'Mido precisión, alucinaciones, consistencia de formato y regresiones entre versiones de modelos.',
          },
          {
            name: 'Automatización QA asistida con IA',
            tierKey: 'core',
            tierLabel: 'PRINCIPAL',
            impact: 'Diseño agentes y flujos con IA para acelerar generación de casos, triage y mantenimiento de tests.',
          },
          {
            name: 'Pruebas Adversariales & Guardrails',
            tierKey: 'daily',
            tierLabel: 'USO DIARIO',
            impact: 'Pruebo prompt injection, edge cases de contexto y respuestas seguras en sistemas generativos.',
          },
        ],
      },
      {
        title: 'Automatización & Backend QA',
        accent: 'emerald',
        items: [
          {
            name: 'Playwright + TypeScript (POM)',
            tierKey: 'core',
            tierLabel: 'PRINCIPAL',
            impact: 'Suites E2E rápidas, paralelas y sin sleeps arbitrarios ni falsos positivos.',
          },
          {
            name: 'API & Contract Testing (REST)',
            tierKey: 'core',
            tierLabel: 'PRINCIPAL',
            impact: 'Validación de schemas JSON, autenticación, códigos de error y pruebas negativas.',
          },
          {
            name: 'SQL & Validación de Datos',
            tierKey: 'daily',
            tierLabel: 'USO DIARIO',
            impact: 'Verifico persistencia e integridad real en base de datos tras cada flujo.',
          },
        ],
      },
      {
        title: 'Game QA, Diagnóstico & CI',
        accent: 'magenta',
        items: [
          {
            name: 'Playtesting & Bug Triage',
            tierKey: 'core',
            tierLabel: 'PRINCIPAL',
            impact: 'Softlocks, colisiones, pasos mínimos reproducibles y severidad clara (P0–P3).',
          },
          {
            name: 'Chrome DevTools & Performance',
            tierKey: 'daily',
            tierLabel: 'USO DIARIO',
            impact: 'Network, trazas HAR, FPS, draw calls y detección de memory leaks.',
          },
          {
            name: 'Azure DevOps · Jira · GitHub Actions',
            tierKey: 'familiar',
            tierLabel: 'COMPLEMENTARIO',
            impact: 'Planes de prueba, smoke suites y quality gates automáticos en cada Pull Request.',
          },
        ],
      },
    ],
    contact: {
      ...SHARED_CONTACT,
      portfolioNote:
        'Disponible para proyectos de QA Automation, IA y videojuegos. Escríbeme y revisamos tu build.',
    },
  },

  en: {
    brandName: 'Steven Castro',
    callsign: 'STEVEN CASTRO',
    role: 'QA AI Engineer',
    tagline: 'Ensuring quality across software, games, and AI systems before they ship to production.',
    location: 'Colombia · Remote / Global',
    availability: 'OPEN TO CONNECT',
    aboutBio: [
      'Software Engineer with combined experience in web development and Quality Assurance (QA). Currently a Sr QA Tester at Electronic Arts (EA), designing and executing functional, performance, and cross-browser tests while optimizing regression workflows through automation.',
      'Started in web development (JavaScript, React, and Java), transitioned into QA Analysis with Azure DevOps, and now bridge quality engineering, AI tooling, and gaming in agile environments.',
    ],
    experience: [
      {
        company: 'Electronic Arts (EA)',
        role: 'Sr QA Tester',
        focus: 'Functional, performance, and cross-browser testing plus regression automation.',
      },
      {
        company: 'Bogotá Chamber of Commerce',
        role: 'QA Analyst',
        focus: 'Quality assurance and end-to-end test cycle management with Azure DevOps.',
      },
      {
        company: 'Neurona Tecnología Financiera',
        role: 'Web Developer & UI/UX',
        focus: 'Web development (JavaScript, React, Java), system documentation, and UI/UX redesign.',
      },
    ],
    certifications: [
      'Scrum Foundation (CertiProf)',
      'Oracle Next Education · Java + Spring Boot',
    ],
    stats: [
      { label: 'Current', value: 'Sr QA Tester @ EA' },
      { label: 'Tech Base', value: 'QA · JS · React · Java' },
      { label: 'Ops & CI', value: 'Azure DevOps · Jira' },
      { label: 'Focus', value: 'QA AI · Automation · Gaming' },
    ],
    projects: [
      {
        id: 'llm-wiretap-guardrails',
        code: 'REPO-01',
        title: 'LLM Wiretap & Guardrails QA Studio',
        category: 'AI Security QA · OWASP LLM Top 10',
        verdict: '0% ASR · 0% FPR',
        reproRate: 'OWASP LLM',
        summary:
          'Real-time LLM traffic wiretap and 20-case OWASP Red-Team QA studio (Prompt Injection, PII/Secrets, Output XSS & Excessive Agency) with Protected vs Vulnerable modes and a 5-stage CI/CD pipeline.',
        stack: ['TypeScript', 'OWASP LLM', 'Vitest', 'Playwright', 'Docker'],
        bugsCaught: [
          'Deterministic blocking & redaction (0% ASR, 0% FPR) across LLM01, LLM02, LLM05, and LLM06 vectors.',
          'Live traffic inspector (Input → Raw LLM → Output/Tool Firewall) deployed as an interactive GitHub Pages studio.',
        ],
        repoUrl: 'https://github.com/jeffercastro/llm-wiretap-guardrails',
        liveUrl: 'https://jeffercastro.github.io/llm-wiretap-guardrails/',
      },
      {
        id: 'qa-release-tracker-cicd',
        code: 'REPO-02',
        title: 'QA Release Gatekeeper · 5-Stage CI/CD',
        category: 'Full-Stack QA · CI/CD Quality Gates & Docker',
        verdict: '5-STAGE CI/CD',
        reproRate: '100% COVERAGE',
        summary:
          'Full-stack GO/NO-GO release tracker (Node 22 REST API + Vite) backed by a chained 5-stage CI/CD pipeline (Typecheck, Lint, 100% Unit Coverage, API, Playwright E2E, Docker healthcheck & CD).',
        stack: ['TypeScript', 'GitHub Actions', 'Vitest', 'Playwright', 'Docker'],
        bugsCaught: [
          'Chained Quality Gates: any unit, API, or E2E failure automatically blocks Docker verification and Pages CD.',
          'Includes documented PR #1 demonstrating a real P0 CI gate block and automated green recovery.',
        ],
        repoUrl: 'https://github.com/jeffercastro/qa-release-tracker-cicd',
        liveUrl: 'https://jeffercastro.github.io/qa-release-tracker-cicd/',
      },
      {
        id: 'pulsecrm-qa-studio',
        code: 'REPO-03',
        title: 'PulseCRM QA Studio · Self-Healing Engine',
        category: 'Full-Stack QA · Playwright & OpenAPI',
        verdict: 'SELF-HEALING',
        reproRate: 'FULL-STACK',
        summary:
          'Full-stack Client CRM (SQLite, Auth, Kanban, OpenAPI, uploads) integrated with a custom Playwright Self-Healing Locators Engine.',
        stack: ['TypeScript', 'Playwright', 'SQLite', 'OpenAPI'],
        bugsCaught: [
          'Automatic runtime recovery of broken selectors without halting the E2E test suite.',
          'End-to-end coverage across authentication, image uploads, Kanban workflows, and API contracts.',
        ],
        repoUrl: 'https://github.com/jeffercastro/pulsecrm-qa-studio',
      },
      {
        id: 'playwright-e2e-framework',
        code: 'REPO-04',
        title: 'Playwright E2E & Visual Testing Framework',
        category: 'UI Automation · WCAG · Network Chaos',
        verdict: 'LIVE REPORT',
        reproRate: 'CROSS-BROWSER',
        summary:
          'TypeScript POM framework with pixel-by-pixel visual regression, WCAG 2.1 auditing (axe-core), Network Chaos, and live GitHub Pages HTML reports.',
        stack: ['Playwright', 'TypeScript', 'axe-core', 'GitHub Actions'],
        bugsCaught: [
          'Built-in NetworkChaosEngine injecting Slow 3G latency, 500/503 outages, and deterministic HAR mocking.',
          'Heuristic Self-Healing Engine (Levenshtein) with step-by-step screenshots and auto-evidence.',
        ],
        repoUrl: 'https://github.com/jeffercastro/playwright-e2e-framework',
        liveUrl: 'https://jeffercastro.github.io/playwright-e2e-framework/',
      },
      {
        id: 'api-health-summarizer',
        code: 'REPO-05',
        title: 'API Health Summarizer · AI Diagnostics',
        category: 'QA AI · Python Async Monitoring',
        verdict: 'AI POWERED',
        reproRate: 'ASYNC CLI',
        summary:
          'Async Python CLI for monitoring API health across endpoints with automated AI-powered failure analysis and triage summaries.',
        stack: ['Python', 'AsyncIO', 'AI Analysis', 'REST APIs'],
        bugsCaught: [
          'Concurrent endpoint monitoring for early detection of latency spikes and HTTP regressions.',
          'AI-generated failure summaries to speed up root-cause triage in production.',
        ],
        repoUrl: 'https://github.com/jeffercastro/api-health-summarizer',
      },
      {
        id: 'hybrid-fullstack-testing',
        code: 'REPO-06',
        title: 'Hybrid Full-Stack Testing · API + UI + SQL',
        category: 'SDET Shift-Left · PostgreSQL & Docker',
        verdict: 'SHIFT-LEFT',
        reproRate: 'SQL ROLLBACK',
        summary:
          'Shift-left SDET architecture: ~30 ms API data seeding, Playwright UI assertions, and direct PostgreSQL SQL verification with atomic rollbacks.',
        stack: ['TypeScript', 'Playwright', 'PostgreSQL', 'Docker'],
        bugsCaught: [
          'Eliminates flakiness and DB pollution via native SQL transactions (BEGIN → ROLLBACK).',
          'Combines ultra-fast HTTP seeding with network chaos mocking in GitHub Actions CI.',
        ],
        repoUrl: 'https://github.com/jeffercastro/hybrid-fullstack-testing',
      },
      {
        id: 'api-automation-framework',
        code: 'REPO-07',
        title: 'API Automation Framework · Contract CI/CD',
        category: 'Backend QA · JSON Schema & CI',
        verdict: 'SCHEMA LOCKED',
        reproRate: 'CI/CD READY',
        summary:
          'Production-grade API test automation framework built with TypeScript, Playwright API, strict JSON Schema validation, and GitHub Actions CI/CD.',
        stack: ['TypeScript', 'Playwright API', 'JSON Schema', 'GitHub Actions'],
        bugsCaught: [
          'Strict contract and payload validation catching breaking schema changes before release.',
          'Continuous automated execution integrated directly into GitHub Actions pipelines.',
        ],
        repoUrl: 'https://github.com/jeffercastro/api-automation-framework',
      },
    ],
    skillGroups: [
      {
        title: 'AI & LLM Quality',
        accent: 'cyan',
        items: [
          {
            name: 'LLM Evaluation & Prompt Testing',
            tierKey: 'core',
            tierLabel: 'CORE',
            impact: 'Evaluate accuracy, hallucinations, JSON schema consistency, and regressions across model updates.',
          },
          {
            name: 'AI-Assisted QA Automation',
            tierKey: 'core',
            tierLabel: 'CORE',
            impact: 'Build AI workflows and self-healing tooling to speed up test authoring, triage, and maintenance.',
          },
          {
            name: 'Adversarial Testing & Guardrails',
            tierKey: 'daily',
            tierLabel: 'DAILY',
            impact: 'Probe prompt injection, context edge cases, and policy compliance in generative systems.',
          },
        ],
      },
      {
        title: 'Automation & Backend QA',
        accent: 'emerald',
        items: [
          {
            name: 'Playwright + TypeScript (POM)',
            tierKey: 'core',
            tierLabel: 'CORE',
            impact: 'Fast, parallel E2E suites with strict POM architecture and zero arbitrary sleeps.',
          },
          {
            name: 'API & Contract Testing (REST)',
            tierKey: 'core',
            tierLabel: 'CORE',
            impact: 'JSON Schema validation, auth edge cases, status assertions, and negative testing.',
          },
          {
            name: 'SQL & Data Integrity',
            tierKey: 'daily',
            tierLabel: 'DAILY',
            impact: 'Verify real persistence in PostgreSQL/SQLite beyond what the UI renders.',
          },
        ],
      },
      {
        title: 'Game QA, Diagnostics & CI',
        accent: 'magenta',
        items: [
          {
            name: 'Playtesting & Bug Triage',
            tierKey: 'core',
            tierLabel: 'CORE',
            impact: 'Catch softlocks, collision issues, and deliver minimal repro steps with clear severity.',
          },
          {
            name: 'Chrome DevTools & Performance',
            tierKey: 'daily',
            tierLabel: 'DAILY',
            impact: 'Network throttling, HAR traces, FPS/frame pacing, draw calls, and memory leak detection.',
          },
          {
            name: 'Azure DevOps · Jira · GitHub Actions',
            tierKey: 'familiar',
            tierLabel: 'FAMILIAR',
            impact: 'Test plans, smoke suites, and automated CI quality gates on every Pull Request.',
          },
        ],
      },
    ],
    contact: {
      ...SHARED_CONTACT,
      portfolioNote:
        'Open to connecting with technical recruiters and QA, AI, or gaming teams. Reach out and let’s talk.',
    },
  },
};

export const PORTFOLIO: PortfolioConfig = PORTFOLIO_BY_LANG.es;
