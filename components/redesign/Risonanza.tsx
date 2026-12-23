'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import './risonanza.css';
import './banner-characters.css';
import { Glyph, RollingNumber } from './RisonanzaUI';
import AudioQuickControl from './AudioQuickControl';
import FullscreenButton from './FullscreenButton';
import SummonReveal from './SummonReveal';
import SummonCharge from './SummonCharge';
import SummonBannerStage from './SummonBannerStage';
import HubDestinations from './HubDestinations';
import HubModes from './HubModes';
import { sfxConfirm, sfxError, sfxHeal, sfxHover } from '@/lib/audio/global-sfx';
import { getGlobalSummonSfx, highestPullRarity, summonChargeDurationMs } from '@/lib/audio/summon-sfx';
import { xpToReach } from '@/lib/game/battle';

import type { MilestoneView } from '@/lib/game/milestones';
import type { PityCountersV1 } from '@/lib/save';

export interface Portrait { name: string; description: string; rarity: string; image: string; srcSet?: string; sizes?: string }
export type SummonResponse = { ok: true; cards: Portrait[]; dustEarned?: number } | { ok: false; message: string };
export interface RisonanzaProps {
  screen: 'hub' | 'summon';
  onScreen: (screen: 'hub' | 'summon') => void;
  fragments: number;
  resonanceDust?: number;
  pity?: PityCountersV1;
  milestones?: readonly MilestoneView[];
  onClaimMilestone?: (id: string) => boolean;
  energy?: { current: number; max: number };
  playerLevel: number;
  playerXp?: number;
  fighterName?: string | null;
  ownedCount: number;
  catalogCount: number;
  featured: Portrait[];
  owned: Portrait[];
  rates: Array<{ name: string; percentage: number; tenPullPercentage?: number }>;
  singleCost: number;
  tenCost: number;
  canSummon: boolean;
  saveWarning?: string;
  headerTools?: ReactNode;
  onSummon: (count: 1 | 10) => SummonResponse | Promise<SummonResponse>;
  onNavigate: (destination: 'collection' | 'battle' | 'gallery' | 'daily' | 'ghost' | 'backup' | 'multiplayer') => void;
  demo?: boolean;
}

export default function Risonanza(props: RisonanzaProps) {
  const { screen, onScreen, fragments, featured, onNavigate, demo } = props;
  const portrait = featured[0];
  const [phase, setPhase] = useState<'idle' | 'requesting' | 'charging' | 'results'>('idle');
  const [message, setMessage] = useState('');
  const [results, setResults] = useState<Portrait[] | null>(null);
  const [pullCount, setPullCount] = useState<1 | 10>(1);
  const [peakRarity, setPeakRarity] = useState<string>('comune');
  const playRevealCue = useCallback((_cue: 'reveal' | 'summary') => {}, []);
  const lock = useRef(false);
  const mounted = useRef(true);
  const pending = useRef<Portrait[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const summonOrigin = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current) clearTimeout(timer.current);
      getGlobalSummonSfx()?.stopAll();
    };
  }, []);
  useEffect(() => {
    if (phase === 'idle') {
      summonOrigin.current?.focus({ preventScroll: true });
      summonOrigin.current = null;
    }
  }, [phase]);

  function reveal() {
    if (!mounted.current || !pending.current.length) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    getGlobalSummonSfx()?.stopAll();
    setResults(pending.current);
    setPhase('results');
  }
  function dismiss() {
    getGlobalSummonSfx()?.stopAll();
    setResults(null);
    pending.current = [];
    setPhase('idle');
    lock.current = false;
  }
  async function summon(count: 1 | 10, trigger: HTMLButtonElement) {
    if (lock.current) return;
    const summonSfx = getGlobalSummonSfx();
    summonSfx?.unlock();
    summonOrigin.current = trigger;
    lock.current = true;
    setPullCount(count);
    pending.current = [];
    setMessage('');
    setPhase('requesting');
    try {
      const response = await props.onSummon(count);
      if (!mounted.current) return;
      if (!response.ok) {
        sfxError();
        setMessage(response.message); setPhase('idle'); lock.current = false; return;
      }
      pending.current = response.cards;
      const peak = highestPullRarity(response.cards.map((c) => c.rarity));
      setPeakRarity(peak);
      setPhase('charging');
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const chargeMs = summonChargeDurationMs(peak);
      if (!reducedMotion) {
        summonSfx?.playCharge(count, peak);
      }
      timer.current = setTimeout(reveal, reducedMotion ? 0 : chargeMs);
    } catch {
      if (mounted.current) { setMessage('Evocazione non riuscita. Controlla il saldo prima di riprovare.'); setPhase('idle'); lock.current = false; }
    }
  }
  const busy = phase !== 'idle';
  const claimableMilestones = (props.milestones ?? []).filter((m) => m.unlocked && !m.claimed);
  const xpNeeded = xpToReach(props.playerLevel + 1);
  const currentXp = Math.max(0, Math.min(xpNeeded, Math.floor(props.playerXp ?? 0)));
  const xpPct = xpNeeded > 0 ? Math.min(100, Math.round((currentXp / xpNeeded) * 100)) : 0;
  const dustCount = props.resonanceDust ?? 0;

  if (!portrait) return <p>Il catalogo non è disponibile.</p>;
  return <div className="rs" data-screen={screen} data-charging={phase === 'charging'}>
    {demo && <div className="rs-demo">Anteprima interattiva · saldo, energia e risultati dimostrativi</div>}
    <header className="rs-header">
      <button className="rs-brand" type="button" onMouseEnter={() => sfxHover()} onClick={() => { sfxConfirm(); onScreen('hub'); }} aria-label="CardGameAmici, apri l’hub">
        <span className="rs-brand-crest" aria-hidden="true"><Glyph name="star" size={32} /></span>
        <span>amici<span className="rs-brand-dot">.</span><small>CardGameAmici</small></span>
      </button>
      <nav className="rs-top-nav" aria-label="Schermate principali"><button type="button" aria-current={screen === 'hub' ? 'page' : undefined} onMouseEnter={() => sfxHover()} onClick={() => { sfxConfirm(); onScreen('hub'); }}>Il tuo mondo</button><button type="button" onMouseEnter={() => sfxHover()} onClick={() => { sfxConfirm(); onNavigate('battle'); }}>Combatti</button><button type="button" aria-current={screen === 'summon' ? 'page' : undefined} onMouseEnter={() => sfxHover()} onClick={() => { sfxConfirm(); onScreen('summon'); }}>Evocazioni</button><button type="button" onMouseEnter={() => sfxHover()} onClick={() => { sfxConfirm(); onNavigate('gallery'); }}>Galleria</button><button type="button" onMouseEnter={() => sfxHover()} onClick={() => { sfxConfirm(); onNavigate('collection'); }}>Collezione</button></nav>
      <div className="rs-wallet">
        {props.energy && <div className="rs-energy" aria-label={`Energia ${props.energy.current} su ${props.energy.max}`}><Glyph name="bolt" size={16} /><span>{props.energy.current}<small>/{props.energy.max}</small></span></div>}
        <div className="rs-currency" aria-label={`Saldo ${fragments} Fragment`}><span className="rs-currency-crest" aria-hidden="true"><Glyph name="gem" size={22} /></span><RollingNumber value={fragments} /><span className="rs-currency-label">Fragment</span></div>
        {dustCount > 0 && (
          <div className="rs-dust-pill" aria-label={`${dustCount} Polvere di Risonanza`} title="Polvere di Risonanza">
            <span className="rs-dust-icon" aria-hidden="true"><Glyph name="star" size={16} /></span>
            <strong>{new Intl.NumberFormat('it-IT').format(dustCount)}</strong>
            <span className="rs-dust-label">Polvere</span>
          </div>
        )}
        <AudioQuickControl />
        <FullscreenButton />
        {props.headerTools}
        <div
          className="rs-level-pill"
          aria-label={`Livello ${props.playerLevel}`}
          title={`${props.fighterName ? `${props.fighterName} · ` : ''}Livello ${props.playerLevel} — ${currentXp}/${xpNeeded} XP`}
        >
          <span className="rs-level-crest" aria-hidden="true">
            <small>Lv.</small>
            <strong>{props.playerLevel}</strong>
          </span>
          <div className="rs-level-meta" aria-hidden="true">
            <div className="rs-level-top">
              <span className="rs-level-name">{props.fighterName || `Livello ${props.playerLevel}`}</span>
              <span className="rs-level-xp-text">{currentXp}/{xpNeeded} XP</span>
            </div>
            <div className="rs-xp-track">
              <span className="rs-xp-fill" style={{ '--xp-pct': `${xpPct}%` } as CSSProperties} />
            </div>
          </div>
        </div>
      </div>
    </header>
    <div className="rs-layout">
      <nav className="rs-rail" aria-label="Navigazione rapida">
        {([
          ['home', 'Hub', () => onScreen('hub'), screen === 'hub'],
          ['cards', 'Galleria', () => onNavigate('gallery'), false],
          ['star', 'Evoca', () => onScreen('summon'), screen === 'summon'],
          ['sword', 'Combatti', () => onNavigate('battle'), false],
          ['gem', 'Collezione', () => onNavigate('collection'), false],
        ] as const).map(([icon, label, click, active], index) => (
          <button
            type="button"
            key={label}
            style={{ '--nav-i': index } as CSSProperties}
            onMouseEnter={() => sfxHover()}
            onClick={() => { sfxConfirm(); click(); }}
            aria-current={active ? 'page' : undefined}
          >
            <span className="rs-rail-icon" aria-hidden="true"><Glyph name={icon} size={22} /></span>
            <span>{label}</span>
          </button>
        ))}
        <span className="rs-rail-bottom" aria-hidden="true">◇</span>
      </nav>
      <main className="rs-main">
        {props.saveWarning && <p className="rs-save-warning" role="alert">{props.saveWarning}</p>}

        {screen === 'hub' ? (
          <div className="rs-hub-surface">
            <HubDestinations
              onNavigate={onNavigate}
              onScreen={onScreen}
              ownedCount={props.ownedCount}
              catalogCount={props.catalogCount}
              playerLevel={props.playerLevel}
              fighterName={props.fighterName}
              fragments={fragments}
              resonanceDust={props.resonanceDust}
              singleCost={props.singleCost}
              tenCost={props.tenCost}
              owned={props.owned}
            />

            <HubModes onNavigate={onNavigate} />

            {claimableMilestones.length > 0 && (
              <div className="rs-milestones-bar" role="region" aria-label="Traguardi collezione">
                <span className="rs-milestones-label">Premi collezione pronti</span>
                <div className="rs-milestones-list">
                  {claimableMilestones.map((m) => (
                    <button key={m.id} type="button" className="rs-milestone-chip" onMouseEnter={() => sfxHover()} onClick={() => { sfxHeal(); props.onClaimMilestone?.(m.id); }}>
                      <Glyph name="star" size={14} />
                      <span>Riscuoti {m.title}: +{m.rewardFragments} FF · +{m.rewardDust} Polvere</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rs-summon-surface">
            <SummonBannerStage
              featured={featured}
              busy={busy}
              fragments={fragments}
              resonanceDust={props.resonanceDust}
              pity={props.pity}
              rates={props.rates}
              singleCost={props.singleCost}
              tenCost={props.tenCost}
              canSummon={props.canSummon}
              message={message}
              onSummon={summon}
              onOpenBackup={() => onNavigate('backup')}
            />
          </div>
        )}
        <footer className="rs-footer">
          <span>CardGameAmici</span>
          <span>Ogni Amico ha la sua storia.</span>
          <button type="button" className="rs-footer-link" onClick={() => onNavigate('backup')}>Gestisci il salvataggio</button>
          {demo && <span>Risonanza — concept UI</span>}
        </footer>
      </main>
    </div>
    {(phase === 'requesting' || phase === 'charging') && <SummonCharge count={pullCount} ready={phase === 'charging'} peakRarity={peakRarity} onReveal={reveal} />}
    {results && <SummonReveal cards={results} onClose={dismiss} demo={demo} onCue={playRevealCue} />}
  </div>;
}
