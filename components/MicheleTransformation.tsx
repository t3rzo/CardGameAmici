import SafeImg from './SafeImg';
import type { CSSProperties } from 'react';
import { SSJ3_IMAGE, TRANSFORMATION_MS } from '../lib/game/michele-passives';
import MicheleKiAura from './MicheleKiAura';

/** La durata è governata dal combattimento, mai da animationend o dall'audio. */
export default function MicheleTransformation() {
  return <div className="rs-ssj3-sequence" style={{ '--rs-ssj3-duration': `${TRANSFORMATION_MS}ms` } as CSSProperties} role="status" aria-live="polite" aria-label="Michele si trasforma in Super Saiyan 3. Combattimento in pausa.">
    <div className="rs-ssj3-energy" aria-hidden="true" />
    <svg className="rs-ssj3-lightning" viewBox="0 0 800 600" preserveAspectRatio="none" aria-hidden="true">
      <path d="m230 30-55 140 65-20-110 190 65-20-80 205M570 20l55 150-60-20 110 190-65-20 80 210M400 0l-25 95 40-10-35 100M420 600l20-90-40 10 30-95" />
    </svg>
    <div className="rs-ssj3-focus">
      <MicheleKiAura />
      <div className="rs-ssj3-reveal">
      <SafeImg src={SSJ3_IMAGE} alt="Michele Castaldo trasformato" fetchPriority="high" />
      <div><strong>Super Saiyan 3</strong><span>ATK +66% · DIF +33%</span></div>
      </div>
    </div>
  </div>;
}
