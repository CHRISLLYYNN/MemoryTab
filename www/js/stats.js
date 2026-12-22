/* =========================================================
   EVENT STATS, PACKAGE LIMITS AND PAPER ESTIMATE
   (kept on the device between reloads)
   ========================================================= */

const STATS_KEY = 'encantar_stats_v1';
const DOTS_PER_MM = 8;          // 203 dpi thermal head
const FEED_DOTS_PER_PRINT = 24; // paper pushed out for the cut

function defaultStyleBucket() {
  return {
    sessions: 0,
    photoSets: 0,
    retakes: 0,
    prints: 0,
    printJobs: 0,
    printFailures: 0,
    qrShown: 0,
    digitalOnly: 0
  };
}

function defaultStats() {
  return {
    startedAt: Date.now(),
    sessions: 0,        // guests who tapped "start"
    photoSets: 0,       // completed photo sessions (incl. retakes)
    retakes: 0,
    prints: 0,          // copies successfully printed
    printJobs: 0,       // times a guest pressed print successfully
    printFailures: 0,
    qrShown: 0,
    digitalOnly: 0,     // guests who took the digital copy without printing
    layouts: {},        // layout id -> times chosen ("4r-<id>" for Colored, "<id>" for Receipt)
    hourly: {},         // hour of day -> prints
    byStyle: {
      photo4r: defaultStyleBucket(),
      thermal: defaultStyleBucket()
    },
    hourlyByStyle: {
      photo4r: {},
      thermal: {}
    },
    eventStatsById: {}, // presetId -> { sessions, photoSets, retakes, prints, printJobs, printFailures, qrShown, digitalOnly, layouts }
    rollUsedDots: 0,    // paper used on the current roll (not reset with the event)
    rollStartedAt: Date.now()
  };
}

let stats = defaultStats();
let currentStatsScope = 'all'; // 'all' | 'photo4r' | 'thermal'
let activeSessionAttributedStyle = null;

function activeEventIdForStats() {
  if (typeof config === 'undefined' || !config) return '';
  return String(config.activeEventPresetId || '').trim();
}

function ensureEventStatBucket(eventId) {
  if (!eventId) return null;
  if (!stats.eventStatsById || typeof stats.eventStatsById !== 'object') {
    stats.eventStatsById = {};
  }
  if (!stats.eventStatsById[eventId]) {
    stats.eventStatsById[eventId] = {
      sessions: 0,
      photoSets: 0,
      retakes: 0,
      prints: 0,
      printJobs: 0,
      printFailures: 0,
      qrShown: 0,
      digitalOnly: 0,
      layouts: {},
      hourly: {},
      byStyle: {
        photo4r: defaultStyleBucket(),
        thermal: defaultStyleBucket()
      },
      hourlyByStyle: {
        photo4r: {},
        thermal: {}
      }
    };
  }
  return stats.eventStatsById[eventId];
}

function resolveStatStyle(explicitStyle) {
  if (explicitStyle === 'photo4r' || explicitStyle === 'thermal') return explicitStyle;
  if (typeof isPhoto4RMode === 'function') return isPhoto4RMode() ? 'photo4r' : 'thermal';
  return 'thermal';
}

function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      stats = Object.assign(defaultStats(), parsed);
      const bs = parsed && parsed.byStyle ? parsed.byStyle : {};
      stats.byStyle = {
        photo4r: Object.assign(defaultStyleBucket(), bs.photo4r || {}),
        thermal: Object.assign(defaultStyleBucket(), bs.thermal || {})
      };
      const hbs = parsed && parsed.hourlyByStyle ? parsed.hourlyByStyle : {};
      stats.hourlyByStyle = {
        photo4r: Object.assign({}, hbs.photo4r || {}),
        thermal: Object.assign({}, hbs.thermal || {})
      };
      stats.eventStatsById = (parsed && parsed.eventStatsById && typeof parsed.eventStatsById === 'object')
        ? parsed.eventStatsById
        : {};
    }
  } catch (e) { stats = defaultStats(); }
}

function saveStats() {
  try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch (e) { /* storage full: keep counting in memory */ }
}

function statBump(key, n, explicitStyle) {
  const delta = n === undefined ? 1 : n;
  stats[key] = (stats[key] || 0) + delta;
  const evId = activeEventIdForStats();
  const evBucket = ensureEventStatBucket(evId);
  if (evBucket) evBucket[key] = Math.max(0, (evBucket[key] || 0) + delta);

  if (key === 'sessions') {
    activeSessionAttributedStyle = null;
    if (explicitStyle === 'photo4r' || explicitStyle === 'thermal') {
      stats.byStyle[explicitStyle].sessions = Math.max(0, (stats.byStyle[explicitStyle].sessions || 0) + delta);
      if (evBucket) {
        evBucket.byStyle[explicitStyle].sessions = Math.max(0, (evBucket.byStyle[explicitStyle].sessions || 0) + delta);
      }
      activeSessionAttributedStyle = explicitStyle;
    }
  } else {
    const mode = resolveStatStyle(explicitStyle);
    if (!stats.byStyle || !stats.byStyle[mode]) {
      stats.byStyle = stats.byStyle || { photo4r: defaultStyleBucket(), thermal: defaultStyleBucket() };
      stats.byStyle[mode] = stats.byStyle[mode] || defaultStyleBucket();
    }
    stats.byStyle[mode][key] = Math.max(0, (stats.byStyle[mode][key] || 0) + delta);
    if (evBucket) {
      evBucket.byStyle[mode][key] = Math.max(0, (evBucket.byStyle[mode][key] || 0) + delta);
    }
  }
  saveStats();
}

function statRecordSessionStyle(mode) {
  const target = mode === 'photo4r' ? 'photo4r' : 'thermal';
  const evBucket = ensureEventStatBucket(activeEventIdForStats());
  if (!stats.byStyle) stats.byStyle = { photo4r: defaultStyleBucket(), thermal: defaultStyleBucket() };
  if (activeSessionAttributedStyle === target) return;
  if (activeSessionAttributedStyle && stats.byStyle[activeSessionAttributedStyle]) {
    stats.byStyle[activeSessionAttributedStyle].sessions = Math.max(0, (stats.byStyle[activeSessionAttributedStyle].sessions || 0) - 1);
    if (evBucket && evBucket.byStyle && evBucket.byStyle[activeSessionAttributedStyle]) {
      evBucket.byStyle[activeSessionAttributedStyle].sessions = Math.max(0, (evBucket.byStyle[activeSessionAttributedStyle].sessions || 0) - 1);
    }
  }
  stats.byStyle[target] = stats.byStyle[target] || defaultStyleBucket();
  stats.byStyle[target].sessions = (stats.byStyle[target].sessions || 0) + 1;
  if (evBucket) {
    evBucket.byStyle[target] = evBucket.byStyle[target] || defaultStyleBucket();
    evBucket.byStyle[target].sessions = (evBucket.byStyle[target].sessions || 0) + 1;
  }
  activeSessionAttributedStyle = target;
  saveStats();
}

function statLayoutChosen(id) {
  stats.layouts[id] = (stats.layouts[id] || 0) + 1;
  const evBucket = ensureEventStatBucket(activeEventIdForStats());
  if (evBucket) {
    evBucket.layouts = evBucket.layouts || {};
    evBucket.layouts[id] = (evBucket.layouts[id] || 0) + 1;
  }
  saveStats();
}

// one successfully printed thermal receipt copy
function recordPrintedCopy(heightDots) {
  stats.prints += 1;
  if (!stats.byStyle) stats.byStyle = { photo4r: defaultStyleBucket(), thermal: defaultStyleBucket() };
  stats.byStyle.thermal.prints = (stats.byStyle.thermal.prints || 0) + 1;
  const hour = String(new Date().getHours());
  stats.hourly[hour] = (stats.hourly[hour] || 0) + 1;
  if (!stats.hourlyByStyle) stats.hourlyByStyle = { photo4r: {}, thermal: {} };
  stats.hourlyByStyle.thermal[hour] = (stats.hourlyByStyle.thermal[hour] || 0) + 1;
  const evBucket = ensureEventStatBucket(activeEventIdForStats());
  if (evBucket) {
    evBucket.prints = (evBucket.prints || 0) + 1;
    evBucket.byStyle.thermal.prints = (evBucket.byStyle.thermal.prints || 0) + 1;
    evBucket.hourly[hour] = (evBucket.hourly[hour] || 0) + 1;
    evBucket.hourlyByStyle.thermal[hour] = (evBucket.hourlyByStyle.thermal[hour] || 0) + 1;
  }
  stats.rollUsedDots += heightDots + FEED_DOTS_PER_PRINT;
  saveStats();
  if (typeof updatePrinterPill === 'function') updatePrinterPill();
}

// a 4R colored sheet print: counts toward the event & photo4r bucket, uses no thermal roll
function recordPhotoPrint() {
  stats.prints += 1;
  if (!stats.byStyle) stats.byStyle = { photo4r: defaultStyleBucket(), thermal: defaultStyleBucket() };
  stats.byStyle.photo4r.prints = (stats.byStyle.photo4r.prints || 0) + 1;
  const hour = String(new Date().getHours());
  stats.hourly[hour] = (stats.hourly[hour] || 0) + 1;
  if (!stats.hourlyByStyle) stats.hourlyByStyle = { photo4r: {}, thermal: {} };
  stats.hourlyByStyle.photo4r[hour] = (stats.hourlyByStyle.photo4r[hour] || 0) + 1;
  const evBucket = ensureEventStatBucket(activeEventIdForStats());
  if (evBucket) {
    evBucket.prints = (evBucket.prints || 0) + 1;
    evBucket.byStyle.photo4r.prints = (evBucket.byStyle.photo4r.prints || 0) + 1;
    evBucket.hourly[hour] = (evBucket.hourly[hour] || 0) + 1;
    evBucket.hourlyByStyle.photo4r[hour] = (evBucket.hourlyByStyle.photo4r[hour] || 0) + 1;
  }
  saveStats();
  if (typeof updatePrinterPill === 'function') updatePrinterPill();
}

// paper used by something that is not a guest print (test strips, summary slips)
function recordPaperOnly(heightDots) {
  stats.rollUsedDots += heightDots + FEED_DOTS_PER_PRINT;
  saveStats();
  if (typeof updatePrinterPill === 'function') updatePrinterPill();
  if (typeof renderStatsAdmin === 'function') renderStatsAdmin();
}

/* ---------- package limits ---------- */

function printsRemaining() {
  if (!config.printLimit || config.printLimit <= 0) return Infinity;
  return Math.max(0, config.printLimit - stats.prints);
}

function maxCopiesNow() {
  const perGuest = Math.max(1, config.maxCopies || 1);
  return Math.max(0, Math.min(perGuest, printsRemaining()));
}

/* ---------- paper estimate (the printer can't report this itself) ---------- */

function paperStatus() {
  const totalDots = Math.max(1, (config.rollLengthM || 1) * 1000 * DOTS_PER_MM);
  const left = Math.max(0, totalDots - stats.rollUsedDots);
  const pct = left / totalDots;
  const perPrint = (config.paperHeight || 1100) + (typeof brandBandInfo === 'function' ? brandBandInfo().height : 0) + FEED_DOTS_PER_PRINT;
  const printsLeft = Math.floor(left / perPrint);
  let level = 'ok';
  if (pct <= 0.02) level = 'empty';
  else if (pct * 100 <= (config.lowPaperPercent || 15)) level = 'low';
  return { pct, printsLeft, level };
}

function newRollLoaded() {
  if (!confirm("Mark a fresh paper roll as loaded? This resets the paper estimate.")) return;
  stats.rollUsedDots = 0;
  stats.rollStartedAt = Date.now();
  saveStats();
  renderStatsAdmin();
  if (typeof updatePrinterPill === 'function') updatePrinterPill();
}

/* ---------- summary ---------- */

function busiestHourLabel(scope) {
  const map = scope === 'photo4r'
    ? ((stats.hourlyByStyle && stats.hourlyByStyle.photo4r) || {})
    : (scope === 'thermal'
      ? ((stats.hourlyByStyle && stats.hourlyByStyle.thermal) || {})
      : (stats.hourly || {}));
  let best = null, bestN = 0;
  Object.keys(map).forEach(h => { if (map[h] > bestN) { best = Number(h); bestN = map[h]; } });
  if (best === null) return '-';
  const fmt = (h) => { const hh = h % 12 === 0 ? 12 : h % 12; return hh + (h < 12 ? ' AM' : ' PM'); };
  return `${fmt(best)} - ${fmt((best + 1) % 24)} (${bestN} prints)`;
}

function resolve4RLayoutLabel(rawId) {
  const id = (typeof LEGACY_4R_IDS !== 'undefined' && LEGACY_4R_IDS[rawId]) ? LEGACY_4R_IDS[rawId] : rawId;
  const list = typeof all4RTemplates === 'function' ? all4RTemplates() : [];
  const tpl = list.find(t => t.id === id);
  if (tpl) return tpl.name || tpl.code || id;
  return null;
}

function layoutRanking(scope) {
  const wantScope = scope || 'all';
  const receiptMap = typeof allReceiptLayoutsMap === 'function' ? allReceiptLayoutsMap() : LAYOUTS;
  const items = [];

  Object.keys(stats.layouts || {}).forEach(key => {
    const count = stats.layouts[key] || 0;
    if (count <= 0) return;
    if (key.startsWith('4r-')) {
      if (wantScope === 'thermal') return;
      const realId = key.slice(3);
      const name = resolve4RLayoutLabel(realId);
      if (!name) return;
      items.push({ id: key, name, count, kind: 'photo4r', kindLabel: 'Colored' });
    } else {
      if (wantScope === 'photo4r') return;
      if (!receiptMap[key]) return;
      items.push({ id: key, name: receiptMap[key].name, count, kind: 'thermal', kindLabel: 'Receipt' });
    }
  });

  return items.sort((a, b) => b.count - a.count);
}

function buildSummary(scope) {
  const s = scope || 'all';
  const b4r = Object.assign(defaultStyleBucket(), (stats.byStyle && stats.byStyle.photo4r) || {});
  const bRcpt = Object.assign(defaultStyleBucket(), (stats.byStyle && stats.byStyle.thermal) || {});
  const src = s === 'photo4r' ? b4r : (s === 'thermal' ? bRcpt : stats);
  const avg = src.printJobs ? (src.prints / src.printJobs) : 0;

  return {
    scope: s,
    event: (config.printEventName || '').trim() || config.eventTitle,
    date: (config.printEventDate || '').trim() || new Date(stats.startedAt).toLocaleDateString(),
    sessions: src.sessions || 0,
    photoSets: src.photoSets || 0,
    retakes: src.retakes || 0,
    prints: src.prints || 0,
    printLimit: config.printLimit || 0,
    failures: src.printFailures || 0,
    qrShown: src.qrShown || 0,
    digitalOnly: src.digitalOnly || 0,
    avgCopies: avg,
    busiest: busiestHourLabel(s),
    ranking: layoutRanking(s),
    photo4r: b4r,
    thermal: bRcpt
  };
}

function setStatsScope(scope) {
  currentStatsScope = (scope === 'photo4r' || scope === 'thermal') ? scope : 'all';
  renderStatsAdmin();
}

function renderStatsAdmin() {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
  const s = buildSummary(currentStatsScope);

  ['all', 'photo4r', 'thermal'].forEach(key => {
    const btn = document.getElementById('stat-scope-' + key);
    if (btn) {
      btn.classList.toggle('active', currentStatsScope === key);
      btn.setAttribute('aria-pressed', currentStatsScope === key ? 'true' : 'false');
    }
  });

  set('stat-sessions', s.sessions);
  set('stat-prints', s.prints);
  set('stat-qr', s.qrShown);
  set('stat-retakes', s.retakes);
  set('stat-failures', s.failures);
  set('stat-avg', s.avgCopies ? s.avgCopies.toFixed(1) : '0');
  set('stat-peak', s.busiest);
  set('stat-since', 'Counting since ' + new Date(stats.startedAt).toLocaleString());

  set('stat-colored-sessions', s.photo4r.sessions);
  set('stat-colored-prints', s.photo4r.prints);
  set('stat-colored-qr', s.photo4r.qrShown);
  set('stat-receipt-sessions', s.thermal.sessions);
  set('stat-receipt-prints', s.thermal.prints);
  set('stat-receipt-qr', s.thermal.qrShown);

  const ratioBar = document.getElementById('stat-split-colored-fill');
  const ratioLabel = document.getElementById('stat-split-ratio-label');
  const totalStylePrints = (s.photo4r.prints || 0) + (s.thermal.prints || 0);
  if (ratioBar) {
    ratioBar.style.width = totalStylePrints > 0
      ? Math.round((s.photo4r.prints / totalStylePrints) * 100) + '%'
      : '50%';
  }
  if (ratioLabel) {
    if (totalStylePrints > 0) {
      const p4 = Math.round((s.photo4r.prints / totalStylePrints) * 100);
      ratioLabel.textContent = `Print mix: ${p4}% Colored (${s.photo4r.prints}) · ${100 - p4}% Receipt (${s.thermal.prints})`;
    } else {
      const totalSess = (s.photo4r.sessions || 0) + (s.thermal.sessions || 0);
      if (totalSess > 0) {
        const s4 = Math.round((s.photo4r.sessions / totalSess) * 100);
        ratioLabel.textContent = `Session mix: ${s4}% Colored (${s.photo4r.sessions}) · ${100 - s4}% Receipt (${s.thermal.sessions})`;
      } else {
        ratioLabel.textContent = 'No Colored or Receipt prints recorded yet';
      }
    }
  }

  const bars = document.getElementById('stat-layout-bars');
  if (bars) {
    bars.innerHTML = '';
    const rank = s.ranking;
    const max = rank.length ? rank[0].count : 1;
    if (!rank.length) {
      bars.innerText = currentStatsScope === 'photo4r'
        ? 'No Colored 4R layouts chosen yet.'
        : (currentStatsScope === 'thermal' ? 'No Receipt layouts chosen yet.' : 'No layouts chosen yet.');
    }
    rank.forEach(r => {
      const row = document.createElement('div');
      row.className = 'bar-row';

      const nameWrap = document.createElement('span');
      nameWrap.className = 'bar-name';
      const badge = document.createElement('span');
      badge.className = 'stat-style-badge ' + (r.kind === 'photo4r' ? 'is-colored' : 'is-receipt');
      badge.textContent = r.kind === 'photo4r' ? '4R' : 'RCPT';
      const txt = document.createElement('span');
      txt.className = 'bar-name-text';
      txt.textContent = r.name;
      nameWrap.append(badge, txt);

      const track = document.createElement('span');
      track.className = 'bar-track';
      const fill = document.createElement('span');
      fill.className = 'bar-fill ' + (r.kind === 'photo4r' ? 'is-colored' : 'is-receipt');
      fill.style.width = `${Math.max(6, (r.count / max) * 100)}%`;
      track.appendChild(fill);

      const val = document.createElement('b');
      val.textContent = String(r.count);

      row.append(nameWrap, track, val);
      bars.appendChild(row);
    });
  }

  // package + paper readout
  const used = stats.prints;
  set('pkg-used', config.printLimit > 0 ? `${used} of ${config.printLimit} prints used (${Math.max(0, config.printLimit - used)} left)` : `${used} prints so far (no limit set)`);
  const p = paperStatus();
  const lvl = p.level === 'empty' ? ' - roll may be empty!' : (p.level === 'low' ? ' - getting low' : '');
  set('pkg-paper', `Paper roll: about ${Math.round(p.pct * 100)}% left (~${p.printsLeft} prints)${lvl}`);
}

function resetEventStats() {
  if (!confirm("Start a new event? This clears sessions, prints and layout counts. (The paper-roll estimate is kept.)")) return;
  const keep = {
    rollUsedDots: stats.rollUsedDots,
    rollStartedAt: stats.rollStartedAt,
    eventStatsById: stats.eventStatsById || {}
  };
  stats = Object.assign(defaultStats(), keep);
  activeSessionAttributedStyle = null;
  saveStats();
  renderStatsAdmin();
  if (typeof updatePrinterPill === 'function') updatePrinterPill();
}

function inspectEventStats(presetId) {
  if (!presetId || !stats.eventStatsById || !stats.eventStatsById[presetId]) {
    return { sessions: 0, photoSets: 0, retakes: 0, prints: 0, printJobs: 0, printFailures: 0, qrShown: 0, digitalOnly: 0 };
  }
  return Object.assign({}, stats.eventStatsById[presetId]);
}

function clearStatsForEvent(presetId) {
  const b = (presetId && stats.eventStatsById) ? stats.eventStatsById[presetId] : null;
  if (!b) return false;
  const scalarKeys = ['sessions', 'photoSets', 'retakes', 'prints', 'printJobs', 'printFailures', 'qrShown', 'digitalOnly'];
  scalarKeys.forEach(k => {
    stats[k] = Math.max(0, (stats[k] || 0) - (b[k] || 0));
    ['photo4r', 'thermal'].forEach(mode => {
      if (stats.byStyle && stats.byStyle[mode] && b.byStyle && b.byStyle[mode]) {
        stats.byStyle[mode][k] = Math.max(0, (stats.byStyle[mode][k] || 0) - (b.byStyle[mode][k] || 0));
      }
    });
  });
  Object.keys(b.layouts || {}).forEach(lid => {
    if (stats.layouts && stats.layouts[lid] !== undefined) {
      stats.layouts[lid] = Math.max(0, stats.layouts[lid] - b.layouts[lid]);
      if (stats.layouts[lid] === 0) delete stats.layouts[lid];
    }
  });
  Object.keys(b.hourly || {}).forEach(hr => {
    if (stats.hourly && stats.hourly[hr] !== undefined) {
      stats.hourly[hr] = Math.max(0, stats.hourly[hr] - b.hourly[hr]);
      if (stats.hourly[hr] === 0) delete stats.hourly[hr];
    }
  });
  ['photo4r', 'thermal'].forEach(mode => {
    const src = (b.hourlyByStyle && b.hourlyByStyle[mode]) || {};
    const dst = (stats.hourlyByStyle && stats.hourlyByStyle[mode]) || {};
    Object.keys(src).forEach(hr => {
      if (dst[hr] !== undefined) {
        dst[hr] = Math.max(0, dst[hr] - src[hr]);
        if (dst[hr] === 0) delete dst[hr];
      }
    });
  });
  delete stats.eventStatsById[presetId];
  if (activeEventIdForStats() === presetId) {
    activeSessionAttributedStyle = null;
  }
  saveStats();
  if (typeof renderStatsAdmin === 'function') renderStatsAdmin();
  if (typeof updatePrinterPill === 'function') updatePrinterPill();
  return true;
}

function downloadSummaryCsv() {
  const s = buildSummary('all');
  const rows = [
    ['Event', s.event], ['Date', s.date],
    ['Guest sessions (Total)', s.sessions],
    ['Colored 4R sessions', s.photo4r.sessions],
    ['Receipt Strip sessions', s.thermal.sessions],
    ['Photo sets taken', s.photoSets], ['Retakes', s.retakes],
    ['Prints (Total)', s.prints],
    ['Colored 4R prints', s.photo4r.prints],
    ['Receipt Strip prints', s.thermal.prints],
    ['Print limit', s.printLimit || 'none'],
    ['Average copies per guest', s.avgCopies.toFixed(1)],
    ['Digital copies only', s.digitalOnly],
    ['QR codes shown (Total)', s.qrShown],
    ['Colored 4R QR shown', s.photo4r.qrShown],
    ['Receipt Strip QR shown', s.thermal.qrShown],
    ['Print problems', s.failures],
    ['Busiest hour', s.busiest], [],
    ['Layout', 'Style', 'Times chosen']
  ];
  s.ranking.forEach(r => rows.push([r.name, r.kindLabel, r.count]));
  const csv = rows.map(r => r.map(v => `"${String(v === undefined ? '' : v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `event-summary-${Date.now()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// small receipt slip to hand to the client at the end of the event
function buildSummarySlip() {
  const s = buildSummary('all');
  const W = config.paperWidth;
  const rows = Math.min(6, s.ranking.length);
  const H = 760 + rows * 34;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#000';
  x.textAlign = 'center';
  x.font = "44px 'Alex Brush', cursive";
  x.fillText('Event Summary', W / 2, 62);
  x.font = "bold 20px 'Space Grotesk', sans-serif";
  let ev = s.event; while (x.measureText(ev).width > W - 60 && ev.length > 4) ev = ev.slice(0, -2);
  x.fillText(ev, W / 2, 100);
  x.font = "15px 'Courier Prime', monospace";
  x.fillText(s.date, W / 2, 124);

  x.setLineDash([6, 6]); x.lineWidth = 1.5;
  const rule = (y) => { x.beginPath(); x.moveTo(30, y); x.lineTo(W - 30, y); x.stroke(); };
  rule(148);

  x.textAlign = 'left';
  x.font = "18px 'Courier Prime', monospace";
  const lines = [
    ['Guest sessions', s.sessions],
    ['Prints (Total)', s.printLimit ? `${s.prints} / ${s.printLimit}` : s.prints],
    ['  Colored 4R prints', s.photo4r.prints],
    ['  Receipt prints', s.thermal.prints],
    ['Avg copies per guest', s.avgCopies.toFixed(1)],
    ['Retakes', s.retakes],
    ['Digital copies', s.qrShown],
    ['Busiest hour', s.busiest.split(' (')[0]]
  ];
  let y = 188;
  lines.forEach(([k, v]) => {
    x.textAlign = 'left'; x.fillText(k, 36, y);
    x.textAlign = 'right'; x.fillText(String(v), W - 36, y);
    y += 36;
  });
  y += 4; rule(y); y += 38;

  x.textAlign = 'left';
  x.font = "bold 18px 'Space Grotesk', sans-serif";
  x.fillText('Favourite layouts', 36, y); y += 34;
  x.font = "17px 'Courier Prime', monospace";
  s.ranking.slice(0, 6).forEach((r, i) => {
    const tag = r.kind === 'photo4r' ? '[4R]' : '[Rcpt]';
    x.textAlign = 'left'; x.fillText(`${i + 1}. ${tag} ${r.name}`, 36, y);
    x.textAlign = 'right'; x.fillText(String(r.count), W - 36, y);
    y += 34;
  });
  y += 10; rule(y); y += 44;
  x.setLineDash([]);
  x.textAlign = 'center';
  x.font = "28px 'Alex Brush', cursive";
  x.fillText('Thank you for celebrating with us!', W / 2, y);
  return c;
}

async function printSummarySlip() {
  if (typeof ensurePrinterReady !== 'function') return;
  const ok = await ensurePrinterReady();
  if (!ok) { alert("The printer isn't connected. Connect it first, then print the summary."); return; }
  const slip = buildSummarySlip();
  try {
    await printCanvasOnPrinter(slip);
    recordPaperOnly(slip.height);
  } catch (e) {
    alert("The summary could not be printed: " + e.message);
  }
}
