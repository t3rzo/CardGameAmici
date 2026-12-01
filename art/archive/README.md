# Archivio asset

Materiale storico o non raggiungibile dal gioco attivo. Non viene servito da
`public/`, quindi non entra nel deploy. Non è stato cancellato perché conserva
provenienza e possibilità di recupero.

## `unused-public/`

File che erano in `public/` ma non erano referenziati da codice, test o script:

| File | Origine | Motivo dell'archiviazione |
|---|---|---|
| `michele-ssj3.jpg` | `public/images/` | Citato solo in un vecchio piano completato; il gioco usa `michele-risveglio.png` |
| `michele-ssj3-ki.m4a` | `public/audio/` | Nessun riferimento; l'audio del Risveglio usa `michele-risveglio.m4a` |
| `Stepan e Ugo.png` | `public/images/` | Ritratto di una carta non presente nel catalogo delle 25 |

## `provenance/`

Metadati di provenienza che non servono al runtime:

| File | Provenienza |
|---|---|
| `ugo-hakari-reference.provenance.json` | Video di riferimento Ugo/Cesarini |
| `ugo-domain-reference.json` | Video del dominio di Ugo |
| `ugo-audio-provenance.json` | Suoni del kit Ugo/Cesarini |

Il pixel art storico del cast **non** è in questo archivio: resta al suo posto in
`art/michele-castaldo`, `art/ugo-cesarini`, `art/mario-postongino`,
`art/matteo-iazzetta` e `art/combat-footwork`.
