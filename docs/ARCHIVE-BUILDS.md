# Archivio delle build Arena 2D

Questa nota elenca le build Godot rimosse da `public/battle-2d/` il 2026-11-30.
Non erano più raggiungibili: `public/battle-2d/manifest.json` dichiara una sola
build attiva e il gioco carica esclusivamente quella.

## Build attiva

| Build | Dimensione | File | Stato |
|---|---:|---:|---|
| `6d924aa04713f73b` | 115,3 MB | 9 | Attiva, verificata da `next.config.ts` con `tools/godot/package_core.mjs` |

## Build rimosse (19)

| Build | Dimensione |
|---|---:|
| `326e307075c94ef0` | 115,3 MB |
| `5545549380e94c5f` | 109,2 MB |
| `d284c7deccb5c95c` | 108,0 MB |
| `a399f13995f59395` | 106,5 MB |
| `089c8f0ea8d3a757` | 102,6 MB |
| `31a2eb382c68622b` | 100,7 MB |
| `a4a06c584e27d79b` | 92,5 MB |
| `0f98b6d22a90418a` | 77,0 MB |
| `84a2cc0a83bcd52a` | 50,5 MB |
| `b5df104098701380` | 50,5 MB |
| `a0b29a18a7be8e31` | 50,3 MB |
| `5944df802dc3e967` | 50,3 MB |
| `761dd3c3bb3a50ee` | 49,9 MB |
| `818cc217ce772ffa` | 49,7 MB |
| `2a1c4123657fe83e` | 48,8 MB |
| `6aaa21f3e749b761` | 46,9 MB |
| `a6286413ce769b5a` | 46,9 MB |
| `e2a739f63e2ee538` | 45,7 MB |
| `1b0948465f18e175` | 44,9 MB |
| **Totale rimosso** | **1.346,5 MB** |

## Recupero

Le build restano nella storia Git. Per recuperarne una:

```sh
git log --oneline -- public/battle-2d/<id>
git checkout <commit>^ -- public/battle-2d/<id>
```

Per riattivarla serve rigenerare `public/battle-2d/manifest.json` con
`tools/godot/package_web.mts`, non copiare solo la cartella: il manifest contiene
gli SHA-256 e le dimensioni dei nove file.

## Regola

Una build può stare in `public/battle-2d/` solo se è quella dichiarata dal
manifest. Il controllo `npm run check:public` fallisce se compare una cartella
non referenziata o se `public/` supera il budget concordato.
