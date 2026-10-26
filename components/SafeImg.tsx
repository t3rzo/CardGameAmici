/* eslint-disable @next/next/no-img-element */
import type { ImgHTMLAttributes } from 'react';
import { FALLBACK_IMAGE } from '@/lib/assets';

export function applyImageFallback(image: Pick<HTMLImageElement, 'src' | 'removeAttribute'>) {
  image.removeAttribute('srcset');
  image.removeAttribute('sizes');
  if (!image.src.endsWith(FALLBACK_IMAGE)) image.src = FALLBACK_IMAGE;
}

/** Immagine con fallback locale: se il file manca (asset non ancora aggiunti) mostra un segnaposto. */
export default function SafeImg({ alt = '', ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  return (
    <img
      alt={alt}
      {...props}
      onError={(e) => {
        applyImageFallback(e.currentTarget);
      }}
    />
  );
}
