// GET /api/history?city=hyderabad
// Returns the published last-10-days gold table for the city, exactly as
// sourced. Dates outside that table are unavailable and are never invented.
const { CITY_MAP, getCityRates, sendJson } = require('./_lib');

module.exports = async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const slug = (url.searchParams.get('city') || 'hyderabad').toLowerCase();
  if (!CITY_MAP.has(slug)) {
    return sendJson(res, 400, { error: 'Unknown city', city: slug, supported: [...CITY_MAP.keys()] });
  }
  try {
    const data = await getCityRates(slug);
    return sendJson(res, 200, {
      city: data.city,
      slug,
      rateDate: data.rateDate,
      fetchedAt: data.fetchedAt,
      available: data.history.length > 0,
      history: data.history,
      source: data.sources.gold,
      note: data.history.length
        ? 'Published daily gold rates (per gram) for the dates listed. Other dates are unavailable.'
        : 'Historical rates are unavailable for this city from the source right now.',
    });
  } catch (err) {
    return sendJson(res, 502, {
      error: 'Historical rates are temporarily unavailable for this city.',
      city: slug,
      available: false,
      history: [],
      detail: String(err && err.message ? err.message : err),
    });
  }
};
