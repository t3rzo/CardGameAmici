import Link from 'next/link';
import type { VictoryResult } from '@/lib/game/battle';
import { SLOT_LABELS } from '@/lib/data/equipment';
import { STAT_KEYS, type Stats } from '@/lib/game/stats';

const STAT_LABELS: Record<keyof Stats, string> = { attack: 'Attacco', health: 'HP', defense: 'Difesa', speed: 'Velocità' };
const signed = (value: number) => `${value < 0 ? '−' : '+'}${Math.abs(value)}`;

/** Presenta soltanto l'esito già calcolato e accreditato da Battle. */
export default function BattleRewards({ result, cardName, saving = true, saveWarning }: {
  result: VictoryResult; cardName: string; saving?: boolean; saveWarning?: string;
}) {
  const drop = result.drop;
  const modifiers = drop ? STAT_KEYS.flatMap(key => {
    const value = drop.bonus[key];
    return value ? [`${STAT_LABELS[key]} ${signed(value)}`] : [];
  }) : [];
  if (drop?.crit) modifiers.push(`Critico ${signed(Math.round(drop.crit * 100))}%`);

  return <div className="rs-reward-summary">
    {!saving && <p className="rs-save-warning" role="alert">{saveWarning ?? 'Il salvataggio non è completo: queste ricompense potrebbero non essere conservate dopo la chiusura.'}</p>}
    <div className="rs-reward-currencies">
      {[
        { label: 'Esperienza', base: result.baseXpGain, bonus: result.bossXpBonus, total: result.xpGain },
        { label: 'Fragment', base: result.baseFfGain, bonus: result.bossFfBonus, total: result.ffGain },
      ].map(reward => <section key={reward.label} aria-label={reward.label}>
        <h3>{reward.label}</h3>
        <dl>
          <div><dt>Base</dt><dd>+{reward.base}</dd></div>
          {result.isBoss && <div className="rs-reward-bonus"><dt>Bonus boss</dt><dd>+{reward.bonus}</dd></div>}
          <div className="rs-reward-total"><dt>Totale</dt><dd>+{reward.total}</dd></div>
        </dl>
      </section>)}
    </div>
    {result.levelUp && <p className="rs-battle-levelup">Hai raggiunto un nuovo livello!</p>}
    {result.rewardScale && (
      <p className="rs-autofarm-scale-note">
        Resa Auto-Farm zona superata: {Math.round(result.rewardScale.xpFactor * 100)}% XP · {Math.round(result.rewardScale.ffFactor * 100)}% Fragment. Passa alla zona più alta sbloccata per resa piena (100%).
      </p>
    )}
    <p className="rs-reward-potion">{result.potion ? 'Pozione ×1 aggiunta all’inventario' : 'Nessuna pozione ottenuta'}</p>
    {drop ? <section className="rs-reward-drop" aria-label="Equipaggiamento ottenuto">
      <p className="rs-drop-kind">{drop.rarity.charAt(0).toUpperCase() + drop.rarity.slice(1)} · {SLOT_LABELS[drop.slot].singular}</p>
      <h3><span aria-hidden="true">{drop.icon}</span> {drop.nome}</h3>
      <p>{drop.desc}</p>
      <p className="rs-drop-modifiers">{modifiers.join(' · ')}</p>
      <p>1 copia aggiunta all’inventario. Puoi assegnarla a una carta posseduta.</p>
      <Link className="rs-reward-manage" href={`/gallery?author=${encodeURIComponent(cardName)}`}>Gestisci equipaggiamento</Link>
      <p className="rs-drop-status">I bonus si applicano quando equipaggi l’oggetto a una carta posseduta, dal prossimo combattimento; il critico si somma al valore base.</p>
    </section> : <p className="rs-reward-empty">Nessun equipaggiamento ottenuto · probabilità in questo scontro {Math.round(result.equipmentDropChance * 100)}%</p>}
  </div>;
}
