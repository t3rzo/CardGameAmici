/** Test-only oracle. Expected helper values come from the unchanged application. */
import * as ugo from '../../lib/game/ugo-cesarini-passives';
import { calcDamage } from '../../lib/game/battle';
import { resolveShieldedHit } from '../../lib/game/shield';
import { resolveTrap } from '../../lib/game/trap';
import { resolvePlayerAction } from '../../lib/game/player-actions';
import { SKILLS } from '../../lib/data/skills';

export interface ReferenceVector {
  id: string;
  target: string;
  args: unknown[];
  random_values: number[];
  expected: unknown;
  expected_rng_draws: number;
}

export function snake(value: any): any {
  if (Array.isArray(value)) return value.map(snake);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key.replace(/[A-Z]/g, c => '_' + c.toLowerCase()), snake(item)]));
  return value;
}

function camel(value: any): any {
  if (Array.isArray(value)) return value.map(camel);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key.replace(/_([a-z])/g, (_, c) => c.toUpperCase()), camel(item)]));
  return value;
}

/** Source orchestration: Battle.tsx prepareUgoAttack, performAttack/Skill,
 * continuePlayerAction, enemyTurn, beginPlayerTurn, ultimaPuntata and flee.
 * Only Ugo's non-null passive applies; no source JSX or production file is changed.
 */
export function referenceBattleCreate(encounter: any, keys: string[], rng: () => number = Math.random) {
  const state: any = {
    player_hp: encounter.player_stats.health, enemy_hp: encounter.enemy.stats.health,
    max_player_hp: encounter.player_stats.health, player_stats: snake(encounter.player_stats), enemy_stats: encounter.enemy.stats,
    ugo: ugo.createUgoPassives(encounter.card.name), skill_keys: [...keys], skill_defs: snake(encounter.skill_defs),
    skill_index: 0, cooldown: 0, shield: null, trap: null, guaranteed_crit: false, rapidity: null,
    actions_remaining: 0, phase: 'player', outcome: '', event_id: 0,
  };
  const events: any[] = [];
  const helpers = referenceHelpers(state, events, rng);
  if (state.player_stats.speed >= state.enemy_stats.speed) helpers.begin(); else helpers.enemy();
  return { state: snake(state), events };
}

function referenceHelpers(s: any, events: any[], rng: () => number) {
  function event(kind: string, payload: any = {}, duration_ms = 0, view?: any) {
    s.event_id++;
    events.push({ id: s.event_id, kind, payload, visible_state: snake(view ?? s), duration_ms });
  }
  function finish(outcome: string) {
    s.phase = 'finished'; s.outcome = outcome; s.actions_remaining = 0; s.rapidity = null; s.trap = null;
    event('outcome', { outcome }, 350);
  }
  function begin() {
    const before = structuredClone(s);
    const turn = ugo.beginUgoTurn(s.ugo, s.player_hp, s.max_player_hp, s.enemy_hp, rng);
    s.ugo = turn.state; s.player_hp = turn.playerHp;
    if (turn.lethal) { finish('defeat'); return; }
    if (turn.slot) {
      const hidden = structuredClone(s);
      hidden.player_hp = before.player_hp;
      hidden.ugo.luck = before.ugo.luck;
      hidden.ugo.failedSlots = before.ugo.failedSlots;
      hidden.ugo.jackpotUntil = 0;
      hidden.ugo.pairUntil = before.ugo.pairUntil >= turn.state.turn ? before.ugo.pairUntil : 0;
      event('slot', { reels: turn.slot.reels, result: turn.slot.kind, display_ms: 3000 }, 2700, hidden);
      event('status', { text: turn.slot.kind === 'jackpot' ? 'JACKPOT' : turn.slot.kind === 'pair' ? 'Coppia vincente' : 'Slot senza corrispondenza' }, 300);
      if (turn.slot.kind === 'jackpot') event('jackpot', { healed: turn.healed }, 2000);
    }
    event('arena_phase', { phase: ugo.ugoPhase(s.ugo) });
    s.actions_remaining = s.rapidity === 'pending' ? 2 : 1;
    s.rapidity = s.rapidity === 'pending' ? 'active' : null;
    s.phase = 'player';
    event('action_ready');
  }
  function enemy() {
    s.phase = 'enemy';
    event('attack', { side: 'enemy', skill: 'Attacco base' }, 300);
    const hp = s.player_hp;
    const hit = resolveShieldedHit(s.enemy_stats.attack, ugo.ugoStats(s.player_stats, s.ugo).defense, camel(s.shield), rng);
    s.shield = snake(hit.shield);
    const response = resolveTrap(hit.dmg, s.player_hp, s.enemy_hp, s.trap);
    s.player_hp = response.playerHp; s.enemy_hp = response.enemyHp; s.trap = response.trap;
    if (!response.outcome) s.player_hp = ugo.recoverUgoDamage(s.ugo, hp, s.player_hp, s.max_player_hp, s.enemy_hp, 'enemy').playerHp;
    event('hit', { side: 'player', damage: hit.dmg, critical: hit.isCrit, reflected: response.reflected, healed: Math.max(0, s.player_hp - response.playerHp) }, 300);
    s.cooldown = Math.max(0, s.cooldown - 1);
    if (response.outcome) finish(response.outcome); else begin();
  }
  return { event, finish, begin, enemy };
}

export function referenceBattleResolve(input: any, command: any, random: () => number) {
  const s = structuredClone(input); s.ugo = camel(s.ugo);
  const events: any[] = [];
  let draws = 0;
  const rng = () => { draws++; return random(); };
  const { event, finish, enemy } = referenceHelpers(s, events, rng);
  const key = s.skill_keys[s.skill_index];
  const skill = SKILLS[key];
  const type = command.type;
  const rejected = () => ({ accepted: false, state: structuredClone(input), events: [], rng_draws: 0 });
  if (s.phase !== 'player' || s.player_hp <= 0 || s.enemy_hp <= 0 || !['attack', 'skill', 'ultima', 'flee'].includes(type)) return rejected();
  if (type === 'skill' && (s.cooldown > 0 || !skill)) return rejected();
  if (type === 'ultima') {
    if (!ugo.canUseUltima(s.ugo)) return rejected();
    const before = structuredClone(s);
    const result = ugo.useUltima(s.ugo, s.player_hp, s.max_player_hp, rng);
    before.ugo.used = true;
    event('coin', { heads: result.heads, healed: result.healed }, 450, before);
    s.ugo = result.state; s.player_hp = result.playerHp;
    event('status', { text: result.heads ? 'Testa' : 'Croce' });
    event('arena_phase', { phase: ugo.ugoPhase(s.ugo) });
    if (result.lethal) finish('defeat'); else event('action_ready');
    return { accepted: true, state: snake(s), events, rng_draws: draws };
  }
  if (type === 'flee') {
    s.ugo = ugo.markUgoAction(s.ugo); s.actions_remaining = 0; s.rapidity = null;
    if (rng() > 0.4) finish('fled'); else { event('status', { text: 'Fuga fallita' }, 300); enemy(); }
    return { accepted: true, state: snake(s), events, rng_draws: draws };
  }
  const offensive = type === 'attack' || !!skill.multiplier;
  if (offensive) {
    const roll = ugo.rollUgoDie(s.ugo, s.player_hp, s.max_player_hp, rng);
    s.ugo = roll.state; s.player_hp = roll.playerHp;
    if (roll.rolled) event('die', { ...snake(roll.state.die), display_ms: 1600, failed_opening: roll.failedOpening }, roll.opened ? 1600 : 0);
    if (roll.opened) { event('domain', { healed: roll.healed }, 2500); event('arena_phase', { phase: ugo.ugoPhase(s.ugo) }); }
  }
  s.ugo = ugo.markUgoAction(s.ugo);
  event('attack', { side: 'player', skill: type === 'attack' ? 'Attacco' : skill.nome }, 300);
  if (offensive) {
    const hit = calcDamage(ugo.ugoStats(s.player_stats, s.ugo).attack, s.enemy_stats.defense, rng, s.guaranteed_crit, ugo.ugoCritChance(s.player_stats.crit_chance, s.ugo));
    const damage = type === 'skill' ? Math.floor(hit.dmg * skill.multiplier!) : hit.dmg;
    s.enemy_hp -= damage; s.guaranteed_crit = false;
    const gain = ugo.recordUgoHit(s.ugo, hit.isCrit, s.player_hp, s.max_player_hp, s.enemy_hp);
    s.ugo = gain.state; s.player_hp = gain.playerHp;
    event('hit', { side: 'enemy', damage, critical: hit.isCrit, healed: gain.healed, attack_gain: gain.attackGain, luck_gain: gain.luckGain }, 250);
  } else {
    if (skill.healPct) s.player_hp = Math.min(s.max_player_hp, s.player_hp + Math.floor(s.max_player_hp * skill.healPct));
    if (skill.buff) s.shield = snake({ defenseBonus: skill.buff.defense, remainingTurns: skill.buff.duration });
    if (skill.guaranteedCrit) s.guaranteed_crit = true;
    if (skill.doubleAttack) s.rapidity = 'pending';
    if (skill.reflect) s.trap = skill.reflect;
    event('status', { text: skill.nome }, 350);
  }
  if (type === 'skill') { s.cooldown = skill.cd; s.skill_index = (s.skill_index + 1) % s.skill_keys.length; }
  else s.cooldown = Math.max(0, s.cooldown - 1);
  const next = resolvePlayerAction(s.actions_remaining, s.enemy_hp);
  s.actions_remaining = next.actionsRemaining;
  if (next.next === 'victory') finish('victory');
  else if (next.next === 'player') { s.phase = 'player'; event('action_ready'); }
  else { if (s.rapidity === 'active') s.rapidity = null; enemy(); }
  return { accepted: true, state: snake(s), events, rng_draws: draws };
}

export function exportBattleVectors(encounter: any): ReferenceVector[] {
  const vectors: ReferenceVector[] = [];
  function add(target: string, args: any[], values: number[]) {
    let draws = 0;
    const rng = () => values[draws++] ?? 0.9;
    const expected = target === 'create' ? referenceBattleCreate(args[0], args[1], rng) : referenceBattleResolve(args[0], args[1], rng);
    vectors.push({ id: `battle.${target}:${vectors.length}`, target: 'battle.' + target, args: structuredClone(args), random_values: values, expected, expected_rng_draws: draws });
  }
  for (const preset of encounter.skill_presets) {
    const initial = referenceBattleCreate(encounter, preset.keys).state;
    add('create', [encounter, preset.keys], []);
    for (const type of ['attack', 'skill', 'ultima', 'flee', 'unknown']) {
      for (const value of [0, 0.2, 0.9]) add('resolve', [initial, { type }], [value, 0.9, 0.1, 0.9, 0.5]);
    }
    for (const changes of [{ cooldown: 3 }, { enemy_hp: 1 }, { player_hp: 1, enemy_hp: 1, trap: 0.5 }, { guaranteed_crit: true }, { actions_remaining: 2, rapidity: 'active' }, { phase: 'finished', outcome: 'defeat' }]) {
      for (const type of ['attack', 'skill', 'flee']) add('resolve', [{ ...initial, ...changes }, { type }], [0.9, 0.9, 0.9]);
    }
    for (const [field, value] of [['charge', 1], ['domain_until', 1], ['jackpot_until', 2], ['death_at', 2]] as const) {
      const state = structuredClone(initial); state.ugo[field] = value;
      for (const type of ['attack', 'skill']) add('resolve', [state, { type }], [0.99, 0.1, 0.9, 0, 0.5, 0.2]);
    }
    const eligible = { ...initial, ugo: { ...initial.ugo, luck: 60, negatives: 2, failed_slots: 1 } };
    for (const hp of [1, 158, 159, 250, 395]) for (const roll of [0, 0.99]) add('resolve', [{ ...eligible, player_hp: hp }, { type: 'ultima' }], [roll]);
    let state = initial;
    for (let index = 0; index < 16 && !state.outcome; index++) {
      const command = { type: index % 3 === 0 && state.cooldown === 0 ? 'skill' : 'attack' };
      const values = [0.99, 0.1, 0.9, 0, 0.5, 0.2];
      add('resolve', [state, command], values);
      let i = 0; state = referenceBattleResolve(state, command, () => values[i++] ?? 0.9).state;
    }
    const slow = structuredClone(encounter); slow.player_stats.speed = 1;
    add('create', [slow, preset.keys], [0.9]);
  }
  // Captured from the unchanged React combat in a disposable synthetic host.
  const traceEncounter = structuredClone(encounter); traceEncounter.player_stats.attack = 1;
  for (const jackpot of [false, true]) {
    const stream = [.99,.9,.9,.99,0,.9,.9,0,.9,.9,jackpot?0:.99,.5,.2,.3,0,.9,.9,.99,.9,.9,0,.9,.9,.9,.9];
    let cursor = 0;
    let state = referenceBattleCreate(traceEncounter, ['scudo_duramento', 'rigenerazione']).state;
    for (const type of ['attack','attack','attack','attack','attack','ultima','attack','attack']) {
      add('resolve', [state, { type }], stream.slice(cursor));
      state = referenceBattleResolve(state, { type }, () => stream[cursor++] ?? .9).state;
    }
  }
  return vectors;
}

export function exportDemoCases(encounter: any) {
  const cases: any[] = [];
  function add(id: string, label: string, state: any, cues: any[], random_values: number[]) {
    const initial_events = cues.map(([kind,payload,duration_ms]) => {
      state.event_id++;
      return { id: state.event_id, kind, payload, duration_ms, visible_state: structuredClone(state) };
    });
    cases.push({id,label,initial_state:state,initial_events,random_values});
  }
  const normal = () => referenceBattleCreate(encounter, ['scudo_duramento','rigenerazione']).state;
  const domain = normal();
  let i = 0;
  const roll = ugo.rollUgoDie({...camel(domain.ugo),charge:1},domain.player_hp,domain.max_player_hp,()=>[.99,0][i++]);
  domain.ugo=snake(roll.state);domain.player_hp=roll.playerHp;
  add('domain','Prova: Dominio',domain,[['die',{...snake(roll.state.die),display_ms:1600},1600],['domain',{healed:roll.healed},2500],['arena_phase',{phase:'domain'},0],['action_ready',{},0]],[.9,.9,.9]);
  const slot=normal();slot.ugo.turn=2;slot.ugo.domain_until=2;slot.ugo.luck=50;
  add('slot','Prova: Slot e Jackpot',slot,[['arena_phase',{phase:'domain'},0],['status',{text:'Usa Scudo per arrivare alla slot.'},0],['action_ready',{},0]],[.9,0,.5,.9,.9,.9,.9,.9,.9,.9]);
  const jackpot=normal();i=0;
  const turn=ugo.beginUgoTurn({...camel(jackpot.ugo),turn:2,domainUntil:2,luck:50},10,jackpot.max_player_hp,jackpot.enemy_hp,()=>[0,.5][i++]);
  jackpot.ugo=snake(turn.state);jackpot.player_hp=turn.playerHp;
  add('jackpot','Prova: Jackpot / Riposo',jackpot,[['jackpot',{healed:turn.healed},2000],['arena_phase',{phase:'jackpot'},0],['action_ready',{},0]],[.9,.9,.9,.9,.9,.9,.9,.9,.9]);
  const ultima=normal();ultima.ugo={...ultima.ugo,turn:6,luck:75,negatives:2,failed_slots:1,attack_bonus:15};ultima.player_hp=383;ultima.enemy_hp=145;
  add('ultima','Prova: Ultima puntata',ultima,[['status',{text:'Ultima puntata è disponibile prima di agire.'},0],['arena_phase',{phase:'normal'},0],['action_ready',{},0]],[0,.9,.9,.9,.9,.9,.9]);
  return cases;
}

export function exportRuleVectors(): ReferenceVector[] {
  const vectors: ReferenceVector[] = [];
  function add(name: string, args: unknown[], values: number[] = [], random = false) {
    let draws = 0;
    const rng = () => values[draws++] ?? 0.9;
    const method = (ugo as unknown as Record<string, (...args: any[]) => unknown>)[name];
    const expected = method(...structuredClone(args), ...(random ? [rng] : []));
    vectors.push({ id: name + ':' + vectors.length, target: 'ugo.' + name.replace(/[A-Z]/g, c => '_' + c.toLowerCase()), args: snake(args), random_values: values, expected: snake(expected), expected_rng_draws: draws });
  }
  const start = { ...ugo.createUgoPassives('Ugo e Cesarini')!, turn: 1 };
  const eligible = { ...start, luck: 60, negatives: 2, failedSlots: 1 };
  const states = [start, { ...start, charge: 1 }, { ...start, domainUntil: 2 }, { ...start, jackpotUntil: 2, luck: 60 }, { ...start, jackpotUntil: 2, luck: 100 }, { ...start, restUntil: 1 }, { ...start, pairUntil: 2, charge: 1 }, { ...start, curse: true, attackBonus: 66 }, { ...start, turn: 2, domainUntil: 2, luck: 50, attackBonus: 30 }, { ...start, turn: 4, jackpotUntil: 4, charge: 1 }, { ...start, turn: 2, deathAt: 3, domainUntil: 2, jackpotUntil: 2 }, { ...start, domainUntil: 2, pairUntil: 2, attackBonus: 66, curse: true, die: { face: 6, attack: 80, defense: 50, luckGain: 40, positive: true } }];
  add('createUgoPassives', ['Ugo e Cesarini']);
  add('createUgoPassives', ['Ugo Verola']);
  for (const state of states) {
    add('markUgoAction', [state]);
    add('markUgoAction', [{ ...state, acted: true }]);
    add('ugoPhase', [state]);
    add('ugoTurns', [state]);
    add('ugoStats', [{ attack: 100, health: 100, defense: 100, speed: 20 }, state]);
    add('ugoCritChance', [0.15, state]);
    for (const value of [0, 0.17, 0.34, 0.51, 0.68, 0.99, 1, -1]) {
      add('rollUgoDie', [state, 41, 100], [value, 0.1], true);
      add('rollUgoDie', [state, 41, 100], [value, 0.9], true);
    }
    const rolled = ugo.rollUgoDie(state, 80, 100, () => 0.2).state;
    add('rollUgoDie', [rolled, 80, 100], [], true);
    for (const hp of [0, 10, 99]) {
      for (const enemy of [0, 1000]) {
        for (const value of [0, 0.2, 0.9]) add('beginUgoTurn', [state, hp, 100, enemy], [value, 0.5, 0.2, 0.3], true);
        for (const critical of [false, true]) add('recordUgoHit', [state, critical, hp, 100, enemy]);
      }
    }
  }
  for (const luck of [-1, 0, 60, 100, 101]) add('slotProbabilities', [luck]);
  const invalid = [{ ...eligible, luck: 59 }, { ...eligible, negatives: 1 }, { ...eligible, failedSlots: 0 }, { ...eligible, used: true }, { ...eligible, acted: true }];
  for (const state of [eligible, { ...eligible, charge: 1, domainUntil: 2, pairUntil: 2, attackBonus: 66 }, ...invalid]) {
    add('canUseUltima', [state]);
    for (const hp of [1, 40, 41, 60, 100]) for (const value of [0, 0.49, 0.5, 0.99]) add('useUltima', [state, hp, 100], [value], true);
  }
  for (const source of ['enemy', 'enemy-reflect', 'enemy-dot', 'self']) {
    for (const state of [start, { ...start, jackpotUntil: 2 }]) {
      for (const after of [0, 27, 49, 50]) for (const enemy of [0, 1000]) add('recoverUgoDamage', [state, 50, after, 100, enemy, source]);
    }
  }
  add('recordUgoHit', [start, true, 40, 99, 1000]);
  add('recoverUgoDamage', [{ ...start, jackpotUntil: 2 }, 110, 99, 100, 1000, 'enemy']);
  add('ugoCritChance', [0.99, { ...start, jackpotUntil: 2 }]);
  add('beginUgoTurn', [{ ...start, domainUntil: 1 }, 40, 99, 1000], [0.2, 0.5, 0.2, 0.3], true);
  add('ugoStats', [{ attack: 100, health: 100, defense: 100, speed: 20 }, null]);
  add('ugoCritChance', [0.1, null]);
  return vectors;
}
