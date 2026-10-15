/* eslint-disable @next/next/no-img-element */
import type { ImgHTMLAttributes } from 'react';
import { FALLBACK_IMAGE } from '@/lib/assets';

/** Immagine con fallback locale: se il file manca (asset non ancora aggiunti) mostra un segnaposto. */
export default function SafeImg({ alt = '', ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  return (
    <img
      alt={alt}
      {...props}
      onError={(e) => {
        const el = e.currentTarget;
        if (!el.src.endsWith(FALLBACK_IMAGE)) el.src = FALLBACK_IMAGE;
      }}
    />
  );
}
