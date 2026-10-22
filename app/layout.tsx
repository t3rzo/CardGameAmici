import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import GameProvider from '@/components/GameProvider';
import Shell from '@/components/Shell';
import './styles/main.css';
import './styles/gacha.css';
import './styles/game.css';

export const metadata: Metadata = { title: 'Card RPG - Ultra Collector' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Share+Tech+Mono&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="gallery-theme body-forest">
        <GameProvider>
          <Shell>{children}</Shell>
        </GameProvider>
      </body>
    </html>
  );
}
