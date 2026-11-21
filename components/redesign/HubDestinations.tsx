import { LastSection } from './PresentationGate';
import { useContext, useEffect, useRef, useState, useTransition } from 'react';
import { Glyph } from './RisonanzaUI';
import type { RisonanzaProps } from './Risonanza';
import './hub-destinations.css';

const destinations = [
  { id: 'battle', title: 'Combatti', icon: 'sword', detail: 'Entra in arena' },
  { id: 'summon', title: 'Evocazioni', icon: 'star', detail: 'Evoca nuovi Amici' },
  { id: 'gallery', title: 'Galleria', icon: 'cards', detail: 'Esplora il catalogo' },
  { id: 'collection', title: 'Collezione', icon: 'gem', detail: '' },
] as const;

type Props = Pick<RisonanzaProps, 'onNavigate' | 'onScreen' | 'ownedCount' | 'catalogCount'>;

export default function HubDestinations({ onNavigate, onScreen, ownedCount, catalogCount }: Props) {
  const [entering, setEntering] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const lastSection = useContext(LastSection);
  const deck = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!lastSection) return;
    const card = deck.current?.querySelector<HTMLButtonElement>(`.hub-${lastSection}`);
    if (!card) return;
    const frame = requestAnimationFrame(() => {
      card.focus({ preventScroll: true });
      card.dataset.returned = 'true';
    });
    const timeout = window.setTimeout(() => delete card.dataset.returned, 850);
    return () => { cancelAnimationFrame(frame); window.clearTimeout(timeout); };
  }, [lastSection]);
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  function enter(id: typeof destinations[number]['id']) {
    if (timer.current !== null || pending) return;
    const navigate = () => startTransition(() => {
      if (id === 'summon') onScreen(id);
      else onNavigate(id);
      setEntering(null);
    });
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigate();
      return;
    }
    setEntering(id);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      navigate();
    }, 260);
  }
  return (
    <section aria-labelledby="hub-heading" className="hub-lobby">
      <div className="hub-heading"><h1 id="hub-heading">Il rifugio degli Amici</h1><span aria-hidden="true">✧</span></div>
      <nav ref={deck} aria-label="Scegli una sezione" className="hub-deck" data-entering={entering || undefined} aria-busy={!!entering || pending}>
        {destinations.map(({ id, title, icon, detail }) => (
          <button key={id} type="button" className={`hub-card hub-${id}`}
            data-selected={entering === id || undefined} onClick={() => enter(id)}>
            <img className="hub-art" src={`/images/hub/${id}.webp`} alt="" />
            <span className="hub-emblem"><Glyph name={icon} /></span>
            <span className="hub-caption">
              <strong>{title}</strong>
              <small>{detail || `${ownedCount} di ${catalogCount} Amici raccolti`}</small>
            </span>
            <span className="hub-arrow"><Glyph name="arrow" size={18} /></span>
          </button>
        ))}
      </nav>
    </section>
  );
}
