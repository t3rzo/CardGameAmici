import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';
import { fileURLToPath } from 'node:url';
import { checkWeb } from './tools/godot/package_core.mjs';

/** Verify the renderer even when Next is invoked without npm lifecycle scripts. */
export default async function nextConfig(phase) {
  if (phase === PHASE_PRODUCTION_BUILD) {
    await checkWeb(fileURLToPath(new URL('./public/battle-2d/',import.meta.url)), {
      cdnUrl: process.env.NEXT_PUBLIC_BATTLE_2D_CDN_URL,
    });
  }
  return {
    reactStrictMode: true,
    outputFileTracingRoot: fileURLToPath(new URL('.', import.meta.url)),
    images: {
      minimumCacheTTL: 2678400,
      formats: ['image/webp'],
      deviceSizes: [640, 1080],
      imageSizes: [64, 256],
    },
  };
}
