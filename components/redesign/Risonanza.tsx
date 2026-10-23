'use client';

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import './risonanza.css';

export interface Portrait { name: string; description: string; rarity: string; image: string; srcSet?: string; sizes?: string }
export type SummonResponse = { ok: true; cards: Portrait[] } | { ok: false; message: string };
export interface RisonanzaProps {
  screen: 'hub' | 'summon';
  onScreen: (screen: 'hub' | 'summon') => void;
  fragments: number;
  energy?: { current: number; max: number };
  playerLevel: number;
  ownedCount: number;
  catalogCount: number;
  featured: Portrait[];
  owned: Portrait[];
  rates: Array<{ name: string; percentage: number }>;
  singleCost: number;
  tenCost: number;
  canSummon: boolean;
  saveWarning?: string;
  onSummon: (count: 1 | 10) => SummonResponse | Promise<SummonResponse>;
  onNavigate: (destination: 'collection' | 'battle' | 'gallery') => void;
  demo?: boolean;
}

export function Glyph({ name, size = 22 }: { name: string; size?: number }) {
  const shapes: Record<string, ReactNode> = {
    star: <><path d="m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z" /><path d="M12 6v12M6 12h12" /></>,
    gem: <><path d="m6 4-4 6 10 11 10-11-4-6ZM2 10h20M6 4l6 17 6-17M6 4h12" /></>,
    home: <><path d="m3 10 9-7 9 7v11H3Z" /><path d="M9 21v-8h6v8" /></>,
    cards: <><rect x="6" y="3" width="14" height="18" rx="2" /><path d="M3 6v14M10 9l3-3 3 3-3 4Z" /></>,
    sword: <><path d="m5 19 12-12 4-4-1 6L8 21M3 16l5 5M7 14l4 4" /></>,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
    bolt: <path d="m14 2-9 12h7l-2 8 9-12h-7Z" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name] ?? shapes.star}</svg>;
}

export function RollingNumber({ value }: { value: number }) {
  const text = new Intl.NumberFormat('it-IT').format(value);
  return <span className="rs-number" aria-label={text}>
    <span aria-hidden="true">{text.split('').map((digit, index) => /\d/.test(digit)
      ? <span className="rs-digit" key={index}><span className="rs-digit-reel" style={{ transform: `translateY(-${Number(digit) * 10}%)` }}>{'0123456789'.split('').map((d) => <span key={d}>{d}</span>)}</span></span>
      : <span key={index}>{digit}</span>)}</span>
  </span>;
}

function MagneticButton({ children, onClick, disabled, secondary, label }: { children: ReactNode; onClick: () => void; disabled?: boolean; secondary?: boolean; label?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const reset = () => { ref.current?.style.setProperty('--mx', '0px'); ref.current?.style.setProperty('--my', '0px'); };
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (disabled || event.pointerType !== 'mouse' || !window.matchMedia('(prefers-reduced-motion: no-preference) and (hover: hover)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    ref.current?.style.setProperty('--mx', `${Math.max(-4, Math.min(4, (event.clientX - rect.left - rect.width / 2) * .035))}px`);
    ref.current?.style.setProperty('--my', `${Math.max(-3, Math.min(3, (event.clientY - rect.top - rect.height / 2) * .055))}px`);
  }
  return <button ref={ref} type="button" className={`rs-action ${secondary ? 'rs-action-secondary' : ''}`} onClick={onClick} disabled={disabled} onPointerMove={move} onPointerLeave={reset} onBlur={reset} aria-label={label}><span>{children}</span></button>;
}

export default function Risonanza(props: RisonanzaProps) {
  const { screen, onScreen, fragments, featured, onNavigate, demo } = props;
  const [selected, setSelected] = useState(0);
  const portrait = featured[selected] ?? featured[0];
  const [phase, setPhase] = useState<'idle' | 'requesting' | 'charging' | 'results'>('idle');
  const [message, setMessage] = useState('');
  const [results, setResults] = useState<Portrait[] | null>(null);
  const lock = useRef(false);
  const mounted = useRef(true);
  const pending = useRef<Portrait[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; if (timer.current) clearTimeout(timer.current); }; }, []);
  useEffect(() => {
    const el = dialog.current;
    if (results && el && !el.open) el.showModal();
    return () => { if (el?.open) el.close(); };
  }, [results]);

  function reveal() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setResults(pending.current);
    setPhase('results');
  }
  function dismiss() {
    setResults(null);
    setPhase('idle');
    lock.current = false;
  }
  async function summon(count: 1 | 10) {
    if (lock.current) return;
    lock.current = true;
    setMessage('');
    setPhase('requesting');
    try {
      const response = await props.onSummon(count);
      if (!mounted.current) return;
      if (!response.ok) {
        setMessage(response.message); setPhase('idle'); lock.current = false; return;
      }
      pending.current = response.cards;
      setPhase('charging');
      timer.current = setTimeout(reveal, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 20 : 1000);
    } catch {
      if (mounted.current) { setMessage('Evocazione non riuscita. Controlla il saldo prima di riprovare.'); setPhase('idle'); lock.current = false; }
    }
  }
  const busy = phase !== 'idle';
  const progress = props.catalogCount ? Math.min(100, props.ownedCount / props.catalogCount * 100) : 0;

  if (!portrait) return <p>Il catalogo non è disponibile.</p>;
  return <div className="rs" data-screen={screen} data-charging={phase === 'charging'}>
    {demo && <div className="rs-demo">Anteprima interattiva · saldo, energia e risultati dimostrativi</div>}
    <header className="rs-header">
      <button className="rs-brand" type="button" onClick={() => onScreen('hub')} aria-label="CardGameAmici, apri l’hub"><Glyph name="star" size={30} /><span>amici<span className="rs-brand-dot">.</span><small>CardGameAmici</small></span></button>
      <nav className="rs-top-nav" aria-label="Schermate principali"><button type="button" aria-current={screen === 'hub' ? 'page' : undefined} onClick={() => onScreen('hub')}>Il tuo mondo</button><button type="button" aria-current={screen === 'summon' ? 'page' : undefined} onClick={() => onScreen('summon')}>Evocazioni</button><button type="button" onClick={() => onNavigate('collection')}>Collezione</button></nav>
      <div className="rs-wallet">
        {props.energy && <div className="rs-energy" aria-label={`Energia ${props.energy.current} su ${props.energy.max}`}><Glyph name="bolt" size={16} /><span>{props.energy.current}<small>/{props.energy.max}</small></span></div>}
        <div className="rs-currency" aria-label={`Saldo ${fragments} Fragment`}><Glyph name="gem" size={19} /><RollingNumber value={fragments} /><span className="rs-currency-label">Fragment</span></div>
        <span className="rs-avatar" aria-label={`Livello ${props.playerLevel}`}>{props.playerLevel}</span>
      </div>
    </header>
    <div className="rs-layout">
      <nav className="rs-rail" aria-label="Navigazione rapida">
        {[['home', 'Hub', () => onScreen('hub'), screen === 'hub'], ['star', 'Evoca', () => onScreen('summon'), screen === 'summon'], ['sword', 'Combatti', () => onNavigate('battle'), false], ['cards', 'Collezione', () => onNavigate('collection'), false]].map(([icon, label, click, active]) => <button type="button" key={String(label)} onClick={click as () => void} aria-current={active ? 'page' : undefined}><Glyph name={String(icon)} /><span>{String(label)}</span></button>)}
        <span className="rs-rail-bottom" aria-hidden="true">◇</span>
      </nav>
      <main className="rs-main">
        {props.saveWarning && <p className="rs-save-warning" role="alert">{props.saveWarning}</p>}
        <div className="rs-intro"><div><p className="rs-subtle">{screen === 'hub' ? 'Il tuo mondo, una carta alla volta.' : 'Un incontro può cambiare tutto.'}</p><h1>{screen === 'hub' ? 'Bentornato, evocatore.' : 'Camera delle risonanze'}</h1></div><span className="rs-location"><i />{screen === 'hub' ? 'Il rifugio degli Amici' : 'Catalogo permanente'}</span></div>
        <section className="rs-stage" aria-label={screen === 'hub' ? 'Personaggio in vetrina' : 'Vetrina delle evocazioni'}>
          <div className="rs-stage-grid" aria-hidden="true" />
          <div className="rs-portal" aria-hidden="true"><span /><span /><i /></div>
          <div className="rs-photo"><img key={portrait.image} src={portrait.image} srcSet={portrait.srcSet} sizes={portrait.sizes} alt={portrait.name} fetchPriority="high" /><div className="rs-photo-veil" /></div>
          <div className="rs-photo-tag"><Glyph name="star" size={16} /><span>{portrait.rarity}</span><span className="rs-photo-tag-rule" /></div>
          <div className="rs-stage-copy">
            <span className="rs-story"><span className="rs-story-mark">✧</span> Eroi di tutti i giorni.</span>
            <h2>{portrait.name}</h2>
            <p className="rs-description">{portrait.description}</p>
            {screen === 'hub' ? <><MagneticButton onClick={() => onScreen('summon')}><Glyph name="star" /> Entra nelle evocazioni <Glyph name="arrow" size={18} /></MagneticButton><button type="button" className="rs-text-button" onClick={() => onNavigate('gallery')}>Esplora tutti i personaggi <Glyph name="arrow" size={15} /></button></> : <div className="rs-banner-note">Personaggio in vetrina.<br />Le probabilità del catalogo rimangono invariate.</div>}
          </div>
          <div className="rs-stage-bottom"><span>Legami straordinari. Persone reali.</span><div className="rs-featured" aria-label="Personaggi in vetrina">{featured.map((card, i) => <button type="button" key={card.name} aria-label={`Mostra ${card.name}`} aria-pressed={selected === i} onClick={() => setSelected(i)} disabled={busy}><img src={card.image} srcSet={card.srcSet} sizes="48px" loading="lazy" alt="" /><span>{card.name}</span></button>)}</div></div>
          {phase === 'charging' && <div className="rs-charge" role="status"><Glyph name="star" size={72} /><h3>Una nuova risonanza.</h3><p>Il tuo prossimo incontro sta per rivelarsi.</p><button type="button" className="rs-text-button" onClick={reveal}>Mostra subito</button></div>}
        </section>

        {screen === 'summon' ? <>
          <section className="rs-summon-console" aria-label="Azioni di evocazione" aria-busy={phase === 'requesting' || phase === 'charging'}>
            <div className="rs-guarantee"><span className="rs-guarantee-symbol"><Glyph name="cards" size={28} /></span><div><strong>Dieci incontri. Una certezza.</strong><p>Con x10, l’ultima carta è Rara o superiore.</p></div></div>
            <div className="rs-pull-buttons"><MagneticButton secondary disabled={busy || !props.canSummon || fragments < props.singleCost} onClick={() => summon(1)}><span>Evoca ×1<small><Glyph name="gem" size={14} /> {props.singleCost} Fragment</small></span></MagneticButton><MagneticButton disabled={busy || !props.canSummon || fragments < props.tenCost} onClick={() => summon(10)}><Glyph name="star" size={25} /><span>Evoca ×10<small><Glyph name="gem" size={14} /> {props.tenCost} Fragment</small></span></MagneticButton></div>
          </section>
          <div className="rs-summon-foot"><p>{!props.canSummon ? 'Il salvataggio non è disponibile. Ricarica per riprovare.' : fragments < props.singleCost ? 'Fragment insufficienti per un’evocazione.' : `Saldo disponibile: ${new Intl.NumberFormat('it-IT').format(fragments)} Fragment.`}</p><details><summary>Probabilità e garanzie</summary><div className="rs-rates">{props.rates.map((rate) => <div key={rate.name}><span>{rate.name.replace('-', ' ')}</span><strong>{rate.percentage.toLocaleString('it-IT', { maximumFractionDigits: 2 })}%</strong></div>)}<p>Pesi normalizzati per le singole pescate e le prime nove di x10. L’ultima di x10 estrae una rarità da Raro a Segreto in modo uniforme. Le carte presenti in ciascuna rarità condividono la probabilità della loro categoria.</p></div></details></div>
          {message && <p className="rs-error" role="alert">{message}</p>}
        </> : <section className="rs-hub-bottom" aria-label="Attività e collezione">
          <button type="button" className="rs-adventure" onClick={() => onNavigate('battle')}><div className="rs-adventure-symbol"><Glyph name="sword" size={42} /></div><div><span className="rs-subtle">Il prossimo passo</span><h3>La Foresta ti aspetta.</h3><p>Porta i tuoi Amici in combattimento.</p></div><Glyph name="arrow" /></button>
          <div className="rs-collection-preview"><div className="rs-section-heading"><h3>La tua compagnia</h3><button type="button" onClick={() => onNavigate('collection')} aria-label="Apri la collezione"><Glyph name="arrow" size={18} /></button></div><div className="rs-collection-line"><strong>{props.ownedCount}<small>/{props.catalogCount}</small></strong><span>personaggi collezionati</span><div className="rs-mini-portraits">{props.owned.slice(0, 3).map((card) => <img src={card.image} srcSet={card.srcSet} sizes="(max-width: 580px) 40vw, 180px" loading="lazy" alt={card.name} key={card.name} />)}</div></div><div className="rs-progress" role="progressbar" aria-label="Completamento collezione" aria-valuenow={props.ownedCount} aria-valuemin={0} aria-valuemax={props.catalogCount}><span style={{ '--progress': `${progress}%` } as CSSProperties} /></div>{!props.ownedCount && <p>Il primo incontro ti aspetta nelle evocazioni.</p>}</div>
        </section>}
        <footer className="rs-footer"><span>CardGameAmici</span><span>Ogni Amico ha la sua storia.</span>{demo && <span>Risonanza — concept UI</span>}</footer>
      </main>
    </div>
    <dialog className="rs-results" ref={dialog} aria-labelledby="rs-results-title" onCancel={(event) => { event.preventDefault(); dismiss(); }}>
      <div className="rs-results-header"><div><p>I tuoi nuovi incontri</p><h2 id="rs-results-title">{results?.length === 1 ? 'Una nuova storia.' : 'Dieci nuove storie.'}</h2></div><button type="button" onClick={dismiss} autoFocus aria-label="Chiudi i risultati"><Glyph name="close" /></button></div>
      <div className="rs-result-grid">{results?.map((card, i) => <article key={`${card.name}-${i}`} className="rs-result-card" style={{ '--reveal-delay': `${i * 45}ms` } as CSSProperties}><img src={card.image} srcSet={card.srcSet} sizes="(max-width: 580px) 40vw, 180px" loading="lazy" alt={card.name} /><span>{card.rarity}</span><h3>{card.name}</h3></article>)}</div>
      <p className="rs-results-note">{demo ? 'Risultati di esempio. Nessun salvataggio modificato.' : 'Le carte sono già state salvate nella tua collezione.'}</p><MagneticButton onClick={dismiss}>Continua <Glyph name="arrow" size={18} /></MagneticButton>
    </dialog>
  </div>;
}
