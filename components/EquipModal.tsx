'use client';

import { EQUIPMENT, SLOT_LABELS, type EquipmentItem, type EquipSlot } from '@/lib/data/equipment';
import { RARITY_COLORS } from '@/lib/rarity';

function bonusText(item: EquipmentItem): string {
  const parts: string[] = [];
  if (item.attacco) parts.push(`ATK+${item.attacco}`);
  if (item.vita) parts.push(`HP+${item.vita}`);
  if (item.difesa) parts.push(`DEF+${item.difesa}`);
  if (item.velocità) parts.push(`SPD${item.velocità > 0 ? '+' : ''}${item.velocità}`);
  if (item.crit) parts.push(`CRIT+${Math.round(item.crit * 100)}%`);
  return parts.join(' ');
}

interface Props {
  slot: EquipSlot;
  cardName: string;
  onPick: (item: EquipmentItem) => void;
  onClose: () => void;
}

export default function EquipModal({ slot, cardName, onPick, onClose }: Props) {
  const items = EQUIPMENT.filter((i) => i.slot === slot);
  const label = SLOT_LABELS[slot];
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" role="dialog" aria-modal="true" aria-label={`Equipaggia ${cardName}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Equipaggia {cardName}</h3>
          <button type="button" className="panel-close" aria-label="Chiudi" onClick={onClose}>&times;</button>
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
                <span className="equip-item-bonus">{bonusText(item)}</span>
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
