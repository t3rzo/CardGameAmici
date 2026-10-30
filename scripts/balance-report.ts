/** Analisi offline: nessun accesso a storage, nessuna modifica allo stato del gioco. */
import { CARDS, type Card } from '../lib/data/cards';
import { EQUIPMENT } from '../lib/data/equipment';
import { CARD_SKILLS, SKILLS } from '../lib/data/skills';
import { ZONES } from '../lib/data/zones';
import { defaultSave } from '../lib/save';
import { calcDamage, pickEnemy, playerBattleStats, type PlayerBattleStats } from '../lib/game/battle';
import { getEquipmentOwnership } from '../lib/game/equipment-ownership';
import { resolvePlayerAction } from '../lib/game/player-actions';
import { resolveShieldedHit, type ShieldEffect } from '../lib/game/shield';
import { resolveTrap } from '../lib/game/trap';
import { crc32, type Stats } from '../lib/game/stats';
import { createUgoPassives, beginUgoTurn, rollUgoDie, ugoStats, ugoCritChance, markUgoAction, recordUgoHit, recoverUgoDamage } from '../lib/game/ugo-cesarini-passives';
import type { Rng } from '../lib/game/gacha';

export function seededRng(seed: number): Rng {
  return () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
}

/** Stessa alternanza di Battle; usa i suoi helper per danno, difesa e risposte. */
export function simulateDuel(player: PlayerBattleStats, enemy: Stats, skillKeys: readonly string[] = [], rng: Rng = Math.random, cardName = '') {
  let ugo = createUgoPassives(cardName);
  let startPlayerTurn = true;
  let hp = player.health, enemyHp = enemy.health, playerTurn = player.speed >= enemy.speed;
  let cooldown = 0, skillIdx = 0, remaining = 1, rapidityPending = false, guaranteedCrit = false;
  let shield: ShieldEffect | null = null, trap: number | null = null;
  let actions = 0, playerActions = 0;
  const skillUses: Record<string, number> = {};
  while (hp > 0 && enemyHp > 0 && actions < 400) {
    actions++;
    if (!playerTurn) {
      const hit = resolveShieldedHit(enemy.attack, ugoStats(player, ugo).defense, shield, rng);
      shield = hit.shield;
      const response = resolveTrap(hit.dmg, hp, enemyHp, trap);
      const before = hp;
      hp = response.playerHp; enemyHp = response.enemyHp; trap = response.trap;
      if (ugo) hp = recoverUgoDamage(ugo, before, hp, player.health, enemyHp, 'enemy').playerHp;
      cooldown = Math.max(0, cooldown - 1);
      remaining = rapidityPending ? 2 : 1;
      rapidityPending = false;
      playerTurn = true;
      startPlayerTurn = true;
      continue;
    }
    if (ugo && startPlayerTurn) {
      const turn = beginUgoTurn(ugo, hp, player.health, enemyHp, rng);
      ugo = turn.state; hp = turn.playerHp;
      if (hp <= 0) break;
    }
    startPlayerTurn = false;
    playerActions++;
    const strike = (multiplier = 1) => {
      if (ugo) {
        const die = rollUgoDie(ugo, hp, player.health, rng);
        ugo = markUgoAction(die.state); hp = die.playerHp;
      }
      const hit = calcDamage(ugoStats(player, ugo).attack, enemy.defense, rng, guaranteedCrit, ugoCritChance(player.critChance, ugo));
      enemyHp -= Math.floor(hit.dmg * multiplier);
      if (ugo) {
        const gain = recordUgoHit(ugo, hit.isCrit, hp, player.health, enemyHp);
        ugo = gain.state; hp = gain.playerHp;
      }
      guaranteedCrit = false;
    };
    const key = skillKeys.length ? skillKeys[skillIdx % skillKeys.length] : undefined;
    const skill = key ? SKILLS[key] : undefined;
    // La cura viene scelta solo quando recupera almeno una risposta normale.
    const healUseful = !skill?.healPct || Math.min(player.health - hp, Math.floor(player.health * skill.healPct)) >= calcDamage(enemy.attack, player.defense, () => 1).dmg;
    if (skill && cooldown === 0 && healUseful) {
      skillUses[key!] = (skillUses[key!] ?? 0) + 1;
      if (skill.multiplier) {
        strike(skill.multiplier);
      } else if (skill.healPct) hp = Math.min(player.health, hp + Math.floor(player.health * skill.healPct));
      else if (skill.buff) shield = { defenseBonus: skill.buff.defense, remainingTurns: skill.buff.duration };
      else if (skill.guaranteedCrit) guaranteedCrit = true;
      else if (skill.doubleAttack) rapidityPending = true;
      else if (skill.reflect) trap = skill.reflect;
      if (ugo) ugo = markUgoAction(ugo);
      cooldown = skill.cd;
      skillIdx = (skillIdx + 1) % skillKeys.length;
    } else {
      strike();
      cooldown = Math.max(0, cooldown - 1);
    }
    const next = resolvePlayerAction(remaining, enemyHp);
    remaining = next.actionsRemaining;
    playerTurn = next.next === 'player';
  }
  return { win: enemyHp <= 0 && hp > 0, actions, playerActions, hpRatio: Math.max(0, hp) / player.health, timedOut: hp > 0 && enemyHp > 0, skillUses };
}

export const LOADOUTS = {
  foresta: ['Pugnale da Cucina', 'Maglia di Lana', 'Anello del Ritardo'],
  città: ['Fucile da Caccia', 'Corazza da Combattimento', 'Occhiali da Soothsayer'],
  torre: ['Macheta Termica', 'Piastre del Giudice', 'Polsino di Ferro'],
  lungomare: ['Kanabo Energetico', 'Sudario del Vuoto', 'Amuleto della Stella Morente'],
  trono: ['Glitch Blade', 'Sudario del Vuoto', "CD-ROM dell'Arcobaleno"],
  max: ['Glitch Blade', 'Sudario del Vuoto', "CD-ROM dell'Arcobaleno"],
} as const;

export function equippedPlayer(card: Card, names: readonly string[]) {
  const save = defaultSave(0);
  save.collection[card.name] = { collectedAt: 0, level: 1, xp: 0 };
  save.inventory.items = [...names];
  save.equipment[card.name] = Object.fromEntries(names.map(name => [EQUIPMENT.find(item => item.nome === name)!.slot, name]));
  return playerBattleStats(card, getEquipmentOwnership(save));
}

export function skillKeysFor(name: string, rng: Rng) {
  // Riproduce la selezione attuale di Battle, compresa la sort casuale preesistente.
  return CARD_SKILLS[name] ?? Object.keys(SKILLS).sort(() => rng() - .5).slice(0, 2);
}

export function matchup(player: PlayerBattleStats, enemy: Stats, cardName: string, runs = 1000, policy: 'basic' | 'skills' = 'skills', seed = 26102026) {
  let wins = 0, actions = 0, hp = 0, timedOut = 0, winActions = 0;
  for (let run = 0; run < runs; run++) {
    const rng = seededRng(seed + Math.imul(run + 1, 2654435761));
    const keys = policy === 'skills' ? skillKeysFor(cardName, rng) : [];
    const result = simulateDuel(player, enemy, keys, rng, cardName);
    wins += +result.win; actions += result.playerActions; timedOut += +result.timedOut;
    if (result.win) { hp += result.hpRatio; winActions += result.playerActions; }
  }
  return { winPct: +(100 * wins / runs).toFixed(1), meanPlayerActions: +(actions / runs).toFixed(2), winPlayerActions: wins ? +(winActions / wins).toFixed(2) : 0, winHpPct: wins ? +(100 * hp / wins).toFixed(1) : 0, timedOut };
}

export function balanceReport(runs = 1000) {
  const rows = [];
  for (const card of CARDS) for (const zone of ZONES) {
    const normals = zone.enemyPool.filter(name => name !== zone.boss).map(name => pickEnemy({ ...zone, boss: undefined, enemyPool: [name] }, () => 0));
    const boss = zone.boss ? pickEnemy(zone, () => 0) : undefined;
    for (const loadout of ['none', 'zone', 'max'] as const) {
      const names = loadout === 'none' ? [] : LOADOUTS[loadout === 'max' ? 'max' : zone.id as keyof typeof LOADOUTS];
      const player = equippedPlayer(card, names);
      for (const enemy of [...normals, ...(boss ? [boss] : [])]) for (const policy of ['basic', 'skills'] as const) {
        rows.push({ card: card.name, rarity: card.rarity, zone: zone.id, enemy: enemy.nome, boss: enemy.nome === zone.boss, loadout, policy, stats: player,
          ...matchup(player, enemy.stats, card.name, runs, policy, 26102026 + crc32(card.name + enemy.nome + zone.id)),
        });
      }
    }
  }
  return { runsPerRow: runs, duels: runs * rows.length, policy: 'abilita pronta; cura solo se recupera almeno un colpo normale; nessuna pozione consumabile disponibile in Battle', rows };
}

if (process.argv[1]?.endsWith('/balance-report.ts')) console.log(JSON.stringify(balanceReport(Number(process.argv[2]) || 1000), null, 2));
