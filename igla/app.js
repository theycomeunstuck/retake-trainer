(() => {
  'use strict';

  const DATA = window.IGLA_DATA;
  if (!DATA) return;

  const STORAGE_KEY = 'igla.conspectus.mastered.v1';

  let activeBlock = 'all';
  let searchQuery = '';
  let examMode = false;
  let masteredSet = loadMastered();

  let fuzeStepIndex = 0;
  let bipRpm = 13500;
  let bipMode = 'nominal';
  let bipToothOffsetDeg = 0; // 0 = зуб напротив N/S (мин. зазор), 18 = впадина (макс. зазор)

  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function loadMastered() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set();
    }
  }

  function saveMastered() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...masteredSet]));
    } catch {
      // ignore quota/private mode errors
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* -------------------------------------------------------------
     Render sidebar TOC, filter pills, tickets, summary, questions
     ------------------------------------------------------------- */
  function renderSidebar() {
    const list = qs('#sidebar-tickets');
    list.innerHTML = DATA.tickets.map(t => {
      const isMastered = masteredSet.has(t.id);
      return `
        <li>
          <a class="toc-link ${isMastered ? 'is-mastered' : ''}" href="#${t.id}" data-toc-id="${t.id}">
            <span class="toc-dot" data-block="${t.block}"></span>
            <span class="toc-num">${t.number}.</span>
            <span class="toc-text">${escapeHtml(t.title)}</span>
          </a>
        </li>
      `;
    }).join('');
    updateProgress();
  }

  function updateProgress() {
    const total = DATA.tickets.length;
    const count = masteredSet.size;
    qs('#progress-count').textContent = `${count} / ${total}`;
    const fill = qs('#progress-fill');
    fill.style.width = `${Math.round((count / total) * 100)}%`;
    const bar = qs('#progress-bar');
    bar.setAttribute('aria-valuenow', String(count));

    qsa('[data-toc-id]').forEach(link => {
      link.classList.toggle('is-mastered', masteredSet.has(link.dataset.tocId));
    });
  }

  function renderFilters() {
    const container = qs('#block-filters');
    container.innerHTML = DATA.blocks.map(b => `
      <button type="button" class="btn ${b.id === activeBlock ? 'is-active' : ''}" data-block-filter="${b.id}" aria-pressed="${b.id === activeBlock}">
        ${escapeHtml(b.label)}
      </button>
    `).join('');

    container.addEventListener('click', ev => {
      const btn = ev.target.closest('[data-block-filter]');
      if (!btn) return;
      activeBlock = btn.dataset.blockFilter;
      qsa('[data-block-filter]', container).forEach(el => {
        const active = el.dataset.blockFilter === activeBlock;
        el.classList.toggle('is-active', active);
        el.setAttribute('aria-pressed', String(active));
      });
      applyFilters();
    });
  }

  function renderFigureCard(fig, { openBreakdown = false, showTicketRef = false } = {}) {
    const count = (fig.callouts || []).length;
    const calloutsHtml = (fig.callouts || [])
      .map(c => `<li><strong>${escapeHtml(c.part)}</strong> – ${escapeHtml(c.detail)}</li>`)
      .join('');
    const ticketLink = showTicketRef && fig.ticketRef
      ? `<span class="fig-meta-link">${escapeHtml(fig.ticketRef)}</span>`
      : '';
    return `
      <figure class="fig-card">
        <button type="button" class="fig-zoom-btn" data-zoom-fig="${escapeHtml(fig.id)}" aria-label="Увеличить и открыть разбор: ${escapeHtml(fig.caption)}">
          <img src="${escapeHtml(fig.src)}" alt="${escapeHtml(fig.caption)}" loading="lazy">
        </button>
        <div class="fig-caption-bar">
          <figcaption>${escapeHtml(fig.caption)}</figcaption>
          <span class="fig-meta-actions">${ticketLink}<span>Нажми для увеличения</span></span>
        </div>
        <details class="fig-breakdown" ${openBreakdown ? 'open' : ''}>
          <summary>Разбор рисунка: что где на схеме (${count} пунктов)</summary>
          <div class="fig-breakdown-body">
            <p class="fig-reading-guide">${escapeHtml(fig.readingGuide)}</p>
            <ul class="fig-callouts">${calloutsHtml}</ul>
          </div>
        </details>
      </figure>
    `;
  }

  function renderTickets() {
    const container = qs('#tickets-container');
    container.innerHTML = DATA.tickets.map(t => {
      const isMastered = masteredSet.has(t.id);

      const tldrHtml = t.tldr.map(item => `<li>${escapeHtml(item)}</li>`).join('');

      const specsHtml = t.specs ? `
        <div class="table-wrap">
          <table class="spec-table">
            <caption>${escapeHtml(t.specs.caption)}</caption>
            <tbody>
              ${t.specs.rows.map(r => `
                <tr>
                  <td>${escapeHtml(r[0])}</td>
                  <td class="val">${escapeHtml(r[1])}</td>
                  <td class="ref">${escapeHtml(r[2])}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : '';

      const sectionsHtml = t.sections.map(s => `
        <div class="ticket-section">
          <h3>${escapeHtml(s.heading)}</h3>
          ${(s.paragraphs || []).map(p => `<p>${p}</p>`).join('')}
          ${s.list ? `<ul>${s.list.map(li => `<li>${li}</li>`).join('')}</ul>` : ''}
        </div>
      `).join('');

      const figObjs = (t.figureIds || [])
        .map(fid => DATA.figuresCatalog && DATA.figuresCatalog[fid])
        .filter(Boolean);

      const figuresHtml = figObjs.length ? `
        <div class="figures-grid">
          ${figObjs.map(fig => renderFigureCard(fig, { openBreakdown: false, showTicketRef: false })).join('')}
        </div>
      ` : '';

      const trapsHtml = t.profTraps && t.profTraps.length ? `
        <div class="traps-box">
          <h3>Что спросит преподаватель (почему так)</h3>
          <dl>
            ${t.profTraps.map(pt => `
              <div>
                <dt>${escapeHtml(pt.q)}</dt>
                <dd>${escapeHtml(pt.a)}</dd>
              </div>
            `).join('')}
          </dl>
        </div>
      ` : '';

      const checklistHtml = t.checklist ? `
        <div class="checklist-box">
          <h3>Самопроверка по билету</h3>
          <ul>${t.checklist.map(c => `<li>${escapeHtml(c)}</li>`).join('')}</ul>
        </div>
      ` : '';

      return `
        <details class="ticket ${isMastered ? 'is-mastered' : ''}" id="${t.id}" data-block="${t.block}" open>
          <summary>
            <span class="summary-main">
              <span class="summary-top">
                <span class="ticket-num">Билет ${t.number}</span>
                <span class="ticket-block-tag">${escapeHtml(t.blockLabel)}</span>
                <span class="ticket-pages">${escapeHtml(t.pages)}</span>
              </span>
              <span class="ticket-title">${escapeHtml(t.title)}</span>
            </span>
            <span class="mastered-pill" aria-hidden="true">Выучено</span>
          </summary>
          <div class="ticket-body">
            <div class="tldr-box">
              <h3>Ответ за 30 секунд</h3>
              <ul>${tldrHtml}</ul>
            </div>
            ${specsHtml}
            ${sectionsHtml}
            ${figuresHtml}
            ${trapsHtml}
            <div class="ticket-footer">
              ${checklistHtml}
              <button type="button" class="btn btn-ok ${isMastered ? 'is-active' : ''}" data-master-toggle="${t.id}" aria-pressed="${isMastered}">
                ${isMastered ? '✓ Выучено' : 'Отметить как выученный'}
              </button>
            </div>
          </div>
        </details>
      `;
    }).join('');

    container.addEventListener('click', ev => {
      const mBtn = ev.target.closest('[data-master-toggle]');
      if (mBtn) {
        const id = mBtn.dataset.masterToggle;
        const card = qs(`#${id}`);
        if (masteredSet.has(id)) {
          masteredSet.delete(id);
          mBtn.classList.remove('is-active');
          mBtn.setAttribute('aria-pressed', 'false');
          mBtn.textContent = 'Отметить как выученный';
          card.classList.remove('is-mastered');
        } else {
          masteredSet.add(id);
          mBtn.classList.add('is-active');
          mBtn.setAttribute('aria-pressed', 'true');
          mBtn.textContent = '✓ Выучено';
          card.classList.add('is-mastered');
        }
        saveMastered();
        updateProgress();
      }
    });

    // Sync Expand/Collapse All button when individual details toggle
    container.addEventListener('toggle', ev => {
      if (ev.target.matches('details.ticket')) {
        syncToggleAllButton();
      }
    }, { capture: true });
  }

  function renderAtlas() {
    const container = qs('#atlas-container');
    if (!container || !DATA.figuresCatalog) return;
    const figs = Object.values(DATA.figuresCatalog);
    container.innerHTML = figs.map(fig => renderFigureCard(fig, { openBreakdown: true, showTicketRef: true })).join('');
  }

  function renderSummaryTable() {
    const tbody = qs('#summary-tbody');
    tbody.innerHTML = DATA.summarySpecs.map(row => `
      <tr>
        <td class="ref">${escapeHtml(row.group)}</td>
        <td>${escapeHtml(row.param)}</td>
        <td class="val">${escapeHtml(row.val)}</td>
      </tr>
    `).join('');
  }

  function renderProfQuestions() {
    const container = qs('#prof-container');
    container.innerHTML = DATA.profQuestions.map(item => `
      <details class="trap-item">
        <summary>${escapeHtml(item.q)}</summary>
        <div class="trap-answer">${escapeHtml(item.a)}</div>
      </details>
    `).join('');
  }

  /* -------------------------------------------------------------
     Filtering, search, exam mode, expand/collapse all, random pick
     ------------------------------------------------------------- */
  function visibleTickets() {
    return qsa('details.ticket').filter(el => !el.hidden);
  }

  function syncToggleAllButton() {
    const btn = qs('#toggle-all-btn');
    const items = visibleTickets();
    const allOpen = items.length > 0 && items.every(d => d.open);
    btn.setAttribute('aria-expanded', String(allOpen));
  }

  function applyFilters() {
    const q = searchQuery.trim().toLowerCase();
    let shown = 0;

    qsa('details.ticket').forEach(el => {
      el.classList.remove('is-picked');
      const blockOk = activeBlock === 'all' || el.dataset.block === activeBlock;
      const textOk = !q || el.textContent.toLowerCase().includes(q);
      const show = blockOk && textOk;
      el.hidden = !show;
      if (show) {
        shown += 1;
        if (q) el.open = true;
      }
    });

    qs('#no-results').hidden = shown > 0;
    syncToggleAllButton();
  }

  function initControls() {
    const searchInput = qs('#ticket-search');
    const clearBtn = qs('#search-clear');

    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      clearBtn.classList.toggle('visible', searchQuery.length > 0);
      applyFilters();
    });

    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      searchQuery = '';
      clearBtn.classList.remove('visible');
      applyFilters();
      searchInput.focus();
    });

    const examBtn = qs('#exam-mode-btn');
    const examBanner = qs('#exam-banner');
    examBtn.addEventListener('click', () => {
      examMode = !examMode;
      examBtn.classList.toggle('is-active', examMode);
      examBtn.setAttribute('aria-pressed', String(examMode));
      examBanner.classList.toggle('visible', examMode);
      visibleTickets().forEach(d => {
        d.open = !examMode;
      });
      syncToggleAllButton();
    });

    const toggleAllBtn = qs('#toggle-all-btn');
    toggleAllBtn.addEventListener('click', () => {
      const expand = toggleAllBtn.getAttribute('aria-expanded') !== 'true';
      visibleTickets().forEach(d => {
        d.open = expand;
      });
      syncToggleAllButton();
    });

    qs('#random-ticket-btn').addEventListener('click', () => {
      const candidates = DATA.tickets.filter(t => !masteredSet.has(t.id));
      const pool = candidates.length > 0 ? candidates : DATA.tickets;
      const pick = pool[Math.floor(Math.random() * pool.length)];

      // Reset filters if needed so chosen ticket is visible
      if (activeBlock !== 'all' && activeBlock !== pick.block) {
        activeBlock = 'all';
        qsa('[data-block-filter]').forEach(el => {
          const active = el.dataset.blockFilter === 'all';
          el.classList.toggle('is-active', active);
          el.setAttribute('aria-pressed', String(active));
        });
      }
      if (searchQuery) {
        searchInput.value = '';
        searchQuery = '';
        clearBtn.classList.remove('visible');
      }
      applyFilters();

      const el = qs(`#${pick.id}`);
      if (!el) return;
      el.open = false;
      el.classList.add('is-picked');
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const sum = qs('summary', el);
      if (sum) sum.focus({ preventScroll: true });
    });

    qs('#reset-progress').addEventListener('click', () => {
      masteredSet.clear();
      saveMastered();
      qsa('details.ticket').forEach(card => card.classList.remove('is-mastered'));
      qsa('[data-master-toggle]').forEach(btn => {
        btn.classList.remove('is-active');
        btn.setAttribute('aria-pressed', 'false');
        btn.textContent = 'Отметить как выученный';
      });
      updateProgress();
    });

    // Clickable hero SVG compartment map
    qsa('.map-section').forEach(node => {
      const go = () => {
        const target = qs(node.dataset.jump);
        if (!target) return;
        if (target.tagName === 'DETAILS') target.open = true;
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      node.addEventListener('click', go);
      node.addEventListener('keydown', ev => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          go();
        }
      });
    });

    // Sidebar TOC clicks ensure target ticket opens
    qsa('[data-toc-id]').forEach(link => {
      link.addEventListener('click', () => {
        const target = qs(`#${link.dataset.tocId}`);
        if (target) {
          target.hidden = false;
          target.open = true;
        }
      });
    });
  }

  /* -------------------------------------------------------------
     Lightbox dialog for textbook figures
     ------------------------------------------------------------- */
  function initLightbox() {
    const dialog = qs('#lightbox');
    const img = qs('#lightbox-img');
    const caption = qs('#lightbox-caption');
    const breakdown = qs('#lightbox-breakdown');
    const closeBtn = qs('#lightbox-close');
    let lastTrigger = null;

    document.addEventListener('click', ev => {
      const btn = ev.target.closest('[data-zoom-fig]');
      if (!btn) return;
      const fig = DATA.figuresCatalog && DATA.figuresCatalog[btn.dataset.zoomFig];
      if (!fig) return;
      lastTrigger = btn;
      img.src = fig.src;
      img.alt = fig.caption;
      caption.textContent = fig.caption;
      if (breakdown) {
        const items = (fig.callouts || [])
          .map(c => `<li><strong>${escapeHtml(c.part)}</strong> – ${escapeHtml(c.detail)}</li>`)
          .join('');
        breakdown.innerHTML = `
          <p class="fig-reading-guide">${escapeHtml(fig.readingGuide)}</p>
          <ul class="fig-callouts">${items}</ul>
        `;
      }
      dialog.showModal();
      const stage = qs('.lightbox-stage', dialog);
      if (stage) stage.scrollTop = 0;
    });

    closeBtn.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', ev => {
      if (ev.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      img.src = '';
      if (lastTrigger) {
        lastTrigger.focus();
        lastTrigger = null;
      }
    });
  }

  /* -------------------------------------------------------------
     Stand A: Interactive Fuze 9E249 & 3 Closures SVG simulator
     ------------------------------------------------------------- */
  function initFuzeSimulator() {
    const tabsContainer = qs('#fuze-tabs');
    const steps = DATA.fuzeSimSteps;

    tabsContainer.innerHTML = steps.map((s, idx) => `
      <button type="button" class="step-tab ${idx === 0 ? 'is-active' : ''}" role="tab" aria-selected="${idx === 0}" data-fuze-idx="${idx}" ${s.state.branch ? `data-branch="${s.state.branch}"` : ''}>
        ${escapeHtml(s.label)}
      </button>
    `).join('');

    tabsContainer.addEventListener('click', ev => {
      const tab = ev.target.closest('[data-fuze-idx]');
      if (!tab) return;
      fuzeStepIndex = Number(tab.dataset.fuzeIdx);
      renderFuzeState();
    });

    qs('#fuze-prev').addEventListener('click', () => {
      if (fuzeStepIndex > 0) {
        fuzeStepIndex -= 1;
        renderFuzeState();
      }
    });

    qs('#fuze-next').addEventListener('click', () => {
      if (fuzeStepIndex < steps.length - 1) {
        fuzeStepIndex += 1;
        renderFuzeState();
      }
    });

    renderFuzeState();
  }

  function renderFuzeState() {
    const step = DATA.fuzeSimSteps[fuzeStepIndex];
    const st = step.state;

    qsa('[data-fuze-idx]').forEach(tab => {
      const active = Number(tab.dataset.fuzeIdx) === fuzeStepIndex;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    qs('#fuze-badge').textContent = st.badge;
    qs('#fuze-mech').textContent = step.mech;
    qs('#fuze-elec').textContent = step.elec;
    qs('#fuze-why').textContent = step.why;
    qs('#fuze-step-title').textContent = step.shortTitle;

    qs('#fuze-prev').disabled = fuzeStepIndex === 0;
    qs('#fuze-next').disabled = fuzeStepIndex === DATA.fuzeSimSteps.length - 1;

    // SVG visual mutations
    const C_OFF = '#3b4b5e';
    const C_BLUE = '#5ea9d6';
    const C_AMBER = '#e5a644';
    const C_RED = '#d96b52';
    const C_GREEN = '#62bf8f';

    // Fins & RO breaker (Closure #1)
    const finBlade = qs('#svg-fin-blade');
    const roArm = qs('#svg-ro-arm');
    const roLabel = qs('#svg-ro-label');
    finBlade.setAttribute('fill', st.finsOpen ? C_AMBER : '#5b6d82');
    finBlade.setAttribute('width', st.finsOpen ? '36' : '32');
    finBlade.setAttribute('y', st.finsOpen ? '138' : '142');
    roArm.setAttribute('x2', st.roSwitchClosed ? '122' : '119');
    roArm.setAttribute('y2', st.roSwitchClosed ? '150' : '137');
    roArm.setAttribute('stroke', st.roSwitchClosed ? C_AMBER : '#96a6b8');
    roLabel.textContent = st.roSwitchClosed ? 'ЗАМКНУТ (№1)' : 'разомкнут';
    roLabel.setAttribute('fill', st.roSwitchClosed ? C_AMBER : '#96a6b8');

    // EV1 launch circuit
    qs('#wire-ev1').setAttribute('stroke', st.ev1Fired ? C_AMBER : C_OFF);
    qs('#wire-choke-ev1').setAttribute('stroke', st.ev1Fired ? C_AMBER : C_OFF);
    qs('#box-ev1').setAttribute('stroke', st.ev1Fired ? C_AMBER : C_OFF);
    qs('#box-ev1').setAttribute('fill', st.ev1Fired ? '#2e2416' : '#161e26');
    qs('#wire-ev1-pyro').setAttribute('stroke', st.ev1Fired ? C_AMBER : C_OFF);

    // Self-liquidation fuse line
    qs('#wire-ev1-sl').setAttribute('stroke', st.slBurned ? C_RED : (st.ev1Fired ? C_AMBER : C_OFF));
    qs('#box-sl').setAttribute('stroke', st.slBurned ? C_RED : (st.ev1Fired ? C_AMBER : C_OFF));
    qs('#box-sl').setAttribute('fill', st.slBurned ? '#331c18' : '#161e26');
    qs('#svg-sl-label').textContent = st.slBurned ? 'СРАБОТАЛ!' : (st.ev1Fired ? 'горит…' : '15…17 с');
    qs('#svg-sl-label').setAttribute('fill', st.slBurned ? '#ff9f8b' : (st.ev1Fired ? C_AMBER : '#96a6b8'));

    // Inertial stopper (I stage)
    qs('#box-inertial').setAttribute('stroke', st.inertialReleased ? C_GREEN : C_OFF);
    qs('#box-inertial').setAttribute('fill', st.inertialReleased ? '#152920' : '#161e26');
    qs('#svg-inert-label').textContent = st.inertialReleased ? 'I ступ.: снята' : 'I ступ.: заперт';
    qs('#svg-inert-label').setAttribute('fill', st.inertialReleased ? C_GREEN : '#96a6b8');

    // Pyro stopper (II stage)
    qs('#box-pyro').setAttribute('stroke', st.pyroBurned ? C_GREEN : (st.ev1Fired ? C_AMBER : C_OFF));
    qs('#box-pyro').setAttribute('fill', st.pyroBurned ? '#152920' : (st.ev1Fired ? '#292014' : '#161e26'));
    qs('#svg-pyro-label').textContent = st.pyroBurned ? 'прогорел · снята' : (st.ev1Fired ? 'горит (1…1,9 с)' : 'стопор держит · 1…1,9 с');
    qs('#svg-pyro-label').setAttribute('fill', st.pyroBurned ? C_GREEN : (st.ev1Fired ? C_AMBER : '#96a6b8'));
    qs('#svg-pyro-pin').setAttribute('y2', st.pyroBurned ? '106' : '128');
    qs('#svg-pyro-pin').setAttribute('stroke', st.pyroBurned ? C_GREEN : C_AMBER);

    // KD rotating sleeve moves onto detonator axis
    qs('#svg-kd-group').setAttribute('transform', st.sleeveArmed ? 'translate(0, 8)' : 'translate(-38, 0)');
    qs('#box-kd').setAttribute('stroke', st.detonated ? C_RED : (st.sleeveArmed ? C_GREEN : C_AMBER));
    qs('#box-det-fuze').setAttribute('stroke', st.detonated ? C_RED : (st.sleeveArmed ? C_GREEN : '#4d5e72'));

    // V1 contact group (Closure #2)
    qs('#svg-v1-arm').setAttribute('x2', st.v1Closed ? '284' : '278');
    qs('#svg-v1-arm').setAttribute('y2', st.v1Closed ? '238' : '225');
    qs('#svg-v1-arm').setAttribute('stroke', st.v1Closed ? C_GREEN : '#96a6b8');
    qs('#wire-v1-caps').setAttribute('stroke', st.capsCharged ? C_BLUE : C_OFF);
    qs('#box-caps').setAttribute('stroke', st.capsCharged ? C_BLUE : C_OFF);
    qs('#box-caps').setAttribute('fill', st.capsCharged ? '#152736' : '#161e26');
    qs('#svg-caps-label').textContent = st.capsCharged ? 'С1, С2: 40 В!' : 'С1, С2 (не зар.)';
    qs('#svg-caps-label').setAttribute('fill', st.capsCharged ? '#93cef2' : '#96a6b8');

    // Combat branch wiring
    qs('#wire-caps-gmd').setAttribute('stroke', st.gmd1Active ? C_RED : (st.capsCharged ? C_BLUE : C_OFF));
    qs('#wire-caps-gmd2').setAttribute('stroke', st.gmd2Active ? C_RED : (st.capsCharged ? C_BLUE : C_OFF));

    // GMD1 (Closure #3)
    qs('#box-gmd1').setAttribute('stroke', st.gmd1Active ? C_RED : (st.capsCharged ? C_BLUE : C_OFF));
    qs('#box-gmd1').setAttribute('fill', st.gmd1Active ? '#341c18' : '#161e26');
    qs('#svg-gmd1-sub').textContent = st.gmd1Active ? 'ЗАМЫК. №3 → ЭВ3!' : 'ЭВ3 → КД';
    qs('#svg-gmd1-sub').setAttribute('fill', st.gmd1Active ? '#ff9f8b' : '#96a6b8');
    qs('#svg-eddy-fx').setAttribute('opacity', st.gmd1Active ? '1' : '0');
    qs('#wire-gmd1-boom').setAttribute('stroke', st.gmd1Active ? C_RED : C_OFF);

    // GMD2
    qs('#box-gmd2').setAttribute('stroke', st.gmd2Active ? C_RED : (st.capsCharged ? C_BLUE : C_OFF));
    qs('#box-gmd2').setAttribute('fill', st.gmd2Active ? '#341c18' : '#161e26');
    qs('#wire-gmd2-boom').setAttribute('stroke', st.gmd2Active ? C_RED : C_OFF);

    // SL wire to boom
    qs('#wire-sl-boom').setAttribute('stroke', st.slBurned ? C_RED : C_OFF);

    // Boom box
    qs('#box-boom').setAttribute('stroke', st.detonated ? C_RED : '#4d3430');
    qs('#box-boom').setAttribute('fill', st.detonated ? '#421d17' : '#1c1818');
    qs('#svg-boom-sub').textContent = st.detonated
      ? (st.branch === 'sl' ? 'В ВОЗДУХЕ!' : 'ПОДРЫВ + МД!')
      : '→ ост. МД';
    qs('#svg-boom-sub').setAttribute('fill', st.detonated ? '#ffd0c4' : '#96a6b8');
  }

  /* -------------------------------------------------------------
     Stand B: Interactive BIP Turbogenerator & Stabilizer simulator
     ------------------------------------------------------------- */
  function buildStarPath(teeth, rOuter, rInner) {
    const pts = [];
    const total = teeth * 2;
    for (let i = 0; i < total; i++) {
      const a = (i * Math.PI) / teeth - Math.PI / 2;
      const r = i % 2 === 0 ? rOuter : rInner;
      pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
    }
    return `M${pts.join('L')}Z`;
  }

  function initBipSimulator() {
    const rotorG = qs('#bip-rotor');
    const starPath = buildStarPath(10, 66, 40);
    rotorG.innerHTML = `
      <path d="${starPath}" fill="#283d54" stroke="#7fc1e8" stroke-width="1.8"/>
      <circle cx="0" cy="0" r="14" fill="#101821" stroke="#5ea9d6" stroke-width="1.8"/>
      <circle cx="0" cy="0" r="4" fill="#e5a644"/>
    `;

    const rpmSlider = qs('#bip-rpm');
    const nomBtn = qs('#bip-mode-nominal');
    const surgeBtn = qs('#bip-mode-surge');
    const stepToothBtn = qs('#bip-step-tooth');

    rpmSlider.addEventListener('input', () => {
      bipRpm = Number(rpmSlider.value);
      renderBipState();
    });

    nomBtn.addEventListener('click', () => {
      bipMode = 'nominal';
      if (bipRpm > 15500) {
        bipRpm = 13500;
        rpmSlider.value = String(bipRpm);
      }
      renderBipState();
    });

    surgeBtn.addEventListener('click', () => {
      bipMode = 'surge';
      if (bipRpm < 16500) {
        bipRpm = 17500;
        rpmSlider.value = String(bipRpm);
      }
      renderBipState();
    });

    stepToothBtn.addEventListener('click', () => {
      bipToothOffsetDeg = bipToothOffsetDeg === 0 ? 18 : 0;
      renderBipState();
    });

    renderBipState();
  }

  function renderBipState() {
    const freq = Math.round((10 * bipRpm) / 60);
    const isSurge = bipMode === 'surge';
    const modeInfo = DATA.bipSimModes[bipMode];
    const gapIsMin = bipToothOffsetDeg === 0;

    qs('#bip-rpm-readout').textContent = `${bipRpm.toLocaleString('ru-RU')} об/мин`;
    qs('#metric-freq').textContent = `${freq} Гц`;
    qs('#metric-volt').textContent = modeInfo.voltage;
    qs('#metric-zener').textContent = modeInfo.zenerState;
    qs('#metric-sat').textContent = modeInfo.saturableState;

    qs('#metric-zener').className = `metric-value ${isSurge ? 'is-alert' : ''}`;
    qs('#metric-sat').className = `metric-value ${isSurge ? 'is-warn' : ''}`;
    qs('#bip-mode-badge').textContent = modeInfo.title;
    qs('#bip-summary-text').textContent = modeInfo.summary;

    qs('#bip-mode-nominal').classList.toggle('is-active', !isSurge);
    qs('#bip-mode-surge').classList.toggle('is-active', isSurge);

    // Rotate 10-tooth star & adjust magnetic flux visual
    qs('#bip-rotor').setAttribute('transform', `translate(148, 142) rotate(${bipToothOffsetDeg})`);
    qs('#bip-flux-lines').setAttribute('opacity', gapIsMin ? '0.95' : '0.32');
    qs('#bip-flux-lines').setAttribute('stroke-width', gapIsMin ? '2.2' : '1.1');
    qs('#bip-flux-lines').setAttribute('stroke', isSurge ? '#e5a644' : '#5ea9d6');
    qs('#bip-tooth-state').textContent = gapIsMin
      ? 'зуб напротив N/S: зазор мин., Φ макс.'
      : 'впадина у N/S: зазор макс., Φ мин.';

    // Sine waveform proportional to rpm
    const cycles = 1.5 + ((bipRpm - 9000) / 9000) * 2.5;
    const amp = isSurge ? 24 : 18;
    const phase = gapIsMin ? 0 : Math.PI / 2;
    const pts = [];
    for (let x = 0; x <= 176; x += 2) {
      const t = x / 176;
      const y = 86 - Math.sin(t * cycles * Math.PI * 2 + phase) * amp;
      pts.push(`${(278 + x).toFixed(1)},${y.toFixed(1)}`);
    }
    const wave = qs('#bip-wave-path');
    wave.setAttribute('d', `M${pts.join('L')}`);
    wave.setAttribute('stroke', isSurge ? '#e5a644' : '#5ea9d6');

    // Highlight dual braking loops when surge is active
    const cIdle = '#3b4b5e';
    const cHot = '#e5a644';
    const cAlert = '#d96b52';

    qs('#bip-brake-box').setAttribute('stroke', isSurge ? cAlert : '#293543');
    qs('#bip-brake-1').textContent = isSurge ? '1. Стабилитрон: ПРОБИТ!' : '1. Стабилитрон: закрыт';
    qs('#bip-brake-1').setAttribute('fill', isSurge ? '#ff9f8b' : '#96a6b8');
    qs('#bip-brake-2').textContent = isSurge ? '2. Вихр. токи: РЕЗОНАНС!' : '2. Вихр. токи: фон';
    qs('#bip-brake-2').setAttribute('fill', isSurge ? '#f3c87b' : '#96a6b8');

    qs('#bip-ctrl-frame').setAttribute('stroke', isSurge ? cAlert : cIdle);
    qs('#bip-bridge-box').setAttribute('stroke', isSurge ? cAlert : cIdle);
    qs('#bip-amp-box').setAttribute('stroke', isSurge ? cAlert : cIdle);

    qs('#bip-reg-frame').setAttribute('stroke', isSurge ? cHot : cIdle);
    qs('#bip-tg-box').setAttribute('stroke', isSurge ? cHot : cIdle);
    qs('#bip-choke-box').setAttribute('stroke', isSurge ? cHot : cIdle);
    qs('#bip-sat-box').setAttribute('stroke', isSurge ? cHot : cIdle);
    qs('#bip-fb-line').setAttribute('stroke', isSurge ? cHot : cIdle);
  }

  /* -------------------------------------------------------------
     Boot
     ------------------------------------------------------------- */
  renderSidebar();
  renderFilters();
  renderTickets();
  renderSummaryTable();
  renderAtlas();
  renderProfQuestions();
  initControls();
  initLightbox();
  initFuzeSimulator();
  initBipSimulator();
  syncToggleAllButton();
})();
