import type { Stats } from './stats';
import type { Rng } from './gacha';
import {
  createMichelePassives,
  passiveStats,
  resolveMicheleAttack,
  resolveMicheleResponse,
  completeMicheleTransformation,
  type MichelePassives,
} from './michele-passives';
import {
  createMicheleBrunoPassives,
  duoStats,
  consumeBreeze,
  queueBreeze,
  recordDuoAction,
  type MicheleBrunoPassives,
} from './michele-bruno-passives';
import {
  createStepanCesariniPassives,
  resolveStepanAttack,
  resolveRimpatriata,
  type StepanCesariniPassives,
} from './stepan-cesarini-passives';
import {
  createAntonioPassives,
  antonioStats,
  beginAntonioTurn,
  consumePopolano,
  applyCanineBleed,
  endAntonioTurn,
  checkCanineActivation,
  completeCanineActivation,
  type AntonioPassives,
} from './antonio-passives';
import {
  createUgoPassives,
  ugoStats,
  ugoCritChance,
  ugoPhase,
  beginUgoTurn,
  rollUgoDie,
  canAutoUltimaFinisher,
  useUltima,
  markUgoAction,
  recordUgoHit,
  recoverUgoDamage,
  type UgoState,
} from './ugo-cesarini-passives';
import type { RosterFX } from '../data/roster-passives';
import {
  beginRosterPlayerTurn,
  createRosterPassives,
  rosterStats,
  resolveRosterAttack,
  resolveRosterResponse,
  resolveRosterTurnEnd,
  type RosterState,
} from './roster-passives';

export type GhostPopKind = RosterFX | 'breeze' | 'tasks' | 'popolano' | 'founder';

export interface GhostCue {
  pop?: { kind: GhostPopKind; label: string };
  log?: string;
  popup?: { side: 'player' | 'enemy'; text: string; tone: 'normal' | 'heal' | 'confusion' };
}

export interface GhostCharPassives {
  passives: MichelePassives | null;
  duo: MicheleBrunoPassives | null;
  stepan: StepanCesariniPassives | null;
  antonio: AntonioPassives | null;
  ugo: UgoState | null;
  roster: RosterState | null;
}

export function createGhostCharPassives(enemyName: string, enabled: boolean): GhostCharPassives {
  return {
    passives: enabled ? createMichelePassives(enemyName) : null,
    duo: enabled ? createMicheleBrunoPassives(enemyName) : null,
    stepan: enabled ? createStepanCesariniPassives(enemyName) : null,
    antonio: enabled ? createAntonioPassives(enemyName) : null,
    ugo: enabled ? createUgoPassives(enemyName) : null,
    roster: enabled ? createRosterPassives(enemyName) : null,
  };
}

export function ghostEffectiveStats<T extends Stats>(base: T, ec: GhostCharPassives): T {
  return rosterStats(
    ugoStats(
      antonioStats(
        duoStats(passiveStats(base, ec.passives), ec.duo),
        ec.antonio,
        !!ec.antonio,
      ),
      ec.ugo,
    ),
    ec.roster,
  );
}

export function ghostCritChance(baseCrit: number, ec: GhostCharPassives): number {
  return ugoCritChance(baseCrit, ec.ugo);
}

export function resolveGhostTurnStart(params: {
  ec: GhostCharPassives;
  enemyName: string;
  enemyBaseStats: Stats;
  enemyHp: number;
  enemyMaxHp: number;
  playerHp: number;
  playerDefense: number;
  healMult: number;
  rng?: Rng;
}): { ec: GhostCharPassives; enemyHp: number; lethal: boolean; cues: GhostCue[] } {
  const rng = params.rng ?? Math.random;
  const ec: GhostCharPassives = { ...params.ec };
  let enemyHp = params.enemyHp;
  const cues: GhostCue[] = [];

  if (ec.duo) {
    const gBreeze = consumeBreeze(ec.duo, enemyHp, params.enemyMaxHp, params.playerHp);
    ec.duo = gBreeze.state;
    if (gBreeze.healed > 0) {
      const gHeal = Math.min(params.enemyMaxHp - enemyHp, Math.floor(gBreeze.healed * params.healMult));
      if (gHeal > 0) {
        enemyHp += gHeal;
        cues.push({
          popup: { side: 'enemy', text: `+${gHeal}`, tone: 'heal' },
          pop: { kind: 'breeze', label: `${params.enemyName} · Brezza +${gHeal} HP` },
          log: `👾 ${params.enemyName} · Leggera Brezza Amichevole: +${gHeal} HP.`,
        });
      }
    }
  }

  if (ec.roster) {
    ec.roster = beginRosterPlayerTurn(ec.roster);
  }

  if (ec.antonio) {
    ec.antonio = beginAntonioTurn(ec.antonio).state;
  }

  if (ec.ugo) {
    const gTurn = beginUgoTurn(ec.ugo, enemyHp, params.enemyMaxHp, params.playerHp, rng);
    ec.ugo = gTurn.state;
    enemyHp = gTurn.playerHp;
    if (gTurn.lethal) {
      cues.push({ log: `💀 ${params.enemyName} · Scadenza Ultima puntata: HP azzerati!` });
      return { ec, enemyHp: 0, lethal: true, cues };
    }
    if (gTurn.slot) {
      if (gTurn.healed > 0) cues.push({ popup: { side: 'enemy', text: `+${gTurn.healed}`, tone: 'heal' } });
      const slotLabel = gTurn.slot.kind === 'jackpot' ? 'JACKPOT' : gTurn.slot.kind === 'pair' ? 'Coppia' : 'Slot mancata';
      cues.push({
        pop: { kind: gTurn.slot.kind === 'miss' ? 'surge' : 'siphon', label: `${params.enemyName} · ${slotLabel}` },
        log: `🎰 ${params.enemyName} · Slot del dominio: ${slotLabel}${gTurn.healed > 0 ? ` (+${gTurn.healed} HP)` : ''}.`,
      });
    }
    if (canAutoUltimaFinisher(ec.ugo, enemyHp, params.enemyMaxHp, params.enemyBaseStats, params.playerHp, params.playerDefense)) {
      const gUlt = useUltima(ec.ugo, enemyHp, params.enemyMaxHp, rng);
      ec.ugo = gUlt.state;
      enemyHp = gUlt.playerHp;
      if (gUlt.healed > 0) cues.push({ popup: { side: 'enemy', text: `+${gUlt.healed}`, tone: 'heal' } });
      cues.push({
        pop: { kind: gUlt.heads ? 'growth' : 'surge', label: `${params.enemyName} · Ultima (${gUlt.heads ? 'Testa' : 'Croce'})` },
        log: `🪙 ${params.enemyName} · Ultima puntata: ${gUlt.heads ? 'Testa (Jackpot!)' : 'Croce (DEF −15%)'}.`,
      });
      if (gUlt.lethal) {
        return { ec, enemyHp: 0, lethal: true, cues };
      }
    }
    const gDie = rollUgoDie(ec.ugo, enemyHp, params.enemyMaxHp, rng);
    ec.ugo = gDie.state;
    enemyHp = gDie.playerHp;
    if (gDie.opened) {
      if (gDie.healed > 0) cues.push({ popup: { side: 'enemy', text: `+${gDie.healed}`, tone: 'heal' } });
      cues.push({
        pop: { kind: 'growth', label: `${params.enemyName} · Dominio aperto!` },
        log: `🌀 ${params.enemyName} apre il Dominio (+${gDie.healed} HP, ATK +15%, DEF +20%)!`,
      });
    } else if (gDie.rolled && gDie.state.die) {
      cues.push({ log: `🎲 ${params.enemyName} · Dado ${gDie.state.die.face} (Fortuna ${gDie.state.luck}%).` });
    }
  }

  return { ec, enemyHp, lethal: false, cues };
}

export function resolveGhostAttackPassives(params: {
  ec: GhostCharPassives;
  enemyName: string;
  dmg: number;
  enemyHp: number;
  enemyMaxHp: number;
  playerHp: number;
  playerMaxHp: number;
}): { ec: GhostCharPassives; dmg: number; enemyHp: number; cues: GhostCue[] } {
  const ec: GhostCharPassives = { ...params.ec };
  let dmg = params.dmg;
  let enemyHp = params.enemyHp;
  const cues: GhostCue[] = [];

  if (ec.antonio) {
    cues.push({ pop: { kind: 'popolano', label: `${params.enemyName} · Popolano +${15 * (ec.antonio.skillStep + 1)}%` } });
    ec.antonio = consumePopolano(ec.antonio);
  }
  if (ec.passives) {
    const gDirect = resolveMicheleAttack(ec.passives, dmg);
    ec.passives = gDirect.state;
    if (gDirect.empowered) {
      dmg = gDirect.damage;
      cues.push({
        pop: { kind: 'surge', label: `${params.enemyName} · Il Terzo +33%` },
        log: `⚡ ${params.enemyName} · Il Terzo: colpo potenziato +33%!`,
      });
    }
  }
  if (ec.roster) {
    const gRoster = resolveRosterAttack(ec.roster, dmg, enemyHp, params.playerHp, params.enemyMaxHp, params.playerMaxHp);
    ec.roster = gRoster.state;
    dmg = gRoster.damage;
    if (gRoster.healed > 0) {
      enemyHp = Math.min(params.enemyMaxHp, enemyHp + gRoster.healed);
      cues.push({ popup: { side: 'enemy', text: `+${gRoster.healed}`, tone: 'heal' } });
    }
    for (const ev of gRoster.events) {
      cues.push({
        pop: { kind: ev.kind, label: `${params.enemyName} · ${ev.label}` },
        log: `👾 ${params.enemyName} · ${ev.label}`,
      });
    }
  }
  if (ec.stepan) {
    const gStepan = resolveStepanAttack(ec.stepan, dmg, enemyHp, params.playerHp);
    ec.stepan = gStepan.state;
    dmg = gStepan.damage;
    if (gStepan.selfDamage > 0) {
      enemyHp = Math.max(0, enemyHp - gStepan.selfDamage);
      cues.push({ popup: { side: 'enemy', text: `-${gStepan.selfDamage}`, tone: 'confusion' } });
    }
  }

  return { ec, dmg, enemyHp, cues };
}

export function resolveGhostPostAttack(params: {
  ec: GhostCharPassives;
  enemyName: string;
  isCrit: boolean;
  enemyHp: number;
  enemyMaxHp: number;
  playerHp: number;
}): { ec: GhostCharPassives; enemyHp: number; playerHp: number; cues: GhostCue[] } {
  const ec: GhostCharPassives = { ...params.ec };
  let enemyHp = params.enemyHp;
  let playerHp = params.playerHp;
  const cues: GhostCue[] = [];

  if (ec.duo) {
    const wasDone = ec.duo.completed;
    ec.duo = recordDuoAction(ec.duo, 'attack');
    if (!wasDone && ec.duo?.completed) {
      cues.push({
        pop: { kind: 'tasks', label: `${params.enemyName} · Compiti completati +20%` },
        log: `👾 ${params.enemyName} completa Compiti da svolgere (+20% ATK/DIF)!`,
      });
    }
  }
  if (ec.antonio) {
    const waitingBleed = ec.antonio.bleedReady;
    ec.antonio = applyCanineBleed(ec.antonio, enemyHp, params.playerHp);
    if (waitingBleed && ec.antonio?.bleedTurns === 3) {
      cues.push({ log: `👾 ${params.enemyName} · Rinforzi canini applicano sanguinamento (−10% ATK)!` });
    }
    ec.antonio = endAntonioTurn(ec.antonio);
  }
  if (ec.ugo && enemyHp > 0) {
    ec.ugo = markUgoAction(ec.ugo);
    const gHit = recordUgoHit(ec.ugo, params.isCrit, enemyHp, params.enemyMaxHp, params.playerHp);
    ec.ugo = gHit.state;
    enemyHp = gHit.playerHp;
    if (gHit.healed > 0) cues.push({ popup: { side: 'enemy', text: `+${gHit.healed}`, tone: 'heal' } });
  }

  if (ec.roster && enemyHp > 0 && playerHp > 0) {
    const ira = resolveRosterTurnEnd(ec.roster, enemyHp, playerHp, params.enemyMaxHp);
    if (ira.events.length) {
      ec.roster = ira.state;
      enemyHp = ira.playerHp;
      playerHp = ira.enemyHp;
      if (ira.healed > 0) cues.push({ popup: { side: 'enemy', text: `+${ira.healed}`, tone: 'heal' } });
      if (ira.damage > 0) cues.push({ popup: { side: 'player', text: `-${ira.damage}`, tone: 'normal' } });
      for (const ev of ira.events) {
        cues.push({
          pop: { kind: ev.kind, label: `${params.enemyName} · ${ev.label}` },
          log: `🔥 ${params.enemyName} · ${ev.label}`,
        });
      }
    }
  }

  return { ec, enemyHp, playerHp, cues };
}

export function resolveGhostIncomingResponse(params: {
  ec: GhostCharPassives;
  enemyName: string;
  dmg: number;
  enemyHpBefore: number;
  enemyHpAfterRaw: number;
  enemyMaxHp: number;
  playerHp: number;
}): { ec: GhostCharPassives; dmg: number; enemyHp: number; playerHp: number; cues: GhostCue[] } {
  const ec: GhostCharPassives = { ...params.ec };
  let dmg = params.dmg;
  let enemyHp = params.enemyHpAfterRaw;
  let playerHp = params.playerHp;
  const cues: GhostCue[] = [];

  if (ec.roster) {
    const gResp = resolveRosterResponse(ec.roster, dmg, params.enemyHpBefore, playerHp, params.enemyMaxHp);
    ec.roster = gResp.state;
    dmg = gResp.damage;
    enemyHp = gResp.playerHp;
    playerHp = gResp.enemyHp;
    if (gResp.healed > 0) cues.push({ popup: { side: 'enemy', text: `+${gResp.healed}`, tone: 'heal' } });
    if (gResp.reflected > 0) cues.push({ popup: { side: 'player', text: `-${gResp.reflected}`, tone: 'normal' } });
    for (const ev of gResp.events) {
      cues.push({
        pop: { kind: ev.kind, label: `${params.enemyName} · ${ev.label}` },
        log: `👾 ${params.enemyName} · ${ev.label}`,
      });
    }
  } else if (ec.passives) {
    const gMichele = resolveMicheleResponse(ec.passives, dmg, params.enemyHpBefore, playerHp, params.enemyMaxHp, null);
    ec.passives = gMichele.state;
    enemyHp = gMichele.playerHp;
    if (gMichele.founderActivated) {
      cues.push({
        pop: { kind: 'founder', label: `${params.enemyName} · Fondatore (1 HP)` },
        log: `👾 ${params.enemyName} resiste al colpo letale con Fondatore (1 HP)!`,
      });
    }
    if (ec.passives?.form === 'charging' && enemyHp > 0) {
      const gTrans = completeMicheleTransformation(ec.passives, enemyHp, params.enemyMaxHp);
      ec.passives = gTrans.state;
      enemyHp = gTrans.playerHp;
      if (gTrans.healed > 0) cues.push({ popup: { side: 'enemy', text: `+${gTrans.healed}`, tone: 'heal' } });
      cues.push({
        pop: { kind: 'surge', label: `${params.enemyName} · Risveglio (+${gTrans.healed} HP)` },
        log: `👾 ${params.enemyName} · Risveglio: +${gTrans.healed} HP, ATK +66%, DEF +33%!`,
      });
    }
  }

  const ghostDamageTaken = Math.max(0, params.enemyHpBefore - enemyHp);
  if (ec.duo && enemyHp > 0) {
    ec.duo = queueBreeze(ec.duo, ghostDamageTaken, params.enemyMaxHp);
  }
  if (ec.antonio && enemyHp > 0) {
    const gCanine = checkCanineActivation(ec.antonio, enemyHp, playerHp, params.enemyMaxHp, ghostDamageTaken);
    if (gCanine.activated) {
      ec.antonio = completeCanineActivation(gCanine.state);
      cues.push({
        pop: { kind: 'surge', label: `${params.enemyName} · Rinforzi canini!` },
        log: `👾 ${params.enemyName} attiva Rinforzi canini (ATK +30%)!`,
      });
    }
  }
  if (ec.stepan && enemyHp > 0 && playerHp > 0) {
    const gRem = resolveRimpatriata(ec.stepan, enemyHp, playerHp, params.enemyMaxHp, ghostDamageTaken);
    ec.stepan = gRem.state;
    if (gRem.activated && gRem.healed > 0) {
      enemyHp = gRem.playerHp;
      cues.push({
        popup: { side: 'enemy', text: `+${gRem.healed}`, tone: 'heal' },
        pop: { kind: 'surge', label: `${params.enemyName} · Rimpatriata +${gRem.healed} HP` },
        log: `👾 ${params.enemyName} · Rimpatriata: +${gRem.healed} HP!`,
      });
    }
  }
  if (ec.ugo && enemyHp > 0 && playerHp > 0) {
    const gRegen = recoverUgoDamage(ec.ugo, params.enemyHpBefore, enemyHp, params.enemyMaxHp, playerHp, 'enemy');
    if (gRegen.healed > 0) {
      enemyHp = gRegen.playerHp;
      cues.push({
        popup: { side: 'enemy', text: `+${gRegen.healed}`, tone: 'heal' },
        pop: { kind: 'siphon', label: `${params.enemyName} · REGEN +${gRegen.healed} HP` },
        log: `👾 ${params.enemyName} · REGEN Jackpot: +${gRegen.healed} HP!`,
      });
    }
  }

  return { ec, dmg, enemyHp, playerHp, cues };
}

export function buildGhostEnemyPips(ec: GhostCharPassives): Array<{ label: string; state: 'ready' | 'active' | 'spent' }> {
  const pips: Array<{ label: string; state: 'ready' | 'active' | 'spent' }> = [];
  if (ec.passives) {
    pips.push({ label: `Il Terzo ${ec.passives.attacks}/3`, state: ec.passives.attacks === 2 ? 'ready' : 'active' });
    pips.push({
      label: ec.passives.form === 'ssj3' ? 'Risveglio attivo' : ec.passives.founderUsed ? 'Fondatore usato' : 'Fondatore pronto',
      state: ec.passives.form === 'ssj3' ? 'active' : ec.passives.founderUsed ? 'spent' : 'ready',
    });
  } else if (ec.antonio) {
    pips.push({ label: `Popolano +${15 * (ec.antonio.skillStep + 1)}%`, state: 'active' });
    pips.push({
      label: ec.antonio.reinforcements === 'active' ? 'Rinforzi attivi' : ec.antonio.reinforcements === 'spent' ? 'Rinforzi usati' : 'Rinforzi pronti',
      state: ec.antonio.reinforcements === 'active' ? 'active' : ec.antonio.reinforcements === 'spent' ? 'spent' : 'ready',
    });
  } else if (ec.duo) {
    pips.push({ label: ec.duo.completed ? 'Compiti +20%' : 'Compiti in corso', state: ec.duo.completed ? 'active' : 'ready' });
    pips.push({ label: 'Brezza attiva', state: 'ready' });
  } else if (ec.stepan) {
    pips.push({ label: `Combo ${ec.stepan.attacks}/3`, state: ec.stepan.attacks < 3 ? 'active' : 'spent' });
  } else if (ec.ugo) {
    const gPhase = ugoPhase(ec.ugo);
    pips.push({
      label: gPhase === 'jackpot' ? 'JACKPOT' : gPhase === 'domain' ? 'Dominio' : `Fortuna ${ec.ugo.luck}%`,
      state: gPhase === 'jackpot' || gPhase === 'domain' ? 'ready' : 'active',
    });
    pips.push({ label: `ATK +${ec.ugo.attackBonus}%`, state: ec.ugo.attackBonus > 0 ? 'active' : 'ready' });
  } else if (ec.roster) {
    pips.push({ label: 'Passive attive', state: 'active' });
  }
  return pips;
}
