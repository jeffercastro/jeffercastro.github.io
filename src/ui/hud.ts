import {
  PORTFOLIO_BY_LANG,
  UI_STRINGS,
  type Lang,
  type LoadoutTierKey,
  type ZoneId,
} from '../data/portfolio';
import { sfx } from '../audio/sfx';

export class HudController {
  private drawer = document.getElementById('zone-drawer')!;
  private drawerKicker = document.getElementById('drawer-kicker')!;
  private drawerTitle = document.getElementById('drawer-title')!;
  private drawerBody = document.getElementById('drawer-body')!;
  private dockButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.dock-btn'));
  private hintBar = document.getElementById('hint-bar')!;
  private tooltip = document.getElementById('tooltip')!;
  private tooltipTag = document.getElementById('tooltip-tag')!;
  private tooltipText = document.getElementById('tooltip-text')!;
  private toast = document.getElementById('toast')!;
  private bugCounter = document.getElementById('bug-counter')!;
  private btnBugs = document.getElementById('btn-bugs')!;
  private liteOverlay = document.getElementById('lite-overlay')!;
  private liteContent = document.getElementById('lite-content')!;
  private liteClose = document.getElementById('lite-close')!;

  private lang: Lang = 'es';
  private activeZone: ZoneId = 'overview';
  private toastTimer = 0;
  private miniGameInterval = 0;

  constructor(initialLang: Lang = 'es') {
    this.lang = initialLang;
    this.applyLanguageToStaticUi();
    this.renderLiteMode();
  }

  public getLang(): Lang {
    return this.lang;
  }

  public setLang(lang: Lang): void {
    this.lang = lang;
    document.documentElement.lang = lang;
    this.applyLanguageToStaticUi();
    this.renderLiteMode();
    if (this.activeZone !== 'overview') {
      this.setActiveZone(this.activeZone);
    }
  }

  private get portfolio() {
    return PORTFOLIO_BY_LANG[this.lang];
  }

  private get strings() {
    return UI_STRINGS[this.lang];
  }

  private applyLanguageToStaticUi(): void {
    const p = this.portfolio;
    const s = this.strings;

    document.getElementById('hud-brand-name')!.textContent = p.brandName;
    document.getElementById('hud-brand-role')!.textContent = p.role;
    document.getElementById('lite-name')!.textContent = `${p.callsign} — ${p.role}`;
    this.hintBar.textContent = s.hintBar;
    this.liteClose.textContent = s.backTo3d;

    this.dockButtons.forEach((btn) => {
      const zone = btn.dataset.zone as ZoneId | undefined;
      const labelSpan = btn.querySelector('span:last-child');
      if (zone && labelSpan) {
        labelSpan.textContent = s.dock[zone];
      }
    });
  }

  public setActiveZone(zone: ZoneId): void {
    this.activeZone = zone;
    this.clearMiniGame();

    this.dockButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.zone === zone);
    });

    if (zone === 'overview') {
      this.drawer.classList.remove('open');
      this.drawer.setAttribute('aria-hidden', 'true');
      return;
    }

    const meta = this.strings.zoneMeta[zone];
    this.drawerKicker.textContent = meta.kicker;
    this.drawerTitle.textContent = meta.title;
    this.drawerBody.innerHTML = '';

    if (zone === 'projects') this.renderProjects();
    if (zone === 'skills') this.renderSkills();
    if (zone === 'about') this.renderAbout();
    if (zone === 'contact') this.renderContact();

    this.drawer.classList.add('open');
    this.drawer.setAttribute('aria-hidden', 'false');
  }

  public updateTooltip(
    tag: string | null,
    label: string | null,
    isBug: boolean,
    x: number,
    y: number
  ): void {
    if (!tag || !label) {
      this.tooltip.classList.remove('visible');
      return;
    }
    this.tooltipTag.textContent = tag;
    this.tooltipTag.classList.toggle('bug', isBug);
    this.tooltipText.textContent = label;
    this.tooltip.style.left = `${x}px`;
    this.tooltip.style.top = `${y}px`;
    this.tooltip.classList.add('visible');
  }

  public updateBugCount(found: number, total: number): void {
    this.bugCounter.textContent = `${found}/${total}`;
    if (found >= total) {
      this.btnBugs.classList.add('completed');
    }
  }

  public showToast(message: string, durationMs = 3000): void {
    window.clearTimeout(this.toastTimer);
    this.toast.textContent = message;
    this.toast.classList.add('visible');
    this.toastTimer = window.setTimeout(() => {
      this.toast.classList.remove('visible');
    }, durationMs);
  }

  public setLiteMode(open: boolean): void {
    this.liteOverlay.classList.toggle('open', open);
    this.liteOverlay.setAttribute('aria-hidden', String(!open));
  }

  private clearMiniGame(): void {
    if (this.miniGameInterval) {
      window.clearInterval(this.miniGameInterval);
      this.miniGameInterval = 0;
    }
  }

  private tierClass(key: LoadoutTierKey): string {
    return key === 'core' ? 'tier-main' : key === 'daily' ? 'tier-daily' : 'tier-lab';
  }

  private renderProjects(): void {
    const s = this.strings;
    this.portfolio.projects.forEach((p) => {
      const card = document.createElement('article');
      card.className = 'qa-card is-expandable';
      card.innerHTML = `
        <div class="qa-card-top">
          <span class="qa-code">${p.code}</span>
          <span class="qa-badge">${p.verdict}</span>
        </div>
        <div class="expand-title-row">
          <h3>${p.title}</h3>
          <span class="expand-chevron" aria-hidden="true">▾</span>
        </div>
        <p class="qa-summary">${p.summary}</p>
        <div class="expand-details">
          <ul class="qa-list">
            ${p.bugsCaught.map((h) => `<li>${h}</li>`).join('')}
          </ul>
          <div class="tag-row">
            ${p.stack.map((st) => `<span class="tag-chip">${st}</span>`).join('')}
          </div>
          <div class="repo-actions">
            <a class="repo-link" href="${p.repoUrl}" target="_blank" rel="noopener noreferrer">${s.viewGithub}</a>
            ${p.liveUrl ? `<a class="repo-link repo-link-live" href="${p.liveUrl}" target="_blank" rel="noopener noreferrer">${s.liveReport}</a>` : ''}
          </div>
        </div>
      `;
      card.querySelectorAll('a').forEach((a) => {
        a.addEventListener('click', (e) => e.stopPropagation());
      });
      card.addEventListener('click', () => {
        card.classList.toggle('expanded');
        sfx.playHover();
      });
      this.drawerBody.appendChild(card);
    });

    // Compact Mini-Arcade widget tucked cleanly below the projects
    const miniBox = document.createElement('div');
    miniBox.className = 'mini-arcade';
    let score = 0;
    let streak = 0;
    let activeIdx = Math.floor(Math.random() * 8);
    let isP0 = false;

    miniBox.innerHTML = `
      <div class="mini-arcade-head">
        <span>🕹️ BUG HUNTER DX</span>
        <span>PTS <strong id="mini-score">0</strong> · x<strong id="mini-streak">1</strong></span>
      </div>
      <div class="mini-grid" id="mini-grid"></div>
    `;
    this.drawerBody.appendChild(miniBox);

    const grid = miniBox.querySelector('#mini-grid')!;
    const scoreEl = miniBox.querySelector('#mini-score')!;
    const streakEl = miniBox.querySelector('#mini-streak')!;
    const cells: HTMLButtonElement[] = [];

    const drawGrid = () => {
      cells.forEach((cell, idx) => {
        const hasBug = idx === activeIdx;
        cell.classList.toggle('has-bug', hasBug);
        cell.classList.toggle('is-p0', hasBug && isP0);
        cell.textContent = hasBug ? (isP0 ? 'P0' : 'BUG') : '·';
      });
    };

    for (let i = 0; i < 8; i++) {
      const btn = document.createElement('button');
      btn.className = 'mini-cell';
      btn.type = 'button';
      btn.addEventListener('click', () => {
        if (i === activeIdx) {
          streak = Math.min(streak + 1, 5);
          score += (isP0 ? 250 : 100) * streak;
          scoreEl.textContent = String(score);
          streakEl.textContent = String(streak);
          sfx.playBugSquash();
          activeIdx = (activeIdx + 1 + Math.floor(Math.random() * 6)) % 8;
          isP0 = Math.random() > 0.65;
          drawGrid();
        } else {
          streak = 0;
          streakEl.textContent = '1';
        }
      });
      cells.push(btn);
      grid.appendChild(btn);
    }
    drawGrid();

    this.miniGameInterval = window.setInterval(() => {
      activeIdx = Math.floor(Math.random() * 8);
      isP0 = Math.random() > 0.68;
      drawGrid();
    }, 1200);
  }

  private renderSkills(): void {
    this.portfolio.skillGroups.forEach((group) => {
      const card = document.createElement('section');
      card.className = 'qa-card';

      const heading = document.createElement('div');
      heading.className = `skill-group-title ${group.accent}`;
      heading.textContent = group.title;
      card.appendChild(heading);

      const list = document.createElement('div');
      list.className = 'loadout-list';

      group.items.forEach((item) => {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'loadout-item is-expandable';
        row.innerHTML = `
          <div class="loadout-top">
            <strong>${item.name}</strong>
            <span class="loadout-right">
              <span class="tier-pill ${this.tierClass(item.tierKey)}">${item.tierLabel}</span>
              <span class="expand-chevron" aria-hidden="true">▾</span>
            </span>
          </div>
          <div class="expand-details">
            <div class="loadout-impact">${item.impact}</div>
          </div>
        `;
        row.addEventListener('click', () => {
          row.classList.toggle('expanded');
          sfx.playHover();
        });
        list.appendChild(row);
      });

      card.appendChild(list);
      this.drawerBody.appendChild(card);
    });
  }

  private renderAbout(): void {
    const p = this.portfolio;
    const s = this.strings;

    const intro = document.createElement('section');
    intro.className = 'qa-card';
    intro.innerHTML = `
      <div class="qa-card-top">
        <span class="qa-code">${p.callsign}</span>
        <span class="qa-badge">${p.availability}</span>
      </div>
      <h3>${p.role}</h3>
      <div class="qa-cat">${p.location}</div>
      ${p.aboutBio.map((bio) => `<p class="qa-summary">${bio}</p>`).join('')}
    `;
    this.drawerBody.appendChild(intro);

    const expCard = document.createElement('section');
    expCard.className = 'qa-card';
    expCard.innerHTML = `
      <div class="skill-group-title cyan">${s.experienceTitle}</div>
      <div class="timeline-list">
        ${p.experience
          .map(
            (e) => `
          <div class="timeline-item">
            <div class="timeline-head">
              <strong>${e.company}</strong>
              <span class="timeline-role">${e.role}</span>
            </div>
            <div class="loadout-impact">${e.focus}</div>
          </div>
        `
          )
          .join('')}
      </div>
      <div class="tag-row" style="margin-top: 12px;">
        ${p.certifications.map((c) => `<span class="tag-chip">${c}</span>`).join('')}
      </div>
    `;
    this.drawerBody.appendChild(expCard);

    const stats = document.createElement('div');
    stats.className = 'stats-grid';
    stats.innerHTML = p.stats
      .map(
        (st) => `
        <div class="stat-box">
          <div class="stat-label">${st.label}</div>
          <div class="stat-value">${st.value}</div>
        </div>
      `
      )
      .join('');
    this.drawerBody.appendChild(stats);
  }

  private renderContact(): void {
    const p = this.portfolio;
    const s = this.strings;

    const note = document.createElement('section');
    note.className = 'qa-card';
    note.innerHTML = `
      <div class="qa-card-top">
        <span class="qa-code">COMMS_LINK // ONLINE</span>
        <span class="qa-badge">200 READY</span>
      </div>
      <h3>${s.contactHeading}</h3>
      <p class="qa-summary">${p.contact.portfolioNote}</p>
    `;
    this.drawerBody.appendChild(note);

    const emailBtn = document.createElement('button');
    emailBtn.type = 'button';
    emailBtn.className = 'contact-link';
    emailBtn.innerHTML = `<span>📧 ${p.contact.email}</span><span>${s.copyLabel}</span>`;
    emailBtn.addEventListener('click', () => {
      void navigator.clipboard?.writeText(p.contact.email);
      sfx.playSelect();
      this.showToast(s.emailCopied);
    });
    this.drawerBody.appendChild(emailBtn);

    const links = [
      { label: s.githubLinkLabel, href: p.contact.github, tag: s.openLabel },
      { label: s.linkedinLinkLabel, href: p.contact.linkedin, tag: s.openLabel },
      { label: s.qaReportLinkLabel, href: './qa-report/', tag: s.openLabel },
      { label: s.qaStepsLinkLabel, href: './qa-steps/', tag: s.openLabel },
    ];
    links.forEach((l) => {
      const a = document.createElement('a');
      a.className = 'contact-link';
      a.href = l.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.innerHTML = `<span>${l.label}</span><span>${l.tag}</span>`;
      this.drawerBody.appendChild(a);
    });
  }

  private renderLiteMode(): void {
    const p = this.portfolio;
    const s = this.strings;

    this.liteContent.innerHTML = `
      <section class="qa-card">
        <div class="qa-cat">${p.tagline}</div>
        ${p.aboutBio.map((bio) => `<p class="qa-summary">${bio}</p>`).join('')}
        <div class="stats-grid">
          ${p.stats
            .map(
              (st) => `<div class="stat-box"><div class="stat-label">${st.label}</div><div class="stat-value">${st.value}</div></div>`
            )
            .join('')}
        </div>
      </section>
      <div class="lite-grid">
        ${p.projects
          .map(
            (pr) => `
          <article class="qa-card">
            <div class="qa-card-top">
              <span class="qa-code">${pr.code} · ${pr.reproRate}</span>
              <span class="qa-badge">${pr.verdict}</span>
            </div>
            <h3>${pr.title}</h3>
            <div class="qa-cat">${pr.category}</div>
            <p class="qa-summary">${pr.summary}</p>
            <div class="tag-row">${pr.stack.map((st) => `<span class="tag-chip">${st}</span>`).join('')}</div>
            <div class="repo-actions">
              <a class="repo-link" href="${pr.repoUrl}" target="_blank" rel="noopener noreferrer">${s.viewGithub}</a>
              ${pr.liveUrl ? `<a class="repo-link repo-link-live" href="${pr.liveUrl}" target="_blank" rel="noopener noreferrer">${s.liveReport}</a>` : ''}
            </div>
          </article>
        `
          )
          .join('')}
      </div>
      <div class="lite-grid">
        ${p.skillGroups
          .map(
            (g) => `
          <section class="qa-card">
            <div class="skill-group-title ${g.accent}">${g.title}</div>
            <div class="loadout-list">
              ${g.items
                .map(
                  (item) => `
                <div class="loadout-item expanded">
                  <div class="loadout-top">
                    <strong>${item.name}</strong>
                    <span class="tier-pill ${this.tierClass(item.tierKey)}">${item.tierLabel}</span>
                  </div>
                  <div class="loadout-impact">${item.impact}</div>
                </div>
              `
                )
                .join('')}
            </div>
          </section>
        `
          )
          .join('')}
      </div>
      <section class="qa-card">
        <h3>${s.directChannel}</h3>
        <p class="qa-summary">${p.contact.portfolioNote}</p>
        <div class="tag-row">
          <span class="tag-chip">${p.contact.email}</span>
          <a class="tag-chip" href="${p.contact.github}" target="_blank" rel="noopener">GitHub ↗</a>
          <a class="tag-chip" href="${p.contact.linkedin}" target="_blank" rel="noopener">LinkedIn ↗</a>
          <a class="tag-chip" href="./qa-report/" target="_blank" rel="noopener">Playwright QA Report ↗</a>
          <a class="tag-chip" href="./qa-steps/" target="_blank" rel="noopener">Visual Steps QA ↗</a>
        </div>
      </section>
    `;
  }
}
