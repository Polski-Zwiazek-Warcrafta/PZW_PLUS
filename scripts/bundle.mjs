// Collects everything the server needs in dist/: one file with the API and the built page.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/server/build', { recursive: true });

// The API reads .env two folders above its own file, so here it is dist/.env.
await build({
  entryPoints: ['backend/src/server.ts'],
  outfile: 'dist/server/build/server.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  legalComments: 'none',
  // Packages written in CommonJS still load the modules of Node.js with require.
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
  },
  // Optional parts of MongoDB and WebSocket, not installed in this project.
  external: [
    '@aws-sdk/credential-providers',
    '@mongodb-js/zstd',
    'aws4',
    'bufferutil',
    'gcp-metadata',
    'kerberos',
    'mongodb-client-encryption',
    'snappy',
    'socks',
    'utf-8-validate',
  ],
});

cpSync('frontend/dist', 'dist/site', { recursive: true });

// Passenger loads app.js with require, so it only starts the real module.
writeFileSync(
  'dist/app.js',
  `process.env.NODE_ENV = 'production';
process.env.SITE_DIR = require('node:path').join(__dirname, 'site');
import('./server/build/server.mjs').catch((error) => {
  console.error(error.message);
  process.exit(1);
});
`,
);
writeFileSync('dist/package.json', '{ "name": "pzw", "private": true }\n');
