import { TASKS, type DailyTask } from '../data/tasks';
import type { GameSaveV1 } from '../save';

export interface DailyTaskStatus extends DailyTask {
  progress: number;
  completed: boolean;
  claimed: boolean;
}
export interface DailyTaskSnapshot {
  day: string;
  tasks: DailyTaskStatus[];
  claimable: number;
}

const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function dailyDay(now: number): string {
  const parts = dayFormatter.formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function dailyTaskView(save: Pick<GameSaveV1, 'dailyTasks' | 'dailyProgress'>, now: number): DailyTaskSnapshot {
  const day = dailyDay(now);
  const counts = save.dailyProgress?.[day] ?? { wins: 0, pulls: 0, cards: 0 };
  const claims = save.dailyTasks[day] ?? {};
  const reached = (task: DailyTask) => counts[task.metric] >= task.target || claims[task.id] === true;
  const tasks = TASKS.map(task => ({
    ...task,
    progress: claims[task.id] === true ? task.target : Math.min(task.target, counts[task.metric]),
    completed: reached(task) && (!task.requires || TASKS.some(prerequisite => prerequisite.id === task.requires && reached(prerequisite))),
    claimed: claims[task.id] === true,
  }));
  return { day, tasks, claimable: tasks.filter(task => task.completed && !task.claimed).length };
}

export function advanceDailyTasks(save: GameSaveV1, event: { type: 'battle-win' } | { type: 'summon'; count: 1 | 10 }, now: number): GameSaveV1 {
  const day = dailyDay(now);
  const before = save.dailyProgress?.[day] ?? { wins: 0, pulls: 0, cards: 0 };
  // Oltre le soglie non serve accumulare eventi o notificare nuovamente.
  const progress = event.type === 'battle-win'
    ? { ...before, wins: Math.min(3, before.wins + 1) }
    : { ...before, pulls: Math.min(3, before.pulls + event.count), cards: Math.min(5, before.cards + event.count) };
  return { ...save, dailyProgress: { ...save.dailyProgress, [day]: progress } };
}
