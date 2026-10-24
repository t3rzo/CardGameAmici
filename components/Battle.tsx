'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useReducer, useRef, useState } from 'react';
import { useGame } from './GameProvider';
import SafeImg from './SafeImg';
import CatalogFrame from './redesign/CatalogFrame';
import { Glyph } from './redesign/RisonanzaUI';
import './redesign/combat.css';
import { imageUrl } from '@/lib/assets';
import { findCard } from '@/lib/data/cards';
import type { Enemy } from '@/lib/data/enemies';
import { CARD_SKILLS, SKILLS, type SkillDef } from '@/lib/data/skills';
import { ZONES, type Zone } from '@/lib/data/zones';
import { playSfx } from '@/lib/fx';
import type { Stats } from '@/lib/game/stats';
import {
  calcDamage,
  nextZone,
  pickEnemy,
  playerBattleStats,
  resolveDefeat,
  resolveVictory,
} from '@/lib/game/battle';

const DEFAULT_CARD = 'Michele Castaldo';

interface Props {
  cardName?: string;
  zoneId?: string;
}

/** Il nemico si sceglie a caso solo sul client, dopo il mount, per non rompere l'hydration. */
export default function Battle({ cardName, zoneId }: Props) {
  const card = cardName ? findCard(cardName) : undefined;
  const name = card?.name ?? DEFAULT_CARD;
  const zone = ZONES.find((z) => z.id === zoneId) ?? ZONES[0];
  const [round, setRound] = useState(0);
  const key = `${name}|${zone.id}|${round}`;
  const [picked, setPicked] = useState<{ key: string; enemy: Enemy } | null>(null);

  useEffect(() => {
    setPicked({ key, enemy: pickEnemy(zone) });
  }, [key, zone]);

  if (!picked || picked.key !== key) return <CatalogFrame activePath="/battle"><p role="status">Preparazione del combattimento…</p></CatalogFrame>;
  return (
    <CatalogFrame activePath="/battle"><Fight
      key={key}
      name={name}
      player={playerBattleStats(card)}
      zone={zone}
      enemy={picked.enemy}
      onRetry={() => { setPicked(null); setRound((r) => r + 1); }}
    /></CatalogFrame>
  );
}

interface FightProps {
  name: string;
  player: Stats;
  zone: Zone;
  enemy: Enemy;
  onRetry: () => void;
}

interface LogEntry { id: number; text: string }
interface Popup { id: number; side: 'player' | 'enemy'; text: string; tone: 'normal' | 'crit' | 'heal' }
interface Outcome { victory: boolean; xpGain: number; ffGain: number; levelUp: boolean; next: Zone | null }

function randomSkillKeys(): string[] {
  return Object.keys(SKILLS).sort(() => Math.random() - 0.5).slice(0, 2);
}

function Fight({ name, player, zone, enemy, onRetry }: FightProps) {
  const game = useGame();
  const router = useRouter();
  const [skillKeys] = useState<readonly string[]>(() => CARD_SKILLS[name] ?? randomSkillKeys());
  const b = useRef({
    playerHp: player.health,
    enemyHp: enemy.stats.health,
    playerTurn: false,
    over: false,
    cooldown: 0,
    skillIdx: 0,
  });
  const [, render] = useReducer((n: number) => n + 1, 0);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [popups, setPopups] = useState<Popup[]>([]);
  const [shaking, setShaking] = useState<'player' | 'enemy' | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [enemyImgFailed, setEnemyImgFailed] = useState(false);
  const timers = useRef<number[]>([]);
  const seq = useRef(0);

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const addLog = (text: string) => setLog((l) => [{ id: ++seq.current, text }, ...l].slice(0, 10));
  const popup = (side: Popup['side'], text: string, tone: Popup['tone']) => {
    const id = ++seq.current;
    setPopups((p) => [...p, { id, side, text, tone }]);
    later(() => setPopups((p) => p.filter((x) => x.id !== id)), 1100);
  };
  const hit = (side: 'player' | 'enemy') => {
    setShaking(side);
    later(() => setShaking(null), 350);
  };

  const skill: SkillDef | null = skillKeys.length ? SKILLS[skillKeys[b.current.skillIdx % skillKeys.length]] ?? null : null;

  function finish(victory: boolean) {
    b.current.over = true;
    render();
    if (victory) {
      playSfx('victory');
      const r = resolveVictory(game.snapshot().save, enemy, zone.ffRewardMultiplier);
      game.updateSave(() => r.save);
      game.earn(r.ffGain);
      if (r.potion) game.updateItems((i) => ({ ...i, potions: (i.potions ?? 0) + 1 }));
      if (r.drop) {
        const drop = r.drop;
        game.updateItems((i) => ({ ...i, inventory: [...(i.inventory ?? []), drop] }));
      }
      if (r.levelUp) playSfx('levelup');
      addLog(`🏆 VITTORIA! +${r.xpGain} XP, +${r.ffGain} Fragment${r.potion ? ' 🧪 +1 Pozione' : ''}${r.drop ? ` 🎁 ${r.drop.nome}` : ''}`);
      setOutcome({ victory: true, xpGain: r.xpGain, ffGain: r.ffGain, levelUp: r.levelUp, next: nextZone(r.save.level, zone.id) });
    } else {
      playSfx('hit');
      const d = resolveDefeat(game.snapshot().save);
      game.updateSave(() => d.save);
      addLog(`💀 SCONFITTO! Perdi ${d.lostXp} XP.`);
      setOutcome({ victory: false, xpGain: 0, ffGain: 0, levelUp: false, next: null });
    }
  }

  function enemyTurn() {
    if (b.current.over) return;
    const { dmg } = calcDamage(enemy.stats.attack, player.defense);
    b.current.playerHp -= dmg;
    playSfx('hit');
    hit('player');
    popup('player', `-${dmg}`, 'normal');
    addLog(`👾 ${enemy.nome} ti infligge ${dmg} danni!`);
    b.current.cooldown = Math.max(0, b.current.cooldown - 1);
    if (b.current.playerHp <= 0) later(() => finish(false), 600);
    else b.current.playerTurn = true;
    render();
  }

  function afterPlayerAction() {
    if (b.current.enemyHp <= 0) {
      later(() => finish(true), 400);
    } else {
      b.current.playerTurn = false;
      later(enemyTurn, 700);
    }
    render();
  }

  function attack() {
    if (!b.current.playerTurn || b.current.over) return;
    const { dmg, isCrit } = calcDamage(player.attack, enemy.stats.defense);
    b.current.enemyHp -= dmg;
    playSfx('attack');
    hit('enemy');
    popup('enemy', `-${dmg}${isCrit ? '!' : ''}`, isCrit ? 'crit' : 'normal');
    addLog(`⚔️ ${isCrit ? 'CRITICO! ' : ''}Hai inflitto ${dmg} danni!`);
    b.current.cooldown = Math.max(0, b.current.cooldown - 1);
    afterPlayerAction();
  }

  function useSkill() {
    if (!b.current.playerTurn || b.current.over || b.current.cooldown > 0 || !skill) return;
    playSfx('attack');
    if (skill.multiplier) {
      const total = Math.floor(calcDamage(player.attack, enemy.stats.defense).dmg * skill.multiplier);
      b.current.enemyHp -= total;
      hit('enemy');
      popup('enemy', `-${total}!`, 'crit');
      addLog(`${skill.icon} ${skill.nome}: ${total} danni!`);
    } else if (skill.healPct) {
      const heal = Math.floor(player.health * skill.healPct);
      b.current.playerHp = Math.min(player.health, b.current.playerHp + heal);
      popup('player', `+${heal}`, 'heal');
      addLog(`${skill.icon} ${skill.nome}: recuperi ${heal} HP!`);
    } else {
      addLog(`${skill.icon} ${skill.nome} usato!`);
    }
    b.current.cooldown = skill.cd;
    b.current.skillIdx = (b.current.skillIdx + 1) % skillKeys.length;
    afterPlayerAction();
  }

  function flee() {
    if (!b.current.playerTurn || b.current.over) return;
    if (Math.random() > 0.4) {
      addLog('🏃 Sei fuggito!');
      b.current.over = true;
      render();
      later(() => router.push('/gacha'), 800);
    } else {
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
        b.current.playerTurn = true;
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
  const canAct = playerTurn && !over;

  return (
    <section className="rs-combat-scene" aria-labelledby="rs-combat-title">
      <header className="rs-combat-intro">
        <div><h1 id="rs-combat-title">Entra in battaglia.</h1><p>{zone.descrizione}</p></div>
        <div className="rs-zone-control"><label htmlFor="rs-zone-select">Zona di combattimento</label><select id="rs-zone-select" value={zone.id} onChange={(e) => router.push(`/battle?card=${encodeURIComponent(name)}&zone=${encodeURIComponent(e.target.value)}`)}>
          {ZONES.map((z) => <option key={z.id} value={z.id}>{z.nome} (Lv≥{z.livelloMin})</option>)}
        </select></div>
      </header>
      <div className="rs-combat-layout">
        <div className="rs-combat-stage">
          <div className="rs-turn-status" role="status"><span className={canAct ? 'is-ready' : ''} />{over ? 'Combattimento concluso' : canAct ? 'È il tuo turno' : 'Attendi il tuo turno'}</div>
          <div className="rs-duel">
            <article className="rs-fighter rs-fighter-player">
              <div className={`rs-fighter-portrait${shaking === 'player' ? ' is-shaking' : ''}`}><SafeImg src={imageUrl(name)} alt={name} fetchPriority="high" /></div>
              <div className="rs-fighter-copy"><p>Il tuo alleato</p><h2>{name}</h2><HealthBar name={name} current={playerHp} max={player.health} percent={pp} /></div>
              {popups.filter((p) => p.side === 'player').map((p) => <div key={p.id} className={`rs-damage tone-${p.tone}`} aria-hidden="true">{p.text}</div>)}
            </article>
            <div className="rs-duel-mark" aria-hidden="true"><Glyph name="sword" size={28} /></div>
            <article className="rs-fighter rs-fighter-enemy">
              <div className={`rs-fighter-portrait${shaking === 'enemy' ? ' is-shaking' : ''}`}>
                {enemyImgFailed ? <span className="rs-enemy-fallback" aria-label={enemy.nome}><Glyph name="sword" size={72} /></span> : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/images/${encodeURIComponent(enemy.img)}`} alt={enemy.nome} onError={() => setEnemyImgFailed(true)} />
                )}
              </div>
              <div className="rs-fighter-copy"><p>Avversario · Livello {enemy.lvl}</p><h2>{enemy.nome}</h2><HealthBar name={enemy.nome} current={enemyHp} max={enemy.stats.health} percent={ep} /></div>
              {popups.filter((p) => p.side === 'enemy').map((p) => <div key={p.id} className={`rs-damage tone-${p.tone}`} aria-hidden="true">{p.text}</div>)}
            </article>
          </div>
          <dl className="rs-combat-stats"><div><dt>Attacco</dt><dd>{player.attack}</dd></div><div><dt>Difesa</dt><dd>{player.defense}</dd></div><div><dt>Velocità</dt><dd>{player.speed}</dd></div></dl>
          <div className="rs-combat-actions" aria-label="Azioni di combattimento">
            <button type="button" className="rs-action" disabled={!canAct} onClick={attack}><span><Glyph name="sword" />Attacca</span><small>Attacco base</small></button>
            <button type="button" className="rs-action rs-action-secondary rs-skill-action" disabled={!canAct || cooldown > 0 || !skill} onClick={useSkill}>
              <span><Glyph name="bolt" />{skill ? skill.nome : 'Nessuna abilità'}</span><small>{cooldown > 0 ? `Ricarica: ${cooldown} turni` : skill ? 'Abilità pronta' : 'Non disponibile'}</small>
            </button>
            <button type="button" className="rs-flee-action" disabled={!canAct} onClick={flee}>Scappa<small>Tenta la fuga</small></button>
          </div>
        </div>
        <aside className="rs-combat-journal" aria-labelledby="rs-journal-title"><header><Glyph name="sword" size={18} /><h2 id="rs-journal-title">Cronaca dello scontro</h2></header><ol aria-live="polite" aria-relevant="additions">{log.map((l) => <li key={l.id}>{l.text}</li>)}</ol></aside>
      </div>
      {outcome && <BattleResult outcome={outcome} name={name} onRetry={onRetry} onNavigate={(href) => router.push(href)} />}
    </section>
  );
}

function HealthBar({ name, current, max, percent }: { name: string; current: number; max: number; percent: number }) {
  return <div className={`rs-combat-health${percent < 30 ? ' is-low' : ''}`}><div><span>HP</span><span>{Math.max(0, current)} / {max}</span></div><div className="rs-combat-health-track" role="progressbar" aria-label={`HP di ${name}`} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.max(0, current)}><span style={{ width: `${percent}%` }} /></div></div>;
}

function BattleResult({ outcome, name, onRetry, onNavigate }: { outcome: Outcome; name: string; onRetry: () => void; onNavigate: (href: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    return () => { if (el?.open) el.close(); };
  }, []);
  return <dialog ref={dialog} className="rs-battle-result" aria-labelledby="rs-result-title" onCancel={(e) => e.preventDefault()}>
    <div className="rs-result-emblem" aria-hidden="true"><Glyph name={outcome.victory ? 'star' : 'sword'} size={48} /></div>
    <p>Scontro concluso</p><h2 id="rs-result-title">{outcome.victory ? 'Vittoria!' : 'Sconfitto.'}</h2>
    {outcome.victory ? <><div className="rs-battle-rewards"><span>+{outcome.xpGain}<small>Esperienza</small></span><span>+{outcome.ffGain}<small>Fragment</small></span></div>{outcome.levelUp && <p className="rs-battle-levelup">Hai raggiunto un nuovo livello!</p>}</> : <p className="rs-defeat-note">Il nemico è stato più forte.<br />Riprova o cambia strategia.</p>}
    <div className="rs-result-actions">
      {outcome.next && <button type="button" className="rs-action" onClick={() => onNavigate(`/battle?card=${encodeURIComponent(name)}&zone=${encodeURIComponent(outcome.next!.id)}`)}><span>Vai a: {outcome.next.nome}</span></button>}
      <button type="button" className="rs-action" onClick={onRetry}><span>Riprova</span></button>
      <button type="button" className="rs-result-home" onClick={() => onNavigate('/gacha')}>Torna alle evocazioni</button>
    </div>
  </dialog>;
}
