/**
 * Genera l'inventario leggibile del gioco per l'handoff.
 * Uso: npm run handoff:data
 * Sorgenti: lib/data/* e lib/game/*. Nessun dato inventato.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CARDS } from '../lib/data/cards';
import { characterPassives, type PassiveDescription } from '../lib/data/passives';
import { EQUIPMENT, SLOT_LABELS } from '../lib/data/equipment';
import { ZONES, TRAINING_ZONE, BOSS_CHANCE } from '../lib/data/zones';
import { ENEMIES, ENEMY_ZONE_STATS, TRAINING_ENEMY } from '../lib/data/enemies';
import { TASKS } from '../lib/data/tasks';
import { RARITIES, RARITY_WEIGHTS } from '../lib/rarity';
import { COST_SINGLE, COST_TEN } from '../lib/game/gacha';
import { HP_MULTIPLIER, xpToReach } from '../lib/game/battle';
import { imageUrl, soundUrl } from '../lib/assets';

const root = process.cwd();
const outDir = path.join(root, 'docs', 'handoff');
mkdirSync(path.join(outDir, 'data'), { recursive: true });

const exists = (url: string) => existsSync(path.join(root, 'public', decodeURIComponent(url.replace(/^\//, ''))));

const cards = CARDS.map((card, index) => {
  const passives = characterPassives(card.name);
  const image = imageUrl(card.name);
  const sound = soundUrl(card.name);
  return {
    n: index + 1,
    name: card.name,
    description: card.desc,
    rarity: card.rarity,
    stats: card.stats,
    battleHp: card.stats.health * HP_MULTIPLIER,
    image,
    imageExists: exists(image),
    sound,
    soundExists: exists(sound),
    gif: card.extraGif ?? null,
    passives,
  };
});

const equipment = EQUIPMENT.map((item) => ({
  name: item.nome,
  slot: item.slot,
  slotLabel: SLOT_LABELS[item.slot].singular,
  rarity: item.rarity,
  description: item.desc,
  bonus: item.bonus,
  crit: item.crit ?? 0,
}));

const totalWeight = RARITIES.reduce((sum, rarity) => sum + RARITY_WEIGHTS[rarity], 0);
const rates = RARITIES.map((rarity) => ({
  rarity,
  weight: RARITY_WEIGHTS[rarity],
  percentage: Number(((RARITY_WEIGHTS[rarity] / totalWeight) * 100).toFixed(3)),
  cards: CARDS.filter((card) => card.rarity === rarity).length,
}));

const data = {
  source: 'generato da scripts/handoff-data.mts',
  cards,
  equipment,
  zones: [...ZONES, TRAINING_ZONE],
  bossChance: BOSS_CHANCE,
  enemies: ENEMIES,
  enemyZoneStats: ENEMY_ZONE_STATS,
  trainingEnemy: TRAINING_ENEMY,
  tasks: TASKS,
  gacha: { singleCost: COST_SINGLE, tenCost: COST_TEN, rates },
  battle: { hpMultiplier: HP_MULTIPLIER, baseCrit: 0.1, xpToReach: Object.fromEntries(Array.from({ length: 19 }, (_, i) => [i + 2, xpToReach(i + 2)])) },
  counts: {
    cards: CARDS.length,
    passives: cards.reduce((sum, card) => sum + card.passives.length, 0),
    cardsWithImage: cards.filter((card) => card.imageExists).length,
    cardsWithSound: cards.filter((card) => card.soundExists).length,
    equipment: equipment.length,
    zones: ZONES.length,
    enemies: ENEMIES.length,
    tasks: TASKS.length,
  },
};

writeFileSync(path.join(outDir, 'data', 'game-data.json'), JSON.stringify(data, null, 2) + '\n');

const kindLabel: Record<PassiveDescription['kind'], string> = {
  initial: 'Iniziale',
  transformation: 'Trasformazione',
  manual: 'Manuale',
  stat: 'Statistica',
  automatic: 'Automatica',
};
const cell = (value: string) => value.replaceAll('|', '\\|').replaceAll('\n', ' ');
const passiveBlock = (passive: PassiveDescription) => {
  const limits = passive.limits.map((limit) => `  - ${limit}`).join('\n');
  return `#### ${passive.name}\n\n- **Tipo:** ${kindLabel[passive.kind]}\n- **Effetto:** ${passive.effect}\n- **Condizioni:** ${passive.conditions}\n- **Limiti:**\n${limits}\n`;
};

const lines: string[] = [];
lines.push('# 03 · Le 25 carte');
lines.push('');
lines.push('> Capitolo generato da `npm run handoff:data`. Non modificare a mano: aggiornare `lib/data/` e rigenerare.');
lines.push('');
lines.push(`Il catalogo contiene **${data.counts.cards} carte** e **${data.counts.passives} passive**.`);
lines.push('Le statistiche non sono salvate: derivano in modo deterministico da nome e rarità (`lib/game/stats.ts`), quindi un cambio di bilanciamento si applica a tutti i salvataggi.');
lines.push(`In battaglia gli HP sono \`health × ${HP_MULTIPLIER}\`; il critico base è del 10% e il danno è \`max(3, floor((ATK − DEF × 0,6) × critico 1,5))\`.`);
lines.push('');
lines.push('## Indice');
lines.push('');
lines.push('| # | Carta | Rarità | ATK | HP | DEF | SPD | HP in battaglia | Passive | Ritratto | Audio |');
lines.push('|---:|---|---|---:|---:|---:|---:|---:|---:|---|---|');
for (const card of cards) {
  lines.push(`| ${card.n} | ${cell(card.name)} | ${card.rarity} | ${card.stats.attack} | ${card.stats.health} | ${card.stats.defense} | ${card.stats.speed} | ${card.battleHp} | ${card.passives.length} | ${card.imageExists ? 'sì' : 'no'} | ${card.soundExists ? 'sì' : 'no'} |`);
}
lines.push('');
lines.push(`Ritratti presenti: **${data.counts.cardsWithImage}/${data.counts.cards}**. Audio presenti: **${data.counts.cardsWithSound}/${data.counts.cards}**.`);
lines.push('');
lines.push('## Schede');
lines.push('');
for (const card of cards) {
  lines.push(`### ${card.n}. ${card.name}`);
  lines.push('');
  lines.push(`**Rarità:** ${card.rarity} · **ATK** ${card.stats.attack} · **HP** ${card.stats.health} · **DEF** ${card.stats.defense} · **SPD** ${card.stats.speed} · **HP in battaglia** ${card.battleHp}`);
  lines.push('');
  lines.push(`> ${card.description}`);
  lines.push('');
  lines.push(`Ritratto: \`${card.image}\`${card.imageExists ? '' : ' (assente)'} · Audio: \`${card.sound}\`${card.soundExists ? '' : ' (assente)'}${card.gif ? ` · GIF: \`${card.gif}\`` : ''}`);
  lines.push('');
  if (card.passives.length === 0) {
    lines.push('_Nessuna passiva._');
    lines.push('');
  } else {
    for (const passive of card.passives) {
      lines.push(passiveBlock(passive));
      lines.push('');
    }
  }
}
writeFileSync(path.join(outDir, '03-carte.md'), lines.join('\n'));

console.log(`Carte: ${data.counts.cards}; passive: ${data.counts.passives}; ritratti: ${data.counts.cardsWithImage}; audio: ${data.counts.cardsWithSound}`);
console.log(`Scritti docs/handoff/03-carte.md e docs/handoff/data/game-data.json`);
