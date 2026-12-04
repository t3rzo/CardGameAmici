# Home Godot + Higgsfield — primo lotto, 2026-11-16

Scena nativa isolata: `godot/design/hub_preview.tscn`. Home, vetrina evocazioni e preparazione con composizioni desktop1600×900 e compatta900×1600. Riutilizza i componenti della preview battle precedente senza modificarla. I pulsanti aprono schede dimostrative; lo scontro apre la scena di design esistente. Nessun collegamento a salvataggi, evocazioni reali, valuta o resolver.

Sfondo nuovo `godot/design/assets/forest-illustrated.png`: Higgsfield GPT Image2.6,2k,medium,16:9, uso illimitate confermato dall'utente. Job `69bf05a2-7d39-4f21-a04e-aaed57c25817`, completato. Sorgente: https://d8j0ntlcm91z4.cloudfront.net/user_3MBu6LQpRWI12o7cncqgsauOcf5/hf_20261116_144001_69bf05a2-7d39-4f21-a04e-aaed57c25817.png

Brief sfondo: arena laterale2D illustrata anime, archi/acquedotto mediterraneo, vegetazione teal, pavimento ocra libero, nessun personaggio/testo/UI. Ispezionato: linee morbide, centro leggibile e terreno disponibile. Si usa solo nella nuova home di revisione; mappe live precedenti intatte. Fotografie delle carte conservate; vetrina generica senza probabilità aumentate. Costi50/500 e garanzia Raro verificati in lib/game/gacha.ts.

Esecuzione dalla root:

```powershell
rtk proxy .tools/godot-4.7.2/Godot_v4.7.2-stable_win64_console.exe --path godot res://design/hub_preview.tscn
```

Opzioni: `-- --compact`, `--reduced`, `--output=<cartella-assoluta-esistente>` per tre catture home/banner/preparazione. Le immagini hub-desktop-* e hub-mobile-* sono catture Godot, non HTML.

Verifiche: typecheck PASS; catture native desktop/compatte e ispezione visiva. Limiti: font sistema; log/cache Godot non scrivibili nella sandbox, rendering funzionante; input fisico/touch, export web, integrazione salvataggi e nuove schermate complete non verificati. La scena iniziale del gioco non cambia. Nessun merge/push/deploy.
