import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const DATA_ROUTE = '/data/';
const DATA_DIR = resolve(import.meta.dirname, '../data/processed');

const serveRepoData = (): Plugin => ({
  name: 'serve-repo-data',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use(DATA_ROUTE, (request, response) => {
      const relativePath = decodeURIComponent((request.url ?? '').split('?')[0] ?? '');
      const filePath = resolve(DATA_DIR, `.${relativePath}`);
      const isInside = filePath.startsWith(DATA_DIR + sep);
      if (!isInside || !existsSync(filePath) || !statSync(filePath).isFile()) {
        response.statusCode = 404;
        response.end();
        return;
      }
      response.setHeader('Content-Type', 'application/json');
      createReadStream(filePath).pipe(response);
    });
  },
});

export default defineConfig({
  plugins: [react(), serveRepoData()],
  worker: { format: 'es' },
});
