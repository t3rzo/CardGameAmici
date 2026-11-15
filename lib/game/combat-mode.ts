import {CARD_SKILLS} from '../data/skills';

/** Existing passive identities use normal attacks without active skill commands. */
export function passiveOnlyCombat(name:string):boolean {
 return name==='Michele Castaldo'||name==='Michele e Bruno'||name==='Stepan e Cesarini'||name==='Antonio Marino'||name==='Ugo e Cesarini';
}

/** Defer random legacy loadouts so passive-only fights never draw unused skills. */
export function battleSkillKeys(name:string,fallback:()=>readonly string[]):readonly string[] {
 return passiveOnlyCombat(name)?[]:CARD_SKILLS[name]??fallback();
}
