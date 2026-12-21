import { configDefaults, defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { SITE_SETTINGS } from './scripts/site-module.mjs';

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    // Agents run several projects' suites at once on one shared machine, and without a cap a run
    // starts a worker for all but one core. Four matches the other repos and a CI runner.
    maxWorkers: 4,
    // The settings the build is given (next.config.ts): the tests check the site as it is deployed. Those of a
    // site without them set them back (src/lib/siteSettings.test.ts).
    env: SITE_SETTINGS,
    environmentOptions: {
      jsdom: { url: 'http://localhost/' },
    },
    setupFiles: ['./src/test/setup.ts'],
    // The agents' worktrees under .claude/worktrees are other checkouts of this repo, with their own tests.
    exclude: [...configDefaults.exclude, '.claude/**'],
    clearMocks: true,
    restoreMocks: true,
  },
});
