'use client';

import { useEffect, useMemo } from 'react';
import QRCode from 'qrcode';

export interface RoomQrSvgProps {
  value: string;
  size?: number;
  label?: string;
  className?: string;
}

/**
 * Generates a crisp, camera-scannable SVG QR code synchronously via `qrcode`.
 * Always renders dark modules over a high-contrast white quiet zone so phone
 * cameras lock onto it reliably in dark game UIs.
 */
export function RoomQrSvg({ value, size = 156, label, className }: RoomQrSvgProps) {
  const qr = useMemo(() => {
    if (!value) return null;
    try {
      const data = QRCode.create(value, { errorCorrectionLevel: 'M' });
      const count = data.modules.size;
      const margin = 2;
      const total = count + margin * 2;
      const parts: string[] = [];
      for (let r = 0; r < count; r += 1) {
        for (let c = 0; c < count; c += 1) {
          if (data.modules.get(r, c)) {
            parts.push(`M${c + margin},${r + margin}h1v1h-1z`);
          }
        }
      }
      return { total, path: parts.join('') };
    } catch {
      return null;
    }
  }, [value]);

  if (!qr) return null;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${qr.total} ${qr.total}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label ?? 'Codice QR di invito alla stanza multiplayer'}
      className={className}
    >
      <rect width={qr.total} height={qr.total} fill="#ffffff" rx="1" />
      <path d={qr.path} fill="#090d1a" />
    </svg>
  );
}

export interface RoomQrModalProps {
  open: boolean;
  roomCode: string;
  inviteUrl: string;
  copiedNotice: boolean;
  codeCopiedNotice: boolean;
  canNativeShare: boolean;
  onCopyLink: () => void;
  onCopyCode: () => void;
  onNativeShare: () => void;
  onClose: () => void;
}

export function RoomQrModal({
  open,
  roomCode,
  inviteUrl,
  copiedNotice,
  codeCopiedNotice,
  canNativeShare,
  onCopyLink,
  onCopyCode,
  onNativeShare,
  onClose,
}: RoomQrModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="mp-qr-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mp-qr-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      data-testid="mp-qr-modal"
    >
      <div className="mp-qr-sheet">
        <div className="mp-qr-sheet-head">
          <div>
            <h2 id="mp-qr-modal-title">Invita uno sfidante</h2>
            <p className="mp-muted">
              Inquadra il QR con la fotocamera del telefono oppure condividi il codice stanza.
            </p>
          </div>
          <button
            type="button"
            className="mp-btn mp-btn-sm"
            onClick={onClose}
            aria-label="Chiudi finestra QR"
            data-testid="mp-qr-modal-close"
          >
            ✕
          </button>
        </div>

        <div className="mp-qr-stage" data-testid="mp-qr-modal-svg">
          <RoomQrSvg
            value={inviteUrl}
            size={236}
            label={`QR Code per entrare nella stanza ${roomCode}`}
            className="mp-qr-svg"
          />
        </div>

        <div className="mp-qr-code-display">
          <span className="mp-qr-code-caption">Codice stanza</span>
          <strong className="mp-qr-code-value">{roomCode}</strong>
          <span className="mp-qr-url-preview">{inviteUrl}</span>
        </div>

        <div className="mp-qr-actions">
          <button type="button" className="mp-btn mp-btn-primary" onClick={onCopyLink}>
            {copiedNotice ? 'Link copiato!' : 'Copia link invito'}
          </button>
          <button type="button" className="mp-btn" onClick={onCopyCode}>
            {codeCopiedNotice ? 'Codice copiato!' : 'Copia codice'}
          </button>
          {canNativeShare && (
            <button type="button" className="mp-btn" onClick={onNativeShare}>
              Condividi
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
