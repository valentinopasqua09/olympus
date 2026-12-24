import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { build, loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const BASE = '/olympus/';

function securityPolicy(backend: string): Plugin {
  const policy = [
    "default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self' data: blob:",
    `connect-src 'self'${backend ? ` ${new URL(backend).origin}` : ''}`,
    "manifest-src 'self'", "worker-src 'self'", "base-uri 'none'", "form-action 'none'",
  ].join('; ');
  return {
    name: 'olympus-csp', apply: 'build',
    transformIndexHtml: () => [{
      tag: 'meta', injectTo: 'head-prepend', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
    }],
  };
}

function serviceWorker(): Plugin {
  let out = 'dist';
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
    const path = join(dir, f);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
  return {
    name: 'olympus-sw', apply: 'build',
    configResolved: (c) => { out = c.build.outDir; },
    closeBundle: async () => {
      const files = walk(out).filter((f) => !f.endsWith('sw.js')).sort();
      const hash = createHash('sha256').update(readFileSync('src/sw.ts'));
      for (const f of files) hash.update(f).update(readFileSync(f));
      const urls = [BASE, ...files.map((f) => BASE + relative(out, f)).filter((f) => !f.endsWith('index.html'))];
      await build({
        configFile: false, logLevel: 'warn', publicDir: false,
        define: { __FILES__: JSON.stringify(urls), __VERSION__: JSON.stringify(hash.digest('hex').slice(0, 12)) },
        build: {
          outDir: out, emptyOutDir: false,
          lib: { entry: 'src/sw.ts', formats: ['iife'], name: 'sw', fileName: () => 'sw.js' },
        },
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const backend = loadEnv(mode, process.cwd(), 'VITE_').VITE_BACKEND_URL ?? '';
  return {
    base: BASE,
    plugins: [securityPolicy(backend), serviceWorker()],
    oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
    build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: { polyfill: false } },
    test: { testTimeout: 60_000, include: ['tests/unit/**/*.test.ts', 'tests/server/**/*.test.ts', 'tests/sim/**/*.test.ts'] },
  };
});
