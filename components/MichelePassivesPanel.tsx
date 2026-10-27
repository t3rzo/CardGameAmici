import React from 'react';
import type { MichelePassives } from '../lib/game/michele-passives';

export default function MichelePassivesPanel({ state, catalog = false }: { state: MichelePassives | null; catalog?: boolean }) {
  if (!state) return null;
  return <section className="rs-michele-passives" aria-label="Passive di Michele Castaldo">
    <div><strong>Il Terzo</strong><span role={catalog ? undefined : 'status'}>{catalog ? 'Ogni terzo attacco' : state.attacks === 2 ? 'Prossimo colpo +33%' : `${state.attacks}/3 attacchi`}</span>
      <p>Ogni terzo attacco normale o da abilità offensiva infligge +33% di danni finali, anche con Furia e critici.</p></div>
    <div><strong>Fondatore</strong><span>{state.founderUsed ? 'Consumata' : 'Disponibile'}</span>
      <p>Il primo colpo letale ti lascia a 1 HP. Una volta per scontro, anche dopo la trasformazione.</p></div>
    <div data-active={state.form === 'ssj3'}><strong>Super Saiyan 3</strong><span>{state.form === 'ssj3' ? 'Attiva' : state.form === 'charging' ? 'Trasformazione…' : 'Da sbloccare nello scontro'}</span>
      <p>Sotto il 33% degli HP massimi dopo un attacco subito: recuperi il 63% degli HP massimi, attacco +66% e difesa +33% fino alla fine. Una volta per scontro.</p></div>
  </section>;
}
