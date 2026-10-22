'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useReducer, useRef, useState } from 'react';
import { useGame } from './GameProvider';
import SafeImg from './SafeImg';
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

  if (!picked || picked.key !== key) return <div className="battle-container">Caricamento...</div>;
  return (
    <Fight
      key={key}
      name={name}
      player={playerBattleStats(card)}
      zone={zone}
      enemy={picked.enemy}
      onRetry={() => { setPicked(null); setRound((r) => r + 1); }}
    />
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
    <div className="battle-container">
      <div className="zone-selector">
        <label htmlFor="zoneSelect" className="zone-label">📍 ZONA:</label>
        <select id="zoneSelect" value={zone.id} onChange={(e) => router.push(`/battle?card=${encodeURIComponent(name)}&zone=${encodeURIComponent(e.target.value)}`)}>
          {ZONES.map((z) => <option key={z.id} value={z.id}>{z.nome} (Lv≥{z.livelloMin})</option>)}
        </select>
      </div>

      <div className="battle-enemy-info">
        <div className="entity-name">{enemy.nome} [Lv.{enemy.lvl}]</div>
        <div className="entity-hp-bar">
          <div className="entity-hp-fill" style={{ width: `${ep}%`, background: ep < 30 ? '#c0392b' : '#e74c3c' }} />
        </div>
        <div className="hp-text">{Math.max(0, enemyHp)}/{enemy.stats.health}</div>
      </div>

      <div className="battle-arena">
        <div className="entity enemy">
          <div className={`entity-sprite${shaking === 'enemy' ? ' is-shaking' : ''}`}>
            {enemyImgFailed ? '👾' : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/images/${encodeURIComponent(enemy.img)}`} alt={enemy.nome} onError={() => setEnemyImgFailed(true)} />
            )}
          </div>
          <div className="entity-name">{enemy.nome}</div>
          {popups.filter((p) => p.side === 'enemy').map((p) => <div key={p.id} className={`dmg-popup tone-${p.tone}`}>{p.text}</div>)}
        </div>
        <div className="entity player">
          <div className={`entity-sprite${shaking === 'player' ? ' is-shaking' : ''}`}>
            <SafeImg src={imageUrl(name)} alt={name} />
          </div>
          <div className="entity-name player-name">{name}</div>
          {popups.filter((p) => p.side === 'player').map((p) => <div key={p.id} className={`dmg-popup tone-${p.tone}`}>{p.text}</div>)}
        </div>
      </div>

      <div className="battle-player-hud">
        <div className="player-hp-row">
          <span className="hp-label">HP</span>
          <div className="player-hp-bar">
            <div className="player-hp-fill" style={{ width: `${pp}%`, background: pp < 30 ? 'linear-gradient(90deg,#e74c3c,#c0392b)' : undefined }} />
          </div>
          <span className="hp-label">{Math.max(0, playerHp)}/{player.health}</span>
        </div>
        <div className="player-stats-line">⚔️ {player.attack} | 🛡️ {player.defense} | ⚡ {player.speed}</div>
      </div>

      <div className="battle-actions">
        <button type="button" className="action-btn attack" disabled={!canAct} onClick={attack}>⚔️ Attacca</button>
        <button type="button" className="action-btn skill" disabled={!canAct || cooldown > 0 || !skill} onClick={useSkill}>
          {skill ? `${skill.icon} ${skill.nome}${cooldown > 0 ? ` (${cooldown})` : ''}` : '⚡ Nessuna'}
        </button>
        <button type="button" className="action-btn flee" disabled={!canAct} onClick={flee}>🏃 Scappa</button>
      </div>

      <div className="battle-log" aria-live="polite">
        {log.map((l) => <div key={l.id} className="log-entry">{l.text}</div>)}
      </div>

      {outcome && (
        <div className="battle-result-overlay">
          <div className="battle-result-box" role="dialog" aria-modal="true">
            <h2 style={{ color: outcome.victory ? '#2ecc71' : '#e74c3c' }}>{outcome.victory ? '🏆 VITTORIA!' : '💀 SCONFITTO!'}</h2>
            <p>
              {outcome.victory ? (
                <>
                  +{outcome.xpGain} XP | +{outcome.ffGain} Fragment
                  {outcome.levelUp && <><br /><strong className="levelup-text">★ LEVEL UP! ★</strong></>}
                </>
              ) : (
                <>Il nemico è stato più forte...<br />Riprova o cambia strategia!</>
              )}
            </p>
            <div className="result-btns">
              {outcome.next && (
                <button type="button" className="result-btn btn-next" onClick={() => router.push(`/battle?card=${encodeURIComponent(name)}&zone=${encodeURIComponent(outcome.next!.id)}`)}>
                  🗺️ Vai a: {outcome.next.nome}
                </button>
              )}
              <button type="button" className="result-btn btn-retry" onClick={onRetry}>🔄 Riprova</button>
              <button type="button" className="result-btn btn-home" onClick={() => router.push('/gacha')}>🏠 Gacha</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
