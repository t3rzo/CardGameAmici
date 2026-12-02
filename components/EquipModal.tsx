'use client';

import { SLOT_LABELS, type EquipmentItem, type EquipSlot } from '@/lib/data/equipment';
import type { EquipmentStock } from '@/lib/game/equipment-ownership';
import { formatBonus } from '@/lib/game/equipment';
import { RARITY_COLORS } from '@/lib/rarity';

interface Props {
  slot: EquipSlot;
  cardName: string;
  onPick: (item: EquipmentItem) => void;
  onClose: () => void;
  embedded?: boolean;
  stock: readonly EquipmentStock[];
  selectedItemName?: string;
  selectedUsable?: boolean;
  message?: string;
}

export default function EquipModal({ slot, cardName, onPick, onClose, embedded = false, stock, selectedItemName, selectedUsable = false, message }: Props) {
  const items = stock.filter((s) => s.item.slot === slot && s.owned > 0);
  const label = SLOT_LABELS[slot];
  return (
    <div className={embedded ? 'rs-equipment-surface' : 'modal-backdrop'} onClick={embedded ? undefined : onClose}>
      <div className="modal-box" role={embedded ? undefined : 'dialog'} aria-modal={embedded ? undefined : true} aria-label={embedded ? undefined : `Equipaggia ${cardName}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Equipaggia {cardName}</h3>
          <button type="button" className="panel-close" autoFocus={embedded} aria-label="Chiudi" onClick={onClose}>&times;</button>
        </div>
        <div className="modal-body">
          <h4 className="modal-slot-title">{label.icon} {label.plural}</h4>
          {items.length === 0 && <p className="modal-empty">Nessun equipaggiamento posseduto per questo slot.</p>}
          {message && <p role="status">{message}</p>}
          {items.map(({ item, owned, available }) => (
            <button
              type="button"
              key={item.nome}
              className="equip-item"
              disabled={available === 0 && !(selectedUsable && selectedItemName === item.nome)}
              style={{ borderColor: RARITY_COLORS[item.rarity] }}
              onClick={() => onPick(item)}
            >
              <span className="equip-item-icon">{item.icon}</span>
              <span className="equip-item-text">
                <span className="equip-item-name" style={{ color: RARITY_COLORS[item.rarity] }}>{item.nome}</span>
                <span className="equip-item-desc">{item.desc.substring(0, 70)}</span>
                <span className="equip-item-bonus">{formatBonus(item)}</span>
                <span className="equip-item-desc">Posseduti {owned} · Disponibili {available}</span>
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
