import type { UgoState } from '../lib/game/ugo-cesarini-passives';
import { rosterPassiveStatus, type RosterState } from '../lib/game/roster-passives';
import { ugoPassiveStatus } from './UgoPassivesHUD';
import React, { useId } from 'react';
import { characterPassives, type PassiveDescription } from '../lib/data/passives';
import { passiveDensity, passiveVisualMeta } from '../lib/passive-format';
import PassiveText from './PassiveText';
import type { MicheleBrunoPassives } from '../lib/game/michele-bruno-passives';
import type { StepanCesariniPassives } from '../lib/game/stepan-cesarini-passives';
import type { AntonioPassives } from '../lib/game/antonio-passives';
import { antonioPassiveStatus } from './AntonioReinforcements';
import type { MichelePassives } from '../lib/game/michele-passives';

function duoStatus(id: string, state: MicheleBrunoPassives) {
  if (id === 'leggera-brezza-amichevole') return state.pendingHeal !== null ? `Recupero al prossimo turno: ${state.pendingHeal} HP` : 'In attesa di un attacco nemico';
  return state.completed ? 'Completati · ATT +20% · DIF +20%' : `Attacchi normali ${state.normalAttacks}/3`;
}

export function DuoPassivesProgress({ state }: { state: MicheleBrunoPassives }) {
  return <div className="rs-duo-progress" aria-label="Passive di Michele e Bruno nello scontro">
    {state.pendingHeal !== null && <p className="rs-duo-breeze" role="status"><strong>Leggera Brezza Amichevole</strong><span>{duoStatus('leggera-brezza-amichevole', state)}</span></p>}
    <p className="rs-duo-tasks" role="status" data-completed={state.completed}><strong>Compiti da svolgere</strong><span>{duoStatus('compiti-da-svolgere', state)}</span></p>
  </div>;
}

function stepanStatus(id: string, state: StepanCesariniPassives) {
  if (id === 'rimpatriata') return state.reunionUsed ? 'Usata' : 'Disponibile';
  return `Attacchi confusi: ${state.attacks}/3${state.attacks >= 3 ? ' · Conclusa' : ''}`;
}

export function StepanPassivesProgress({ state }: { state: StepanCesariniPassives }) {
  const active = state.attacks < 3;
  return <div className="rs-stepan-progress" aria-label="Passive di Stepan e Cesarini nello scontro">
    <div className="rs-stepan-confusion" role="status" data-completed={!active}>
      <strong>Combinazione inaspettata</strong>
      <span>{stepanStatus('combinazione-inaspettata', state)}</span>
      {active && <span className="rs-stepan-tradeoff">+50% danni · 15% autodanno</span>}
      <div className="rs-stepan-count" aria-hidden="true">{[1, 2, 3].map(n => <i key={n} data-filled={state.attacks >= n} />)}</div>
    </div>
    <div className="rs-stepan-reunion" role="status" data-used={state.reunionUsed}>
      <strong>Rimpatriata <span>{stepanStatus('rimpatriata', state)}</span></strong>
      <span>{state.reunionUsed ? 'Recupero già utilizzato' : '+30% HP massimi sotto il 50%'}</span>
    </div>
  </div>;
}

function passiveStatus(passive: PassiveDescription, state?: MichelePassives | null, duoState?: MicheleBrunoPassives | null, stepanState?: StepanCesariniPassives | null, antonioState?: AntonioPassives | null) {
  if (antonioState) return antonioPassiveStatus(passive.id, antonioState);
  if (stepanState) return stepanStatus(passive.id, stepanState);
  if (duoState) return duoStatus(passive.id, duoState);
  if (passive.kind === 'manual') return 'Abilità manuale';
  if (passive.kind === 'stat') return 'Statistica unica';
  if (passive.kind === 'automatic') return 'Passiva automatica';
  if (!state) return passive.kind === 'transformation' ? 'Trasformazione' : 'Passiva iniziale';
  if (passive.id === 'il-terzo') return state.attacks === 2 ? 'Prossimo colpo +33%' : `${state.attacks}/3 attacchi`;
  if (passive.id === 'fondatore') return state.founderUsed ? 'Consumata' : 'Disponibile';
  return state.form === 'ssj3' ? 'Attiva' : state.form === 'charging' ? 'Trasformazione…' : 'Da sbloccare nello scontro';
}

export default function CharacterPassivesPanel({ name, state, duoState, stepanState, antonioState, ugoState, rosterState, context = 'catalog', id }: {
  name: string;
  id?: string;
  state?: MichelePassives | null;
  duoState?: MicheleBrunoPassives | null;
  stepanState?: StepanCesariniPassives | null;
  antonioState?: AntonioPassives | null;
  ugoState?: UgoState | null;
  rosterState?: RosterState | null;
  context?: 'catalog' | 'battle';
}) {
  const title = useId();
  const passives = characterPassives(name);
  const density = passiveDensity(passives.length);
  const liveState = context === 'battle' ? state : null;
  const liveDuo = context === 'battle' ? duoState : null;
  const liveStepan = context === 'battle' ? stepanState : null;
  const liveAntonio = context === 'battle' ? antonioState : null;
  return <section id={id} className="rs-character-passives" data-density={density} data-count={passives.length} data-context={context} aria-label={`Passive di ${name}`} aria-describedby={title}>
    <header className="rs-passives-heading">
      <div className="rs-passives-heading-row">
        <h2 id={title}>Passive</h2>
        {passives.length > 0 && (
          <span className="rs-passives-count">
            {passives.length === 1 ? '1 passiva' : `${passives.length} passive`}
          </span>
        )}
      </div>
      <p>Effetti automatici e regole di attivazione.</p>
    </header>
    {passives.length ? <div className="rs-passives-list" data-density={density} data-count={passives.length}>{passives.map(passive => {
      const meta = passiveVisualMeta(passive);
      const active = (liveState?.form === 'ssj3' && passive.kind === 'transformation')
        || (passive.id === 'compiti-da-svolgere' && liveDuo?.completed)
        || (passive.id === 'combinazione-inaspettata' && !!liveStepan && liveStepan.attacks < 3)
        || (passive.id === 'rinforzi-canini' && liveAntonio?.reinforcements === 'active');
      const statusText = context === 'battle' && rosterState
        ? rosterPassiveStatus(rosterState, passive.id)
        : context === 'battle' && ugoState
          ? ugoPassiveStatus(passive.id, ugoState)
          : passiveStatus(passive, liveState, liveDuo, liveStepan, liveAntonio);
      return <article
        key={passive.id}
        id={context === 'catalog' ? `rs-passive-${passive.id}` : undefined}
        className="rs-passive"
        data-tone={meta.tone}
        data-kind={passive.kind}
        data-active={active}
      >
        <header className="rs-passive-head">
          <div className="rs-passive-title-group">
            <span className="rs-passive-category">{meta.category}</span>
            <h3 className="rs-passive-name">{passive.name}</h3>
          </div>
          <span className="rs-passive-status" role={context === 'battle' ? 'status' : undefined}>{statusText}</span>
        </header>
        <dl className="rs-passive-details">
          <div className="rs-passive-effect"><dt>Effetto</dt><dd><PassiveText text={passive.effect} /></dd></div>
          <div className="rs-passive-conditions"><dt>Condizioni</dt><dd><PassiveText text={passive.conditions} /></dd></div>
          <div className="rs-passive-limits"><dt>Limiti</dt><dd>{passive.limits.map(limit => <p key={limit}><PassiveText text={limit} /></p>)}</dd></div>
        </dl>
      </article>;
    })}</div> : <div className="rs-passives-pending"><strong>Passive da definire</strong><p>Le passive di questo personaggio non sono ancora state definite.</p></div>}
  </section>;
}
