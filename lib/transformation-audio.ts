/** Audio sintetico originale, isolato dai suoni preesistenti e cancellabile all'uscita. */
import { TRANSFORMATION_MS } from './game/michele-passives';
export interface TransformationAudio {
  unlock(): void;
  play(): void;
  stop(): void;
  setVolume(value: number): void;
  setMuted(value: boolean): void;
  dispose(): void;
}

export function createTransformationAudio(createContext = (): AudioContext | null => {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Ctor ? new Ctor() : null;
}): TransformationAudio {
  let ctx: AudioContext | null = null;
  let disposed = false;
  let volume = .5;
  let muted = false;
  let bus: GainNode | null = null;
  let nodes: (OscillatorNode | AudioBufferSourceNode)[] = [];
  const context = () => {
    try { if (!disposed && (!ctx || ctx.state === 'closed')) ctx = createContext(); } catch { return null; }
    return disposed ? null : ctx;
  };
  const stop = () => {
    for (const node of nodes) { try { node.stop(); node.disconnect(); } catch { /* già terminato */ } }
    nodes = [];
    bus?.disconnect(); bus = null;
  };
  const updateVolume = () => { if (bus) bus.gain.value = muted ? 0 : volume; };
  return {
    unlock() {
      const audio = context();
      if (audio?.state === 'suspended') void audio.resume().catch(() => undefined);
    },
    play() {
      stop();
      if (disposed || muted || volume === 0) return;
      const audio = context();
      // Nessuna riproduzione tardiva: unlock avviene soltanto nei gesti del giocatore.
      if (!audio || audio.state !== 'running') return;
      try {
        const t = audio.currentTime;
        const duration = TRANSFORMATION_MS / 1000;
        bus = audio.createGain(); updateVolume(); bus.connect(audio.destination);
        for (const [frequency, type, peak] of [[65, 'sawtooth', .055], [150, 'triangle', .12]] as const) {
          const osc = audio.createOscillator(); const envelope = audio.createGain();
          osc.type = type; osc.frequency.setValueAtTime(frequency, t);
          osc.frequency.exponentialRampToValueAtTime(frequency * 3, t + duration * .6);
          osc.frequency.exponentialRampToValueAtTime(frequency * 1.2, t + duration * .98);
          envelope.gain.setValueAtTime(.0001, t);
          envelope.gain.linearRampToValueAtTime(peak, t + duration * .6);
          envelope.gain.exponentialRampToValueAtTime(.0001, t + duration);
          osc.connect(envelope); envelope.connect(bus); nodes.push(osc);
          osc.onended = () => { osc.disconnect(); envelope.disconnect(); };
          osc.start(t); osc.stop(t + duration);
        }
        const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
        const samples = buffer.getChannelData(0);
        let seed = 73;
        for (let i = 0; i < samples.length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          samples[i] = (seed / 2147483648 - 1) * .4;
        }
        const sparks = audio.createBufferSource(); sparks.buffer = buffer;
        const envelope = audio.createGain();
        envelope.gain.setValueAtTime(.0001, t);
        for (const burst of [.25, .4, .54, .6, .8, .92]) {
          envelope.gain.setValueAtTime(.0001, t + duration * burst);
          envelope.gain.linearRampToValueAtTime(burst === .6 ? .3 : .08, t + duration * burst + .015);
          envelope.gain.exponentialRampToValueAtTime(.0001, t + duration * Math.min(1, burst + .08));
        }
        sparks.connect(envelope); envelope.connect(bus); nodes.push(sparks);
        sparks.onended = () => { sparks.disconnect(); envelope.disconnect(); };
        sparks.start(t); sparks.stop(t + duration);
      } catch { stop(); }
    },
    stop,
    setVolume(value) { volume = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0; updateVolume(); },
    setMuted(value) { muted = value; updateVolume(); },
    dispose() {
      stop(); disposed = true;
      try { if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined); } catch { /* API opzionale */ }
      ctx = null;
    },
  };
}
