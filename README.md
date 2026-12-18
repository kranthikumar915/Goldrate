# GoldRate – Precious Metals Tracker

Daily gold (24K/22K/18K), silver and platinum rates for 36 Indian cities, with
published history, trend charts, a GST & making-charges calculator, market
insights and original explainer content. Vanilla HTML/CSS/JS frontend (no build
step, no CDN dependencies) plus two Vercel serverless API routes.

## How rates update

- `GET /api/rates?city=hyderabad` — server-side reads the source's public city
  pages (gold, silver, platinum), parses the published rates, and returns JSON
  with the rate date, source URLs and a fetched-at timestamp. Fields that
  cannot be parsed are `null`; nothing is invented.
- `GET /api/history?city=hyderabad` — returns the published last-10-days gold
  table for the city. Dates outside that table are unavailable by design.
- Responses are cached at the Vercel edge (`s-maxage=1800`,
  `stale-while-revalidate=86400`), so the source is read at most about twice an
  hour per city regardless of visitor count. The page always shows the rate
  date; it never labels stale data as live.
- Rates are indicative and exclude GST/TCS/making charges, as published.

## Deploy to Vercel (free `*.vercel.app` domain)

1. Push this folder to a GitHub repository.
2. In Vercel: **Add New → Project → Import** the repository.
3. Framework preset: **Other**. No build command, no output directory.
4. Deploy. You get a free `https://<project>.vercel.app` domain with HTTPS.
5. After deployment, replace `goldrate.vercel.app` with your real domain in:
   `index.html` (canonical + Open Graph), `robots.txt`, and `sitemap.xml`.
6. Optional custom domain later: Vercel project → **Settings → Domains**, then
   follow the DNS instructions at your registrar. HTTPS is automatic.

Local development: `npm run dev` (uses `vercel dev`, so `/api/*` works).
Syntax check: `npm run check`.

## Environment variables

None required. Optional placeholders for later:

- `GA_MEASUREMENT_ID` — Google Analytics 4 (add the gtag snippet to
  `index.html` when ready; keep IDs out of git if you prefer).
- Google Search Console / Bing Webmaster Tools: verify the domain in their
  consoles (DNS or HTML-tag method) and submit `/sitemap.xml`. This must be
  done in your own accounts; it cannot be automated from this repo.

Never commit API keys or credentials; use Vercel project environment variables.

## SEO

- Semantic HTML, one H1, per-city title updates, meta description, Open Graph
  and Twitter cards, Schema.org `WebSite`/`WebPage`/`BreadcrumbList` JSON-LD.
- Clean landing routes via `vercel.json` rewrites:
  `/gold-rate-today-<city>`, `/gold-rate-today-india`, `/silver-rate-today`,
  `/platinum-rate-today`, `/22k-gold-rate-today`, `/24k-gold-rate-today`,
  `/18k-gold-rate-today`.
- `robots.txt` + `sitemap.xml` (43 URLs). Internal links to every city page.
- Note: rates render client-side from the API, so search engines see the
  explainer content and metadata immediately; for fully crawlable per-city
  prices, add server-side rendering or a daily static-generation step later.
  No ranking is guaranteed.

## Known limitations

- History is the published last-10-days gold table (24K/22K). Silver, platinum
  and 18K history, and dates older than that, are shown as unavailable.
- Market Insights is a dated snapshot (18 Dec 2026) with sources and a
  disclaimer; update it deliberately, do not auto-generate predictions.
- The in-page price alert checks on page load/refresh only (no background
  notifications).
- If the source site changes its page structure or blocks reads, the API
  returns a clear 502 error and the UI shows an error state instead of stale
  or fabricated prices.
