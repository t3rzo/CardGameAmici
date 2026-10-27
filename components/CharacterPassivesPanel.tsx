import React, { useId } from 'react';
import { characterPassives, type PassiveDescription } from '../lib/data/passives';
import type { MichelePassives } from '../lib/game/michele-passives';

function passiveStatus(passive: PassiveDescription, state?: MichelePassives | null) {
  if (!state) return passive.kind === 'transformation' ? 'Trasformazione' : 'Passiva iniziale';
  if (passive.id === 'il-terzo') return state.attacks === 2 ? 'Prossimo colpo +33%' : `${state.attacks}/3 attacchi`;
  if (passive.id === 'fondatore') return state.founderUsed ? 'Consumata' : 'Disponibile';
  return state.form === 'ssj3' ? 'Attiva' : state.form === 'charging' ? 'Trasformazione…' : 'Da sbloccare nello scontro';
}

export default function CharacterPassivesPanel({ name, state, context = 'catalog', id }: {
  name: string;
  id?: string;
  state?: MichelePassives | null;
  context?: 'catalog' | 'battle';
}) {
  const title = useId();
  const passives = characterPassives(name);
  const liveState = context === 'battle' ? state : null;
  return <section id={id} className="rs-character-passives" aria-label={`Passive di ${name}`} aria-describedby={title}>
    <header className="rs-passives-heading"><h2 id={title}>Passive</h2><p>Effetti automatici e regole di attivazione.</p></header>
    {passives.length ? <div className="rs-passives-list">{passives.map(passive => <article key={passive.id} className="rs-passive" data-active={liveState?.form === 'ssj3' && passive.kind === 'transformation'}>
      <header><h3>{passive.name}</h3><span className="rs-passive-status" role={context === 'battle' ? 'status' : undefined}>{passiveStatus(passive, liveState)}</span></header>
      <dl>
        <div className="rs-passive-effect"><dt>Effetto</dt><dd>{passive.effect}</dd></div>
        <div><dt>Condizioni</dt><dd>{passive.conditions}</dd></div>
        <div><dt>Limiti</dt><dd>{passive.limits.map(limit => <p key={limit}>{limit}</p>)}</dd></div>
      </dl>
    </article>)}</div> : <div className="rs-passives-pending"><strong>Passive da definire</strong><p>Le passive di questo personaggio non sono ancora state definite.</p></div>}
  </section>;
}
