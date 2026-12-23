import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Analytics } from '@vercel/analytics/next';
import GameProvider from '@/components/GameProvider';
import PresentationGate from '@/components/redesign/PresentationGate';
import './styles/main.css';
import './styles/gacha.css';
import './styles/game.css';
import './styles/rpg-adventure.css';
import './styles/app-shell.css';
import './styles/card-combat.css';
import './styles/battle-prep-v2.css';

export const metadata: Metadata = {
  title: 'CardGameAmici',
  applicationName: 'CardGameAmici',
  description: 'Avventura RPG 2D collezionabile in modalità orizzontale con arene animate e duelli 1v1.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'CardGameAmici',
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#120d08',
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
        {process.env.VERCEL === '1' && <Analytics />}
      </body>
    </html>
  );
}
