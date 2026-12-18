// Shared helpers for GoldRate serverless API routes.
// Rates are read from the public city pages published by the source site and
// always returned with their rate date and source URL. Nothing is fabricated:
// any field that cannot be parsed is returned as null.

const CITIES = [
  ['hyderabad', 'Hyderabad'], ['vijayawada', 'Vijayawada'], ['visakhapatnam', 'Visakhapatnam'],
  ['bangalore', 'Bengaluru'], ['chennai', 'Chennai'], ['mumbai', 'Mumbai'], ['delhi', 'Delhi'],
  ['kolkata', 'Kolkata'], ['pune', 'Pune'], ['ahmedabad', 'Ahmedabad'], ['jaipur', 'Jaipur'],
  ['kochi', 'Kochi'], ['coimbatore', 'Coimbatore'], ['madurai', 'Madurai'], ['lucknow', 'Lucknow'],
  ['patna', 'Patna'], ['indore', 'Indore'], ['surat', 'Surat'], ['nagpur', 'Nagpur'],
  ['bhopal', 'Bhopal'], ['chandigarh', 'Chandigarh'], ['gurgaon', 'Gurugram'], ['noida', 'Noida'],
  ['bhubaneswar', 'Bhubaneswar'], ['guwahati', 'Guwahati'], ['thiruvananthapuram', 'Thiruvananthapuram'],
  ['mysore', 'Mysuru'], ['mangalore', 'Mangaluru'], ['varanasi', 'Varanasi'], ['kanpur', 'Kanpur'],
  ['agra', 'Agra'], ['vadodara', 'Vadodara'], ['rajkot', 'Rajkot'], ['ludhiana', 'Ludhiana'],
  ['amritsar', 'Amritsar'], ['ranchi', 'Ranchi'],
];
const CITY_MAP = new Map(CITIES);

function num(s) {
  if (s == null) return null;
  const n = parseFloat(String(s).replace(/,/g, '').replace(/\s+/g, ''));
  return Number.isFinite(n) ? n : null;
}

function stripHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, '\n')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#x20b9;|&#8377;|&rupee;/gi, '₹')
    .replace(/&percnt;/g, '%')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
}

// Find "LABEL ... ₹VALUE ... CHANGE" in stripped page text.
function findRate(text, labelRe) {
  const m = text.match(labelRe);
  if (!m) return null;
  return { value: num(m[1]), change: m[2] !== undefined ? num(m[2]) : null };
}

function parseGoldPage(html) {
  const text = stripHtml(html);
  const dateMatch = text.match(/on\s+(\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})/i);
  const gold = {};
  for (const k of ['24K', '22K', '18K']) {
    const r = findRate(text, new RegExp(k + '\\s*Gold\\s*/\\s*g\\s*₹\\s*([\\d,]+(?:\\.\\d+)?)\\s*([+-]\\s*[\\d,]+(?:\\.\\d+)?)?', 'i'));
    gold[k] = r && r.value != null
      ? { perGram: r.value, change: r.change, previous: r.change != null ? +(r.value - r.change).toFixed(2) : null }
      : null;
  }
  // History: last-10-days table rows "Dec 18, 2026 ₹12,763 (-1) ₹11,699 (-1)"
  const history = [];
  const rowRe = /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},\s+\d{4})\s*\n?₹\s*([\d,]+)\s*\(([+-]?[\d,]+)\)\s*\n?₹\s*([\d,]+)\s*\(([+-]?[\d,]+)\)/g;
  let m;
  while ((m = rowRe.exec(text)) !== null) {
    history.push({
      date: m[1],
      gold24k: num(m[2]), gold24kChange: num(m[3]),
      gold22k: num(m[4]), gold22kChange: num(m[5]),
    });
  }
  return { rateDate: dateMatch ? dateMatch[1] : null, gold, history };
}

function parseSilverPage(html) {
  const text = stripHtml(html);
  const perGram = findRate(text, /Silver\s*\/\s*g\s*₹\s*([\d,]+(?:\.\d+)?)\s*([+-]\s*[\d,]+(?:\.\d+)?)?/i);
  const perKg = findRate(text, /Silver\s*\/\s*kg\s*₹\s*([\d,]+(?:\.\d+)?)\s*([+-]\s*[\d,]+(?:\.\d+)?)?/i);
  if (!perGram || perGram.value == null) return null;
  return {
    perGram: perGram.value,
    perKg: perKg && perKg.value != null ? perKg.value : +(perGram.value * 1000).toFixed(2),
    change: perGram.change,
    previous: perGram.change != null ? +(perGram.value - perGram.change).toFixed(2) : null,
  };
}

function parsePlatinumPage(html) {
  const text = stripHtml(html);
  const r = findRate(text, /Platinum\s*\/\s*g\s*₹\s*([\d,]+(?:\.\d+)?)\s*([+-]\s*[\d,]+(?:\.\d+)?)?/i)
    || findRate(text, /1\s*gram[^\n]*\n?₹\s*([\d,]+(?:\.\d+)?)/i);
  if (!r || r.value == null) return null;
  return {
    perGram: r.value,
    change: r.change,
    previous: r.change != null ? +(r.value - r.change).toFixed(2) : null,
  };
}

async function fetchPage(url) {
  const res = await fetch(url, {
    headers: {
      'user-agent': 'Mozilla/5.0 (compatible; GoldRateTracker/1.0; rates reader with source attribution)',
      accept: 'text/html',
      'accept-language': 'en-IN,en;q=0.9',
    },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error('Source returned HTTP ' + res.status + ' for ' + url);
  return res.text();
}

async function getCityRates(slug) {
  const name = CITY_MAP.get(slug);
  if (!name) return null;
  const goldUrl = `https://www.goodreturns.in/gold-rates/${slug}.html`;
  const silverUrl = `https://www.goodreturns.in/silver-rates/${slug}.html`;
  const platinumUrl = `https://www.goodreturns.in/platinum-rate-in-${slug}.html`;
  const [goldHtml, silverHtml, platinumHtml] = await Promise.all([
    fetchPage(goldUrl),
    fetchPage(silverUrl).catch(() => null),
    fetchPage(platinumUrl).catch(() => null),
  ]);
  const parsed = parseGoldPage(goldHtml);
  if (!parsed.gold['24K'] && !parsed.gold['22K']) {
    throw new Error('Could not parse gold rates for ' + name);
  }
  return {
    city: name,
    slug,
    rateDate: parsed.rateDate,
    fetchedAt: new Date().toISOString(),
    gold: parsed.gold,
    silver: silverHtml ? parseSilverPage(silverHtml) : null,
    platinum: platinumHtml ? parsePlatinumPage(platinumHtml) : null,
    history: parsed.history,
    sources: { gold: goldUrl, silver: silverUrl, platinum: platinumUrl },
    note: 'Indicative published rates, excluding GST, TCS and making charges. Confirm with your local jeweller.',
  };
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  // Cache at the edge for 30 minutes, serve stale while revalidating for a day.
  res.setHeader('cache-control', 'public, s-maxage=1800, stale-while-revalidate=86400');
  res.end(JSON.stringify(body));
}

module.exports = { CITIES, CITY_MAP, getCityRates, parseGoldPage, parseSilverPage, parsePlatinumPage, sendJson };
