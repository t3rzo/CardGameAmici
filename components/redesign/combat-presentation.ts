import { calcDamage } from '@/lib/game/battle';
import type { Stats } from '@/lib/game/stats';
import type { SkillDef } from '@/lib/data/skills';

/** Formattazione soltanto visiva: il combattimento conserva la precisione delle statistiche. */
export function formatCombatStat(value: number) {
  return value.toLocaleString('it-IT', { maximumFractionDigits: 2 });
}

/** Previsioni di sola lettura: usa la formula reale, senza consumare casualità. */
export function damageRange(attack: number, defense: number, multiplier = 1, guaranteedCrit = false, finalPercent = 100) {
  return {
    min: Math.floor(Math.floor(calcDamage(attack, defense, () => 1, guaranteedCrit).dmg * multiplier) * finalPercent / 100),
    max: Math.floor(Math.floor(calcDamage(attack, defense, () => 0, guaranteedCrit).dmg * multiplier) * finalPercent / 100),
  };
}

export function skillPreview(skill: SkillDef | null, player: Stats, enemy: Stats, currentHp: number, guaranteedCrit = false, finalPercent = 100) {
  if (!skill) return { kind: 'none', value: '—', label: 'Nessuna abilità', detail: 'Questo combattente non ha un’abilità disponibile.' };
  if (skill.multiplier) {
    const range = damageRange(player.attack, enemy.defense, skill.multiplier, guaranteedCrit, finalPercent);
    return { kind: 'attack', value: `${range.min}–${range.max}`, label: 'danni stimati', detail: `Attacco potenziato ×${skill.multiplier.toLocaleString('it-IT')}. ${guaranteedCrit ? 'Critico garantito attivo.' : 'La stima include il possibile critico.'}` };
  }
  if (skill.healPct) {
    const heal = Math.min(Math.max(0, player.health - currentHp), Math.floor(player.health * skill.healPct));
    return { kind: 'heal', value: `+${heal}`, label: 'HP recuperabili', detail: `Recupera il ${skill.healPct * 100}% della vita massima, senza superarla.${heal === 0 ? ' La tua vita è già al massimo.' : ''}` };
  }
  if (skill.buff) {
    return { kind: 'shield', value: `+${Math.round(skill.buff.defense * 100)}%`, label: 'difesa', detail: `Protegge dalle prossime ${skill.buff.duration} risposte nemiche, inclusa quella immediata. Ricarica: ${skill.cd} turni.` };
  }
  if (skill.guaranteedCrit) {
    return { kind: 'critical', value: '×1,5', label: 'prossimo attacco', detail: `Garantisce un critico nel prossimo attacco, senza infliggere danno immediato. Ricarica: ${skill.cd} turni.` };
  }
  if (skill.doubleAttack) {
    return { kind: 'rapidity', value: '2 azioni', label: 'prossimo turno', detail: `Nel tuo prossimo turno scegli due azioni consecutive; il nemico risponde dopo la seconda. Tentare la fuga chiude il turno. Ricarica: ${skill.cd} turni.` };
  }
  if (skill.reflect) {
    return { kind: 'reflect', value: `${Math.round(skill.reflect * 100)}%`, label: 'danno riflesso', detail: `Riflette il ${Math.round(skill.reflect * 100)}% del danno finale della prossima risposta nemica, arrotondato per difetto. Subisci comunque l’intero colpo; se entrambi arrivano a zero, è sconfitta. Ricarica: ${skill.cd} turni.` };
  }
  return { kind: 'pending', value: 'Effetto non attivo', label: 'Abilità in sviluppo', detail: 'Al momento consuma il turno e avvia la ricarica, ma non applica l’effetto descritto nel catalogo.' };
}

/** Il feedback finale deve terminare prima di consentire un’altra azione. */
export function actionReady(playerTurn: boolean, over: boolean, playerHp: number, enemyHp: number) {
  return playerTurn && !over && playerHp > 0 && enemyHp > 0;
}
