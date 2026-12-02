import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Analytics } from '@vercel/analytics/next';
import GameProvider from '@/components/GameProvider';
import PresentationGate from '@/components/redesign/PresentationGate';
import './styles/main.css';
import './styles/gacha.css';
import './styles/game.css';
import './styles/section-interiors.css';

export const metadata: Metadata = {
  title: 'Card RPG - Ultra Collector',
  description: 'Colleziona le carte degli Amici, evoca nuovi personaggi e combatti nell’arena 2D a turni.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Share+Tech+Mono&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Unbounded:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="gallery-theme rs-premium-body">
        <GameProvider>
          <PresentationGate>{children}</PresentationGate>
        </GameProvider>
        <Analytics />
      </body>
    </html>
  );
}
