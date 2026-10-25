export interface SkillDef {
  nome: string;
  descrizione: string;
  icon: string;
  cd: number;
  multiplier?: number;
  healPct?: number;
  buff?: { defense: number; duration: number };
  doubleAttack?: boolean;
  guaranteedCrit?: boolean;
  reflect?: number;
}

/** In combattimento sono implementati `multiplier`, `healPct`, lo Scudo `buff`, `guaranteedCrit` e Rapidità `doubleAttack`; `reflect` resta solo un dato. */
export const SKILLS: Record<string, SkillDef> = {
  potere_furia: { nome: 'Furia', descrizione: 'Attacco potenziato del 50%. CD: 3 turni.', icon: '🔥', cd: 3, multiplier: 1.5 },
  scudo_duramento: { nome: 'Scudo', descrizione: 'Difesa aumentata del 30% per 2 turni. CD: 4 turni.', icon: '🛡️', cd: 4, buff: { defense: 0.3, duration: 2 } },
  velocita_istantanea: { nome: 'Rapidità', descrizione: 'Agisci due volte nel prossimo turno. CD: 5 turni.', icon: '⚡', cd: 5, doubleAttack: true },
  colpo_critico: { nome: 'Colpo Critico', descrizione: 'Garantisce un critico nel prossimo attacco. CD: 4 turni.', icon: '🎯', cd: 4, guaranteedCrit: true },
  rigenerazione: { nome: 'Rigenerazione', descrizione: 'Recupera 20% HP massimi. CD: 5 turni.', icon: '💚', cd: 5, healPct: 0.2 },
  trappola: { nome: 'Trappola', descrizione: 'Riflette 50% danni subiti al prossimo attacco nemico. CD: 4 turni.', icon: '🪤', cd: 4, reflect: 0.5 },
};

/** Skill fisse per alcune carte; le altre ne ricevono due a caso a ogni combattimento. */
export const CARD_SKILLS: Record<string, readonly string[]> = {
  'Il Trio Tarallo': ['potere_furia', 'rigenerazione'],
  'Michele e Cesarini': ['velocita_istantanea', 'trappola'],
  'Umberto Cesarini': ['colpo_critico', 'scudo_duramento'],
  'Bruno Silvati': ['scudo_duramento', 'rigenerazione'],
};
