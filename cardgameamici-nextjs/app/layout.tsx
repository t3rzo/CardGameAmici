import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import './styles/main.css';

export const metadata: Metadata = {
  title: 'Card RPG - Ultra Collector',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

// Scheletro del passo 0.1a: stesse schede di index.php (?mode=gallery|gacha|game|collection).
// Il resto della shell (tema, pannello collezione, task giornalieri) arriva con il passo 0.1h.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Share+Tech+Mono&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <nav className="tab-nav">
          <Link className="tab" href="/">🏠 Galleria</Link>
          <Link className="tab" href="/gacha">🎰 Gacha</Link>
          <Link className="tab" href="/battle">⚔️ Combatti</Link>
          <Link className="tab" href="/collection">🎒 Collezione</Link>
        </nav>
        <div id="modeContent" style={{ paddingTop: 90, width: '100%', display: 'flex', justifyContent: 'center' }}>
          {children}
        </div>
      </body>
    </html>
  );
}
