import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { editions, primary, defaultCity, sitemap, versionAssets } from './scripts/routes.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const app = express();
app.disable('x-powered-by');
app.set('strict routing', true);
app.set('trust proxy', true);

const editionMap = new Map(editions.map((ed) => [`${ed.id}/${ed.year}`, ed]));
const primaryMap = new Map(primary.map((ed) => [ed.id, ed]));

function sendHtml(res, filename, opts = {}) {
  const filePath = path.join(__dirname, filename);
  const raw = fs.readFileSync(filePath, 'utf8');
  const html = versionAssets(raw);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  if (opts.noindex) {
    res.setHeader('X-Robots-Tag', 'noindex');
  }
  res.status(200).send(html);
}

// Serve static assets from /assets and /public/assets
app.use(
  '/assets',
  express.static(path.join(__dirname, 'public', 'assets'), {
    fallthrough: true,
    setHeaders(res, filePath) {
      if (filePath.endsWith('.js') || filePath.endsWith('.css')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

app.use(
  '/assets',
  express.static(path.join(__dirname, 'assets'), {
    fallthrough: false,
    setHeaders(res, filePath) {
      if (filePath.endsWith('.js') || filePath.endsWith('.css')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

// Sitemap XML
app.get('/sitemap.xml', (req, res) => {
  const protocol = req.protocol || 'http';
  const host = req.get('host') || `localhost:${PORT}`;
  const base = new URL('/', `${protocol}://${host}`);
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.status(200).send(sitemap(base));
});

// Reject percent-encoded edition paths before Express decodes them
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const rawPath = req.originalUrl.split('?')[0];
  if (rawPath.includes('%')) {
    return res.status(404).type('text/plain').send('Not Found');
  }
  next();
});

// Root & top-level pages
app.get('/', (_req, res) => sendHtml(res, 'index.html'));
app.get('/index.html', (_req, res) => sendHtml(res, 'index.html'));
app.get(['/cart', '/cart/', '/cart.html'], (_req, res) => sendHtml(res, 'cart.html'));
app.get(['/register', '/register/', '/register.html'], (_req, res) => {
  const ed = primaryMap.get(defaultCity);
  sendHtml(res, 'register.html', { noindex: ed ? !ed.primary : false });
});

// City & edition routes matching scripts/routes.mjs
app.get('/:city', (req, res) => {
  const cityId = req.params.city;
  const ed = primaryMap.get(cityId);
  if (!ed) return res.status(404).type('text/plain').send('Not Found');

  if (Object.prototype.hasOwnProperty.call(req.query, 'season')) {
    const season = String(req.query.season || '');
    if (/^\d{4}$/.test(season) && editionMap.has(`${cityId}/${season}`)) {
      return res.redirect(302, `/${cityId}/${season}/`);
    }
    return res.status(404).type('text/plain').send('Not Found');
  }

  return res.redirect(302, `/${cityId}/${ed.year}/`);
});

app.get('/:city/', (req, res) => {
  const cityId = req.params.city;
  const ed = primaryMap.get(cityId);
  if (!ed) return res.status(404).type('text/plain').send('Not Found');

  if (Object.prototype.hasOwnProperty.call(req.query, 'season')) {
    const season = String(req.query.season || '');
    if (/^\d{4}$/.test(season) && editionMap.has(`${cityId}/${season}`)) {
      return res.redirect(302, `/${cityId}/${season}/`);
    }
    return res.status(404).type('text/plain').send('Not Found');
  }

  return res.redirect(302, `/${cityId}/${ed.year}/`);
});

app.get(['/:city/register', '/:city/register/'], (req, res) => {
  const cityId = req.params.city;
  const ed = primaryMap.get(cityId);
  if (!ed) return res.status(404).type('text/plain').send('Not Found');

  if (Object.prototype.hasOwnProperty.call(req.query, 'season')) {
    const season = String(req.query.season || '');
    if (/^\d{4}$/.test(season) && editionMap.has(`${cityId}/${season}`)) {
      return res.redirect(302, `/${cityId}/${season}/register/`);
    }
    return res.status(404).type('text/plain').send('Not Found');
  }

  return res.redirect(302, `/${cityId}/${ed.year}/register/`);
});

app.get('/:city/:year', (req, res) => {
  const key = `${req.params.city}/${req.params.year}`;
  if (!editionMap.has(key)) return res.status(404).type('text/plain').send('Not Found');
  return res.redirect(301, `/${key}/`);
});

app.get('/:city/:year/', (req, res) => {
  const ed = editionMap.get(`${req.params.city}/${req.params.year}`);
  if (!ed) return res.status(404).type('text/plain').send('Not Found');
  return sendHtml(res, 'index.html', { noindex: !ed.primary });
});

app.get('/:city/:year/register', (req, res) => {
  const key = `${req.params.city}/${req.params.year}`;
  if (!editionMap.has(key)) return res.status(404).type('text/plain').send('Not Found');
  return res.redirect(301, `/${key}/register/`);
});

app.get('/:city/:year/register/', (req, res) => {
  const ed = editionMap.get(`${req.params.city}/${req.params.year}`);
  if (!ed) return res.status(404).type('text/plain').send('Not Found');
  return sendHtml(res, 'register.html', { noindex: !ed.primary });
});

app.use((_req, res) => {
  res.status(404).type('text/plain').send('Not Found');
});

app.listen(PORT, HOST, () => {
  console.log(`VnExpress Marathon server running at http://${HOST}:${PORT}`);
});
