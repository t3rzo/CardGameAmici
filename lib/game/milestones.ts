import { CARDS } from '../data/cards';
import type { GameSaveV1 } from '../save';

export interface CollectionMilestone {
  id: string;
  target: number;
  title: string;
  rewardFragments: number;
  rewardDust: number;
}

export const COLLECTION_MILESTONES: readonly CollectionMilestone[] = [
  { id: 'col-5', target: 5, title: 'Prima Compagnia (5 carte)', rewardFragments: 150, rewardDust: 25 },
  { id: 'col-10', target: 10, title: 'Gruppo Affiatato (10 carte)', rewardFragments: 250, rewardDust: 50 },
  { id: 'col-15', target: 15, title: 'Collezionista Esperto (15 carte)', rewardFragments: 400, rewardDust: 80 },
  { id: 'col-20', target: 20, title: 'Maestro del Catalogo (20 carte)', rewardFragments: 600, rewardDust: 120 },
  { id: 'col-25', target: CARDS.length, title: `Albo Completo (${CARDS.length} carte)`, rewardFragments: 1000, rewardDust: 250 },
];

export interface MilestoneView extends CollectionMilestone {
  owned: number;
  unlocked: boolean;
  claimed: boolean;
}

export function milestoneViews(save: GameSaveV1): MilestoneView[] {
  const catalogNames = new Set(CARDS.map((c) => c.name));
  const owned = Object.keys(save.collection).filter((name) => catalogNames.has(name)).length;
  const claimedSet = new Set(save.claimedMilestones ?? []);
  return COLLECTION_MILESTONES.map((m) => ({
    ...m,
    owned,
    unlocked: owned >= m.target,
    claimed: claimedSet.has(m.id),
  }));
}

export function claimMilestone(save: GameSaveV1, id: string): { ok: boolean; save: GameSaveV1; milestone?: CollectionMilestone } {
  const view = milestoneViews(save).find((m) => m.id === id);
  if (!view || !view.unlocked || view.claimed) return { ok: false, save };
  const claimed = [...(save.claimedMilestones ?? []), view.id];
  return {
    ok: true,
    milestone: view,
    save: {
      ...save,
      currency: { ...save.currency, fragments: save.currency.fragments + view.rewardFragments },
      resonanceDust: (save.resonanceDust ?? 0) + view.rewardDust,
      claimedMilestones: claimed,
    },
  };
}
