'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import './risonanza.css';
import './banner-characters.css';
import { Glyph, RollingNumber } from './RisonanzaUI';
import AudioQuickControl from './AudioQuickControl';
import { CardAura } from './CardAura';
import SummonReveal from './SummonReveal';
import SummonCharge from './SummonCharge';
import FeaturedPortrait from './FeaturedPortrait';
import { rarityPresentation } from '@/lib/rarity-presentation';
import BannerCharacters from './BannerCharacters';
import HubDestinations from './HubDestinations';
import HubModes from './HubModes';
import { createSceneAudio } from '@/lib/scene-audio';
import { sfxConfirm, sfxError, sfxHeal, sfxHover, sfxPassive, sfxSwitch } from '@/lib/audio/global-sfx';
import { SUMMON_SOUNDS, SUMMON_CHARGE_MS } from '@/lib/game-sounds';
import { xpToReach } from '@/lib/game/battle';

import { EPIC_PITY_THRESHOLD, MYTHIC_PITY_THRESHOLD } from '@/lib/game/pity-and-duplicates';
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

function MagneticButton({ children, onClick, disabled, secondary, label }: { children: ReactNode; onClick: (button: HTMLButtonElement) => void; disabled?: boolean; secondary?: boolean; label?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const reset = () => { ref.current?.style.setProperty('--mx', '0px'); ref.current?.style.setProperty('--my', '0px'); };
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (disabled || event.pointerType !== 'mouse' || !window.matchMedia('(prefers-reduced-motion: no-preference) and (hover: hover)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    ref.current?.style.setProperty('--mx', `${Math.max(-4, Math.min(4, (event.clientX - rect.left - rect.width / 2) * .035))}px`);
    ref.current?.style.setProperty('--my', `${Math.max(-3, Math.min(3, (event.clientY - rect.top - rect.height / 2) * .055))}px`);
  }
  return <button ref={ref} type="button" className={`rs-action ${secondary ? 'rs-action-secondary' : ''}`} onClick={event => onClick(event.currentTarget)} disabled={disabled} onPointerMove={move} onPointerLeave={reset} onBlur={reset} aria-label={label}><span>{children}</span></button>;
}

export default function Risonanza(props: RisonanzaProps) {
  const { screen, onScreen, fragments, featured, onNavigate, demo } = props;
  const [selected, setSelected] = useState(0);
  const [rotationPaused, setRotationPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [stageVisible, setStageVisible] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const stage = useRef<HTMLElement>(null);
  const portrait = featured[selected] ?? featured[0];
  const [phase, setPhase] = useState<'idle' | 'requesting' | 'charging' | 'results'>('idle');
  const [message, setMessage] = useState('');
  const [results, setResults] = useState<Portrait[] | null>(null);
  const [pullCount, setPullCount] = useState<1 | 10>(1);
  const [soundMuted, setSoundMuted] = useState(false);
  const summonAudio = useRef<ReturnType<typeof createSceneAudio<keyof typeof SUMMON_SOUNDS>> | null>(null);
  const playRevealCue = useCallback((cue: 'reveal' | 'summary') => summonAudio.current?.play(cue), []);
  const lock = useRef(false);
  const mounted = useRef(true);
  const pending = useRef<Portrait[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const summonOrigin = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (screen !== 'summon') return;
    const audio = createSceneAudio(SUMMON_SOUNDS); audio.setMuted(soundMuted);
    summonAudio.current = audio; audio.preload();
    return () => { audio.dispose(); summonAudio.current = null; };
  }, [screen]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; if (timer.current) clearTimeout(timer.current); }; }, []);
  useEffect(() => {
    if (phase === 'idle') { summonOrigin.current?.focus({ preventScroll: true }); summonOrigin.current = null; }
  }, [phase]);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setReducedMotion(motion.matches);
    const syncVisibility = () => setPageVisible(!document.hidden);
    syncMotion(); syncVisibility();
    motion.addEventListener('change', syncMotion);
    document.addEventListener('visibilitychange', syncVisibility);
    const observer = new IntersectionObserver(([entry]) => setStageVisible(entry.isIntersecting));
    if (stage.current) observer.observe(stage.current);
    return () => {
      motion.removeEventListener('change', syncMotion);
      document.removeEventListener('visibilitychange', syncVisibility);
      observer.disconnect();
    };
  }, []);
  useEffect(() => {
    if (featured.length < 2 || rotationPaused || reducedMotion || !stageVisible || !pageVisible || phase !== 'idle') return;
    const rotation = window.setTimeout(() => setSelected(index => (index + 1) % featured.length), 6000);
    return () => window.clearTimeout(rotation);
  }, [selected, featured.length, rotationPaused, reducedMotion, stageVisible, pageVisible, phase, screen]);

  function reveal() {
    if (!mounted.current || !pending.current.length) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    summonAudio.current?.stop();
    setResults(pending.current);
    setPhase('results');
  }
  function dismiss() {
    summonAudio.current?.stop();
    setResults(null);
    pending.current = [];
    setPhase('idle');
    lock.current = false;
  }
  async function summon(count: 1 | 10, trigger: HTMLButtonElement) {
    if (lock.current) return;
    summonAudio.current?.unlock();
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
      setPhase('charging');
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      sfxPassive(count === 10 ? 'surge' : 'growth');
      if (!reducedMotion) summonAudio.current?.play(count === 1 ? 'single' : 'ten');
      timer.current = setTimeout(reveal, reducedMotion ? 0 : SUMMON_CHARGE_MS);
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
          <>
            <div className="rs-intro"><div><p className="rs-subtle">Un incontro può cambiare tutto.</p><h1>Camera delle risonanze</h1></div><span className="rs-location"><i />Catalogo permanente</span></div>
            <section ref={stage} className="rs-stage" aria-roledescription="carosello" aria-label="Vetrina delle evocazioni">
              <CardAura card={portrait} /><div className="rs-stage-grid" aria-hidden="true" />
              <div className="rs-portal" aria-hidden="true"><span /><span /><i /></div>
              <FeaturedPortrait portrait={portrait} />
              <div className="rs-photo-tag"><Glyph name="star" size={16} /><span>{rarityPresentation(portrait).label}</span><span className="rs-photo-tag-rule" /></div>
              <div className="rs-stage-copy">
                <span className="rs-story"><span className="rs-story-mark">✧</span> Eroi di tutti i giorni.</span>
                <div key={portrait.name} className="rs-featured-story"><h2>{portrait.name}</h2>
                <p className="rs-description">{portrait.description}</p></div>
                <div className="rs-banner-note">Personaggio in vetrina.<br />Le probabilità del catalogo rimangono invariate.</div>
              </div>
              <div className="rs-stage-bottom"><span>Legami straordinari. Persone reali.</span><div className="rs-showcase-controls">
                {featured.length > 1 && !reducedMotion && <button type="button" className="rs-rotation-toggle" onClick={() => setRotationPaused(paused => !paused)} aria-label={rotationPaused ? 'Riprendi rotazione personaggi' : 'Pausa rotazione personaggi'} aria-pressed={rotationPaused}><svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">{rotationPaused ? <path d="M4 2 13 8 4 14Z" /> : <path d="M3 2h3v12H3zM10 2h3v12h-3z" />}</svg>{rotationPaused ? 'Riprendi' : 'Pausa'}</button>}
                <div className="rs-featured" aria-label="Personaggi in vetrina">{featured.map((card, i) => <button type="button" key={card.name} aria-label={`Mostra ${card.name}`} aria-pressed={selected === i} onFocus={() => setRotationPaused(true)} onMouseEnter={() => sfxHover()} onClick={() => { sfxSwitch(); setSelected(i); setRotationPaused(true); }} disabled={busy}><img src={card.image} srcSet={card.srcSet} sizes="48px" loading="lazy" alt="" /><CardAura card={card} quiet /><span>{card.name}</span></button>)}</div>
              </div></div>
            </section>

            <section className="rs-summon-console" aria-label="Azioni di evocazione" aria-busy={phase === 'requesting' || phase === 'charging'}>
              <div className="rs-guarantee"><span className="rs-guarantee-symbol"><Glyph name="cards" size={28} /></span><div><strong>Dieci incontri. Una certezza.</strong><p>Con x10, l’ultima carta è Rara o superiore (estrazione pesata).{props.pity ? ` Pietà trasparente: Epico+ ${props.pity.epicOrHigher}/${EPIC_PITY_THRESHOLD} · Mitico+ ${props.pity.mythicOrHigher}/${MYTHIC_PITY_THRESHOLD}.` : ''}{typeof props.resonanceDust === 'number' && props.resonanceDust > 0 ? ` Polvere di Risonanza: ${props.resonanceDust}.` : ''}</p></div></div>
              <div className="rs-pull-buttons"><MagneticButton secondary disabled={busy || !props.canSummon || fragments < props.singleCost} onClick={button => summon(1, button)}><span>Evoca ×1<small><Glyph name="gem" size={14} /> {props.singleCost} Fragment</small></span></MagneticButton><MagneticButton disabled={busy || !props.canSummon || fragments < props.tenCost} onClick={button => summon(10, button)}><Glyph name="star" size={25} /><span>Evoca ×10<small><Glyph name="gem" size={14} /> {props.tenCost} Fragment</small></span></MagneticButton></div>
            </section>
            <div className="rs-summon-foot"><p>{!props.canSummon ? 'Il salvataggio non è disponibile. Ricarica per riprovare.' : fragments < props.singleCost ? 'Fragment insufficienti per un’evocazione.' : `Saldo disponibile: ${new Intl.NumberFormat('it-IT').format(fragments)} Fragment.`}</p><details><summary>Probabilità e garanzie</summary><div className="rs-rates">{props.rates.map((rate) => <div key={rate.name}><span>{rate.name.replace('-', ' ')}</span><strong>{rate.percentage.toLocaleString('it-IT', { maximumFractionDigits: 2 })}%{typeof rate.tenPullPercentage === 'number' ? ` · 10ª: ${rate.tenPullPercentage.toLocaleString('it-IT', { maximumFractionDigits: 2 })}%` : ''}</strong></div>)}<p>Pesi normalizzati per le singole pescate e le prime nove di x10. La 10ª carta del x10 è estratta con i pesi canonici limitati da Raro a Segreto (mai uniforme). Garanzia trasparente: almeno Epico+ ogni {EPIC_PITY_THRESHOLD} evocazioni e Mitico+ ogni {MYTHIC_PITY_THRESHOLD} evocazioni. I duplicati aumentano le copie e conferiscono Polvere di Risonanza.</p></div></details></div>
            <button type="button" className="rs-summon-sound" aria-pressed={soundMuted} onClick={() => {
              const muted = !soundMuted; setSoundMuted(muted); summonAudio.current?.setMuted(muted);
            }}>{soundMuted ? 'Riattiva effetti delle evocazioni' : 'Silenzia effetti delle evocazioni'}</button>
            <BannerCharacters />
            {message && <p className="rs-error" role="alert">{message}</p>}
          </>
        )}
        <footer className="rs-footer">
          <span>CardGameAmici</span>
          <span>Ogni Amico ha la sua storia.</span>
          <button type="button" className="rs-footer-link" onClick={() => onNavigate('backup')}>Gestisci il salvataggio</button>
          {demo && <span>Risonanza — concept UI</span>}
        </footer>
      </main>
    </div>
    {(phase === 'requesting' || phase === 'charging') && <SummonCharge count={pullCount} ready={phase === 'charging'} onReveal={reveal} />}
    {results && <SummonReveal cards={results} onClose={dismiss} demo={demo} onCue={playRevealCue} />}
  </div>;
}
