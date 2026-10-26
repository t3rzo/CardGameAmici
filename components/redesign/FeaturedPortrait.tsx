'use client';

import { useEffect, useRef, useState } from 'react';
import type { Portrait } from './Risonanza';
import SafeImg, { applyImageFallback } from '../SafeImg';

/** Keep the last decoded portrait while the next selection is loading. */
export default function FeaturedPortrait({ portrait }: { portrait: Portrait }) {
  const image = useRef<HTMLImageElement>(null);
  const latest = useRef(portrait);
  latest.current = portrait;
  const [previous, setPrevious] = useState<Portrait | null>(null);
  const [readyImage, setReadyImage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ready = readyImage === portrait.image;

  function loaded() {
    if (latest.current.image !== portrait.image) return;
    const next = latest.current;
    setReadyImage(next.image);
    if (timer.current) clearTimeout(timer.current);
    if (!previous || previous.image === next.image || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPrevious(next);
    } else {
      timer.current = setTimeout(() => {
        if (latest.current.image === next.image) setPrevious(next);
      }, 240);
    }
  }
  useEffect(() => {
    if (image.current?.complete && image.current.naturalWidth > 0) loaded();
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [portrait.image]);

  return <div className="rs-photo rs-featured-photo" data-loading={!ready}>
    {previous && previous.image !== portrait.image && <SafeImg className="rs-featured-previous" src={previous.image} srcSet={previous.srcSet} sizes={previous.sizes} alt="" aria-hidden="true" />}
    <img ref={image} key={portrait.image} className="rs-featured-current" data-ready={ready} src={portrait.image} srcSet={portrait.srcSet} sizes={portrait.sizes} alt={portrait.name} fetchPriority="high" onLoad={loaded} onError={event => applyImageFallback(event.currentTarget)} />
    <div className="rs-photo-veil" />
    {!ready && <span className="rs-featured-loading" role="status">Caricamento immagine…</span>}
  </div>;
}
