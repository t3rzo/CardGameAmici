'use client';

import { EQUIPMENT, SLOT_LABELS, type EquipmentItem, type EquipSlot } from '@/lib/data/equipment';
import { formatBonus } from '@/lib/game/equipment';
import { RARITY_COLORS } from '@/lib/rarity';

interface Props {
  slot: EquipSlot;
  cardName: string;
  onPick: (item: EquipmentItem) => void;
  onClose: () => void;
  embedded?: boolean;
}

export default function EquipModal({ slot, cardName, onPick, onClose, embedded = false }: Props) {
  const items = EQUIPMENT.filter((i) => i.slot === slot);
  const label = SLOT_LABELS[slot];
  return (
    <div className={embedded ? 'rs-equipment-surface' : 'modal-backdrop'} onClick={onClose}>
      <div className="modal-box" role={embedded ? undefined : 'dialog'} aria-modal={embedded ? undefined : true} aria-label={embedded ? undefined : `Equipaggia ${cardName}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Equipaggia {cardName}</h3>
          <button type="button" className="panel-close" autoFocus={embedded} aria-label="Chiudi" onClick={onClose}>&times;</button>
        </div>
        <div className="modal-body">
          <h4 className="modal-slot-title">{label.icon} {label.plural}</h4>
          {items.length === 0 && <p className="modal-empty">Nessun equipaggiamento disponibile.</p>}
          {items.map((item) => (
            <button
              type="button"
              key={item.nome}
              className="equip-item"
              style={{ borderColor: RARITY_COLORS[item.rarity] }}
              onClick={() => onPick(item)}
            >
              <span className="equip-item-icon">{item.icon}</span>
              <span className="equip-item-text">
                <span className="equip-item-name" style={{ color: RARITY_COLORS[item.rarity] }}>{item.nome}</span>
                <span className="equip-item-desc">{item.desc.substring(0, 70)}</span>
                <span className="equip-item-bonus">{formatBonus(item)}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="modal-foot">
          <button type="button" className="collect-btn" onClick={onClose}>Chiudi</button>
        </div>
      </div>
    </div>
  );
}
