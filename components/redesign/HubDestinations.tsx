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
  return (
    <section aria-labelledby="hub-heading" className="hub-lobby">
      <h1 id="hub-heading">Il rifugio degli Amici</h1>
      <nav aria-label="Scegli una sezione" className="hub-deck">
        {destinations.map(({ id, title, icon, detail }) => (
          <button key={id} type="button" className={`hub-card hub-${id}`}
            onClick={() => id === 'summon' ? onScreen(id) : onNavigate(id)}>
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
