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
}
/** Tempo attivo della scena: i timer non possono scadere mentre la pagina è nascosta. */
export class BattleTimeline {
  private jobs = new Set<Job>();
  private paused = false;
  private disposed = false;
  private elapsed = 0;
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
    return this.elapsed + (this.paused ? 0 : this.options.now() - this.last);
  }
  private arm(job: Job) {
    job.due = this.options.now() + job.remaining;
    job.timer = this.options.set(() => {
      this.jobs.delete(job);
      if (!this.disposed && !this.paused) job.fn();
    }, job.remaining);
  }
  schedule(fn: () => void, ms: number) {
    if (this.disposed) return;
    const job: Job = { fn, remaining: Math.max(0, ms), due: 0, timer: null };
    this.jobs.add(job);
    if (!this.paused) this.arm(job);
  }
  pause() {
    if (this.paused || this.disposed) return;
    this.elapsed = this.now();
    this.paused = true;
    for (const job of this.jobs) {
      this.options.clear(job.timer);
      job.remaining = Math.max(0, job.due - this.options.now());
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
