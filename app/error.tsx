'use client';

import GameLoading from '@/components/redesign/GameLoading';

export default function Error({ reset }: { reset: () => void }) {
  return <GameLoading unavailable onRetry={reset} />;
}
