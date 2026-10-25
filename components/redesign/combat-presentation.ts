import { calcDamage } from '@/lib/game/battle';
import type { Stats } from '@/lib/game/stats';
import type { SkillDef } from '@/lib/data/skills';

/** Previsioni di sola lettura: usa la formula reale, senza consumare casualità. */
export function damageRange(attack: number, defense: number, multiplier = 1) {
  return {
    min: Math.floor(calcDamage(attack, defense, () => 1).dmg * multiplier),
    max: Math.floor(calcDamage(attack, defense, () => 0).dmg * multiplier),
  };
}

export function skillPreview(skill: SkillDef | null, player: Stats, enemy: Stats, currentHp: number) {
  if (!skill) return { kind: 'none', value: '—', label: 'Nessuna abilità', detail: 'Questo combattente non ha un’abilità disponibile.' };
  if (skill.multiplier) {
    const range = damageRange(player.attack, enemy.defense, skill.multiplier);
    return { kind: 'attack', value: `${range.min}–${range.max}`, label: 'danni stimati', detail: `Attacco potenziato ×${skill.multiplier.toLocaleString('it-IT')}. La stima include il possibile critico.` };
  }
  if (skill.healPct) {
    const heal = Math.min(Math.max(0, player.health - currentHp), Math.floor(player.health * skill.healPct));
    return { kind: 'heal', value: `+${heal}`, label: 'HP recuperabili', detail: `Recupera il ${skill.healPct * 100}% della vita massima, senza superarla.${heal === 0 ? ' La tua vita è già al massimo.' : ''}` };
  }
  if (skill.buff) {
    return { kind: 'shield', value: `+${Math.round(skill.buff.defense * 100)}%`, label: 'difesa', detail: `Protegge dalle prossime ${skill.buff.duration} risposte nemiche, inclusa quella immediata. Ricarica: ${skill.cd} turni.` };
  }
  return { kind: 'pending', value: 'Effetto non attivo', label: 'Abilità in sviluppo', detail: 'Al momento consuma il turno e avvia la ricarica, ma non applica l’effetto descritto nel catalogo.' };
}

/** Il feedback finale deve terminare prima di consentire un’altra azione. */
export function actionReady(playerTurn: boolean, over: boolean, playerHp: number, enemyHp: number) {
  return playerTurn && !over && playerHp > 0 && enemyHp > 0;
}
