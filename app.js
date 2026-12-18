'use strict';
const CITIES = [
  ['hyderabad','Hyderabad'],['vijayawada','Vijayawada'],['visakhapatnam','Visakhapatnam'],
  ['bangalore','Bengaluru'],['chennai','Chennai'],['mumbai','Mumbai'],['delhi','Delhi'],
  ['kolkata','Kolkata'],['pune','Pune'],['ahmedabad','Ahmedabad'],['jaipur','Jaipur'],
  ['kochi','Kochi'],['coimbatore','Coimbatore'],['madurai','Madurai'],['lucknow','Lucknow'],
  ['patna','Patna'],['indore','Indore'],['surat','Surat'],['nagpur','Nagpur'],
  ['bhopal','Bhopal'],['chandigarh','Chandigarh'],['gurgaon','Gurugram'],['noida','Noida'],
  ['bhubaneswar','Bhubaneswar'],['guwahati','Guwahati'],['thiruvananthapuram','Thiruvananthapuram'],
  ['mysore','Mysuru'],['mangalore','Mangaluru'],['varanasi','Varanasi'],['kanpur','Kanpur'],
  ['agra','Agra'],['vadodara','Vadodara'],['rajkot','Rajkot'],['ludhiana','Ludhiana'],
  ['amritsar','Amritsar'],['ranchi','Ranchi'],
];
const $ = (id) => document.getElementById(id);
const inr = (n, dec = 0) => n == null || !Number.isFinite(n) ? '—'
  : '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec });

const state = { city: 'hyderabad', purity: '22K', metal: 'gold', data: null, history: [], chartMetal: 'gold24k', range: 7 };

// Preselect from SEO routes / query string.
(function preselect() {
  const q = new URLSearchParams(location.search);
  const path = location.pathname.replace(/\/$/, '');
  const cityRoute = path.match(/^\/gold-rate-today-([a-z-]+)$/);
  if (cityRoute && CITIES.some(([s]) => s === cityRoute[1])) state.city = cityRoute[1];
  if (q.get('city') && CITIES.some(([s]) => s === q.get('city'))) state.city = q.get('city');
  if (path === '/silver-rate-today') state.metal = 'silver';
  if (path === '/platinum-rate-today') state.metal = 'platinum';
  const purityRoute = path.match(/^\/(24k|22k|18k)-gold-rate-today$/);
  if (purityRoute) state.purity = purityRoute[1].toUpperCase();
  const fav = localStorage.getItem('goldrate-favourite-city');
  if (!cityRoute && !q.get('city') && fav && CITIES.some(([s]) => s === fav)) state.city = fav;
  if (localStorage.getItem('goldrate-theme') === 'dark') document.body.classList.add('dark');
})();

function initControls() {
  const sel = $('citySelect'), list = $('cityList');
  for (const [slug, name] of CITIES) {
    sel.add(new Option(name, slug));
    list.appendChild(new Option(name));
  }
  sel.value = state.city;
  $('cityLinks').innerHTML = CITIES.map(([s, n]) => `<a href="/gold-rate-today-${s}">${n}</a>`).join(' · ');
  sel.addEventListener('change', () => { state.city = sel.value; load(); });
  $('citySearch').addEventListener('change', (e) => {
    const hit = CITIES.find(([, n]) => n.toLowerCase() === e.target.value.trim().toLowerCase());
    if (hit) { state.city = hit[0]; sel.value = hit[0]; load(); }
  });
  $('refreshBtn').addEventListener('click', load);
  $('themeToggle').addEventListener('click', () => {
    document.body.classList.toggle('dark');
    localStorage.setItem('goldrate-theme', document.body.classList.contains('dark') ? 'dark' : 'light');
  });
  $('favBtn').addEventListener('click', () => {
    localStorage.setItem('goldrate-favourite-city', state.city);
    updateFav();
  });
  document.querySelectorAll('[data-purity]').forEach((b) => b.addEventListener('click', () => {
    state.purity = b.dataset.purity; render();
  }));
  document.querySelectorAll('[data-chart-metal]').forEach((b) => b.addEventListener('click', () => {
    state.chartMetal = b.dataset.chartMetal;
    document.querySelectorAll('[data-chart-metal]').forEach((x) => x.classList.toggle('active', x === b));
    renderChart();
  }));
  document.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => {
    state.range = +b.dataset.range;
    document.querySelectorAll('[data-range]').forEach((x) => x.classList.toggle('active', x === b));
    renderChart();
  }));
  ['calcMetal','calcWeight','makingOn','makingValue','makingType','gstOn','gstValue']
    .forEach((id) => $(id).addEventListener('input', renderCalc));
  $('compareA').addEventListener('change', renderCompare);
  $('compareB').addEventListener('change', renderCompare);
  $('csvBtn').addEventListener('click', downloadCsv);
  $('copyBtn').addEventListener('click', async () => {
    await navigator.clipboard.writeText(ratesText()).catch(() => {});
    $('copyBtn').textContent = 'Copied ✓';
    setTimeout(() => { $('copyBtn').textContent = 'Copy rates'; }, 2000);
  });
  $('shareBtn').addEventListener('click', async () => {
    const payload = { title: document.title, text: ratesText(), url: location.href };
    if (navigator.share) { try { await navigator.share(payload); } catch (_) {} }
    else { await navigator.clipboard.writeText(payload.text + '\n' + payload.url).catch(() => {}); }
  });
  $('alertPrice').addEventListener('input', checkAlert);
  $('alertDir').addEventListener('change', checkAlert);
  updateFav();
}

function updateFav() {
  const isFav = localStorage.getItem('goldrate-favourite-city') === state.city;
  $('favBtn').textContent = isFav ? '★ Favourite' : '☆ Favourite';
  $('favBtn').setAttribute('aria-pressed', String(isFav));
}

async function load() {
  $('errorBox').hidden = true;
  $('rateMeta').textContent = 'Loading rates…';
  try {
    const [ratesRes, histRes] = await Promise.all([
      fetch('/api/rates?city=' + encodeURIComponent(state.city)),
      fetch('/api/history?city=' + encodeURIComponent(state.city)),
    ]);
    const rates = await ratesRes.json();
    if (!ratesRes.ok) throw new Error(rates.error || 'Rates unavailable');
    const hist = await histRes.json().catch(() => ({ history: [] }));
    state.data = rates;
    state.history = Array.isArray(hist.history) ? hist.history : [];
    history.replaceState(null, '', '/gold-rate-today-' + state.city);
    render();
  } catch (err) {
    $('rateMeta').textContent = '';
    $('errorBox').hidden = false;
    $('errorBox').textContent = 'Could not load rates right now (' + err.message + '). ' +
      'If you are running this locally, use `vercel dev` so the /api routes work.';
  }
}

function changeHtml(rate) {
  if (!rate || rate.change == null) return { text: 'Day change unavailable', cls: '' };
  const pct = rate.previous ? (rate.change / rate.previous) * 100 : 0;
  const arrow = rate.change > 0 ? '▲' : rate.change < 0 ? '▼' : '■';
  return {
    text: `${arrow} ${inr(Math.abs(rate.change), rate.change % 1 ? 2 : 0)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%) vs yesterday ${inr(rate.previous, rate.previous % 1 ? 2 : 0)}`,
    cls: rate.change > 0 ? 'up' : rate.change < 0 ? 'down' : '',
  };
}

function render() {
  const d = state.data;
  if (!d) return;
  document.title = `Gold Rate Today in ${d.city} – 24K, 22K, 18K Gold, Silver & Platinum Prices | GoldRate`;
  $('pageTitle').textContent = `Gold Rate Today in ${d.city}`;
  const fetched = new Date(d.fetchedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  $('rateMeta').textContent = `Rates for ${d.rateDate || 'the latest published day'} · fetched ${fetched} IST · ${d.city}`;
  document.querySelectorAll('[data-purity]').forEach((b) => b.classList.toggle('active', b.dataset.purity === state.purity));

  const g = d.gold[state.purity];
  $('goldPrice').textContent = g ? inr(g.perGram) : '—';
  $('goldSub').textContent = `${state.purity} gold, per gram`;
  const gc = changeHtml(g);
  $('goldChange').textContent = gc.text; $('goldChange').className = 'change ' + gc.cls;
  $('goldMini').innerHTML = ['24K','22K','18K'].map((k) =>
    `<li><span>${k} /g</span><strong>${d.gold[k] ? inr(d.gold[k].perGram) : '—'}</strong></li>`).join('')
    + `<li><span>${state.purity} /10g</span><strong>${g ? inr(g.perGram * 10) : '—'}</strong></li>`;

  const s = d.silver;
  $('silverPrice').textContent = s ? inr(s.perGram, 2) : '—';
  const sc = changeHtml(s);
  $('silverChange').textContent = s ? sc.text : 'Silver rate unavailable';
  $('silverChange').className = 'change ' + sc.cls;
  $('silverMini').innerHTML = s
    ? `<li><span>Per kg</span><strong>${inr(s.perKg)}</strong></li><li><span>Per 10g</span><strong>${inr(s.perGram * 10, 2)}</strong></li>` : '';

  const p = d.platinum;
  $('platinumPrice').textContent = p ? inr(p.perGram) : '—';
  const pc = changeHtml(p);
  $('platinumChange').textContent = p ? pc.text : 'Platinum rate unavailable';
  $('platinumChange').className = 'change ' + pc.cls;
  $('platinumMini').innerHTML = p ? `<li><span>Per 10g</span><strong>${inr(p.perGram * 10)}</strong></li>` : '';

  $('sourceLinks').innerHTML =
    `<a href="${d.sources.gold}" rel="noopener">gold</a>, <a href="${d.sources.silver}" rel="noopener">silver</a>, ` +
    `<a href="${d.sources.platinum}" rel="noopener">platinum</a> (published city pages).`;
  updateFav();
  renderHistory();
  renderChart();
  renderCalc();
  checkAlert();
  if (state.metal !== 'gold') {
    document.getElementById('rates').scrollIntoView({ behavior: 'smooth' });
  }
}

function renderHistory() {
  const rows = state.history;
  $('historyTable').querySelector('tbody').innerHTML = rows.map((r) =>
    `<tr><td>${r.date}</td><td>${inr(r.gold24k)}</td><td>${r.gold24kChange > 0 ? '+' : ''}${r.gold24kChange}</td>` +
    `<td>${inr(r.gold22k)}</td><td>${r.gold22kChange > 0 ? '+' : ''}${r.gold22kChange}</td></tr>`).join('');
  $('historyNote').textContent = rows.length
    ? `Published daily history for ${state.data.city} (${rows.length} days). Dates outside this list are unavailable and are not estimated.`
    : 'Historical rates are unavailable for this city right now.';
  for (const id of ['compareA', 'compareB']) {
    $(id).innerHTML = rows.map((r, i) => `<option value="${i}">${r.date}</option>`).join('');
  }
  if (rows.length > 1) { $('compareA').value = '0'; $('compareB').value = String(rows.length - 1); }
  renderCompare();
}

function renderCompare() {
  const a = state.history[+$('compareA').value], b = state.history[+$('compareB').value];
  if (!a || !b) { $('compareResult').textContent = ''; return; }
  const diff = a.gold22k - b.gold22k;
  const pct = b.gold22k ? (diff / b.gold22k) * 100 : 0;
  $('compareResult').textContent =
    `22K gold: ${inr(a.gold22k)}/g on ${a.date} vs ${inr(b.gold22k)}/g on ${b.date} — ` +
    `${diff >= 0 ? 'up' : 'down'} ${inr(Math.abs(diff))} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%).`;
}

function renderChart() {
  const box = $('chartBox');
  const series = [...state.history].reverse().slice(-state.range)
    .map((r) => ({ date: r.date, value: r[state.chartMetal] })).filter((p) => p.value != null);
  if (series.length < 2) {
    box.innerHTML = '<p class="note">Chart data unavailable for this selection.</p>';
    $('chartStats').textContent = '';
    return;
  }
  const W = 720, H = 260, pad = 44;
  const vals = series.map((p) => p.value);
  const min = Math.min(...vals), max = Math.max(...vals), span = (max - min) || 1;
  const x = (i) => pad + (i * (W - pad * 2)) / (series.length - 1);
  const y = (v) => H - pad - ((v - min) / span) * (H - pad * 2);
  const points = series.map((p, i) => `${x(i)},${y(p.value)}`).join(' ');
  const dots = series.map((p, i) =>
    `<circle cx="${x(i)}" cy="${y(p.value)}" r="4" fill="#b8860b"><title>${p.date}: ${inr(p.value)}/g</title></circle>`).join('');
  const labels = series.map((p, i) => i % Math.ceil(series.length / 5) === 0 || i === series.length - 1
    ? `<text x="${x(i)}" y="${H - 12}" text-anchor="middle" font-size="11" fill="currentColor">${p.date.replace(', 2026', '').replace(', 2025', '')}</text>` : '').join('');
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gold price trend chart">
    <polyline points="${points}" fill="none" stroke="#b8860b" stroke-width="2.5"/>${dots}${labels}
    <text x="${pad}" y="20" font-size="12" fill="currentColor">High ${inr(max)}</text>
    <text x="${pad}" y="${H - pad + 18}" font-size="12" fill="currentColor">Low ${inr(min)}</text></svg>`;
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  const changePct = ((vals[vals.length - 1] - vals[0]) / vals[0]) * 100;
  $('chartStats').textContent =
    `Last ${series.length} published days · high ${inr(max)}/g · low ${inr(min)}/g · average ${inr(Math.round(avg))}/g · ` +
    `change ${changePct >= 0 ? '+' : ''}${changePct.toFixed(2)}%` +
    (state.range === 30 && series.length < 30 ? ` (only ${series.length} days are published by the source; the rest is unavailable)` : '');
}

function calcRatePerGram() {
  const d = state.data;
  if (!d) return null;
  switch ($('calcMetal').value) {
    case 'gold24k': return d.gold['24K'] && d.gold['24K'].perGram;
    case 'gold18k': return d.gold['18K'] && d.gold['18K'].perGram;
    case 'silver': return d.silver && d.silver.perGram;
    case 'platinum': return d.platinum && d.platinum.perGram;
    default: return d.gold['22K'] && d.gold['22K'].perGram;
  }
}

function calculate({ rate, weight, makingOn, makingValue, makingType, gstOn, gstPct }) {
  const base = rate * weight;
  const making = !makingOn ? 0 : makingType === 'fixed' ? makingValue : base * (makingValue / 100);
  const gst = !gstOn ? 0 : (base + making) * (gstPct / 100);
  return { base, making, gst, total: base + making + gst };
}

function renderCalc() {
  const rate = calcRatePerGram();
  if (rate == null) return;
  const r = calculate({
    rate,
    weight: Math.max(0, +$('calcWeight').value || 0),
    makingOn: $('makingOn').checked,
    makingValue: Math.max(0, +$('makingValue').value || 0),
    makingType: $('makingType').value,
    gstOn: $('gstOn').checked,
    gstPct: Math.max(0, +$('gstValue').value || 0),
  });
  $('calcBase').textContent = inr(Math.round(r.base));
  $('calcMaking').textContent = inr(Math.round(r.making));
  $('calcGst').textContent = inr(Math.round(r.gst));
  $('calcTotal').textContent = inr(Math.round(r.total));
}

function ratesText() {
  const d = state.data;
  if (!d) return 'GoldRate – Precious Metals Tracker';
  return `Gold rate in ${d.city} (${d.rateDate}): 24K ${inr(d.gold['24K']?.perGram)}/g, ` +
    `22K ${inr(d.gold['22K']?.perGram)}/g, 18K ${inr(d.gold['18K']?.perGram)}/g` +
    (d.silver ? `, silver ${inr(d.silver.perGram, 2)}/g` : '') +
    (d.platinum ? `, platinum ${inr(d.platinum.perGram)}/g` : '') + '. Indicative, excl. GST & making.';
}

function checkAlert() {
  const target = +$('alertPrice').value;
  const current = state.data && state.data.gold['22K'] && state.data.gold['22K'].perGram;
  if (!target || !current) { $('alertMsg').textContent = ''; return; }
  const hit = $('alertDir').value === 'below' ? current <= target : current >= target;
  $('alertMsg').textContent = hit
    ? `🔔 22K gold is ${inr(current)}/g — your alert level is met.`
    : `22K gold is ${inr(current)}/g — alert not met yet.`;
}

function downloadCsv() {
  const lines = ['date,gold_24k_per_gram_inr,gold_24k_change,gold_22k_per_gram_inr,gold_22k_change'];
  for (const r of state.history) lines.push(`"${r.date}",${r.gold24k},${r.gold24kChange},${r.gold22k},${r.gold22kChange}`);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
  a.download = `goldrate-${state.city}-history.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

initControls();
load();
