import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkWeb } from './tools/godot/package_core.mjs';

/** Verify the renderer even when Next is invoked without npm lifecycle scripts. */
export default async function nextConfig(phase) {
  if (phase === PHASE_PRODUCTION_BUILD) {
    await checkWeb(fileURLToPath(new URL('./public/battle-2d/',import.meta.url)));
  }
  return {
    reactStrictMode: true,
    outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),
    async headers() {
      return [
        {
          source: '/:path*',
          headers: [
            { key: 'X-Content-Type-Options', value: 'nosniff' },
            { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
            { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          ],
        },
      ];
    },
  };
}
