import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import fs from 'fs';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { GA4_PROPERTY_ID, fetchGa4AnalyticsReport } = require('./functions/ga4ReportService.js');
import { fileURLToPath } from 'url';
import { BetaAnalyticsDataClient } from '@google-analytics/data';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function ga4DevPlugin() {
  return {
    name: 'ga4-dev-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/getGA4Analytics')) {
          return next();
        }

        try {
          const urlObj = new URL(req.url, 'http://localhost');
          const dateRangeParam = (urlObj.searchParams.get('dateRange') || '7days').toLowerCase();

          const keyPath = path.resolve(__dirname, 'functions/service-account.json');
          if (!fs.existsSync(keyPath) && !process.env.GA_SERVICE_ACCOUNT_KEY) {
            res.setHeader('Content-Type', 'application/json');
            return res.end(
              JSON.stringify({
                configured: false,
                propertyId: '543069695',
                measurementId: 'G-7LPCET02EM',
                message: 'Service account credentials not found.',
              })
            );
          }

          const credentials = fs.existsSync(keyPath)
            ? JSON.parse(fs.readFileSync(keyPath, 'utf-8'))
            : JSON.parse(process.env.GA_SERVICE_ACCOUNT_KEY);

          const client = new BetaAnalyticsDataClient({ credentials });
          const payload = await fetchGa4AnalyticsReport({
            client,
            propertyId: GA4_PROPERTY_ID,
            dateRangeParam,
          });

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(payload));
        } catch (err) {
          console.error('Vite GA4 dev middleware error:', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err.message }));
        }
      });
    },
  };
}

function fantasticJobsDevPlugin() {
  return {
    name: 'fantastic-jobs-dev-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/fantastic-jobs')) {
          return next();
        }

        try {
          const urlObj = new URL(req.url, 'http://localhost');
          const targetUrl =
            urlObj.searchParams.get('url') ||
            'https://data.fantastic.jobs/v1/active-ats?time_frame=7d&limit=100&description_format=text&title=%22Developer%22&location=India';

          const envFilePath = path.resolve(__dirname, '.env');
          let apiKey = process.env.VITE_FANTASTIC_JOBS_API_KEY || '';
          if (!apiKey && fs.existsSync(envFilePath)) {
            const envContent = fs.readFileSync(envFilePath, 'utf-8');
            const match = envContent.match(/VITE_FANTASTIC_JOBS_API_KEY=(.*)/);
            if (match) apiKey = match[1].trim();
          }

          const response = await fetch(targetUrl, {
            headers: {
              ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
            },
          });

          const data = await response.json();
          const creditsUsed = response.headers.get('x-api-jobs-this-request') || '1';

          res.setHeader('Content-Type', 'application/json');
          res.setHeader('x-api-jobs-this-request', creditsUsed);
          res.end(JSON.stringify(data));
        } catch (err) {
          console.error('Fantastic Jobs dev proxy error:', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err.message }));
        }
      });
    },
  };
}

function jobfoundDevPlugin() {
  return {
    name: 'jobfound-dev-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/jobfound')) {
          return next();
        }
        try {
          const authHeader = req.headers.authorization || '';
          if (!authHeader.startsWith('Bearer ')) {
            res.statusCode = 401;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Unauthorized: Missing Authorization header.' }));
            return;
          }

          let body = {};
          if (req.method === 'POST') {
            body = await new Promise((resolve) => {
              let raw = '';
              req.on('data', (c) => { raw += c; });
              req.on('end', () => {
                try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); }
              });
            });
          }

          const {
            testJobfoundConnection,
            fetchJobfoundPage,
            normalizeJobfoundRecord,
            validateJobfoundCandidate,
          } = require('./functions/jobfoundFetcher.js');

          const urlObj = new URL(req.url, 'http://localhost');
          const action = String(body.action || urlObj.searchParams.get('action') || 'testConnection');

          if (action === 'testConnection') {
            const result = await testJobfoundConnection();
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(result));
            return;
          }

          if (action === 'fetchPreview') {
            const cfg = body.config || {};
            const payload = await fetchJobfoundPage({
              page: cfg.page || 1,
              limit: Math.min(100, Number(cfg.pageLimit) || 50),
              countryFilter: cfg.countryFilter || '',
              domainFilter: cfg.domainFilter || 'Software Engineer',
            });
            const normalized = [];
            const rejected = [];
            const nowIso = new Date().toISOString();
            const nowMs = Date.now();
            for (const item of payload.jobs || []) {
              const norm = normalizeJobfoundRecord(item, nowIso);
              const val = validateJobfoundCandidate(norm, nowMs);
              if (!val.valid) {
                rejected.push({ title: norm?.title || '(missing)', company: norm?.company || '(missing)', reason: val.reason });
              } else {
                normalized.push({ ...norm, uncertain: val.uncertain });
              }
            }
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              ok: true,
              totalFetched: (payload.jobs || []).length,
              validCandidates: normalized,
              rejectedSamples: rejected,
            }));
            return;
          }

          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: `Unsupported dev action: ${action}` }));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err.message || 'Jobfound dev error' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), ga4DevPlugin(), fantasticJobsDevPlugin(), jobfoundDevPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/firebase")) {
            return "vendor-firebase";
          }
          if (id.includes("node_modules/pdfjs-dist")) {
            return "vendor-pdfjs";
          }
          if (id.includes("node_modules/lucide-react")) {
            return "vendor-icons";
          }
        },
      },
    },
  },
});
