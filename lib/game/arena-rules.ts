/** Regole dell'arena: Terreni di zona, sovrascrittura del Dominio e Stretta Finale anti-stallo. */

export type TerrainId =
  | 'radici-vitali'
  | 'ritmo-urbano'
  | 'eco-antico'
  | 'marea-crescente'
  | 'pressione-ammiraglio'
  | 'arena-neutra';

export interface ZoneTerrain {
  id: TerrainId;
  zoneId: string;
  nome: string;
  desc: string;
}

export const ZONE_TERRAINS: Readonly<Record<string, ZoneTerrain>> = {
  foresta: {
    id: 'radici-vitali',
    zoneId: 'foresta',
    nome: 'Radici Vitali',
    desc: 'Ogni 3 turni entrambi i combattenti recuperano il 4% degli HP massimi.',
  },
  'città': {
    id: 'ritmo-urbano',
    zoneId: 'città',
    nome: 'Ritmo Urbano',
    desc: 'Il combattente più veloce ottiene +10% probabilità di colpo critico.',
  },
  torre: {
    id: 'eco-antico',
    zoneId: 'torre',
    nome: 'Eco Antico',
    desc: 'Gli effetti bonus delle passive e sinergie di equipaggiamento sono amplificati del +12%.',
  },
  lungomare: {
    id: 'marea-crescente',
    zoneId: 'lungomare',
    nome: 'Marea Crescente',
    desc: 'Ogni 2 turni entrambi i combattenti guadagnano +5% danni inflitti (fino a +30%).',
  },
  trono: {
    id: 'pressione-ammiraglio',
    zoneId: 'trono',
    nome: 'Pressione dell’Ammiraglio',
    desc: 'Tutti i danni aumentano del +10% e le cure sono ridotte del −10%.',
  },
  prova: {
    id: 'arena-neutra',
    zoneId: 'prova',
    nome: 'Arena Neutra',
    desc: 'Nessun modificatore ambientale: test puro di statistiche e passive.',
  },
};

export function terrainForZone(zoneId: string): ZoneTerrain {
  return ZONE_TERRAINS[zoneId] ?? ZONE_TERRAINS.prova;
}

export interface ActiveTerrainState {
  baseTerrain: ZoneTerrain;
  domainOverride: { owner: 'player' | 'enemy'; label: string } | null;
}

/** Quando un Dominio è attivo, sospende temporaneamente il Terreno di zona finché il Dominio non termina. */
export function resolveActiveTerrain(state: ActiveTerrainState): {
  terrain: ZoneTerrain | null;
  overriddenByDomain: boolean;
  label: string;
} {
  if (state.domainOverride) {
    return {
      terrain: null,
      overriddenByDomain: true,
      label: `Dominio attivo (${state.domainOverride.label}) · Terreno sospeso`,
    };
  }
  return {
    terrain: state.baseTerrain,
    overriddenByDomain: false,
    label: `${state.baseTerrain.nome}: ${state.baseTerrain.desc}`,
  };
}

export const SUDDEN_DEATH_START_TURN = 20;

export interface SuddenDeathModifiers {
  active: boolean;
  stacks: number;
  damageMultiplier: number;
  healMultiplier: number;
  label: string;
}

/** Stretta Finale: dal turno 20 aumenta i danni (+15%/turno) e riduce le cure (−10%/turno) eliminando gli stalli. */
export function suddenDeathForTurn(turn: number): SuddenDeathModifiers {
  if (turn < SUDDEN_DEATH_START_TURN) {
    return { active: false, stacks: 0, damageMultiplier: 1, healMultiplier: 1, label: '' };
  }
  const stacks = turn - SUDDEN_DEATH_START_TURN + 1;
  const damageMultiplier = Number((1 + stacks * 0.15).toFixed(2));
  const healMultiplier = Number(Math.max(0.1, 1 - stacks * 0.1).toFixed(2));
  return {
    active: true,
    stacks,
    damageMultiplier,
    healMultiplier,
    label: `Stretta Finale ×${stacks} · Danni +${Math.round((damageMultiplier - 1) * 100)}% · Cure ${Math.round(healMultiplier * 100)}%`,
  };
}
