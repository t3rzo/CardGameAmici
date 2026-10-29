import React, { type CSSProperties } from 'react';
import SafeImg from './SafeImg';
import MicheleKiAura from './MicheleKiAura';
import { ANTONIO_IMAGE, CANINE_TRANSFORMATION_MS, type AntonioPassives } from '../lib/game/antonio-passives';

/** Stesso ki procedurale già usato nell'arena, con palette rossa e RNG separato. */
export function CanineAura() {
  return <MicheleKiAura tone="red" />;
}

export function CanineActivation() {
  return <div className="rs-canine-sequence" style={{ '--canine-duration': `${CANINE_TRANSFORMATION_MS}ms` } as CSSProperties} role="status" aria-live="polite" aria-label="Rinforzi canini di Antonio Marino. Combattimento in pausa.">
    <div className="rs-canine-energy" aria-hidden="true" />
    <div className="rs-canine-focus">
      <CanineAura />
      <div className="rs-canine-reveal">
        <SafeImg src={ANTONIO_IMAGE} alt="Antonio Marino con il cane, Rinforzi canini" fetchPriority="high" />
        <div><h2>Rinforzi canini</h2><p>ATK +30% · due turni</p><span>Due azioni nel prossimo turno</span></div>
      </div>
    </div>
  </div>;
}

export function antonioPassiveStatus(id: string, state: AntonioPassives) {
  if (id === 'popolano-di-casoria') return `Prossima abilità offensiva: ATK +${15 * (state.skillStep + 1)}%`;
  if (state.reinforcements === 'ready') return 'Disponibili';
  if (state.reinforcements === 'charging') return 'Attivazione · combattimento in pausa';
  if (state.reinforcements === 'spent') return 'Consumati';
  return `ATK +30% · ${state.turnsRemaining} ${state.turnsRemaining === 1 ? 'turno' : 'turni'} di Antonio`;
}

export function AntonioPassivesProgress({ state }: { state: AntonioPassives }) {
  return <div className="rs-antonio-progress" aria-label="Passive di Antonio Marino nello scontro">
    <div role="status"><strong>Popolano di Casoria</strong><span>{antonioPassiveStatus('popolano-di-casoria', state)}</span></div>
    <div role="status" data-active={state.reinforcements === 'active'}><strong>Rinforzi canini</strong><span>{antonioPassiveStatus('rinforzi-canini', state)}</span>{state.bleedReady && state.reinforcements === 'active' && <span className="rs-canine-ready">Primo colpo: applica sanguinamento</span>}</div>
  </div>;
}

export function CanineBleedStatus({ state, maxHp }: { state: AntonioPassives; maxHp: number }) {
  if (state.bleedTurns <= 0) return null;
  return <p className="rs-canine-bleed" role="status" aria-label="Sanguinamento del nemico"><strong>Nemico · Sanguinamento · {state.bleedTurns} {state.bleedTurns === 1 ? 'turno' : 'turni'}</strong><span>ATK −10%</span><span>−{Math.floor(Math.min(maxHp * 5 / 100, 15))} HP dopo il prossimo attacco</span></p>;
}
