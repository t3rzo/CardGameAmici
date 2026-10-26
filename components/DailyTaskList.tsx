'use client';

import { useGame } from './GameProvider';
import './redesign/panels.css';

/** Stessa vista e stessa riscossione per entrambi i pannelli. */
export default function DailyTaskList() {
  const game = useGame();
  const daily = game.dailyTasks;
  return <>
    <p className="daily-task-reset">Si rinnovano ogni giorno a mezzanotte, ora italiana.</p>
    <ul className="rs-task-list">{daily.tasks.map(task => <li key={task.id}>
      <span className={`rs-task-state${task.completed ? ' is-done' : ''}`} aria-hidden="true">{task.completed ? '✓' : '○'}</span>
      <div className="daily-task-content">
        <h3>{task.nome}</h3>
        <p>{task.descrizione}</p>
        <div className="daily-task-progress" aria-live="polite">{task.claimed ? 'Riscosso' : task.completed ? 'Completata' : 'In corso'} · {task.progress}/{task.target}</div>
        <div className="daily-task-footer">
          <span className="rs-task-reward">{task.rewardFf} Fragment</span>
          <button type="button" className="daily-task-claim" aria-label={`${task.claimed ? 'Premio riscosso' : 'Riscuoti premio'}: ${task.nome}`} disabled={!game.ready || !game.saving || !task.completed || task.claimed} onClick={() => game.claimDailyTask(task.id, daily.day)}>{task.claimed ? 'Riscosso' : 'Riscuoti'}</button>
        </div>
      </div>
    </li>)}</ul>
  </>;
}
