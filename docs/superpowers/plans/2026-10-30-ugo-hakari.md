# Ugo Hakari — Implementation Plan

> Esecuzione inline con sound-effects in parallelo sul dominio audio indipendente; conferma intro ricevuta. Spec: ../specs/2026-10-30-ugo-hakari-design.md.

Goal: aura/animazione verde dietro la carta e Jackpot verde globale con soldi, slot shonen e vincita originale potente.
Architettura: nuovi livelli cosmetici React/Canvas, presentazione esistente e mixer Ugo; nessun cambiamento a regole, salvataggi o timer.

- [x] RED helper budget/pose banconote e attivazione tema, regressioni mixer audio.
- [x] Recuperare GIF ufficiale Steam, derivare video/poster per pausa affidabile; Bangers e licenza ufficiali.
- [x] Aura dietro il ritratto con video silenzioso e filamenti verdi; pioggia soldi viewport, tema temporaneo e pulizia completa.
- [x] Slot/Jackpot e font verdi nel canvas esistente, mantenendo intro/tempi e cifre dell’esito.
- [x] Audio3s originale, mastering/duck, mute/volume/sospensione verificati.
- [x] GREEN mirati, browser320/1280 e stati, typecheck/build, suite finale/revisione/diff. Note e commit locali, nessun merge/push/deploy.

## Esito esecuzione
Tre helperRED/GREEN, tre mixerRED/GREEN;453test finali e typecheck/build PASS. Review indipendente e fix load→sync con cleanup; browser asset ritardato3s conferma0→16banconote statiche. Nessuna modifica alle regole o al salvataggio.
Ruling: usare video30fps derivato senza ritocco dei fotogrammi del GIF278×278, compositing a bordi trasparenti dietro il ritratto — rende pausa/movimento ridotto affidabili senza fingere un alpha cutout originale.
Ruling: set di superficie ereditato e ricolorato solo nel Jackpot, nessun nuovo tema permanente o rifacimento delle altre schermate.
Consegna locale, revisione visiva/audio da parte dell’utente prima dell’integrazione.
