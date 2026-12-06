interface ClockOptions {
  now: () => number;
  set: (fn: () => void, ms: number) => unknown;
  clear: (id: unknown) => void;
}
interface Job {
  fn: () => void;
  remaining: number;
  due: number;
  timer: unknown;
  tag?: string;
}
/** Tempo attivo della scena: i timer non possono scadere mentre la pagina è nascosta. */
export class BattleTimeline {
  private jobs = new Set<Job>();
  private paused = false;
  private disposed = false;
  private elapsed = 0;
  private speed = 1;
  private last: number;
  private options: ClockOptions;
  constructor(
    options: ClockOptions = {
      now: () => performance.now(),
      set: (fn, ms) => setTimeout(fn, ms),
      clear: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
    },
  ) {
    this.options = options;
    this.last = options.now();
  }
  now() {
    return this.elapsed + (this.paused ? 0 : (this.options.now() - this.last) * this.speed);
  }
  getSpeed() {
    return this.speed;
  }
  setSpeed(multiplier: 1 | 2) {
    if (this.disposed || this.speed === multiplier) return;
    if (!this.paused) {
      const current = this.options.now();
      this.elapsed += (current - this.last) * this.speed;
      this.last = current;
      for (const job of this.jobs) {
        this.options.clear(job.timer);
        const wallRemaining = Math.max(0, job.due - current);
        job.remaining = wallRemaining * this.speed;
      }
    }
    this.speed = multiplier;
    if (!this.paused) {
      for (const job of this.jobs) this.arm(job);
    }
  }
  private arm(job: Job) {
    const wallDelay = Math.max(0, job.remaining / this.speed);
    job.due = this.options.now() + wallDelay;
    job.timer = this.options.set(() => {
      this.jobs.delete(job);
      if (!this.disposed && !this.paused) job.fn();
    }, wallDelay);
  }
  schedule(fn: () => void, ms: number, tag?: string) {
    if (this.disposed) return;
    const job: Job = { fn, remaining: Math.max(0, ms), due: 0, timer: null, tag };
    this.jobs.add(job);
    if (!this.paused) this.arm(job);
  }
  /** Esegue subito in ordine i timer contrassegnati da `tag` (es. salta trasformazione) evitando doppi invii. */
  flushTag(tag: string): number {
    if (this.disposed) return 0;
    const matched = [...this.jobs].filter((job) => job.tag === tag);
    for (const job of matched) {
      this.options.clear(job.timer);
      this.jobs.delete(job);
    }
    for (const job of matched) {
      if (!this.disposed) job.fn();
    }
    return matched.length;
  }
  pause() {
    if (this.paused || this.disposed) return;
    this.elapsed = this.now();
    this.paused = true;
    for (const job of this.jobs) {
      this.options.clear(job.timer);
      job.remaining = Math.max(0, (job.due - this.options.now()) * this.speed);
    }
  }
  resume() {
    if (!this.paused || this.disposed) return;
    this.last = this.options.now();
    this.paused = false;
    for (const job of this.jobs) this.arm(job);
  }
  dispose() {
    this.disposed = true;
    for (const job of this.jobs) this.options.clear(job.timer);
    this.jobs.clear();
  }
}
