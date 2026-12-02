'use client';

import type { SkillDef } from '@/lib/data/skills';
import type { skillPreview } from './redesign/combat-presentation';
import { Glyph } from './redesign/RisonanzaUI';

export interface BattleCommandsProps {
  passiveOnly: boolean;
  ready: boolean;
  over: boolean;
  transforming: boolean;
  training: boolean;
  estimate: { min: number; max: number };
  guaranteedCrit: boolean;
  skill: SkillDef | null;
  ability: ReturnType<typeof skillPreview>;
  cooldown: number;
  potions: number;
  canUsePotion: boolean;
  onAttack: () => void;
  onSkill: () => void;
  onUsePotion: () => void;
  onFlee: () => void;
  onEndTraining: () => void;
}

export default function BattleCommands({ passiveOnly, ready, over, transforming, training, estimate, guaranteedCrit, skill, ability, cooldown, potions, canUsePotion, onAttack, onSkill, onUsePotion, onFlee, onEndTraining }: BattleCommandsProps) {
  const cooldownLabel = `${cooldown} ${cooldown === 1 ? 'turno' : 'turni'}`;

  return (
    <div className="rs-command-deck" aria-label="Azioni di combattimento" data-passive-only={passiveOnly}>
      <button type="button" className="rs-command rs-command-attack" disabled={!ready} onClick={onAttack}>
        <span className="rs-command-heading"><span className="rs-command-icon"><Glyph name="sword" size={26} /></span><span>Attacca<small>{passiveOnly ? 'Attacco normale' : 'Attacco base'}</small></span><Glyph name="arrow" size={18} /></span>
        <span className="rs-command-power">{estimate.min}–{estimate.max}<small>danni stimati</small></span><span className="rs-command-description">{passiveOnly ? 'Un attacco normale. Le passive si attivano automaticamente.' : guaranteedCrit ? 'Un colpo diretto. Critico garantito attivo.' : 'Un colpo diretto. Include il possibile critico.'}</span>
      </button>
      {!passiveOnly && <button type="button" className={`rs-command rs-command-skill rs-skill-${ability.kind}`} disabled={!ready || cooldown > 0 || !skill} onClick={onSkill}>
        <span className="rs-command-heading"><span className="rs-command-icon"><Glyph name={ability.kind === 'heal' ? 'star' : 'bolt'} size={26} /></span><span>{skill?.nome ?? 'Nessuna abilità'}<small>{cooldown > 0 ? `Ricarica: ${cooldownLabel}` : skill ? ability.kind === 'pending' ? 'Effetto non attivo' : 'Abilità pronta' : 'Non disponibile'}</small></span>{cooldown > 0 && <span className="rs-cooldown-badge" aria-label={`${cooldownLabel} di ricarica`}>{cooldown}</span>}</span>
        <span className="rs-command-power">{ability.value}<small>{ability.label}</small></span><span className="rs-command-description">{ability.detail}</span>
      </button>}
      <div className="rs-command-retreat">
        {!training && <button type="button" className="rs-potion-action" disabled={!canUsePotion} onClick={onUsePotion}>🧪 Pozione ({potions}) · +35% HP</button>}
        {training ? <><p>Prova senza penalità.</p><button type="button" className="rs-flee-action" disabled={over || transforming} onClick={onEndTraining}>Termina la prova<Glyph name="arrow" size={16} /></button><span>Puoi ricominciare con un’altra carta.</span></> : <><p>Ogni mossa conta.</p><button type="button" className="rs-flee-action" disabled={!ready} onClick={onFlee}>Tenta la fuga<Glyph name="arrow" size={16} /></button><span>Se fallisce, il nemico risponde.</span></>}
      </div>
    </div>
  );
}
