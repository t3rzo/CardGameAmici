/** Effetti imperativi sul DOM (particelle, flash, suoni). Solo lato client. */
import { soundUrl } from './assets';
import type { Rarity } from './rarity';

const PARTICLE_COLORS: Record<Rarity, readonly string[]> = {
  comune: ['#aaa', '#888'],
  'non-comune': ['#27ae60', '#2ecc71'],
  raro: ['#2980b9', '#3498db'],
  epico: ['#8e44ad', '#e040fb'],
  leggendario: ['#f1c40f', '#f39c12'],
  esotico: ['#ff512f', '#DD2476'],
  mitico: ['#e74c3c', '#ff7300', '#fffb00'],
  segreto: ['#00f2ff', '#ff0055'],
};

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function flash(): void {
  const el = document.getElementById('flash-overlay');
  if (!el) return;
  el.classList.remove('do-flash');
  void el.offsetWidth;
  el.classList.add('do-flash');
}

/** Particelle che salgono per tutta la pagina. Restituisce la funzione di pulizia. */
export function spawnParticles(rarity: Rarity, count: number): () => void {
  if (prefersReducedMotion()) return () => undefined;
  const colors = PARTICLE_COLORS[rarity];
  const timers: number[] = [];
  const nodes: HTMLElement[] = [];
  for (let i = 0; i < count; i++) {
    timers.push(
      window.setTimeout(() => {
        const p = document.createElement('div');
        const color = colors[Math.floor(Math.random() * colors.length)];
        const size = 4 + Math.random() * 8;
        p.className = 'particle';
        p.style.left = `${Math.random() * 100}vw`;
        p.style.top = `${80 + Math.random() * 20}vh`;
        p.style.width = p.style.height = `${size}px`;
        p.style.background = color;
        p.style.boxShadow = `0 0 ${6 + Math.random() * 8}px ${color}`;
        p.style.animation = `floatUp ${3 + Math.random() * 4}s linear forwards`;
        document.body.appendChild(p);
        nodes.push(p);
        timers.push(window.setTimeout(() => p.remove(), 8000));
      }, i * 80),
    );
  }
  return () => {
    timers.forEach(clearTimeout);
    nodes.forEach((n) => n.remove());
  };
}

/** Particelle dentro la camera di evocazione. */
export function spawnGachaParticles(host: HTMLElement, rarity: Rarity, count: number): void {
  if (prefersReducedMotion()) return;
  const colors = PARTICLE_COLORS[rarity];
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    const color = colors[Math.floor(Math.random() * colors.length)];
    const size = 4 + Math.random() * 7;
    p.className = 'gacha-particle';
    p.style.left = `${12 + Math.random() * 76}%`;
    p.style.bottom = `${4 + Math.random() * 18}%`;
    p.style.width = p.style.height = `${size}px`;
    p.style.background = color;
    p.style.boxShadow = `0 0 8px ${color}`;
    p.style.animationDuration = `${1.4 + Math.random() * 1.6}s`;
    host.appendChild(p);
    p.addEventListener('animationend', () => p.remove());
  }
}

/** Pioggia di pasta per "Michele e Stepan". */
export function pastaRain(): () => void {
  if (prefersReducedMotion()) return () => undefined;
  const timers: number[] = [];
  const nodes: HTMLElement[] = [];
  for (let i = 0; i < 80; i++) {
    timers.push(
      window.setTimeout(() => {
        const p = document.createElement('img');
        p.src = '/images/Pasta.png';
        p.alt = '';
        p.className = 'pasta-particle';
        p.style.left = `${Math.random() * 100}vw`;
        p.style.animationDuration = `${Math.random() * 2 + 3}s`;
        p.addEventListener('animationend', () => p.remove());
        document.body.appendChild(p);
        nodes.push(p);
      }, i * 110),
    );
  }
  return () => {
    timers.forEach(clearTimeout);
    nodes.forEach((n) => n.remove());
  };
}

let audioCtx: AudioContext | null = null;
let latestBeep = 0;

function getAudioContext(): AudioContext | null {
  if (audioCtx && audioCtx.state !== 'closed') return audioCtx;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  audioCtx = Ctor ? new Ctor() : null;
  return audioCtx;
}

function beep(type: OscillatorType, freqs: readonly number[], duration: number, gainValue: number): void {
  const request = ++latestBeep;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const play = () => {
      if (ctx !== audioCtx || ctx.state !== 'running') return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = type;
      gain.gain.value = gainValue;
      let t = ctx.currentTime;
      for (const f of freqs) {
        osc.frequency.setValueAtTime(f, t);
        t += duration / freqs.length;
      }
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + duration);
    };
    if (ctx.state === 'running') play();
    else {
      // Un timer senza attivazione non deve accodare suoni fino al prossimo clic.
      if (window.navigator.userActivation?.isActive === false) return;
      // Invoca resume nel gesto corrente; programma il suono solo dopo la ripresa.
      void ctx.resume().then(() => {
        if (request === latestBeep) play();
      }).catch(() => undefined);
    }
  } catch {
    // API assente, costruzione o riproduzione fallita: l'audio è opzionale.
  }
}

export function playGlitchSound(): void {
  beep('sawtooth', [400, 1200, 300, 900, 150, 800], 0.3, 0.2);
}

export type Sfx = 'attack' | 'hit' | 'victory' | 'levelup';

export function playSfx(type: Sfx): void {
  switch (type) {
    case 'attack': return beep('square', [400, 300, 200], 0.15, 0.2);
    case 'hit': return beep('sawtooth', [200, 100, 50], 0.1, 0.3);
    case 'victory': return beep('sine', [523, 659, 784, 1046], 0.4, 0.25);
    case 'levelup': return beep('sine', [392, 523, 659, 784], 0.5, 0.3);
  }
}

/** Suono opzionale della carta: il file può non esistere (asset rimossi dal repo) o l'autoplay essere bloccato. */
export function playCardSound(cardName: string): void {
  new Audio(soundUrl(cardName)).play().catch(() => undefined);
}
