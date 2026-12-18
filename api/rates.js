// GET /api/rates?city=hyderabad
const { CITY_MAP, getCityRates, sendJson } = require('./_lib');

module.exports = async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const slug = (url.searchParams.get('city') || 'hyderabad').toLowerCase();
  if (!CITY_MAP.has(slug)) {
    return sendJson(res, 400, { error: 'Unknown city', city: slug, supported: [...CITY_MAP.keys()] });
  }
  try {
    const data = await getCityRates(slug);
    const { history, ...rates } = data;
    return sendJson(res, 200, rates);
  } catch (err) {
    return sendJson(res, 502, {
      error: 'Rates are temporarily unavailable for this city. Please try again shortly.',
      city: slug,
      detail: String(err && err.message ? err.message : err),
    });
  }
};
