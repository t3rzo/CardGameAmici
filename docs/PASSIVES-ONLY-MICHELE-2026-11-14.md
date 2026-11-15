# Primo adattamento principale: Michele, attacco e passive

Implementato localmente su richiesta dell'utente del 2026-11-14. È il normale `components/Battle.tsx`, non il laboratorio archiviato. Nessun commit, push, deploy, migrazione o modifica al salvataggio personale.

- Solo Michele Castaldo: Attacca e passive automatiche; fuga/fine prova e controlli audio conservati. Niente skill assegnate, fallback casuale, pulsante skill o rotazione/ricarica visibile. Entrambi gli handler skill rifiutano l'esecuzione per Michele.
- Il Terzo, Fondatore e SS3 usano gli stessi resolver, valori, contatori e soglie. Invariati sprite, suoni, durate e cue Godot. Il protocollo esistente riceve skill vuota/CD0; Godot resta di sola presentazione.
- Altri personaggi non ancora convertiti: Compiti richiede1attacco+2skill, Popolano solo skill offensive, Jolly Ugo è manuale con costo/rischio volontario. Servono regole esplicite prima di rimuovere quei comandi; nessuna conversione inventata in questo lotto.

## Verifiche

RED→GREEN osservati su selezione della modalità/loadout, comandi SSR e descrizioni senza skill di Michele. `rtk npm run typecheck` PASS.66 test mirati PASS:

```powershell
rtk proxy node --import tsx --test tests/battle-commands.test.ts tests/passives-only-combat.test.ts tests/michele-passives.test.ts tests/character-passives.test.ts tests/passive-sprite-cues.test.ts tests/michele-sprites.test.ts tests/michele-presentation.test.ts tests/godot-battle.test.ts tests/player-actions.test.ts tests/training-battle.test.ts tests/combat-presentation.test.ts
```

Browser con `scripts/qa-michele.cjs`, componenti reali e store esclusivamente in memoria: corrette le importazioni/filtri Windows dello strumento e il suo loadout controllato passa comunque dalla policy reale. Avvio: `rtk proxy node -e "process.env.QA_PORT='3211';require('./scripts/qa-michele.cjs')"`. Fixture100HP/ATK30/DIF10, nemico1000HP/DIF10, casualità controllata; non misura il bilanciamento.

- Arena Godot caricata. Doppio clic: un solo colpo24, nemico1000→976, Il Terzo1/3; secondo952 e2/3; terzo31danni,921 e0/3.
- Risposta letale controllata: Fondatore lascia1HP; SS3 blocca comandi e cambio zona durante la trasformazione; poi64HP, ATK49,8/DIF13,3, Fondatore consumato e turno restituito. Nessun turno extra aggiunto.
- 390×844: un'unica colonna comandi, solo Attacca/fuga, nessun overflow orizzontale. Controlli tastiera e console senza errori. Prova mobile simulata, nessun telefono fisico verificato.
- Review indipendente: nessun rilievo P1/P2. Suite completa e build produzione non eseguite in questo lotto locale, senza merge.

## Skill

Usate le skill già installate godot-gdscript-patterns e game-design-core. Trovata [game-feel](https://www.skills.sh/gamedev-skills/awesome-gamedev-agent-skills/game-feel) per il successivo polish di impatti, shake, hit-stop ed easing ([sorgente verificata](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/game-feel/SKILL.md)); non installata. Higgsfield Ultra resta un'opzione futura: nessuna generazione avviata.
