/* =========================================================
   EVENT STATS, PACKAGE LIMITS AND PAPER ESTIMATE
   (kept on the device between reloads)
   ========================================================= */

const STATS_KEY = 'encantar_stats_v1';
const DOTS_PER_MM = 8;          // 203 dpi thermal head
const FEED_DOTS_PER_PRINT = 24; // paper pushed out for the cut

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
    layouts: {},        // layout id -> times chosen
    hourly: {},         // hour of day -> prints
    rollUsedDots: 0,    // paper used on the current roll (not reset with the event)
    rollStartedAt: Date.now()
  };
}

let stats = defaultStats();

function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (raw) stats = Object.assign(defaultStats(), JSON.parse(raw));
  } catch (e) { stats = defaultStats(); }
}

function saveStats() {
  try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch (e) { /* storage full: keep counting in memory */ }
}

function statBump(key, n) {
  stats[key] = (stats[key] || 0) + (n === undefined ? 1 : n);
  saveStats();
}

function statLayoutChosen(id) {
  stats.layouts[id] = (stats.layouts[id] || 0) + 1;
  saveStats();
}

// one successfully printed copy
function recordPrintedCopy(heightDots) {
  stats.prints += 1;
  const hour = String(new Date().getHours());
  stats.hourly[hour] = (stats.hourly[hour] || 0) + 1;
  stats.rollUsedDots += heightDots + FEED_DOTS_PER_PRINT;
  saveStats();
  if (typeof updatePrinterPill === 'function') updatePrinterPill();
}

// a 4R sheet print: counts toward the event, but uses no thermal roll
function recordPhotoPrint() {
  stats.prints += 1;
  const hour = String(new Date().getHours());
  stats.hourly[hour] = (stats.hourly[hour] || 0) + 1;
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

function busiestHourLabel() {
  let best = null, bestN = 0;
  Object.keys(stats.hourly).forEach(h => { if (stats.hourly[h] > bestN) { best = Number(h); bestN = stats.hourly[h]; } });
  if (best === null) return '-';
  const fmt = (h) => { const hh = h % 12 === 0 ? 12 : h % 12; return hh + (h < 12 ? ' AM' : ' PM'); };
  return `${fmt(best)} - ${fmt((best + 1) % 24)} (${bestN} prints)`;
}

function layoutRanking() {
  const receiptMap = typeof allReceiptLayoutsMap === 'function' ? allReceiptLayoutsMap() : LAYOUTS;
  return Object.keys(stats.layouts)
    .filter(id => receiptMap[id])
    .map(id => ({ id, name: receiptMap[id].name, count: stats.layouts[id] }))
    .sort((a, b) => b.count - a.count);
}

function buildSummary() {
  const avg = stats.printJobs ? (stats.prints / stats.printJobs) : 0;
  return {
    event: (config.printEventName || '').trim() || config.eventTitle,
    date: (config.printEventDate || '').trim() || new Date(stats.startedAt).toLocaleDateString(),
    sessions: stats.sessions,
    photoSets: stats.photoSets,
    retakes: stats.retakes,
    prints: stats.prints,
    printLimit: config.printLimit || 0,
    failures: stats.printFailures,
    qrShown: stats.qrShown,
    digitalOnly: stats.digitalOnly,
    avgCopies: avg,
    busiest: busiestHourLabel(),
    ranking: layoutRanking()
  };
}

function renderStatsAdmin() {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
  const s = buildSummary();
  set('stat-sessions', s.sessions);
  set('stat-prints', s.prints);
  set('stat-qr', s.qrShown);
  set('stat-retakes', s.retakes);
  set('stat-failures', s.failures);
  set('stat-avg', s.avgCopies ? s.avgCopies.toFixed(1) : '0');
  set('stat-peak', s.busiest);
  set('stat-since', 'Counting since ' + new Date(stats.startedAt).toLocaleString());

  const bars = document.getElementById('stat-layout-bars');
  if (bars) {
    bars.innerHTML = '';
    const rank = s.ranking;
    const max = rank.length ? rank[0].count : 1;
    if (!rank.length) bars.innerText = 'No layouts chosen yet.';
    rank.forEach(r => {
      const row = document.createElement('div');
      row.className = 'bar-row';
      row.innerHTML = `<span class="bar-name">${r.name}</span><span class="bar-track"><span class="bar-fill" style="width:${Math.max(6, r.count / max * 100)}%"></span></span><b>${r.count}</b>`;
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
  const keep = { rollUsedDots: stats.rollUsedDots, rollStartedAt: stats.rollStartedAt };
  stats = Object.assign(defaultStats(), keep);
  saveStats();
  renderStatsAdmin();
  if (typeof updatePrinterPill === 'function') updatePrinterPill();
}

function downloadSummaryCsv() {
  const s = buildSummary();
  const rows = [
    ['Event', s.event], ['Date', s.date],
    ['Guest sessions', s.sessions], ['Photo sets taken', s.photoSets], ['Retakes', s.retakes],
    ['Prints', s.prints], ['Print limit', s.printLimit || 'none'], ['Average copies per guest', s.avgCopies.toFixed(1)],
    ['Digital copies only', s.digitalOnly], ['QR codes shown', s.qrShown], ['Print problems', s.failures],
    ['Busiest hour', s.busiest], [],
    ['Layout', 'Times chosen']
  ];
  s.ranking.forEach(r => rows.push([r.name, r.count]));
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
  const s = buildSummary();
  const W = config.paperWidth;
  const rows = Math.min(6, s.ranking.length);
  const H = 640 + rows * 34;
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
    ['Prints', s.printLimit ? `${s.prints} / ${s.printLimit}` : s.prints],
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
    x.textAlign = 'left'; x.fillText(`${i + 1}. ${r.name}`, 36, y);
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
