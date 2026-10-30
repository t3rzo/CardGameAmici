/** Presentation data only: never imports or consumes the combat random source. */
export type UgoVisualKind = 'dice' | 'hit' | 'crit' | 'regen' | 'domain' | 'slot' | 'jackpot' | 'coin' | 'death' | 'pulse';
export interface UgoVisualEvent {
  id: number; kind: UgoVisualKind; at: number; duration: number;
  face?: number; heads?: boolean; reels?: readonly number[];
  result?: 'miss' | 'pair' | 'jackpot'; heal?: number; atkGain?: number; luckGain?: number;
  opened?: boolean; failedOpening?: boolean; blocked?: boolean; turn?: number;
}
export const UGO_REEL_STOPS = [1500, 2100, 2700] as const;
export const ugoEventProgress = (event: { at: number; duration: number }, now: number) =>
  Math.max(0, Math.min(1, (now - event.at) / Math.max(1, event.duration)));
export function ugoReelDigit(actual: number, reel: number, elapsed: number) {
  return elapsed >= UGO_REEL_STOPS[reel] ? actual : ((Math.floor(elapsed / (42 + reel * 5)) * 7 + reel * 3) % 10 + 10) % 10;
}
export function createUgoCosmeticRandom(seed: number) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}
export interface UgoVector { x: number; y: number; z: number }
/** Rotate in world space, then project with a fixed lens into an existing vector. */
export function projectUgoPoint(out: UgoVector, x: number, y: number, z: number, rx: number, ry: number, scale: number) {
  const ca = Math.cos(rx), sa = Math.sin(rx), cb = Math.cos(ry), sb = Math.sin(ry);
  const yy = y * ca - z * sa, zz = y * sa + z * ca;
  const xx = x * cb + zz * sb, depth = -x * sb + zz * cb;
  const lens = 5 / (5 - depth);
  out.x = xx * lens * scale; out.y = yy * lens * scale; out.z = depth;
  return out;
}
export interface UgoParticle {
  active: boolean; at: number; duration: number; x: number; y: number; vx: number; vy: number;
  size: number; rotation: number; spin: number; color: number; shape: number;
}
export interface UgoText {
  active: boolean; at: number; duration: number; x: number; y: number; value: string; color: number; size: number; elastic: boolean; rolling: string[];
}
export function createUgoFxPool(particleCount = 180, textCount = 18) {
  const particles: UgoParticle[] = Array.from({ length: Math.max(1, particleCount) }, () => ({ active: false, at: 0, duration: 1, x: 0, y: 0, vx: 0, vy: 0, size: 1, rotation: 0, spin: 0, color: 0, shape: 0 }));
  const texts: UgoText[] = Array.from({ length: Math.max(1, textCount) }, () => ({ active: false, at: 0, duration: 1, x: 0, y: 0, value: '', color: 0, size: 16, elastic: false, rolling: [] }));
  let pi = 0, ti = 0;
  return {
    particles, texts,
    particle(at: number, duration: number) { const p = particles[pi++ % particles.length]; p.active = true; p.at = at; p.duration = duration; return p; },
    text(at: number, duration: number, value: string) { const t = texts[ti++ % texts.length]; t.active = true; t.at = at; t.duration = duration; t.value = value; t.rolling.length = 0; return t; },
    expire(now: number) { for (const p of particles) if (now >= p.at + p.duration) p.active = false; for (const t of texts) if (now >= t.at + t.duration) t.active = false; },
  };
}

/** Presentation times; never change combat turn counters or skill cooldowns. */
export const UGO_DICE_MS = 1600;
export const UGO_DOMAIN_MS = 2500;
export const UGO_DOMAIN_WORDS = {domain:600,expansion:1250,subtitle:1550} as const;
export function ugoDomainAlpha(part:keyof typeof UGO_DOMAIN_WORDS,elapsed:number){
  const enter=Math.max(0,Math.min(1,(elapsed-UGO_DOMAIN_WORDS[part])/200));
  const exit=Math.max(0,Math.min(1,(UGO_DOMAIN_MS-elapsed)/250));
  return enter*exit;
}
export function ugoDiceOpacity(elapsed:number){return Math.max(0,Math.min(1,(UGO_DICE_MS-elapsed)/150));}
export function ugoLatestDiceEvent(events:readonly UgoVisualEvent[],now:number):UgoVisualEvent|null{
  for(let i=events.length-1;i>=0;i--){const event=events[i];if(event.kind==='dice'&&now>=event.at&&now<event.at+event.duration)return event;}
  return null;
}

/** Casino presentation is deterministic and never consumes combat randomness. */
export const ugoGlobalJackpot = (phase: 'normal' | 'domain' | 'jackpot' | 'rest', over: boolean) => phase === 'jackpot' && !over;
export const ugoMoneyBudget = (width: number, reducedMotion: boolean) => reducedMotion ? 0 : width < 580 ? 48 : 96;
export function ugoBanknotePose(index: number, elapsed: number, width: number, height: number) {
  const seed = (n: number) => { const v = Math.sin((index + 1) * n) * 43758.5453; return v - Math.floor(v); };
  const t = elapsed / 1000, speed = 52 + seed(19.17) * 78;
  return {
    x: seed(12.9898) * width + Math.sin(t * .7 + index) * 28,
    y: ((seed(78.233) * (height + 180) + t * speed) % (height + 180)) - 90,
    width: 24 + seed(39.425) * 48,
    rotation: seed(43.133) * Math.PI * 2 + Math.sin(t * .8 + index) * .75,
    squash: .25 + Math.abs(Math.cos(t * (1 + seed(14.12)) + index)) * .75,
    opacity: .2 + seed(26.71) * .55,
  };
}
