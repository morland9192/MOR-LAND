import { defineConfig } from 'vite';

// NOTE: dependency pre-bundling is disabled because the esbuild binary
// cannot run in some sandboxed/CI environments (it exits with SIGBUS).
// Vite still resolves and rewrites bare imports at request time, so the
// app works normally — it is only slightly slower on first load.
export default defineConfig({
  optimizeDeps: {
    noDiscovery: true,
    include: []
  },
  server: {
    host: '127.0.0.1',
    port: 5173
  },
  build: {
    target: 'es2020',
    minify: false
  }
});
