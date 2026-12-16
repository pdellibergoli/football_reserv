import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function localVercelApiPlugin() {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), '');
      for (const [key, val] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = val;
        }
      }

      if (!process.env.GOOGLE_SPREADSHEET_ID || !process.env.GOOGLE_PRIVATE_KEY) {
        console.warn(
          '\n[local-api] ⚠️ Variabili Google Sheets mancanti nel .env/.env.local locale ' +
            '(GOOGLE_SPREADSHEET_ID / GOOGLE_PRIVATE_KEY). Le chiamate /api/* non potranno leggere il DB finché non vengono configurate.\n'
        );
      }

      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) return next();

        const urlObj = new URL(req.url, 'http://localhost');
        const routeName = urlObj.pathname.replace(/^\/api\//, '').replace(/\/$/, '');

        if (!routeName || routeName.startsWith('_') || routeName.includes('..') || routeName.includes('/')) {
          return next();
        }

        const handlerPath = path.resolve(process.cwd(), 'api', `${routeName}.js`);
        if (!fs.existsSync(handlerPath)) return next();

        req.query = Object.fromEntries(urlObj.searchParams.entries());

        if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method || 'GET')) {
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          const rawBody = Buffer.concat(chunks).toString('utf8');
          if (rawBody) {
            try {
              req.body = JSON.parse(rawBody);
            } catch {
              req.body = rawBody;
            }
          } else {
            req.body = {};
          }
        }

        res.status = (code) => {
          res.statusCode = code;
          return res;
        };
        res.json = (data) => {
          if (!res.getHeader('Content-Type')) {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
          }
          res.end(JSON.stringify(data));
          return res;
        };

        try {
          const mod = await server.ssrLoadModule(`/api/${routeName}.js`);
          if (typeof mod.default === 'function') {
            await mod.default(req, res);
            if (!res.writableEnded) res.end();
            return;
          }
        } catch (err) {
          console.error(`[local-api] Errore su /api/${routeName}:`, err);
          if (!res.writableEnded) {
            res.status(500).json({ error: err.message || 'Errore interno API locale' });
          }
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localVercelApiPlugin()],
  server: {
    port: 5173,
  },
});