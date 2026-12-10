import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Node's own experimental native Web Storage API (on by default in recent Node
// versions) collides with jsdom's localStorage implementation inside the test
// workers, leaving window.localStorage undefined. Set before defineConfig so it's
// inherited by every worker vitest spawns, regardless of how `npm test` itself is
// invoked (avoids relying on shell-specific env-var-prefix syntax in scripts).
process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ''} --no-experimental-webstorage`;

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // The app reads NEXT_PUBLIC_* from process.env (Next inlines them at build
    // time); tests get the same values from .env.
    env: loadEnv('test', process.cwd(), 'NEXT_PUBLIC_'),
    // jsdom only exposes window.localStorage for a real http(s) origin — without
    // this it's left undefined, which breaks redux/store.js's module-load-time read.
    environmentOptions: {
      jsdom: {
        url: 'http://localhost/',
      },
    },
    globals: true,
    setupFiles: ['./src/setupTests.js'],
    include: ['src/**/*.test.{js,jsx}', 'lib/**/*.test.{js,jsx}'],
    exclude: ['**/node_modules/**', '**/.next/**'],
  },
});
