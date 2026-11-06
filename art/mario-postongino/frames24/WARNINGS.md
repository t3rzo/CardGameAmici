# Mario — WARN/FAIL quantitativi pubblicati

Ogni record è riportato senza ridurre valori, soglie o elenchi di frame. Non equivale ad approvazione artistica.

## attack-pixel/finish.json — pixel-reduction (warn)

```json
{
  "file": "attack-pixel/finish.json",
  "envelope": "/qa",
  "id": "pixel-reduction",
  "status": "warn",
  "value": 1.183,
  "threshold": 4.0,
  "note": "source px per output px; pixel art comes from about 8-12x"
}
```

## defeat-pixel/finish.json — pixel-reduction (warn)

```json
{
  "file": "defeat-pixel/finish.json",
  "envelope": "/qa",
  "id": "pixel-reduction",
  "status": "warn",
  "value": 1.183,
  "threshold": 4.0,
  "note": "source px per output px; pixel art comes from about 8-12x"
}
```

## hit-pixel/finish.json — pixel-reduction (warn)

```json
{
  "file": "hit-pixel/finish.json",
  "envelope": "/qa",
  "id": "pixel-reduction",
  "status": "warn",
  "value": 1.183,
  "threshold": 4.0,
  "note": "source px per output px; pixel art comes from about 8-12x"
}
```

## idle-pixel/finish.json — pixel-reduction (warn)

```json
{
  "file": "idle-pixel/finish.json",
  "envelope": "/qa",
  "id": "pixel-reduction",
  "status": "warn",
  "value": 1.183,
  "threshold": 4.0,
  "note": "source px per output px; pixel art comes from about 8-12x"
}
```

## qa-frames-attack/sheet-qc.json — identity_head_ratio (fail)

```json
{
  "file": "qa-frames-attack/sheet-qc.json",
  "envelope": "",
  "id": "identity_head_ratio",
  "status": "fail",
  "value": {
    "0": 1.0,
    "1": 0.98,
    "2": 0.98,
    "3": 0.98,
    "4": 0.98,
    "5": 0.98,
    "6": 0.98,
    "7": 1.0,
    "8": 1.06,
    "9": 1.0,
    "10": 1.0,
    "11": 1.0,
    "12": 1.0,
    "13": 1.0,
    "14": 1.0,
    "15": 1.0,
    "16": 1.04,
    "17": 1.0,
    "18": 1.0,
    "19": 1.0,
    "20": 1.02,
    "21": 1.02,
    "22": 1.0,
    "23": 1.0
  },
  "threshold": [
    0.95,
    1.05
  ],
  "frames": [
    8
  ],
  "note": "head scale against the median frame (frame 0 template)"
}
```

## qa-frames-attack/sheet-qc.json — near_duplicates (warn)

```json
{
  "file": "qa-frames-attack/sheet-qc.json",
  "envelope": "",
  "id": "near_duplicates",
  "status": "warn",
  "value": [
    [
      0,
      23
    ],
    [
      1,
      2
    ],
    [
      2,
      3
    ],
    [
      4,
      5
    ],
    [
      4,
      6
    ],
    [
      5,
      6
    ],
    [
      9,
      10
    ],
    [
      10,
      11
    ],
    [
      10,
      12
    ],
    [
      10,
      13
    ],
    [
      11,
      12
    ],
    [
      11,
      13
    ],
    [
      12,
      13
    ],
    [
      16,
      17
    ],
    [
      16,
      19
    ],
    [
      16,
      20
    ],
    [
      17,
      18
    ],
    [
      17,
      19
    ],
    [
      17,
      20
    ],
    [
      18,
      19
    ],
    [
      18,
      20
    ],
    [
      19,
      20
    ],
    [
      19,
      21
    ],
    [
      20,
      21
    ],
    [
      20,
      22
    ],
    [
      21,
      22
    ]
  ],
  "threshold": 0.95,
  "note": "pairs with best-shift silhouette IoU at or above the threshold and similar colours"
}
```

## qa-frames-attack/sheet-qc.json — torso_drift (warn)

```json
{
  "file": "qa-frames-attack/sheet-qc.json",
  "envelope": "",
  "id": "torso_drift",
  "status": "warn",
  "value": 4.5,
  "threshold": 2.0,
  "method": "trunk",
  "median_x": 105.4,
  "note": "range of the torso x in game px; scale_frames --root-lock torso-x removes it"
}
```

## qa-frames-attack/sheet-qc.json — seam (warn)

```json
{
  "file": "qa-frames-attack/sheet-qc.json",
  "envelope": "",
  "id": "seam",
  "status": "warn",
  "value": 2.07,
  "threshold": 1.5,
  "transitions": [
    [
      22,
      23
    ],
    [
      13,
      14
    ],
    [
      14,
      15
    ],
    [
      6,
      7
    ],
    [
      0,
      1
    ]
  ],
  "note": "largest frame-to-frame change over the median step; review these joins first"
}
```

## qa-frames-defeat/sheet-qc.json — identity_head_ratio (fail)

```json
{
  "file": "qa-frames-defeat/sheet-qc.json",
  "envelope": "",
  "id": "identity_head_ratio",
  "status": "fail",
  "value": {
    "0": 1.042,
    "1": 1.042,
    "2": 1.042,
    "3": 1.083,
    "4": 1.083,
    "5": 1.083,
    "6": 1.125,
    "7": 1.146,
    "8": 1.146,
    "9": 1.146,
    "10": 1.146,
    "11": 1.062,
    "12": 0.938,
    "13": 0.958,
    "14": 0.938,
    "15": 0.958,
    "16": 0.938,
    "17": 0.938,
    "18": 0.938,
    "19": 0.938,
    "20": 0.938,
    "21": 0.938,
    "22": 0.938,
    "23": 0.938
  },
  "threshold": [
    0.95,
    1.05
  ],
  "frames": [
    3,
    4,
    5,
    6,
    7,
    8,
    9,
    10,
    11,
    12,
    14,
    16,
    17,
    18,
    19,
    20,
    21,
    22,
    23
  ],
  "note": "head scale against the median frame (frame 0 template)"
}
```

## qa-frames-defeat/sheet-qc.json — near_duplicates (warn)

```json
{
  "file": "qa-frames-defeat/sheet-qc.json",
  "envelope": "",
  "id": "near_duplicates",
  "status": "warn",
  "value": [
    [
      13,
      14
    ],
    [
      19,
      20
    ],
    [
      20,
      21
    ],
    [
      20,
      23
    ],
    [
      21,
      22
    ],
    [
      21,
      23
    ],
    [
      22,
      23
    ]
  ],
  "threshold": 0.95,
  "note": "pairs with best-shift silhouette IoU at or above the threshold and similar colours"
}
```

## qa-frames-defeat/sheet-qc.json — torso_drift (warn)

```json
{
  "file": "qa-frames-defeat/sheet-qc.json",
  "envelope": "",
  "id": "torso_drift",
  "status": "warn",
  "value": 17.89,
  "threshold": 2.0,
  "method": "trunk",
  "median_x": 100.5,
  "note": "range of the torso x in game px; scale_frames --root-lock torso-x removes it"
}
```

## qa-frames-defeat/sheet-qc.json — seam (warn)

```json
{
  "file": "qa-frames-defeat/sheet-qc.json",
  "envelope": "",
  "id": "seam",
  "status": "warn",
  "value": 1.53,
  "threshold": 1.5,
  "transitions": [
    [
      17,
      18
    ],
    [
      12,
      13
    ]
  ],
  "note": "largest frame-to-frame change over the median step; review these joins first"
}
```

## qa-frames-hit/sheet-qc.json — identity_head_ratio (fail)

```json
{
  "file": "qa-frames-hit/sheet-qc.json",
  "envelope": "",
  "id": "identity_head_ratio",
  "status": "fail",
  "value": {
    "0": 0.943,
    "1": 0.962,
    "2": 0.962,
    "3": 1.0,
    "4": 1.0,
    "5": 1.0,
    "6": 0.868,
    "7": 1.0,
    "8": 1.0,
    "9": 0.981,
    "10": 1.019,
    "11": 1.038,
    "12": 1.038,
    "13": 1.019,
    "14": 1.019,
    "15": 1.038,
    "16": 1.019,
    "17": 0.981,
    "18": 0.981,
    "19": 0.981,
    "20": 1.0,
    "21": 0.981,
    "22": 0.981,
    "23": 0.943
  },
  "threshold": [
    0.95,
    1.05
  ],
  "frames": [
    0,
    6,
    23
  ],
  "note": "head scale against the median frame (frame 0 template)"
}
```

## qa-frames-hit/sheet-qc.json — near_duplicates (warn)

```json
{
  "file": "qa-frames-hit/sheet-qc.json",
  "envelope": "",
  "id": "near_duplicates",
  "status": "warn",
  "value": [
    [
      0,
      23
    ],
    [
      5,
      6
    ],
    [
      11,
      12
    ],
    [
      17,
      18
    ],
    [
      18,
      19
    ],
    [
      18,
      20
    ],
    [
      18,
      21
    ],
    [
      18,
      22
    ],
    [
      19,
      20
    ],
    [
      19,
      21
    ],
    [
      19,
      22
    ],
    [
      20,
      21
    ],
    [
      20,
      22
    ],
    [
      21,
      22
    ]
  ],
  "threshold": 0.95,
  "note": "pairs with best-shift silhouette IoU at or above the threshold and similar colours"
}
```

## qa-frames-hit/sheet-qc.json — torso_drift (warn)

```json
{
  "file": "qa-frames-hit/sheet-qc.json",
  "envelope": "",
  "id": "torso_drift",
  "status": "warn",
  "value": 10.39,
  "threshold": 2.0,
  "method": "trunk",
  "median_x": 101.5,
  "note": "range of the torso x in game px; scale_frames --root-lock torso-x removes it"
}
```

## qa-frames-hit/sheet-qc.json — seam (warn)

```json
{
  "file": "qa-frames-hit/sheet-qc.json",
  "envelope": "",
  "id": "seam",
  "status": "warn",
  "value": 1.59,
  "threshold": 1.5,
  "transitions": [
    [
      10,
      11
    ]
  ],
  "note": "largest frame-to-frame change over the median step; review these joins first"
}
```

## qa-frames-idle/sheet-qc.json — near_duplicates (warn)

```json
{
  "file": "qa-frames-idle/sheet-qc.json",
  "envelope": "",
  "id": "near_duplicates",
  "status": "warn",
  "value": [
    [
      0,
      1
    ],
    [
      0,
      2
    ],
    [
      0,
      3
    ],
    [
      0,
      4
    ],
    [
      0,
      5
    ],
    [
      0,
      6
    ],
    [
      0,
      7
    ],
    [
      0,
      8
    ],
    [
      0,
      10
    ],
    [
      0,
      11
    ],
    [
      0,
      12
    ],
    [
      0,
      13
    ],
    [
      0,
      14
    ],
    [
      0,
      15
    ],
    [
      0,
      16
    ],
    [
      0,
      17
    ],
    [
      0,
      18
    ],
    [
      0,
      19
    ],
    [
      0,
      20
    ],
    [
      0,
      21
    ],
    [
      0,
      22
    ],
    [
      0,
      23
    ],
    [
      1,
      2
    ],
    [
      1,
      3
    ],
    [
      1,
      4
    ],
    [
      1,
      5
    ],
    [
      1,
      6
    ],
    [
      1,
      7
    ],
    [
      1,
      8
    ],
    [
      1,
      10
    ],
    [
      1,
      11
    ],
    [
      1,
      12
    ],
    [
      1,
      13
    ],
    [
      1,
      14
    ],
    [
      1,
      15
    ],
    [
      1,
      16
    ],
    [
      1,
      17
    ],
    [
      1,
      18
    ],
    [
      1,
      19
    ],
    [
      1,
      20
    ],
    [
      1,
      21
    ],
    [
      1,
      22
    ],
    [
      1,
      23
    ],
    [
      2,
      3
    ],
    [
      2,
      4
    ],
    [
      2,
      5
    ],
    [
      2,
      6
    ],
    [
      2,
      7
    ],
    [
      2,
      8
    ],
    [
      2,
      9
    ],
    [
      2,
      10
    ],
    [
      2,
      11
    ],
    [
      2,
      12
    ],
    [
      2,
      13
    ],
    [
      2,
      14
    ],
    [
      2,
      15
    ],
    [
      2,
      16
    ],
    [
      2,
      17
    ],
    [
      2,
      18
    ],
    [
      2,
      19
    ],
    [
      2,
      20
    ],
    [
      2,
      21
    ],
    [
      2,
      22
    ],
    [
      2,
      23
    ],
    [
      3,
      4
    ],
    [
      3,
      5
    ],
    [
      3,
      6
    ],
    [
      3,
      7
    ],
    [
      3,
      8
    ],
    [
      3,
      9
    ],
    [
      3,
      10
    ],
    [
      3,
      11
    ],
    [
      3,
      13
    ],
    [
      3,
      14
    ],
    [
      3,
      15
    ],
    [
      3,
      16
    ],
    [
      3,
      17
    ],
    [
      3,
      18
    ],
    [
      3,
      22
    ],
    [
      3,
      23
    ],
    [
      4,
      5
    ],
    [
      4,
      6
    ],
    [
      4,
      7
    ],
    [
      4,
      8
    ],
    [
      4,
      9
    ],
    [
      4,
      10
    ],
    [
      4,
      11
    ],
    [
      4,
      12
    ],
    [
      4,
      13
    ],
    [
      4,
      14
    ],
    [
      4,
      15
    ],
    [
      4,
      16
    ],
    [
      4,
      17
    ],
    [
      4,
      18
    ],
    [
      4,
      19
    ],
    [
      4,
      20
    ],
    [
      4,
      21
    ],
    [
      4,
      22
    ],
    [
      4,
      23
    ],
    [
      5,
      6
    ],
    [
      5,
      7
    ],
    [
      5,
      8
    ],
    [
      5,
      11
    ],
    [
      5,
      12
    ],
    [
      5,
      13
    ],
    [
      5,
      14
    ],
    [
      5,
      15
    ],
    [
      5,
      16
    ],
    [
      5,
      17
    ],
    [
      5,
      18
    ],
    [
      5,
      20
    ],
    [
      5,
      21
    ],
    [
      5,
      22
    ],
    [
      5,
      23
    ],
    [
      6,
      7
    ],
    [
      6,
      8
    ],
    [
      6,
      9
    ],
    [
      6,
      10
    ],
    [
      6,
      11
    ],
    [
      6,
      12
    ],
    [
      6,
      14
    ],
    [
      6,
      15
    ],
    [
      6,
      16
    ],
    [
      6,
      17
    ],
    [
      6,
      18
    ],
    [
      6,
      19
    ],
    [
      6,
      21
    ],
    [
      6,
      23
    ],
    [
      7,
      8
    ],
    [
      7,
      9
    ],
    [
      7,
      10
    ],
    [
      7,
      11
    ],
    [
      7,
      12
    ],
    [
      7,
      13
    ],
    [
      7,
      14
    ],
    [
      7,
      15
    ],
    [
      7,
      16
    ],
    [
      7,
      17
    ],
    [
      7,
      21
    ],
    [
      7,
      23
    ],
    [
      8,
      9
    ],
    [
      8,
      10
    ],
    [
      8,
      11
    ],
    [
      8,
      14
    ],
    [
      8,
      15
    ],
    [
      8,
      21
    ],
    [
      8,
      22
    ],
    [
      8,
      23
    ],
    [
      9,
      10
    ],
    [
      9,
      11
    ],
    [
      9,
      18
    ],
    [
      9,
      23
    ],
    [
      10,
      11
    ],
    [
      10,
      12
    ],
    [
      10,
      14
    ],
    [
      10,
      15
    ],
    [
      10,
      16
    ],
    [
      10,
      17
    ],
    [
      10,
      18
    ],
    [
      10,
      19
    ],
    [
      10,
      20
    ],
    [
      10,
      21
    ],
    [
      10,
      22
    ],
    [
      10,
      23
    ],
    [
      11,
      12
    ],
    [
      11,
      13
    ],
    [
      11,
      14
    ],
    [
      11,
      15
    ],
    [
      11,
      16
    ],
    [
      11,
      17
    ],
    [
      11,
      18
    ],
    [
      11,
      21
    ],
    [
      11,
      22
    ],
    [
      11,
      23
    ],
    [
      12,
      13
    ],
    [
      12,
      14
    ],
    [
      12,
      15
    ],
    [
      12,
      16
    ],
    [
      12,
      17
    ],
    [
      12,
      18
    ],
    [
      12,
      19
    ],
    [
      12,
      20
    ],
    [
      12,
      21
    ],
    [
      12,
      22
    ],
    [
      12,
      23
    ],
    [
      13,
      14
    ],
    [
      13,
      15
    ],
    [
      13,
      16
    ],
    [
      13,
      17
    ],
    [
      13,
      18
    ],
    [
      13,
      19
    ],
    [
      13,
      20
    ],
    [
      13,
      21
    ],
    [
      13,
      22
    ],
    [
      13,
      23
    ],
    [
      14,
      15
    ],
    [
      14,
      16
    ],
    [
      14,
      17
    ],
    [
      14,
      18
    ],
    [
      14,
      19
    ],
    [
      14,
      20
    ],
    [
      14,
      21
    ],
    [
      14,
      22
    ],
    [
      14,
      23
    ],
    [
      15,
      16
    ],
    [
      15,
      17
    ],
    [
      15,
      18
    ],
    [
      15,
      19
    ],
    [
      15,
      20
    ],
    [
      15,
      21
    ],
    [
      15,
      22
    ],
    [
      15,
      23
    ],
    [
      16,
      17
    ],
    [
      16,
      18
    ],
    [
      16,
      19
    ],
    [
      16,
      20
    ],
    [
      16,
      21
    ],
    [
      16,
      22
    ],
    [
      16,
      23
    ],
    [
      17,
      18
    ],
    [
      17,
      19
    ],
    [
      17,
      20
    ],
    [
      17,
      21
    ],
    [
      17,
      22
    ],
    [
      17,
      23
    ],
    [
      18,
      19
    ],
    [
      18,
      20
    ],
    [
      18,
      21
    ],
    [
      18,
      22
    ],
    [
      18,
      23
    ],
    [
      19,
      20
    ],
    [
      19,
      21
    ],
    [
      19,
      22
    ],
    [
      19,
      23
    ],
    [
      20,
      21
    ],
    [
      20,
      22
    ],
    [
      20,
      23
    ],
    [
      21,
      22
    ],
    [
      21,
      23
    ],
    [
      22,
      23
    ]
  ],
  "threshold": 0.95,
  "note": "pairs with best-shift silhouette IoU at or above the threshold and similar colours"
}
```

## qa-frames-idle/sheet-qc.json — seam (warn)

```json
{
  "file": "qa-frames-idle/sheet-qc.json",
  "envelope": "",
  "id": "seam",
  "status": "warn",
  "value": 2.62,
  "threshold": 1.5,
  "transitions": [
    [
      11,
      12
    ],
    [
      23,
      0
    ],
    [
      2,
      3
    ]
  ],
  "note": "largest frame-to-frame change over the median step; review these joins first"
}
```

## qa-frames-skill/sheet-qc.json — identity_head_ratio (fail)

```json
{
  "file": "qa-frames-skill/sheet-qc.json",
  "envelope": "",
  "id": "identity_head_ratio",
  "status": "fail",
  "value": {
    "0": 1.02,
    "1": 1.0,
    "2": 1.0,
    "3": 1.0,
    "4": 1.0,
    "5": 1.0,
    "6": 1.0,
    "7": 0.939,
    "8": 1.0,
    "9": 1.0,
    "10": 1.0,
    "11": 1.0,
    "12": 1.0,
    "13": 1.0,
    "14": 1.0,
    "15": 0.939,
    "16": 1.0,
    "17": 1.0,
    "18": 1.0,
    "19": 1.0,
    "20": 1.02,
    "21": 1.0,
    "22": 0.98,
    "23": 1.02
  },
  "threshold": [
    0.95,
    1.05
  ],
  "frames": [
    7,
    15
  ],
  "note": "head scale against the median frame (frame 0 template)"
}
```

## qa-frames-skill/sheet-qc.json — near_duplicates (warn)

```json
{
  "file": "qa-frames-skill/sheet-qc.json",
  "envelope": "",
  "id": "near_duplicates",
  "status": "warn",
  "value": [
    [
      0,
      23
    ],
    [
      1,
      20
    ],
    [
      2,
      3
    ],
    [
      3,
      4
    ],
    [
      3,
      5
    ],
    [
      3,
      17
    ],
    [
      4,
      5
    ],
    [
      4,
      6
    ],
    [
      4,
      16
    ],
    [
      5,
      6
    ],
    [
      5,
      16
    ],
    [
      6,
      16
    ],
    [
      7,
      8
    ],
    [
      7,
      14
    ],
    [
      7,
      15
    ],
    [
      8,
      9
    ],
    [
      8,
      11
    ],
    [
      8,
      14
    ],
    [
      8,
      15
    ],
    [
      9,
      10
    ],
    [
      9,
      11
    ],
    [
      9,
      14
    ],
    [
      9,
      15
    ],
    [
      10,
      11
    ],
    [
      10,
      15
    ],
    [
      11,
      12
    ],
    [
      11,
      13
    ],
    [
      11,
      14
    ],
    [
      11,
      15
    ],
    [
      12,
      13
    ],
    [
      12,
      14
    ],
    [
      12,
      15
    ],
    [
      13,
      14
    ],
    [
      13,
      15
    ],
    [
      14,
      15
    ],
    [
      17,
      18
    ],
    [
      18,
      19
    ],
    [
      20,
      21
    ],
    [
      21,
      22
    ]
  ],
  "threshold": 0.95,
  "note": "pairs with best-shift silhouette IoU at or above the threshold and similar colours"
}
```

## qa-frames-skill/sheet-qc.json — torso_drift (warn)

```json
{
  "file": "qa-frames-skill/sheet-qc.json",
  "envelope": "",
  "id": "torso_drift",
  "status": "warn",
  "value": 2.35,
  "threshold": 2.0,
  "method": "trunk",
  "median_x": 102.5,
  "note": "range of the torso x in game px; scale_frames --root-lock torso-x removes it"
}
```

## qa-frames-skill/sheet-qc.json — seam (warn)

```json
{
  "file": "qa-frames-skill/sheet-qc.json",
  "envelope": "",
  "id": "seam",
  "status": "warn",
  "value": 2.31,
  "threshold": 1.5,
  "transitions": [
    [
      0,
      1
    ],
    [
      15,
      16
    ],
    [
      6,
      7
    ],
    [
      22,
      23
    ]
  ],
  "note": "largest frame-to-frame change over the median step; review these joins first"
}
```

## qa-raw-attack/sheet-qc.json — safe_frame (warn)

```json
{
  "file": "qa-raw-attack/sheet-qc.json",
  "envelope": "",
  "id": "safe_frame",
  "status": "warn",
  "value": 1,
  "threshold": 0,
  "cells": [
    [
      2,
      0
    ]
  ],
  "note": "owned art closer than 15% of the cell to its edge; ask for more margin next time"
}
```

## qa-raw-hit/sheet-qc.json — safe_frame (warn)

```json
{
  "file": "qa-raw-hit/sheet-qc.json",
  "envelope": "",
  "id": "safe_frame",
  "status": "warn",
  "value": 12,
  "threshold": 0,
  "cells": [
    [
      1,
      0
    ],
    [
      1,
      1
    ],
    [
      1,
      2
    ],
    [
      1,
      3
    ],
    [
      1,
      4
    ],
    [
      1,
      5
    ],
    [
      2,
      0
    ],
    [
      2,
      1
    ],
    [
      2,
      2
    ],
    [
      2,
      3
    ],
    [
      2,
      4
    ],
    [
      2,
      5
    ]
  ],
  "note": "owned art closer than 15% of the cell to its edge; ask for more margin next time"
}
```

## skill-pixel/finish.json — pixel-reduction (warn)

```json
{
  "file": "skill-pixel/finish.json",
  "envelope": "/qa",
  "id": "pixel-reduction",
  "status": "warn",
  "value": 1.183,
  "threshold": 4.0,
  "note": "source px per output px; pixel art comes from about 8-12x"
}
```
