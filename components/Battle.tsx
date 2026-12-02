'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import GodotBattleView from './GodotBattleView';
import { GODOT_ACTION_MS, godotAttackContact, godotResultDelay, PauseReasons, recordGodotOutcome, selectGodotSnapshot, supportsGodotBattle, type LiveAttackPassive, type LiveCue, type LiveBattleInput } from '@/lib/godot-battle';
import { BattleTimeline } from '@/lib/battle-timeline';
import { createUgoPassives, ugoStats, ugoCritChance, beginUgoTurn, rollUgoDie, recordUgoHit, recoverUgoDamage, useUltima, canAutoUltimaFinisher, markUgoAction, ugoPhase, ugoTurns, isUgoDomain, isUgoJackpot, isUgoRest } from '@/lib/game/ugo-cesarini-passives';
import { createUgoAudio } from '@/lib/ugo-audio';
import { UGO_DICE_MS, UGO_DOMAIN_MS, UGO_DOMAIN_WORDS, type UgoVisualEvent, type UgoVisualKind } from '@/lib/ugo-fx';
import UgoFeverCanvas from './UgoFeverCanvas';
import { UgoHakariAura, UgoJackpotAtmosphere, UgoJackpotBanner } from './UgoHakariPresentation';
import UgoPassivesHUD, { UgoCardBadges } from './UgoPassivesHUD';
import './redesign/ugo.css';
import './redesign/ugo-hud.css';
import './redesign/ugo-hakari.css';
import { useEffect, useId, useReducer, useRef, useState } from 'react';
import { useGame } from './GameProvider';
import BattleRewards from './BattleRewards';
import BattleLobby from './redesign/BattleLobby';
import BattleCommands from './BattleCommands';
import PassiveCombatFeedback, {type PassiveFeedbackEvent, type PassiveFeedbackKind} from './PassiveCombatFeedback';
import { BattleScenery } from './BattleScenery';
import SafeImg from './SafeImg';
import CatalogFrame from './redesign/CatalogFrame';
import { Glyph } from './redesign/RisonanzaUI';
import { CardAura } from './redesign/CardAura';
import { rarityPresentation } from '@/lib/rarity-presentation';
import './redesign/combat.css';
import './redesign/arena.css';
import './redesign/battle-result.css';
import './redesign/michele.css';
import './redesign/passives.css';
import { actionReady, damageRange, skillPreview, formatCombatStat } from './redesign/combat-presentation';
import { imageUrl } from '@/lib/assets';
import { findCard } from '@/lib/data/cards';
import { isOwned, ownedCards } from '@/lib/game/collection';
import type { Enemy } from '@/lib/data/enemies';
import { SKILLS, type SkillDef } from '@/lib/data/skills';
import { battleSkillKeys, passiveOnlyCombat } from '@/lib/game/combat-mode';
import {createRosterPassives,beginRosterPlayerTurn,rosterStats,rosterAttackDamage,rosterIncomingDamage,resolveRosterAttack,resolveRosterResponse,resolveRosterTurnEnd,type RosterEvent} from '@/lib/game/roster-passives';
import { BOSS_CHANCE, BATTLE_ZONES, TRAINING_ZONE, type Zone } from '@/lib/data/zones';
import { encounterRewards } from '@/lib/game/battle-rewards';
import { createSceneAudio } from '@/lib/scene-audio';
import { COMBAT_SOUNDS } from '@/lib/game-sounds';
import type { Stats } from '@/lib/game/stats';
import { resolveShieldedHit, shieldDefense, type ShieldEffect } from '@/lib/game/shield';
import { createAntonioPassives, antonioStats, consumePopolano, checkCanineActivation, completeCanineActivation, beginAntonioTurn, endAntonioTurn, applyCanineBleed, resolveCanineBleed, canineEnemyAttack, clearAntonioEffects, ANTONIO_IMAGE, CANINE_TRANSFORMATION_MS } from '@/lib/game/antonio-passives';
import { CanineActivation, CanineAura, AntonioPassivesProgress, CanineBleedStatus } from './AntonioReinforcements';
import './redesign/antonio.css';
import { createStepanCesariniPassives, resolveStepanAttack, resolveRimpatriata } from '@/lib/game/stepan-cesarini-passives';
import { resolvePlayerAction } from '@/lib/game/player-actions';
import { createMicheleBrunoPassives, recordDuoAction, duoStats, queueBreeze, consumeBreeze, clearDuoPassives } from '@/lib/game/michele-bruno-passives';
import { createMichelePassives, passiveStats, resolveMicheleAttack, resolveMicheleResponse, completeMicheleTransformation, TRANSFORMATION_MS, SSJ3_IMAGE } from '@/lib/game/michele-passives';
import { createTransformationAudio, type TransformationAudio } from '@/lib/transformation-audio';
import { getAudioMuted, setAudioMuted } from '@/lib/audio-prefs';
import CharacterPassivesPanel, { DuoPassivesProgress, StepanPassivesProgress } from './CharacterPassivesPanel';
import MicheleTransformation from './MicheleTransformation';
import MicheleKiAura from './MicheleKiAura';
import {
  applyPotionHeal,
  calcDamage,
  nextZone,
  pickEnemy,
  playerBattleStats,
  resolveBattleZone,
  applyBattleOutcome,
  type VictoryResult,
} from '@/lib/game/battle';

const DEFAULT_CARD = 'Michele Castaldo';

interface Props {
  cardName?: string;
  zoneId?: string;
}

/** Il nemico si sceglie a caso solo sul client, dopo il mount, per non rompere l'hydration. */
export default function Battle({ cardName, zoneId }: Props) {
  const game = useGame();
  const card = findCard(cardName ?? DEFAULT_CARD);
  const name = card?.name ?? DEFAULT_CARD;
  const owned = !!card && isOwned(game.collection, card.name);
  const { zone, allowed } = resolveBattleZone(zoneId, game.save.level);
  const [round, setRound] = useState(0);
  const [transformationSound, setTransformationSound] = useState(() => ({ volume: .5, muted: getAudioMuted() }));
  const key = `${name}|${zone.id}|${round}`;
  const [picked, setPicked] = useState<{ key: string; enemy: Enemy } | null>(null);

  useEffect(() => {
    if (!game.ready || !owned || !allowed) {
      setPicked(null);
      return;
    }
    setPicked({ key, enemy: pickEnemy(zone) });
  }, [key, zone, game.ready, owned, allowed]);

  if (!game.ready) return <CatalogFrame activePath="/battle"><p role="status">Preparazione del combattimento…</p></CatalogFrame>;
  if (!cardName && !zoneId) return (
    <CatalogFrame activePath="/battle"><BattleLobby roster={ownedCards(game.collection)} /></CatalogFrame>
  );
  if (!owned) return (
    <CatalogFrame activePath="/battle">
      <h1>{card ? 'Carta non sbloccata' : 'Carta non disponibile'}</h1>
      <p>{card ? `Sblocca ${card.name} nelle evocazioni per usarla in combattimento.` : 'Questa carta non è presente nel catalogo.'}</p>
      <Link href="/summon">Vai alle evocazioni</Link>{' · '}<Link href="/collection">Scegli dalla tua collezione</Link>
    </CatalogFrame>
  );
  if (!allowed) return (
    <CatalogFrame activePath="/battle">
      <h1>Zona bloccata</h1>
      <p>Questa zona richiede il livello {zone.livelloMin}. Il tuo livello è {game.save.level}.</p>
      <Link href={`/battle?card=${encodeURIComponent(name)}&zone=foresta`}>Torna alla Foresta</Link>
    </CatalogFrame>
  );
  if (!picked || picked.key !== key) return <CatalogFrame activePath="/battle"><p role="status">Preparazione del combattimento…</p></CatalogFrame>;
  return (
    <CatalogFrame activePath="/battle"><Fight
      key={key}
      name={name}
      player={playerBattleStats(card, game.equipmentOwnership)}
      zone={zone}
      enemy={picked.enemy}
      transformationSound={transformationSound}
      onTransformationSound={setTransformationSound}
      onRetry={() => { setPicked(null); setRound((r) => r + 1); }}
    /></CatalogFrame>
  );
}

interface FightProps {
  name: string;
  player: ReturnType<typeof playerBattleStats>;
  zone: Zone;
  enemy: Enemy;
  onRetry: () => void;
  transformationSound: { volume: number; muted: boolean };
  onTransformationSound: (settings: { volume: number; muted: boolean }) => void;
}

interface LogEntry { id: number; text: string }
interface Popup { id: number; side: 'player' | 'enemy'; text: string; tone: 'normal' | 'crit' | 'heal' | 'confusion' | 'bleed' }
interface Outcome { lostXp?: number; training?: boolean; victory: boolean; result?: VictoryResult; next: Zone | null }

function randomSkillKeys(): string[] {
  return Object.keys(SKILLS).sort(() => Math.random() - 0.5).slice(0, 2);
}

function Fight({ name, player: initialPlayer, zone, enemy, onRetry, transformationSound, onTransformationSound }: FightProps) {
  const game = useGame();
  const router = useRouter();
  const [player] = useState(() => initialPlayer);
  const training = zone.id === TRAINING_ZONE.id;
  const rewards = encounterRewards(zone, enemy);
  const secretWeight = (zone.rewards?.rarities.find(r => r.rarity === 'segreto')?.weight ?? 0) / 100;
  const passiveOnly = passiveOnlyCombat(name);
  const [skillKeys] = useState<readonly string[]>(() => battleSkillKeys(name, randomSkillKeys));
  const liveSession = useId();
  const [liveActive,setLiveActive] = useState(false);
  const liveActiveRef = useRef(false);
  const pauseReasons = useRef(new PauseReasons());
  const liveCues = useRef<LiveCue[]>([]);
  const b = useRef({
    godotLoading: false,
    liveOutcome: '' as LiveBattleInput['outcome'],
    playerHp: player.health,
    enemyHp: enemy.stats.health,
    playerTurn: false,
    over: false,
    cooldown: 0,
    skillIdx: 0,
    shield: null as ShieldEffect | null,
    guaranteedCrit: false,
    trap: null as number | null,
    rapidity: null as 'pending' | 'active' | null,
    actionsRemaining: 0,
    passives: createMichelePassives(name),
    duo: createMicheleBrunoPassives(name),
    stepan: createStepanCesariniPassives(name),
    antonio: createAntonioPassives(name),
    ugo: createUgoPassives(name),
    roster: createRosterPassives(name),
    ugoScene: null as string | null,
    transforming: false,
  });
  const [, render] = useReducer((n: number) => n + 1, 0);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [popups, setPopups] = useState<Popup[]>([]);
  const [passiveFeedback, setPassiveFeedback] = useState<PassiveFeedbackEvent|null>(null);
  const [shaking, setShaking] = useState<'player' | 'enemy' | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [enemyImgFailed, setEnemyImgFailed] = useState(false);
  const timers = useRef<number[]>([]);
  const seq = useRef(0);
  const transformationAudio = useRef<TransformationAudio | null>(null);
  const combatAudio = useRef<ReturnType<typeof createSceneAudio<keyof typeof COMBAT_SOUNDS>> | null>(null);
  const ugoClock = useRef<BattleTimeline | null>(null);
  const ugoAudio = useRef<ReturnType<typeof createUgoAudio> | null>(null);
  const ugoEvents = useRef<UgoVisualEvent[]>([]);
  const ugoDeath = useRef(false);
  const { volume: transformationVolume, muted: transformationMuted } = transformationSound;

  useEffect(() => {
    if (b.current.ugo) return;
    const audio = createSceneAudio(COMBAT_SOUNDS);
    audio.setVolume(transformationSound.volume); audio.setMuted(transformationSound.muted);
    combatAudio.current = audio; audio.preload();
    return () => { audio.dispose(); combatAudio.current = null; };
  }, []);

  useEffect(() => {
    if (!b.current.passives) return;
    const audio = createTransformationAudio();
    audio.setVolume(transformationSound.volume);
    audio.setMuted(transformationSound.muted);
    transformationAudio.current = audio;
    return () => { audio.dispose(); transformationAudio.current = null; };
  }, []);

  useEffect(() => {
    if (!b.current.ugo && !supportsGodotBattle(name,enemy.nome,zone.id)) return;
    const clock = new BattleTimeline();
    const audio = b.current.ugo ? createUgoAudio() : null;
    ugoClock.current = clock; ugoAudio.current = audio;
    audio?.setVolume(transformationSound.volume); audio?.setMuted(transformationSound.muted); audio?.preload();
    const visibility = () => { pauseReasons.current.set('hidden',document.hidden); if (pauseReasons.current.paused) clock.pause(); else clock.resume(); render(); };
    document.addEventListener('visibilitychange', visibility); visibility();
    return () => { clock.dispose(); audio?.dispose(); document.removeEventListener('visibilitychange', visibility); ugoClock.current = null; ugoAudio.current = null; };
  }, []);

  const later = (fn: () => void, ms: number) => {
    if (ugoClock.current) ugoClock.current.schedule(fn, ms);
    else timers.current.push(window.setTimeout(fn, ms));
  };
  function emitLive(kind:'attack'|'skill'|'impact'|'transformation'|'founder'|'canine-entry',side:'player'|'enemy',duration=350,passive?:LiveAttackPassive) {
    if (!ugoClock.current || b.current.over) return;
    liveCues.current.push({id:++seq.current,kind,side,at:ugoClock.current.now(),duration,...(passive?{passive}:{})});
    if(liveCues.current.length>24)liveCues.current.shift();
  }
  function pauseLive(reason:'godot-loading',paused:boolean){
    if(b.current.godotLoading===paused)return;
    b.current.godotLoading=paused;pauseReasons.current.set(reason,paused);
    if(paused)ugoAudio.current?.cutTail();
    if(pauseReasons.current.paused)ugoClock.current?.pause();else ugoClock.current?.resume();
    render();
  }
  function liveSnapshot(){
    const state=b.current,stats=combatStats();
    const current=skillKeys.length?SKILLS[skillKeys[state.skillIdx%skillKeys.length]]:null;
    return selectGodotSnapshot({
      scene:{zoneId:zone.id,isBoss:rewards.isBoss},
      playerForm:state.passives?.form??'base',
      canineActive:state.antonio?.reinforcements==='active',
      player:{name,hp:state.playerHp,maxHp:player.health,attack:stats.attack,defense:shieldDefense(stats.defense,state.shield),speed:stats.speed},
      enemy:{name:enemy.nome,hp:state.enemyHp,maxHp:enemy.stats.health,attack:enemy.stats.attack,defense:enemy.stats.defense,speed:enemy.stats.speed},
      phase:state.ugo?ugoPhase(state.ugo):'normal',turn:state.ugo?.turn??0,luck:state.ugo?.luck??0,
      skill:{name:current?.nome??'',cooldown:passiveOnly?0:state.cooldown},paused:pauseReasons.current.paused,
      outcome:state.liveOutcome,
      cues:[...ugoEvents.current,...liveCues.current].sort((a,b)=>a.id-b.id),
    },ugoClock.current?.now()??0);
  }
  const visual = (kind: UgoVisualKind, duration: number, data: Partial<UgoVisualEvent> = {}) => {
    if (!b.current.ugo || !ugoClock.current) return;
    ugoEvents.current.push({ ...data, id: ++seq.current, kind, duration, at: ugoClock.current.now() });
    if (ugoEvents.current.length > 18) ugoEvents.current.shift();
  };
  function liveImpactDelay() {
    if(!liveActiveRef.current)return 0;
    const snapshot=liveSnapshot();
    const attack=snapshot.cues.findLast(c=>c.kind==='attack');
    return attack?Math.max(0,godotAttackContact(attack,name,snapshot.playerForm)-snapshot.nowMs):0;
  }
  const playBattleSound = (cue: keyof typeof COMBAT_SOUNDS) => {
    const play = () => {
    if (b.current.ugo) {
      if (cue==='hit') ugoAudio.current?.play('battle-hit');
      if (cue==='skill') ugoAudio.current?.play('battle-skill');
      if (cue==='victory') ugoAudio.current?.play('battle-victory');
      if (cue==='defeat') ugoAudio.current?.play('battle-defeat');
    } else combatAudio.current?.play(cue);
    };
    const delay=cue==='hit'?liveImpactDelay():liveActiveRef.current&&(cue==='victory'||cue==='defeat')?godotResultDelay(liveSnapshot(),cue==='victory'&&enemy.nome==='Mario Postongino'?1500:GODOT_ACTION_MS):0;
    if(delay)later(play,delay);else play();
  };
  const addLog = (text: string) => setLog((l) => [{ id: ++seq.current, text }, ...l].slice(0, 10));
  function feedback(kind:PassiveFeedbackKind,label:string) {
    const event={id:++seq.current,kind,label};
    const show=()=>{setPassiveFeedback(event);later(()=>setPassiveFeedback(current=>current?.id===event.id?null:current),900);};
    const delay=liveImpactDelay();if(delay)later(show,delay);else show();
  }
  function rosterFeedback(events:readonly RosterEvent[]) {
    if(events.length)feedback(events[events.length-1].kind,events.map(event=>event.label).join(' / '));
    for(const event of events)addLog(event.label);
  }
  const popup = (side: Popup['side'], text: string, tone: Popup['tone']) => {
    const id = ++seq.current;
    const show=()=>{
      setPopups((p) => [...p, { id, side, text, tone }]);
      later(() => setPopups((p) => p.filter((x) => x.id !== id)), 1100);
    };
    const delay=liveImpactDelay();if(delay)later(show,delay);else show();
  };
  const hit = (side: 'player' | 'enemy') => {
    emitLive('impact',side);
    const show=()=>{setShaking(side);later(() => setShaking(null),350);};
    const delay=liveImpactDelay();if(delay)later(show,delay);else show();
  };

  const skill: SkillDef | null = skillKeys.length ? SKILLS[skillKeys[b.current.skillIdx % skillKeys.length]] ?? null : null;

  function combatStats(offensive = false) {
    return rosterStats(ugoStats(antonioStats(duoStats(passiveStats(player, b.current.passives), b.current.duo), b.current.antonio, offensive || !!b.current.antonio), b.current.ugo),b.current.roster);
  }

  function startCanineSequence(damageTaken: number, resume: () => void) {
    const activation = checkCanineActivation(b.current.antonio, b.current.playerHp, b.current.enemyHp, player.health, damageTaken);
    if (!activation.activated) return false;
    b.current.antonio = activation.state;
    b.current.transforming = true;
    b.current.playerTurn = false;
    const start = () => {
      if (b.current.over || !b.current.transforming) return;
      if (liveActiveRef.current) emitLive('canine-entry','player',CANINE_TRANSFORMATION_MS);
      combatAudio.current?.stop();
      combatAudio.current?.play('canine');
      addLog('Rinforzi canini! Il combattimento è in pausa per 3 secondi.');
      later(() => {
        if (b.current.over || !b.current.transforming) return;
        b.current.antonio = completeCanineActivation(b.current.antonio);
        b.current.transforming = false;
        addLog('Rinforzi attivi: ATK +30% per due tuoi turni, due azioni nel primo. Il prossimo colpo applica sanguinamento.');
        resume();
        render();
      }, CANINE_TRANSFORMATION_MS);
    };
    // Give the triggering impact time to appear before the Arena 2D entrance.
    if (liveActiveRef.current) later(start,liveImpactDelay()+120);
    else start();
    return true;
  }

  function closeAntonioTurn() {
    const active = b.current.antonio?.reinforcements === 'active';
    b.current.antonio = endAntonioTurn(b.current.antonio);
    if (active && b.current.antonio?.reinforcements === 'spent') addLog('Rinforzi canini terminati: foto e ATK normali. Il sanguinamento già applicato continua.');
  }

  function focusUgoArena() {
    if (liveActive) return;
    document
      .querySelector(".rs-combat-stage")
      ?.scrollIntoView({ block: "start", behavior: "instant" });
  }

  function prepareUgoAttack(execute: () => void) {
    const state = b.current.ugo;
    if (!state) return false;
    focusUgoArena();
    ugoAudio.current?.unlock();
    ugoAudio.current?.cutTail();
    if (state.die) {
      visual("pulse", 180, { face: state.die.face });
      ugoAudio.current?.play("rapidity");
      return false;
    }
    const roll = rollUgoDie(state, b.current.playerHp, player.health);
    b.current.ugo = roll.state;
    b.current.playerHp = roll.playerHp;
    const die = roll.state.die!;
    visual("dice", UGO_DICE_MS, {
      turn: roll.state.turn,
      face: die.face,
      opened: roll.opened,
      failedOpening: roll.failedOpening,
      blocked: isUgoDomain(state) || isUgoJackpot(state) || isUgoRest(state),
    });
    ugoAudio.current?.play(
      die.face === 6
        ? "dice-six"
        : die.positive
          ? "dice-positive"
          : "dice-negative",
    );
    addLog(
      `Scommettitore nato · ${die.face}: ATK ${die.attack > 0 ? "+" : ""}${die.attack}%, DEF ${die.defense > 0 ? "+" : ""}${die.defense}%, Fortuna +${die.luckGain}%.`,
    );
    if (roll.failedOpening) addLog("Apertura fallita al 50%: carica a 0/2.");
    if (!roll.opened) return false;
    b.current.transforming = true;
    b.current.playerTurn = false;
    b.current.ugoScene = "Apertura del dominio";
    addLog(
      `Dominio aperto! Cura ${roll.healed} HP, ATK +15%, DEF +20%; benefici positivi del dado raddoppiati.`,
    );
    later(() => {
      if (b.current.over) return;
      visual("domain", UGO_DOMAIN_MS);
      for(const entrance of [UGO_DOMAIN_WORDS.domain,UGO_DOMAIN_WORDS.expansion]){
        later(()=>{if(!b.current.over)ugoAudio.current?.play('domain-impact');},entrance);
      }
      ugoAudio.current?.setMusic("domain");
      render();
    }, UGO_DICE_MS);
    later(() => {
      if (b.current.over) return;
      b.current.transforming = false;
      b.current.ugoScene = null;
      b.current.playerTurn = true;
      execute();
      render();
    }, UGO_DICE_MS + UGO_DOMAIN_MS);
    render();
    return true;
  }

  function settleUgoHit(critical: boolean) {
    if (!b.current.ugo) return;
    const gain = recordUgoHit(
      b.current.ugo,
      critical,
      b.current.playerHp,
      player.health,
      b.current.enemyHp,
    );
    b.current.ugo = gain.state;
    b.current.playerHp = gain.playerHp;
    visual(critical ? "crit" : "hit", critical ? 600 : 350, {
      heal: gain.healed,
      atkGain: gain.attackGain,
      luckGain: gain.luckGain,
    });
    const impactSound=()=>ugoAudio.current?.play(critical ? "critical" : "normal",liveActiveRef.current?0:120);
    const delay=liveImpactDelay();if(delay)later(impactSound,delay);else impactSound();
    addLog(
      `Volontà Ludopatica: ATK +${gain.attackGain}%, Fortuna +${gain.luckGain}%${gain.healed ? `, recupero ${gain.healed} HP` : ""}.`,
    );
  }

  function ultimaPuntata(resume:()=>void):boolean {
    if(b.current.godotLoading)return false;
    const state = b.current.ugo;
    if (
      !state ||
      document.hidden ||
      b.current.transforming ||
      !actionReady(
        b.current.playerTurn,
        b.current.over,
        b.current.playerHp,
        b.current.enemyHp,
      ) ||
      !canAutoUltimaFinisher(state,b.current.playerHp,player.health,player,b.current.enemyHp,enemy.stats.defense)
    )
      return false;
    ugoAudio.current?.unlock();
    ugoAudio.current?.cutTail();
    const result = useUltima(state, b.current.playerHp, player.health);
    if (!result.activated) return false;
    b.current.ugo = { ...state, used: true };
    b.current.transforming = true;
    b.current.playerTurn = false;
    b.current.ugoScene = "Ultima puntata";
    focusUgoArena();
    visual("coin", 450, { heads: result.heads, heal: result.healed });
    ugoAudio.current?.play("coin");
    addLog(
      result.heads
        ? `Ultima puntata · Testa: costo ${result.cost} HP.${result.lethal ? " Il costo è letale." : ` Cura ${result.healed} HP, jackpot e due turni per vincere.`}`
        : "Ultima puntata · Croce: Fortuna −40%, DEF −15% fino a fine scontro, carica a 0/2.",
    );
    later(() => {
      if (b.current.over) return;
      b.current.ugo = result.state;
      b.current.playerHp = result.playerHp;
      if (result.heads) ugoAudio.current?.setMusic(null);
      if (result.lethal) {
        ugoDeath.current = true;
        visual("death", 450);
        ugoAudio.current?.play("death");
      } else {
        ugoAudio.current?.play(result.heads ? "heads" : "tails");
        if (result.heads) ugoAudio.current?.setMusic("jackpot");
      }
      render();
    }, 300);
    later(() => {
      if (b.current.over) return;
      b.current.transforming = false;
      b.current.ugoScene = null;
      if (result.lethal) finish(false);
      else {b.current.playerTurn = true;resume();}
      render();
    }, 450);
    render();
    return true;
  }

  function finish(victory: boolean) {
    if (b.current.over) return;
    b.current.liveOutcome = recordGodotOutcome(b.current.liveOutcome,victory);
    b.current.over = true;
    ugoAudio.current?.setMusic(null); if (!ugoDeath.current) ugoAudio.current?.cutTail();
    b.current.ugoScene = null;
    b.current.duo = clearDuoPassives(b.current.duo);
    b.current.antonio = clearAntonioEffects(b.current.antonio);
    b.current.transforming = false;
    transformationAudio.current?.stop();
    b.current.trap = null;
    b.current.playerTurn = false;
    b.current.rapidity = null;
    b.current.actionsRemaining = 0;
    render();
    const settled = applyBattleOutcome(game, enemy, zone, victory);
    const revealOutcome = (value: Outcome) => {
      // Settlement is complete; the dialog waits for contact and the full defeat.
      if (liveActiveRef.current) later(() => setOutcome(value),godotResultDelay(liveSnapshot(),victory&&enemy.nome==='Mario Postongino'?1500:GODOT_ACTION_MS));
      else setOutcome(value);
    };
    if ('training' in settled) {
      addLog('Prova conclusa. Nessuna ricompensa, perdita di XP o modifica alle giornaliere.');
      revealOutcome({ training: true, victory, next: null });
    } else if (settled.victory) {
      playBattleSound('victory');
      const r = settled.result;
      addLog(`🏆 VITTORIA! +${r.xpGain} XP, +${r.ffGain} Fragment${r.potion ? ' 🧪 +1 Pozione' : ''}${r.drop ? ` 🎁 ${r.drop.nome}` : ''}`);
      revealOutcome({ victory: true, result: r, next: nextZone(r.save.level, zone.id) });
    } else {
      if (!ugoDeath.current) playBattleSound('defeat');
      addLog(`💀 SCONFITTO! Perdi ${settled.lostXp} XP.`);
      revealOutcome({ victory: false, lostXp: settled.lostXp, next: null });
    }
  }

  function beginPlayerTurn() {
    if (b.current.over || b.current.playerHp <= 0 || b.current.enemyHp <= 0)
      return;
    if (b.current.ugo) {
      const before = b.current.ugo;
      const turn = beginUgoTurn(
        before,
        b.current.playerHp,
        player.health,
        b.current.enemyHp,
      );
      if (turn.lethal) {
        b.current.ugo = turn.state;
        b.current.playerHp = 0;
        b.current.playerTurn = false;
        b.current.transforming = true;
        b.current.ugoScene = "Scadenza mortale";
        ugoDeath.current = true;
        visual("death", 450);
        ugoAudio.current?.setMusic(null);
        ugoAudio.current?.play("death");
        addLog(
          "Ultima puntata: tempo scaduto. Il nemico è ancora vivo, HP azzerati.",
        );
        later(() => finish(false), 450);
        render();
        return;
      }
      if (turn.slot) {
        const slot = turn.slot;
        // L'esito è già estratto una volta, ma HUD/statistiche lo rivelano solo all'ultimo arresto.
        b.current.ugo = {
          ...turn.state,
          luck: before.luck,
          failedSlots: before.failedSlots,
          jackpotUntil: 0,
          pairUntil: before.pairUntil >= turn.state.turn ? before.pairUntil : 0,
        };
        b.current.transforming = true;
        b.current.playerTurn = false;
        b.current.ugoScene = "Slot del dominio";
        focusUgoArena();
        visual("slot", 3000, { reels: slot.reels, result: slot.kind });
        ugoAudio.current?.setMusic(null);
        ugoAudio.current?.play("slot-spin");
        for (const stop of [1500, 2100, 2700])
          later(() => ugoAudio.current?.play("slot-stop"), stop);
        later(() => {
          if (b.current.over) return;
          b.current.ugo = turn.state;
          b.current.playerHp = turn.playerHp;
          if (slot.kind !== "jackpot")
            ugoAudio.current?.play(
              slot.kind === "pair" ? "slot-pair" : "slot-miss",
            );
          addLog(
            `Slot ${slot.reels.join("–")} · ${slot.kind === "jackpot" ? "JACKPOT" : slot.kind === "pair" ? "COPPIA VINCENTE" : "nessuna corrispondenza"}${turn.healed ? ` · +${turn.healed} HP` : ""}.`,
          );
          render();
        }, 2700);
        later(() => {
          if (b.current.over) return;
          if (slot.kind === "jackpot") {
            b.current.ugoScene = "Jackpot";
            visual("jackpot", 2000, { reels: slot.reels, heal: turn.healed });
            ugoAudio.current?.play("jackpot");
            ugoAudio.current?.setMusic("jackpot");
            render();
            later(() => {
              if (b.current.over) return;
              b.current.transforming = false;
              b.current.ugoScene = null;
              openPlayerTurn();
              render();
            }, 2000);
          } else {
            b.current.transforming = false;
            b.current.ugoScene = null;
            openPlayerTurn();
            render();
          }
        }, 3000);
        render();
        return;
      }
      b.current.ugo = turn.state;
      b.current.playerHp = turn.playerHp;
      ugoAudio.current?.setMusic(
        isUgoJackpot(turn.state)
          ? "jackpot"
          : isUgoDomain(turn.state)
            ? "domain"
            : null,
      );
    }
    openPlayerTurn();
  }

  function openPlayerTurn() {
    b.current.roster=beginRosterPlayerTurn(b.current.roster);
    const recovery = consumeBreeze(b.current.duo, b.current.playerHp, player.health, b.current.enemyHp);
    b.current.duo = recovery.state;
    b.current.playerHp = recovery.playerHp;
    if (recovery.healed > 0) {
      feedback('breeze',`Leggera Brezza Amichevole · +${recovery.healed} HP`);
      popup('player', `+${recovery.healed}`, 'heal');
      addLog(`Leggera Brezza Amichevole: recuperi ${recovery.healed} HP.`);
    }
    const canine = beginAntonioTurn(b.current.antonio);
    b.current.antonio = canine.state;
    const rapidity = b.current.rapidity === 'pending' || canine.rapidity;
    b.current.actionsRemaining = rapidity ? 2 : 1;
    b.current.rapidity = rapidity ? 'active' : null;
    b.current.playerTurn = true;
  }

  function enemyTurn() {
    emitLive('attack','enemy');
    if (b.current.over || b.current.transforming || b.current.playerHp <= 0 || b.current.enemyHp <= 0) return;
    const hpBeforeHit = b.current.playerHp;
    const shield = b.current.shield;
    const incoming = resolveShieldedHit(canineEnemyAttack(enemy.stats.attack, b.current.antonio), combatStats().defense, shield);
    let dmg=incoming.dmg;
    const remainingShield=incoming.shield;
    const rosterResponse=b.current.roster?resolveRosterResponse(b.current.roster,dmg,b.current.playerHp,b.current.enemyHp,player.health):null;
    if(rosterResponse)dmg=rosterResponse.damage;
    const response = resolveMicheleResponse(b.current.passives, dmg, b.current.playerHp, b.current.enemyHp, player.health, b.current.trap);
    if(rosterResponse){
      b.current.roster=rosterResponse.state;
      response.playerHp=rosterResponse.playerHp;
      response.enemyHp=rosterResponse.enemyHp;
      rosterFeedback(rosterResponse.events);
      if(rosterResponse.healed)popup('player',`+${rosterResponse.healed}`,'heal');
      if(rosterResponse.reflected)popup('enemy',`-${rosterResponse.reflected}`,'normal');
    }
    b.current.shield = remainingShield;
    b.current.playerHp = response.playerHp;
    b.current.enemyHp = response.enemyHp;
    b.current.trap = response.trap;
    b.current.passives = response.state;
    const bleeding = resolveCanineBleed(b.current.antonio, b.current.enemyHp, enemy.stats.health);
    b.current.antonio = bleeding.state;
    b.current.enemyHp = bleeding.enemyHp;
    const enemyOutcome = b.current.playerHp <= 0 ? 'defeat' : b.current.enemyHp <= 0 ? 'victory' : null;
    b.current.duo = enemyOutcome
      ? clearDuoPassives(b.current.duo)
      : queueBreeze(b.current.duo, Math.max(0, hpBeforeHit - b.current.playerHp), player.health);
    if (b.current.ugo && !enemyOutcome) {
      const regen=recoverUgoDamage(b.current.ugo,hpBeforeHit,b.current.playerHp,player.health,b.current.enemyHp,'enemy');
      b.current.playerHp=regen.playerHp;
      if(regen.healed>0){visual('regen',250,{heal:regen.healed});ugoAudio.current?.play('regen',70);addLog(`REGEN: +${regen.healed} HP, 90% della perdita effettiva.`);}
    }
    playBattleSound('hit');
    hit('player');
    popup('player', `-${dmg}`, 'normal');
    addLog(`👾 ${enemy.nome} ti infligge ${dmg} danni!`);
    if (response.founderActivated) {emitLive('founder','player',900);feedback('founder','Fondatore · resiste a 1 HP');addLog('Fondatore: resisti al colpo letale con 1 HP. Carica consumata.');}
    if (shield && !remainingShield) addLog('🛡️ Scudo terminato.');
    if (response.reflected > 0) {
      popup('enemy', `-${response.reflected}`, 'normal');
      addLog(`🪤 Trappola riflette ${response.reflected} ${response.reflected === 1 ? 'danno' : 'danni'}!`);
    }
    if (bleeding.damage > 0) {
      feedback('bleed',`Sanguinamento · −${bleeding.damage} HP`);
      popup('enemy', `-${bleeding.damage}`, 'bleed');
      addLog(`Sanguinamento: ${bleeding.damage} HP persi · ${bleeding.state!.bleedTurns} turni rimasti.${bleeding.state!.bleedTurns === 0 ? ' ATK nemico ripristinato.' : ''}`);
    }
    settleStepanAction(Math.max(0, hpBeforeHit - b.current.playerHp));
    b.current.cooldown = Math.max(0, b.current.cooldown - 1);
    if (enemyOutcome) {
      b.current.playerTurn = false;
      b.current.rapidity = null;
      b.current.actionsRemaining = 0;
      later(() => finish(enemyOutcome === 'victory'), enemyOutcome === 'victory' ? 400 : 600);
    } else if (b.current.passives?.form === 'charging') {
      b.current.transforming = true;
      emitLive('transformation','player',TRANSFORMATION_MS);
      b.current.playerTurn = false;
      combatAudio.current?.stop();
      transformationAudio.current?.play();
      addLog('Michele ritrova la sua forza… Risveglio!');
      later(() => {
        if (b.current.over || !b.current.transforming) return;
        const transformed = completeMicheleTransformation(b.current.passives, b.current.playerHp, player.health);
        b.current.passives = transformed.state;
        b.current.playerHp = transformed.playerHp;
        b.current.transforming = false;
        transformationAudio.current?.stop();
        popup('player', `+${transformed.healed}`, 'heal');
        addLog(`Risveglio: +${transformed.healed} HP, attacco +66%, difesa +33% fino alla fine dello scontro.`);
        beginPlayerTurn();
        render();
      }, TRANSFORMATION_MS);
    } else if (startCanineSequence(Math.max(0, hpBeforeHit - b.current.playerHp), beginPlayerTurn)) {
      // La continuazione apre il turno una sola volta, dopo la sequenza.
    } else if (b.current.duo) {
      // Mostra il recupero in attesa durante l'impatto, poi apre un solo turno.
      later(() => { beginPlayerTurn(); render(); }, liveActiveRef.current ? GODOT_ACTION_MS : 650);
    } else if (liveActiveRef.current) {
      later(() => { beginPlayerTurn(); render(); }, GODOT_ACTION_MS);
    } else beginPlayerTurn();
    render();
  }

  function settleStepanAction(damageTaken: number) {
    const result = resolveRimpatriata(b.current.stepan, b.current.playerHp, b.current.enemyHp, player.health, damageTaken);
    b.current.stepan = result.state;
    b.current.playerHp = result.playerHp;
    if (result.activated) {
      feedback('reunion',`Rimpatriata · +${result.healed} HP`);
      // Se confusione e cura coincidono, separa solo i popup, mai la risoluzione degli HP.
      later(() => popup('player', `+${result.healed}`, 'heal'), 250);
      addLog(`Rimpatriata: recuperi ${result.healed} HP. Carica usata per questo scontro.`);
    }
    return result.outcome;
  }

  function applyStepanAttack(finalDamage: number) {
    const direct = resolveStepanAttack(b.current.stepan, finalDamage, b.current.playerHp, b.current.enemyHp);
    b.current.stepan = direct.state;
    b.current.playerHp = direct.playerHp;
    b.current.enemyHp = direct.enemyHp;
    if (direct.empowered) {
      feedback('confusion',`Combinazione inaspettata · +50% · confusione −${direct.selfDamage} HP`);
      if (direct.selfDamage > 0) popup('player', `-${direct.selfDamage}`, 'confusion');
      addLog(`Combinazione inaspettata: +50% danni, ${direct.selfDamage} HP di autodanno · ${direct.state!.attacks}/3 attacchi confusi.${direct.state!.attacks === 3 ? ' Bonus e confusione conclusi.' : ''}`);
    }
    const waiting = b.current.antonio?.bleedReady;
    b.current.antonio = applyCanineBleed(b.current.antonio, b.current.playerHp, b.current.enemyHp);
    if (waiting && b.current.antonio?.bleedTurns === 3) addLog('Rinforzi canini: sanguinamento applicato per tre turni nemici, ATK avversario −10%.');
    return direct.damage;
  }

  function afterPlayerAction(hpBefore = b.current.playerHp) {
    const outcome = settleStepanAction(Math.max(0, hpBefore - b.current.playerHp));
    if (outcome === 'defeat') {
      b.current.playerTurn = false;
      b.current.actionsRemaining = 0;
      b.current.rapidity = null;
      b.current.trap = null;
      later(() => finish(false), 600);
      render();
      return;
    }
    if (startCanineSequence(Math.max(0, hpBefore - b.current.playerHp), continuePlayerAction)) {
      render();
      return;
    }
    continuePlayerAction();
  }

  function continuePlayerAction() {
    let next = resolvePlayerAction(b.current.actionsRemaining, b.current.enemyHp);
    if(next.next!=='player'&&b.current.roster){
      const ira=resolveRosterTurnEnd(b.current.roster,b.current.playerHp,b.current.enemyHp,player.health);
      if(ira.events.length){
        b.current.roster=ira.state;
        b.current.playerHp=ira.playerHp;
        b.current.enemyHp=ira.enemyHp;
        rosterFeedback(ira.events);
        if(ira.healed)popup('player',`+${ira.healed}`,'heal');
        if(ira.damage){
          hit('enemy');
          popup('enemy',`-${ira.damage}`,'normal');
        }
        next=resolvePlayerAction(b.current.actionsRemaining,b.current.enemyHp);
      }
    }
    if (next.next !== 'player') closeAntonioTurn();
    b.current.actionsRemaining = next.actionsRemaining;
    b.current.playerTurn = false;
    if (next.next === 'victory') {
      b.current.trap = null;
      b.current.rapidity = null;
      later(() => finish(true), 400);
    } else if (next.next === 'player') {
      later(() => {
        if (b.current.over || b.current.playerHp <= 0 || b.current.enemyHp <= 0) return;
        b.current.playerTurn = true;
        render();
      }, liveActiveRef.current ? GODOT_ACTION_MS : 350);
    } else {
      if (b.current.rapidity === 'active') b.current.rapidity = null;
      later(enemyTurn, liveActiveRef.current ? GODOT_ACTION_MS + 100 : 700);
    }
    render();
  }

  function recordTasks(action: 'attack' | 'skill') {
    const wasCompleted = b.current.duo?.completed;
    b.current.duo = recordDuoAction(b.current.duo, action);
    if (!wasCompleted && b.current.duo?.completed) {feedback('tasks','Compiti completati · ATK/DIF +20%');addLog('Compiti da svolgere completati: attacco +20%, difesa +20% fino alla fine dello scontro.');}
  }

  function attack() {
    if(b.current.godotLoading)return;
    if (ugoClock.current && document.hidden) return;
    if (b.current.transforming || !actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp)) return;
    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    if (b.current.ugo && ultimaPuntata(attack)) return;
    if (prepareUgoAttack(performAttack)) return;
    performAttack();
  }

  function performAttack() {
    if (b.current.ugo) b.current.ugo=markUgoAction(b.current.ugo);
    b.current.playerTurn = false;
    const hpBefore = b.current.playerHp;
    const canineAttack = b.current.antonio?.reinforcements === 'active';
    const hitResult = calcDamage(combatStats().attack, enemy.stats.defense, Math.random, b.current.guaranteedCrit, ugoCritChance(player.critChance,b.current.ugo));
    if(b.current.antonio){feedback('popolano',`Popolano di Casoria · ATK +${15*(b.current.antonio.skillStep+1)}%`);b.current.antonio=consumePopolano(b.current.antonio);}
    const direct = resolveMicheleAttack(b.current.passives, hitResult.dmg);
    emitLive('attack','player',350,canineAttack?'rinforzi-canini':direct.empowered?'michele-il-terzo':undefined);
    b.current.passives = direct.state;
    const rosterAttack=b.current.roster?resolveRosterAttack(b.current.roster,direct.damage,b.current.playerHp,b.current.enemyHp,player.health,enemy.stats.health):null;
    let dmg:number;
    if(rosterAttack){
      b.current.roster=rosterAttack.state;b.current.playerHp=rosterAttack.playerHp;b.current.enemyHp=rosterAttack.enemyHp;dmg=rosterAttack.damage;
      rosterFeedback(rosterAttack.events);
      if(rosterAttack.healed)popup('player',`+${rosterAttack.healed}`,'heal');
    }else dmg=applyStepanAttack(direct.damage);
    const { isCrit } = hitResult;
    b.current.guaranteedCrit = false;
    if (!b.current.ugo) {
      const delay=Math.max(0,liveImpactDelay()-120);
      if(delay)later(()=>combatAudio.current?.play('attack'),delay);else combatAudio.current?.play('attack');
    }
    settleUgoHit(isCrit);
    hit('enemy');
    popup('enemy', `-${dmg}${isCrit ? '!' : ''}`, isCrit ? 'crit' : 'normal');
    addLog(`⚔️ ${isCrit ? 'CRITICO! ' : ''}Hai inflitto ${dmg} danni!`);
    if (direct.empowered) addLog('Il Terzo: colpo potenziato, +33% di danni finali!');
    b.current.cooldown = Math.max(0, b.current.cooldown - 1);
    recordTasks('attack');
    afterPlayerAction(hpBefore);
  }

  function useSkill() {
    if(passiveOnly)return;
    if(b.current.godotLoading)return;
    if (ugoClock.current && document.hidden) return;
    if (b.current.transforming || !actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp) || b.current.cooldown > 0 || !skill) return;
    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    if (skill.multiplier && prepareUgoAttack(performSkill)) return;
    performSkill();
  }

  function performSkill() {
    if (passiveOnly || !skill) return;
    if (!skill.multiplier) emitLive('skill','player');
    if (b.current.ugo) {b.current.ugo=markUgoAction(b.current.ugo);ugoAudio.current?.unlock();if(!skill.multiplier)ugoAudio.current?.cutTail();}
    b.current.playerTurn = false;
    const hpBefore = b.current.playerHp;
    if (!b.current.ugo || !skill.multiplier) playBattleSound('skill');
    if (skill.multiplier) {
      const hitResult=calcDamage(combatStats(true).attack, enemy.stats.defense, Math.random, b.current.guaranteedCrit, ugoCritChance(player.critChance,b.current.ugo));
      const skillDamage = Math.floor(hitResult.dmg * skill.multiplier);
      b.current.antonio = consumePopolano(b.current.antonio);
      const direct = resolveMicheleAttack(b.current.passives, skillDamage);
      emitLive('attack','player',350,direct.empowered?'michele-il-terzo':undefined);
      b.current.passives = direct.state;
      const total = applyStepanAttack(direct.damage);
      settleUgoHit(hitResult.isCrit);
      b.current.guaranteedCrit = false;
      hit('enemy');
      popup('enemy', `-${total}!`, 'crit');
      addLog(`${skill.icon} ${skill.nome}: ${total} danni!`);
      if (direct.empowered) addLog('Il Terzo: colpo potenziato, +33% di danni finali!');
    } else if (skill.healPct) {
      const heal = Math.floor(player.health * skill.healPct);
      b.current.playerHp = Math.min(player.health, b.current.playerHp + heal);
      popup('player', `+${heal}`, 'heal');
      addLog(`${skill.icon} ${skill.nome}: recuperi ${heal} HP!`);
    } else if (skill.buff) {
      b.current.shield = { defenseBonus: skill.buff.defense, remainingTurns: skill.buff.duration };
      addLog(`🛡️ ${skill.nome}: difesa +${Math.round(skill.buff.defense * 100)}% per ${skill.buff.duration} risposte nemiche.`);
    } else if (skill.guaranteedCrit) {
      b.current.guaranteedCrit = true;
      addLog(`${skill.icon} ${skill.nome}: critico garantito al prossimo attacco!`);
    } else if (skill.doubleAttack) {
      b.current.rapidity = 'pending';
      addLog(`${skill.icon} ${skill.nome}: due azioni nel tuo prossimo turno!`);
    } else if (skill.reflect) {
      b.current.trap = skill.reflect;
      addLog(`${skill.icon} ${skill.nome}: riflette il ${Math.round(skill.reflect * 100)}% del prossimo colpo nemico!`);
    } else {
      addLog(`${skill.icon} ${skill.nome} usato!`);
    }
    b.current.cooldown = skill.cd;
    b.current.skillIdx = (b.current.skillIdx + 1) % skillKeys.length;
    recordTasks('skill');
    afterPlayerAction(hpBefore);
  }

  function usePotion() {
    if (training || b.current.godotLoading) return;
    if (ugoClock.current && document.hidden) return;
    if (b.current.transforming || !actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp)) return;
    if (b.current.playerHp >= player.health) return;
    if (!game.usePotion()) return;
    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    if (b.current.ugo) b.current.ugo = markUgoAction(b.current.ugo);
    b.current.playerTurn = false;
    const hpBefore = b.current.playerHp;
    const { hp, healed } = applyPotionHeal(hpBefore, player.health);
    b.current.playerHp = hp;
    popup('player', `+${healed}`, 'heal');
    addLog(`🧪 Pozione usata: recuperi ${healed} HP!`);
    afterPlayerAction(hpBefore);
  }

  function flee() {
    if(b.current.godotLoading)return;
    if (ugoClock.current && document.hidden) return;
    if (b.current.transforming || !actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp)) return;
    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    b.current.playerTurn = false;
    if(b.current.ugo){b.current.ugo=markUgoAction(b.current.ugo);ugoAudio.current?.unlock();ugoAudio.current?.cutTail();}
    b.current.actionsRemaining = resolvePlayerAction(b.current.actionsRemaining, b.current.enemyHp, true).actionsRemaining;
    b.current.rapidity = null;
    if (Math.random() > 0.4) {
      b.current.trap = null;
      addLog('🏃 Sei fuggito!');
      b.current.over = true;
      b.current.liveOutcome = recordGodotOutcome(b.current.liveOutcome,'fled');
      b.current.duo = clearDuoPassives(b.current.duo);
      b.current.antonio = clearAntonioEffects(b.current.antonio);
      combatAudio.current?.stop();ugoAudio.current?.setMusic(null);ugoAudio.current?.cutTail();
      render();
      later(() => router.push('/summon'), 800);
    } else {
      closeAntonioTurn();
      addLog('❌ Fuga fallita!');
      b.current.playerTurn = false;
      later(enemyTurn, 600);
      render();
    }
  }

  useEffect(() => {
    const t = timers.current;
    setLog([]); // in dev React monta due volte: evita la riga d'apertura duplicata
    addLog(`⚔️ ${enemy.nome} (Lv.${enemy.lvl}) appare!`);
    later(() => {
      if (player.speed >= enemy.stats.speed) {
        beginPlayerTurn();
        addLog('Tu attacchi per primo!');
        render();
      } else {
        addLog('👾 Il nemico è più veloce!');
        later(enemyTurn, 800);
      }
    }, 800);
    return () => t.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { playerHp, enemyHp, playerTurn, over, cooldown } = b.current;
  const pp = Math.max(0, (playerHp / player.health) * 100);
  const ep = Math.max(0, (enemyHp / enemy.stats.health) * 100);
  const transforming = b.current.transforming;
  const transformed = b.current.passives?.form === 'ssj3';
  const canineForm = b.current.antonio?.reinforcements === 'active';
  const combatPlayer = combatStats();
  const canAct = playerTurn && !over && !transforming && !b.current.godotLoading;
  const allyCard = findCard(name);

  const ready = !b.current.godotLoading && !transforming && actionReady(playerTurn, over, playerHp, enemyHp);
  const defense = shieldDefense(combatPlayer.defense, b.current.shield);
  const thirdPercent = b.current.stepan && b.current.stepan.attacks < 3 ? 150 : b.current.passives?.attacks === 2 ? 133 : 100;
  const rawEstimate = damageRange(combatPlayer.attack, enemy.stats.defense, 1, b.current.guaranteedCrit, thirdPercent);
  const estimate = {min:rosterAttackDamage(b.current.roster,rawEstimate.min,enemyHp,enemy.stats.health),max:rosterAttackDamage(b.current.roster,rawEstimate.max,enemyHp,enemy.stats.health)};
  const ability = skillPreview(skill, combatStats(!!skill?.multiplier), enemy.stats, playerHp, b.current.guaranteedCrit, thirdPercent);
  const rawReply = damageRange(canineEnemyAttack(enemy.stats.attack, b.current.antonio), defense);
  const reply = {min:rosterIncomingDamage(b.current.roster,rawReply.min),max:rosterIncomingDamage(b.current.roster,rawReply.max)};
  const nextSkill = skillKeys.length ? SKILLS[skillKeys[(b.current.skillIdx + 1) % skillKeys.length]] : null;
  const ugoPresentationPhase = b.current.ugo && !over ? ugoPhase(b.current.ugo) : 'normal';
  const turnText = transforming ? `${b.current.ugoScene ?? 'Trasformazione'} · combattimento in pausa` : !canAct && !over && log.length <= 1 ? 'Prendi posizione' : over ? 'Scontro concluso' : playerHp <= 0 ? 'Scontro in risoluzione' : enemyHp <= 0 ? 'Colpo decisivo' : ready ? 'A te la mossa.' : b.current.rapidity === 'active' && b.current.actionsRemaining > 0 ? 'Risoluzione della tua azione…' : 'Il nemico sta agendo';

  return (
    <section className="rs-combat-scene" aria-labelledby="rs-combat-title" data-zone={zone.id} data-boss={rewards.isBoss}>
      {b.current.ugo && !liveActive && <UgoJackpotAtmosphere phase={ugoPresentationPhase} over={over} getTime={() => ugoClock.current?.now() ?? 0} />}
      {b.current.antonio && <link rel="preload" as="image" href={ANTONIO_IMAGE} />}
      {b.current.passives && <link rel="preload" as="image" href={SSJ3_IMAGE} />}
      <header className="rs-combat-intro">
        <div><h1 id="rs-combat-title">{zone.nome}</h1></div>
      </header>
      {rewards.isBoss && <div className="rs-boss-alert" role="status">
        <Glyph name="sword" size={24} />
        <div><strong>È apparso il boss della zona!</strong><p>Vittoria: bonus garantito +{rewards.bossXpBonus} XP e +{rewards.bossFfBonus} Fragment</p></div>
      </div>}
      <div className="rs-combat-stage" data-godot={liveActive} data-impact={shaking ?? 'none'} data-ssj3={transformed} data-canine={canineForm} data-ugo-phase={b.current.ugo && !over ? ugoPhase(b.current.ugo) : undefined} aria-busy={transforming}>

        {transforming && !b.current.ugo && !liveActive && (b.current.antonio?.reinforcements === 'charging' ? <CanineActivation /> : <MicheleTransformation />)}
        <BattleScenery zone={zone.id} isBoss={rewards.isBoss} />
        {b.current.ugo && !liveActive && <UgoFeverCanvas events={ugoEvents.current} phase={ugoPhase(b.current.ugo)} charge={b.current.ugo.charge} luck={b.current.ugo.luck} turns={ugoTurns(b.current.ugo)} turn={b.current.ugo.turn} getTime={() => ugoClock.current?.now() ?? 0} over={over} />}
        <div className="rs-arena-heading"><span className="rs-arena-rule"><Glyph name="sword" size={16} />Duello a turni</span><div className="rs-turn-status" role="status" data-ready={ready}><span />{turnText}</div><span className="rs-arena-rule">{player.speed >= enemy.stats.speed ? 'Prima mossa: tua' : 'Prima mossa: nemico'}</span></div>
        <div className="arena-scoreboard">
          <div data-side="player"><small>Alleato</small><strong>{name}</strong><HealthBar name={name} current={playerHp} max={player.health} percent={pp} /></div>
          <div data-side="enemy"><small>Avversario</small><strong>{enemy.nome}</strong><HealthBar name={enemy.nome} current={enemyHp} max={enemy.stats.health} percent={ep} /></div>
        </div>
        {supportsGodotBattle(name,enemy.nome,zone.id)&&<GodotBattleView session={liveSession} cardName={name} getSnapshot={liveSnapshot} getNow={()=>ugoClock.current?.now()??0} onPauseChange={pauseLive} onActiveChange={active=>{liveActiveRef.current=active;setLiveActive(active);}} />}
        <div className="rs-duel">
          <article className={`rs-fighter rs-fighter-player${shaking === 'player' ? ' is-hit' : ''}${shaking === 'enemy' ? ' is-attacking' : ''}`} data-confusion={popups.some(p => p.side === 'player' && p.tone === 'confusion')} data-healing={popups.some(p => p.side === 'player' && p.tone === 'heal')}>
            {b.current.ugo && <UgoHakariAura phase={ugoPresentationPhase} over={over} getTime={() => ugoClock.current?.now() ?? 0} />}
            <div className="rs-michele-card-envelope">
              {transformed && !liveActive && <MicheleKiAura />}
              {canineForm && <CanineAura />}
            <div className="rs-fighter-card">
              <div className="rs-fighter-portrait"><SafeImg src={canineForm ? ANTONIO_IMAGE : transformed ? SSJ3_IMAGE : imageUrl(name)} alt={canineForm ? `${name} — Rinforzi canini` : transformed ? `${name} — Risveglio` : name} fetchPriority="high" /></div>
              {allyCard && !canineForm && <CardAura card={allyCard} />}
              <div className="rs-fighter-edition"><Glyph name="star" size={14} /><span>{allyCard ? rarityPresentation(allyCard).label : 'Il tuo alleato'}</span></div>
              <div className="rs-fighter-copy"><h2>{name}{canineForm && <small className="rs-canine-form">Rinforzi canini</small>}{transformed && <small className="rs-ssj3-form">Risveglio</small>}</h2></div>
              <span className="rs-hit-spark" aria-hidden="true" />
            </div>
            </div>
            <CombatStats name={name} stats={{ ...combatPlayer, defense }} />
            {b.current.passives && <p className="rs-michele-counter" role="status">Il Terzo · {b.current.passives.attacks === 2 ? 'prossimo colpo +33%' : `${b.current.passives.attacks}/3 attacchi`}</p>}
            {b.current.duo && <DuoPassivesProgress state={b.current.duo} />}
            {b.current.shield && <p className="rs-shield-status" role="status">🛡️ Scudo +{Math.round(b.current.shield.defenseBonus * 100)}% difesa · {b.current.shield.remainingTurns} {b.current.shield.remainingTurns === 1 ? 'risposta nemica' : 'risposte nemiche'}</p>}
            {b.current.guaranteedCrit && <p className="rs-critical-status" role="status">🎯 Critico garantito · prossimo attacco</p>}
            {b.current.trap !== null && <p className="rs-trap-status" role="status">🪤 Trappola · riflette il {Math.round(b.current.trap * 100)}% della prossima risposta nemica</p>}
            {b.current.rapidity && <p className="rs-rapidity-status" role="status">⚡ Rapidità · {b.current.rapidity === 'pending' ? '2 azioni nel prossimo turno' : `${b.current.actionsRemaining} ${b.current.actionsRemaining === 1 ? 'azione rimasta' : 'azioni rimaste'}`}</p>}
            {popups.filter((p) => p.side === 'player').map((p) => <div key={p.id} className={`rs-damage tone-${p.tone}`} aria-hidden="true"><small>{p.tone === 'heal' ? 'Cura' : p.tone === 'crit' ? 'Colpo potente' : p.tone === 'confusion' ? 'Confusione' : p.tone === 'bleed' ? 'Sanguinamento' : 'Danno'}</small>{p.text}</div>)}
          </article>
          <div className="rs-duel-center" aria-hidden="true"><span className="rs-duel-orbit" /><span className="rs-duel-seal"><Glyph name="sword" size={36} /></span></div>
          <article className={`rs-fighter rs-fighter-enemy${shaking === 'enemy' ? ' is-hit' : ''}${shaking === 'player' ? ' is-attacking' : ''}`}>
            <div className="rs-fighter-card">
              <div className="rs-fighter-portrait">
                {training || enemyImgFailed ? <span className="rs-enemy-fallback" aria-label={enemy.nome}><Glyph name="sword" size={72} /></span> : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/images/${encodeURIComponent(enemy.img)}`} alt={enemy.nome} style={enemy.nome === 'Cesarini Shadow' ? { objectPosition: 'center top' } : undefined} onError={() => setEnemyImgFailed(true)} />
                )}
              </div>
              <div className="rs-fighter-edition"><Glyph name="sword" size={14} /><span>{training ? 'Prova' : rewards.isBoss ? 'BOSS' : 'Avversario'} · Lv. {enemy.lvl}</span></div>
              <div className="rs-fighter-copy"><h2>{enemy.nome}</h2></div>
              <span className="rs-hit-spark" aria-hidden="true" />
            </div>
            <CombatStats name={enemy.nome} stats={{ ...enemy.stats, attack: canineEnemyAttack(enemy.stats.attack, b.current.antonio) }} />
            {popups.filter((p) => p.side === 'enemy').map((p) => <div key={p.id} className={`rs-damage tone-${p.tone}`} aria-hidden="true"><small>{p.tone === 'crit' ? 'Colpo potente' : p.tone === 'confusion' ? 'Confusione' : p.tone === 'bleed' ? 'Sanguinamento' : 'Danno'}</small>{p.text}</div>)}
          </article>
          {b.current.stepan && <StepanPassivesProgress state={b.current.stepan} />}
          {b.current.antonio && <CanineBleedStatus state={b.current.antonio} maxHp={enemy.stats.health} />}
          {b.current.antonio && <AntonioPassivesProgress state={b.current.antonio} />}
        </div>
        {b.current.ugo && <UgoCardBadges state={b.current.ugo} />}
        <div className="arena-cues"><PassiveCombatFeedback event={passiveFeedback} /><div className="rs-battle-moment" role="status"><span aria-hidden="true">✦</span><p key={log[0]?.id}>{log[0]?.text ?? 'I combattenti prendono posizione.'}</p></div></div>
        <BattleCommands passiveOnly={passiveOnly} ready={ready} over={over} transforming={transforming} training={training}
          estimate={estimate} guaranteedCrit={b.current.guaranteedCrit} skill={skill} ability={ability} cooldown={cooldown}
          potions={game.items.potions ?? 0} canUsePotion={ready && !training && (game.items.potions ?? 0) > 0 && playerHp < player.health}
          onAttack={attack} onSkill={useSkill} onUsePotion={usePotion} onFlee={flee} onEndTraining={() => finish(false)} />
      </div>
{!liveActive && ugoPresentationPhase === 'jackpot' && b.current.ugo && <UgoJackpotBanner turns={ugoTurns(b.current.ugo)} />}
{b.current.ugo && <UgoPassivesHUD state={b.current.ugo} maxHp={player.health} hp={playerHp} stats={player} enemyHp={enemyHp} enemyDefense={enemy.stats.defense} />}
      <CharacterPassivesPanel name={name} state={b.current.passives} duoState={b.current.duo} stepanState={b.current.stepan} antonioState={b.current.antonio} ugoState={b.current.ugo} rosterState={b.current.roster} context="battle" />
      <details className="arena-settings"><summary>Zona e preparazione</summary>
        <div className="rs-zone-control"><label htmlFor="rs-zone-select">Cambia zona</label><select id="rs-zone-select" value={zone.id} disabled={transforming} onChange={(e) => router.push(`/battle?card=${encodeURIComponent(name)}&zone=${encodeURIComponent(e.target.value)}`)}>
          {BATTLE_ZONES.map((z) => <option key={z.id} value={z.id} disabled={!resolveBattleZone(z.id, game.save.level).allowed}>{z.nome} (Lv≥{z.livelloMin})</option>)}
        </select>
          {training && <div className="rs-training-card-control"><label htmlFor="rs-training-card-select">Carta da provare</label><select id="rs-training-card-select" value={name} disabled={transforming} onChange={e => router.push(`/battle?card=${encodeURIComponent(e.target.value)}&zone=${TRAINING_ZONE.id}`)}>
            {ownedCards(game.collection).map(({ card }) => <option key={card.name} value={card.name}>{card.name}</option>)}
          </select></div>}
        </div>

      <div className="rs-encounter-guide">
        {training ? <p>Avversario da <strong>100.000 HP</strong>. Risponde ai tuoi attacchi: puoi provare anche le passive a bassa vita. Termina e ricomincia quando vuoi, senza premi o penalità.</p> : <>
        <p>Boss della zona: <strong>{zone.boss}</strong> · {BOSS_CHANCE * 100}% a ogni nuovo incontro</p>
        <details>
          <summary>Ricompense della zona</summary>
          <p>Ogni incontro è indipendente: il boss può apparire subito, più volte di seguito oppure dopo molti scontri. Non è garantito un boss ogni 20 scontri.</p>
          {zone.rewards && <>
            <p>Equipaggiamento dopo una vittoria: <strong>{zone.rewards.equipmentChance * 100}% nemico normale · {zone.rewards.bossEquipmentChance * 100}% boss</strong>. Al massimo un oggetto, senza garanzia di ritrovamento.</p>
            <p>Rarità, soltanto se trovi un oggetto: {zone.rewards.rarities.map(r => `${r.rarity} ${r.weight}%`).join(' · ')}.</p>
            {secretWeight > 0 && <p>Un oggetto segreto ha quindi il {(zone.rewards.equipmentChance * secretWeight * 100).toLocaleString('it-IT')}% di probabilità dopo una vittoria normale e il {(zone.rewards.bossEquipmentChance * secretWeight * 100).toLocaleString('it-IT')}% dopo una vittoria boss.</p>}
          </>}
        </details>
        </>}
      </div>
      </details>
      <fieldset className="rs-transformation-audio">
        <legend>Audio combattimento</legend>
        <button type="button" aria-pressed={transformationMuted} onClick={() => {
          const muted = !transformationMuted; setAudioMuted(muted); onTransformationSound({ ...transformationSound, muted }); transformationAudio.current?.setMuted(muted); combatAudio.current?.setMuted(muted); ugoAudio.current?.setMuted(muted);
        }}>{transformationMuted ? 'Riattiva audio combattimento' : 'Silenzia audio combattimento'}</button>
        <label>Volume <input aria-label="Volume combattimento" type="range" min="0" max="1" step="0.05" value={transformationVolume} onChange={e => {
          const volume = Number(e.target.value); onTransformationSound({ ...transformationSound, volume }); transformationAudio.current?.setVolume(volume); combatAudio.current?.setVolume(volume); ugoAudio.current?.setVolume(volume);
        }} /></label>
      </fieldset>
      <div className="rs-combat-notes">
        <details className="rs-tactical-notes"><summary>Leggi lo scontro<span>{passiveOnly ? 'Statistiche e passive' : 'Statistiche e abilità'}</span></summary><div className="rs-tactical-content">
          {passiveOnly ? <p><strong>Attacco e passive.</strong> Scegli Attacca nel tuo turno. Le passive del personaggio si attivano automaticamente alle proprie condizioni, con animazioni ed effetti dedicati. Contatori e stato sono visibili nella scheda sotto.</p> : <p><strong>{skill?.nome ?? 'Abilità'}.</strong> {ability.detail}</p>}
          <p><strong>Iniziativa.</strong> {player.speed >= enemy.stats.speed ? 'La prima mossa spetta a te' : 'La prima mossa spetta al nemico'}: velocità {player.speed} contro {enemy.stats.speed}.</p><p><strong>Risposta avversaria.</strong> {reply.min}–{reply.max} danni stimati sulla tua difesa, incluso il possibile critico.</p>
          {!passiveOnly && <p><strong>Rotazione abilità.</strong> {skill?.nome ?? 'Nessuna abilità'}{nextSkill ? `, poi ${nextSkill.nome}` : ''}. Le abilità ruotano dopo l’uso; la ricarica scende dopo un attacco base o un attacco nemico.</p>}
          <p>Le stime sono indicative: gli HP possono fermarsi a zero e la cura non supera la vita massima.</p></div></details>
        <details className="rs-combat-journal"><summary>Cronaca dello scontro<span>{log.length === 1 ? '1 evento' : `${log.length} eventi`}</span></summary><ol>{log.map((l) => <li key={l.id}>{l.text}</li>)}</ol></details>
      </div>
      {outcome && <BattleResult outcome={outcome} name={name} enemyName={enemy.nome} portrait={outcome.victory || training ? imageUrl(name) : `/images/${encodeURIComponent(enemy.img)}`} zoneName={zone.nome} onRetry={onRetry} onNavigate={(href) => router.push(href)} />}
    </section>
  );
}

function CombatStats({ name, stats }: { name: string; stats: Stats }) {
  return <dl className="rs-combat-stats" aria-label={`Statistiche di ${name}`}><div><dt>Attacco</dt><dd>{formatCombatStat(stats.attack)}</dd></div><div><dt>Difesa</dt><dd>{formatCombatStat(stats.defense)}</dd></div><div><dt>Velocità</dt><dd>{formatCombatStat(stats.speed)}</dd></div></dl>;
}

function HealthBar({ name, current, max, percent }: { name: string; current: number; max: number; percent: number }) {
  return <div className={`rs-combat-health${percent < 30 ? ' is-low' : ''}`}><div><span>HP</span><span>{Math.max(0, current)} <small>/ {max}</small></span></div><div className="rs-combat-health-track" role="progressbar" aria-label={`HP di ${name}`} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.max(0, current)}><span className="rs-hp-trail" style={{ width: `${percent}%` }} /><span className="rs-hp-current" style={{ width: `${percent}%` }} /></div></div>;
}

function BattleResult({ outcome, name, enemyName, portrait, zoneName, onRetry, onNavigate }: { outcome: Outcome; name: string; enemyName: string; portrait: string; zoneName: string; onRetry: () => void; onNavigate: (href: string) => void }) {
  const game = useGame();
  const available = game.dailyTasks.tasks.filter(task => task.completed && !task.claimed);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    return () => { if (el?.open) el.close(); };
  }, []);
  const title = outcome.training ? 'Prova conclusa' : outcome.victory ? 'Vittoria' : 'Sconfitta';
  const winner = outcome.victory ? name : enemyName;
  return <dialog ref={dialog} className="rs-battle-result fight-result"
    data-verdict={outcome.training ? 'training' : outcome.victory ? 'win' : 'loss'}
    aria-labelledby="rs-result-title" aria-describedby="rs-result-winner">
    <div className="result-scroll" tabIndex={0} aria-label="Riepilogo dello scontro">
      <header className="result-poster">
        <SafeImg className="result-photo-wash" src={portrait} alt="" />
        <SafeImg className="result-photo" src={portrait} alt="" />
        <div className="result-verdict"><p>{zoneName}</p><h2 id="rs-result-title">{title}</h2>
          <p id="rs-result-winner">{outcome.training ? name : <>Vince <strong>{winner}</strong></>}</p>
        </div>
      </header>
      <section className="result-ledger" aria-label="Ricompense dello scontro">
        {outcome.training ? <p>Allenamento concluso. Nessuna ricompensa o perdita di XP.</p>
          : outcome.victory && outcome.result ? <>
            <h3>{outcome.result.isBoss ? 'Ricompense del boss' : 'Ricompense'}</h3>
            <BattleRewards result={outcome.result} cardName={name} saving={game.saving} saveWarning={game.saveWarning} />
          </> : <><h3>Nessuna ricompensa</h3><p>{outcome.lostXp ? `Esperienza persa: ${outcome.lostXp} XP.` : 'Hai conservato tutta la tua esperienza.'}</p></>}
        {!outcome.training && outcome.victory && available.length > 0 && <p className="daily-task-result" role="status">Premi giornalieri disponibili: {available.map(task => task.nome).join(', ')}. Apri i Task giornalieri e premi Riscuoti.</p>}
        {outcome.next && <button type="button" className="result-next" onClick={() => onNavigate(`/battle?card=${encodeURIComponent(name)}&zone=${encodeURIComponent(outcome.next!.id)}`)}>Prosegui: {outcome.next.nome}</button>}
      </section>
    </div>
    <footer className="result-controls">
      <button type="button" className="result-retry" autoFocus onClick={onRetry}><Glyph name="sword" size={18} />{outcome.training ? 'Ripeti la prova' : 'Combatti ancora'}</button>
      <button type="button" onClick={() => onNavigate('/battle')}>Cambia combattente</button>
      <button type="button" onClick={() => onNavigate('/hub')}>Torna al menu</button>
    </footer>
  </dialog>;
}
