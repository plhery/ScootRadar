import type { NextConfig } from 'next';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';
import {
  API_CONTENT_SECURITY_POLICY,
  SERVICE_WORKER_CONTENT_SECURITY_POLICY,
} from './src/lib/contentSecurityPolicy';
import { siteSettings } from './src/lib/siteSettings';
import { wranglerVars } from './src/lib/wranglerVars';

initOpenNextCloudflareForDev();

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The page for an address that leads nowhere, src/app/global-not-found.tsx: with a root layout for the map
  // and another for the site, there is none for it to stand in.
  experimental: { globalNotFound: true },
  // Two packages the tile library imports and this map never uses, 16 KB on the line before the first scooters.
  turbopack: {
    resolveAlias: {
      '@protomaps/basemaps': './src/lib/unusedTileParts.ts',
      pmtiles: './src/lib/unusedTileParts.ts',
    },
    // The cities' zones in half the bytes (src/lib/zonePacking.ts).
    rules: { '**/data/city-zones/*.json': { loaders: ['./scripts/zone-file-loader.mjs'], as: '*.js' } },
  },
  // The deployment's settings, from the vars of wrangler.jsonc, which the Worker is given too: written into
  // the pages and their scripts where src/lib/site.ts reads them (README.md, "Run your own").
  env: siteSettings(wranglerVars()),
  // Workers Builds names the build after its commit, which every page carries (as "b" in its
  // data), so CI's Deploy job can tell when its commit is live (DEPLOY.md). Elsewhere Next
  // makes one up.
  generateBuildId: () => process.env.WORKERS_CI_COMMIT_SHA || null,
  // Workers Builds skips the type check: its 8 GB machine leaves Node a heap of about 2 GB, which
  // the check outgrew with the cities' zone files (2.5 GB), and from 7c5171cb to 86704af7 the
  // website was not deployed. CI's build checks the types of each commit its Deploy job moves
  // `production` to (DEPLOY.md). A commit pushed straight to `production` has had neither the
  // tests nor that check, so run `npx tsc --noEmit -p .` on it first.
  typescript: { ignoreBuildErrors: process.env.WORKERS_CI === '1' },
  async redirects() {
    // English is the landing page at the root; its code alone is not a second address for it.
    return [{ source: '/en', destination: '/', permanent: true }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(self), accelerometer=(self), gyroscope=(self), magnetometer=(self)',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
          // The commit whose build answered, for a deploy check that shouldn't read pages' data.
          ...(process.env.WORKERS_CI_COMMIT_SHA
            ? [{ key: 'X-ScootRadar-Build', value: process.env.WORKERS_CI_COMMIT_SHA }]
            : []),
        ],
      },
      {
        source: '/api/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: API_CONTENT_SECURITY_POLICY },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Security-Policy', value: SERVICE_WORKER_CONTENT_SECURITY_POLICY },
        ],
      },
    ];
  },
};

export default nextConfig;
