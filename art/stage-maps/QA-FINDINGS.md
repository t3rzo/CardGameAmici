# Controlli pubblicati non superati nelle iterazioni

Tutti i 13 check FAIL e i 7 riepiloghi di regione sono conservati qui. Le soglie originali non sono state alterate. Le cinque coppie finali del runtime superano i controlli di località; questi esiti storici restano consultabili. Nessun WARN pubblicato.

I dati seguenti sono riportati integralmente dai report generati. Le versioni sorgente si trovano in `raw/` e `revisions/`; `qa/locality-runtime/citta` riguarda la prima versione runtime, sostituita dalla v3 verificata in `qa/locality-runtime-final/citta`.

## art/stage-maps/qa/locality-runtime/citta/locality-qa.json

```json
{
  "id": "protected band y0.72-1 unchanged",
  "status": "fail",
  "value": {
    "pixels": 64640,
    "changedPx": 0,
    "changedFraction": 0.0,
    "mae": 3.0415,
    "p99": 12.2222,
    "largestComponentPx": 0,
    "components": [],
    "minComponentPx": 115.2
  },
  "threshold": {
    "pixelThreshold": 24.0,
    "maxChangedFraction": 0.002,
    "maxMae": 3.0,
    "minComponentPx": 115.2
  }
}
```

## art/stage-maps/qa/locality-runtime/citta/locality-qa.json

```json
{
  "id": "band y0.72-1",
  "origin": "cli",
  "kind": "box",
  "uv": [
    0.0,
    0.72,
    1.0,
    1.0
  ],
  "status": "fail"
}
```

## art/stage-maps/qa/locality-v1/citta/locality-qa.json

```json
{
  "id": "protected band y0.72-1 unchanged",
  "status": "fail",
  "value": {
    "pixels": 439736,
    "changedPx": 2283,
    "changedFraction": 0.0052,
    "mae": 4.1092,
    "p99": 21.3333,
    "largestComponentPx": 28,
    "components": [
      {
        "areaPx": 28,
        "box": [
          555,
          848,
          567,
          856
        ],
        "uv": [
          0.3319,
          0.9012,
          0.3391,
          0.9097
        ]
      },
      {
        "areaPx": 26,
        "box": [
          1016,
          811,
          1028,
          816
        ],
        "uv": [
          0.6077,
          0.8618,
          0.6148,
          0.8672
        ]
      },
      {
        "areaPx": 24,
        "box": [
          186,
          734,
          198,
          740
        ],
        "uv": [
          0.1112,
          0.78,
          0.1184,
          0.7864
        ]
      },
      {
        "areaPx": 24,
        "box": [
          1076,
          831,
          1089,
          838
        ],
        "uv": [
          0.6435,
          0.8831,
          0.6513,
          0.8905
        ]
      },
      {
        "areaPx": 24,
        "box": [
          392,
          832,
          404,
          835
        ],
        "uv": [
          0.2344,
          0.8842,
          0.2416,
          0.8874
        ]
      },
      {
        "areaPx": 23,
        "box": [
          1052,
          821,
          1061,
          826
        ],
        "uv": [
          0.6292,
          0.8725,
          0.6346,
          0.8778
        ]
      },
      {
        "areaPx": 22,
        "box": [
          771,
          702,
          783,
          705
        ],
        "uv": [
          0.4611,
          0.746,
          0.4683,
          0.7492
        ]
      },
      {
        "areaPx": 20,
        "box": [
          541,
          845,
          549,
          850
        ],
        "uv": [
          0.3236,
          0.898,
          0.3283,
          0.9033
        ]
      }
    ],
    "minComponentPx": 786.676
  },
  "threshold": {
    "pixelThreshold": 24.0,
    "maxChangedFraction": 0.002,
    "maxMae": 3.0,
    "minComponentPx": 786.676
  }
}
```

## art/stage-maps/qa/locality-v1/citta/locality-qa.json

```json
{
  "id": "outside the edit unchanged",
  "status": "fail",
  "value": {
    "pixels": 416328,
    "changedPx": 2238,
    "changedFraction": 0.0054,
    "mae": 4.0382,
    "p99": 21.4444,
    "largestComponentPx": 28,
    "components": [
      {
        "areaPx": 28,
        "box": [
          555,
          848,
          567,
          856
        ],
        "uv": [
          0.3319,
          0.9012,
          0.3391,
          0.9097
        ]
      },
      {
        "areaPx": 26,
        "box": [
          1016,
          811,
          1028,
          816
        ],
        "uv": [
          0.6077,
          0.8618,
          0.6148,
          0.8672
        ]
      },
      {
        "areaPx": 24,
        "box": [
          186,
          734,
          198,
          740
        ],
        "uv": [
          0.1112,
          0.78,
          0.1184,
          0.7864
        ]
      },
      {
        "areaPx": 24,
        "box": [
          1076,
          831,
          1089,
          838
        ],
        "uv": [
          0.6435,
          0.8831,
          0.6513,
          0.8905
        ]
      },
      {
        "areaPx": 24,
        "box": [
          392,
          832,
          404,
          835
        ],
        "uv": [
          0.2344,
          0.8842,
          0.2416,
          0.8874
        ]
      },
      {
        "areaPx": 23,
        "box": [
          1052,
          821,
          1061,
          826
        ],
        "uv": [
          0.6292,
          0.8725,
          0.6346,
          0.8778
        ]
      },
      {
        "areaPx": 22,
        "box": [
          771,
          702,
          783,
          705
        ],
        "uv": [
          0.4611,
          0.746,
          0.4683,
          0.7492
        ]
      },
      {
        "areaPx": 20,
        "box": [
          541,
          845,
          549,
          850
        ],
        "uv": [
          0.3236,
          0.898,
          0.3283,
          0.9033
        ]
      }
    ],
    "minComponentPx": 786.676
  },
  "threshold": {
    "pixelThreshold": 24.0,
    "maxChangedFraction": 0.002,
    "maxMae": 3.0,
    "minComponentPx": 786.676
  }
}
```

## art/stage-maps/qa/locality-v1/citta/locality-qa.json

```json
{
  "id": "band y0.72-1",
  "origin": "cli",
  "kind": "box",
  "uv": [
    0.0,
    0.72,
    1.0,
    1.0
  ],
  "status": "fail"
}
```

## art/stage-maps/qa/locality-v1/foresta/locality-qa.json

```json
{
  "id": "protected band y0.72-1 unchanged",
  "status": "fail",
  "value": {
    "pixels": 439736,
    "changedPx": 1171,
    "changedFraction": 0.0027,
    "mae": 3.1064,
    "p99": 18.2222,
    "largestComponentPx": 14,
    "components": [
      {
        "areaPx": 14,
        "box": [
          1045,
          793,
          1051,
          797
        ],
        "uv": [
          0.625,
          0.8427,
          0.6286,
          0.847
        ]
      },
      {
        "areaPx": 13,
        "box": [
          633,
          806,
          638,
          812
        ],
        "uv": [
          0.3786,
          0.8565,
          0.3816,
          0.8629
        ]
      },
      {
        "areaPx": 12,
        "box": [
          1210,
          774,
          1213,
          778
        ],
        "uv": [
          0.7237,
          0.8225,
          0.7255,
          0.8268
        ]
      },
      {
        "areaPx": 10,
        "box": [
          620,
          807,
          624,
          811
        ],
        "uv": [
          0.3708,
          0.8576,
          0.3732,
          0.8618
        ]
      },
      {
        "areaPx": 10,
        "box": [
          597,
          821,
          600,
          825
        ],
        "uv": [
          0.3571,
          0.8725,
          0.3589,
          0.8767
        ]
      },
      {
        "areaPx": 10,
        "box": [
          1282,
          822,
          1284,
          828
        ],
        "uv": [
          0.7667,
          0.8735,
          0.7679,
          0.8799
        ]
      },
      {
        "areaPx": 10,
        "box": [
          1314,
          835,
          1318,
          840
        ],
        "uv": [
          0.7859,
          0.8874,
          0.7883,
          0.8927
        ]
      },
      {
        "areaPx": 10,
        "box": [
          438,
          836,
          441,
          840
        ],
        "uv": [
          0.262,
          0.8884,
          0.2638,
          0.8927
        ]
      }
    ],
    "minComponentPx": 786.676
  },
  "threshold": {
    "pixelThreshold": 24.0,
    "maxChangedFraction": 0.002,
    "maxMae": 3.0,
    "minComponentPx": 786.676
  }
}
```

## art/stage-maps/qa/locality-v1/foresta/locality-qa.json

```json
{
  "id": "outside the edit unchanged",
  "status": "fail",
  "value": {
    "pixels": 416328,
    "changedPx": 1126,
    "changedFraction": 0.0027,
    "mae": 3.0611,
    "p99": 18.2222,
    "largestComponentPx": 14,
    "components": [
      {
        "areaPx": 14,
        "box": [
          1045,
          793,
          1051,
          797
        ],
        "uv": [
          0.625,
          0.8427,
          0.6286,
          0.847
        ]
      },
      {
        "areaPx": 13,
        "box": [
          633,
          806,
          638,
          812
        ],
        "uv": [
          0.3786,
          0.8565,
          0.3816,
          0.8629
        ]
      },
      {
        "areaPx": 12,
        "box": [
          1210,
          774,
          1213,
          778
        ],
        "uv": [
          0.7237,
          0.8225,
          0.7255,
          0.8268
        ]
      },
      {
        "areaPx": 10,
        "box": [
          620,
          807,
          624,
          811
        ],
        "uv": [
          0.3708,
          0.8576,
          0.3732,
          0.8618
        ]
      },
      {
        "areaPx": 10,
        "box": [
          597,
          821,
          600,
          825
        ],
        "uv": [
          0.3571,
          0.8725,
          0.3589,
          0.8767
        ]
      },
      {
        "areaPx": 10,
        "box": [
          1282,
          822,
          1284,
          828
        ],
        "uv": [
          0.7667,
          0.8735,
          0.7679,
          0.8799
        ]
      },
      {
        "areaPx": 10,
        "box": [
          1314,
          835,
          1318,
          840
        ],
        "uv": [
          0.7859,
          0.8874,
          0.7883,
          0.8927
        ]
      },
      {
        "areaPx": 10,
        "box": [
          438,
          836,
          441,
          840
        ],
        "uv": [
          0.262,
          0.8884,
          0.2638,
          0.8927
        ]
      }
    ],
    "minComponentPx": 786.676
  },
  "threshold": {
    "pixelThreshold": 24.0,
    "maxChangedFraction": 0.002,
    "maxMae": 3.0,
    "minComponentPx": 786.676
  }
}
```

## art/stage-maps/qa/locality-v1/foresta/locality-qa.json

```json
{
  "id": "band y0.72-1",
  "origin": "cli",
  "kind": "box",
  "uv": [
    0.0,
    0.72,
    1.0,
    1.0
  ],
  "status": "fail"
}
```

## art/stage-maps/qa/locality-v1/lungomare/locality-qa.json

```json
{
  "id": "protected band y0.72-1 unchanged",
  "status": "fail",
  "value": {
    "pixels": 439736,
    "changedPx": 2647,
    "changedFraction": 0.006,
    "mae": 4.2683,
    "p99": 21.4444,
    "largestComponentPx": 62,
    "components": [
      {
        "areaPx": 62,
        "box": [
          825,
          866,
          840,
          889
        ],
        "uv": [
          0.4934,
          0.9203,
          0.5024,
          0.9447
        ]
      },
      {
        "areaPx": 37,
        "box": [
          955,
          813,
          975,
          816
        ],
        "uv": [
          0.5712,
          0.864,
          0.5831,
          0.8672
        ]
      },
      {
        "areaPx": 32,
        "box": [
          1017,
          811,
          1032,
          816
        ],
        "uv": [
          0.6083,
          0.8618,
          0.6172,
          0.8672
        ]
      },
      {
        "areaPx": 30,
        "box": [
          974,
          869,
          986,
          880
        ],
        "uv": [
          0.5825,
          0.9235,
          0.5897,
          0.9352
        ]
      },
      {
        "areaPx": 24,
        "box": [
          437,
          836,
          446,
          842
        ],
        "uv": [
          0.2614,
          0.8884,
          0.2667,
          0.8948
        ]
      },
      {
        "areaPx": 21,
        "box": [
          566,
          851,
          574,
          856
        ],
        "uv": [
          0.3385,
          0.9044,
          0.3433,
          0.9097
        ]
      },
      {
        "areaPx": 21,
        "box": [
          833,
          866,
          837,
          875
        ],
        "uv": [
          0.4982,
          0.9203,
          0.5006,
          0.9299
        ]
      },
      {
        "areaPx": 20,
        "box": [
          1038,
          815,
          1047,
          821
        ],
        "uv": [
          0.6208,
          0.8661,
          0.6262,
          0.8725
        ]
      }
    ],
    "minComponentPx": 786.676
  },
  "threshold": {
    "pixelThreshold": 24.0,
    "maxChangedFraction": 0.002,
    "maxMae": 3.0,
    "minComponentPx": 786.676
  }
}
```

## art/stage-maps/qa/locality-v1/lungomare/locality-qa.json

```json
{
  "id": "outside the edit unchanged",
  "status": "fail",
  "value": {
    "pixels": 416328,
    "changedPx": 2608,
    "changedFraction": 0.0063,
    "mae": 4.2288,
    "p99": 21.6667,
    "largestComponentPx": 62,
    "components": [
      {
        "areaPx": 62,
        "box": [
          825,
          866,
          840,
          889
        ],
        "uv": [
          0.4934,
          0.9203,
          0.5024,
          0.9447
        ]
      },
      {
        "areaPx": 37,
        "box": [
          955,
          813,
          975,
          816
        ],
        "uv": [
          0.5712,
          0.864,
          0.5831,
          0.8672
        ]
      },
      {
        "areaPx": 32,
        "box": [
          1017,
          811,
          1032,
          816
        ],
        "uv": [
          0.6083,
          0.8618,
          0.6172,
          0.8672
        ]
      },
      {
        "areaPx": 30,
        "box": [
          974,
          869,
          986,
          880
        ],
        "uv": [
          0.5825,
          0.9235,
          0.5897,
          0.9352
        ]
      },
      {
        "areaPx": 24,
        "box": [
          437,
          836,
          446,
          842
        ],
        "uv": [
          0.2614,
          0.8884,
          0.2667,
          0.8948
        ]
      },
      {
        "areaPx": 21,
        "box": [
          566,
          851,
          574,
          856
        ],
        "uv": [
          0.3385,
          0.9044,
          0.3433,
          0.9097
        ]
      },
      {
        "areaPx": 21,
        "box": [
          833,
          866,
          837,
          875
        ],
        "uv": [
          0.4982,
          0.9203,
          0.5006,
          0.9299
        ]
      },
      {
        "areaPx": 20,
        "box": [
          1038,
          815,
          1047,
          821
        ],
        "uv": [
          0.6208,
          0.8661,
          0.6262,
          0.8725
        ]
      }
    ],
    "minComponentPx": 786.676
  },
  "threshold": {
    "pixelThreshold": 24.0,
    "maxChangedFraction": 0.002,
    "maxMae": 3.0,
    "minComponentPx": 786.676
  }
}
```

## art/stage-maps/qa/locality-v1/lungomare/locality-qa.json

```json
{
  "id": "band y0.72-1",
  "origin": "cli",
  "kind": "box",
  "uv": [
    0.0,
    0.72,
    1.0,
    1.0
  ],
  "status": "fail"
}
```

## art/stage-maps/qa/locality-v2/citta/locality-qa.json

```json
{
  "id": "protected band y0.72-1 unchanged",
  "status": "fail",
  "value": {
    "pixels": 439473,
    "changedPx": 3578,
    "changedFraction": 0.0081,
    "mae": 4.4339,
    "p99": 23.1111,
    "largestComponentPx": 67,
    "components": [
      {
        "areaPx": 67,
        "box": [
          848,
          811,
          877,
          815
        ],
        "uv": [
          0.5075,
          0.8618,
          0.5248,
          0.8661
        ]
      },
      {
        "areaPx": 54,
        "box": [
          843,
          762,
          866,
          769
        ],
        "uv": [
          0.5045,
          0.8098,
          0.5182,
          0.8172
        ]
      },
      {
        "areaPx": 42,
        "box": [
          874,
          763,
          893,
          768
        ],
        "uv": [
          0.523,
          0.8108,
          0.5344,
          0.8162
        ]
      },
      {
        "areaPx": 41,
        "box": [
          624,
          804,
          635,
          812
        ],
        "uv": [
          0.3735,
          0.8544,
          0.3801,
          0.8629
        ]
      },
      {
        "areaPx": 36,
        "box": [
          734,
          846,
          755,
          849
        ],
        "uv": [
          0.4393,
          0.899,
          0.4519,
          0.9022
        ]
      },
      {
        "areaPx": 34,
        "box": [
          0,
          822,
          18,
          826
        ],
        "uv": [
          0.0003,
          0.8735,
          0.0111,
          0.8778
        ]
      },
      {
        "areaPx": 30,
        "box": [
          625,
          850,
          635,
          856
        ],
        "uv": [
          0.3741,
          0.9033,
          0.3801,
          0.9097
        ]
      },
      {
        "areaPx": 27,
        "box": [
          540,
          834,
          556,
          841
        ],
        "uv": [
          0.3233,
          0.8863,
          0.3328,
          0.8937
        ]
      }
    ],
    "minComponentPx": 786.2055
  },
  "threshold": {
    "pixelThreshold": 24.0,
    "maxChangedFraction": 0.002,
    "maxMae": 3.0,
    "minComponentPx": 786.2055
  }
}
```

## art/stage-maps/qa/locality-v2/citta/locality-qa.json

```json
{
  "id": "outside the edit unchanged",
  "status": "fail",
  "value": {
    "pixels": 416079,
    "changedPx": 3566,
    "changedFraction": 0.0086,
    "mae": 4.4533,
    "p99": 23.3333,
    "largestComponentPx": 67,
    "components": [
      {
        "areaPx": 67,
        "box": [
          848,
          811,
          877,
          815
        ],
        "uv": [
          0.5075,
          0.8618,
          0.5248,
          0.8661
        ]
      },
      {
        "areaPx": 54,
        "box": [
          843,
          762,
          866,
          769
        ],
        "uv": [
          0.5045,
          0.8098,
          0.5182,
          0.8172
        ]
      },
      {
        "areaPx": 42,
        "box": [
          874,
          763,
          893,
          768
        ],
        "uv": [
          0.523,
          0.8108,
          0.5344,
          0.8162
        ]
      },
      {
        "areaPx": 41,
        "box": [
          624,
          804,
          635,
          812
        ],
        "uv": [
          0.3735,
          0.8544,
          0.3801,
          0.8629
        ]
      },
      {
        "areaPx": 36,
        "box": [
          734,
          846,
          755,
          849
        ],
        "uv": [
          0.4393,
          0.899,
          0.4519,
          0.9022
        ]
      },
      {
        "areaPx": 34,
        "box": [
          0,
          822,
          18,
          826
        ],
        "uv": [
          0.0003,
          0.8735,
          0.0111,
          0.8778
        ]
      },
      {
        "areaPx": 30,
        "box": [
          625,
          850,
          635,
          856
        ],
        "uv": [
          0.3741,
          0.9033,
          0.3801,
          0.9097
        ]
      },
      {
        "areaPx": 27,
        "box": [
          540,
          834,
          556,
          841
        ],
        "uv": [
          0.3233,
          0.8863,
          0.3328,
          0.8937
        ]
      }
    ],
    "minComponentPx": 786.2055
  },
  "threshold": {
    "pixelThreshold": 24.0,
    "maxChangedFraction": 0.002,
    "maxMae": 3.0,
    "minComponentPx": 786.2055
  }
}
```

## art/stage-maps/qa/locality-v2/citta/locality-qa.json

```json
{
  "id": "band y0.72-1",
  "origin": "cli",
  "kind": "box",
  "uv": [
    0.0,
    0.72,
    1.0,
    1.0
  ],
  "status": "fail"
}
```

## art/stage-maps/qa/locality-v2/foresta/locality-qa.json

```json
{
  "id": "protected band y0.72-1 unchanged",
  "status": "fail",
  "value": {
    "pixels": 439473,
    "changedPx": 8829,
    "changedFraction": 0.0201,
    "mae": 4.5936,
    "p99": 28.6667,
    "largestComponentPx": 390,
    "components": [
      {
        "areaPx": 390,
        "box": [
          1305,
          797,
          1390,
          816
        ],
        "uv": [
          0.7808,
          0.847,
          0.8316,
          0.8672
        ]
      },
      {
        "areaPx": 111,
        "box": [
          1344,
          868,
          1394,
          874
        ],
        "uv": [
          0.8041,
          0.9224,
          0.834,
          0.9288
        ]
      },
      {
        "areaPx": 105,
        "box": [
          958,
          808,
          999,
          815
        ],
        "uv": [
          0.5733,
          0.8587,
          0.5978,
          0.8661
        ]
      },
      {
        "areaPx": 93,
        "box": [
          877,
          809,
          908,
          815
        ],
        "uv": [
          0.5248,
          0.8597,
          0.5434,
          0.8661
        ]
      },
      {
        "areaPx": 83,
        "box": [
          409,
          830,
          441,
          839
        ],
        "uv": [
          0.2449,
          0.882,
          0.2641,
          0.8916
        ]
      },
      {
        "areaPx": 80,
        "box": [
          624,
          850,
          652,
          856
        ],
        "uv": [
          0.3735,
          0.9033,
          0.3903,
          0.9097
        ]
      },
      {
        "areaPx": 69,
        "box": [
          592,
          847,
          621,
          851
        ],
        "uv": [
          0.3544,
          0.9001,
          0.3717,
          0.9044
        ]
      },
      {
        "areaPx": 68,
        "box": [
          322,
          824,
          355,
          828
        ],
        "uv": [
          0.1929,
          0.8757,
          0.2126,
          0.8799
        ]
      }
    ],
    "minComponentPx": 786.2055
  },
  "threshold": {
    "pixelThreshold": 24.0,
    "maxChangedFraction": 0.002,
    "maxMae": 3.0,
    "minComponentPx": 786.2055
  }
}
```

## art/stage-maps/qa/locality-v2/foresta/locality-qa.json

```json
{
  "id": "outside the edit unchanged",
  "status": "fail",
  "value": {
    "pixels": 416079,
    "changedPx": 8730,
    "changedFraction": 0.021,
    "mae": 4.5965,
    "p99": 29.1111,
    "largestComponentPx": 390,
    "components": [
      {
        "areaPx": 390,
        "box": [
          1305,
          797,
          1390,
          816
        ],
        "uv": [
          0.7808,
          0.847,
          0.8316,
          0.8672
        ]
      },
      {
        "areaPx": 111,
        "box": [
          1344,
          868,
          1394,
          874
        ],
        "uv": [
          0.8041,
          0.9224,
          0.834,
          0.9288
        ]
      },
      {
        "areaPx": 105,
        "box": [
          958,
          808,
          999,
          815
        ],
        "uv": [
          0.5733,
          0.8587,
          0.5978,
          0.8661
        ]
      },
      {
        "areaPx": 93,
        "box": [
          877,
          809,
          908,
          815
        ],
        "uv": [
          0.5248,
          0.8597,
          0.5434,
          0.8661
        ]
      },
      {
        "areaPx": 83,
        "box": [
          409,
          830,
          441,
          839
        ],
        "uv": [
          0.2449,
          0.882,
          0.2641,
          0.8916
        ]
      },
      {
        "areaPx": 80,
        "box": [
          624,
          850,
          652,
          856
        ],
        "uv": [
          0.3735,
          0.9033,
          0.3903,
          0.9097
        ]
      },
      {
        "areaPx": 69,
        "box": [
          592,
          847,
          621,
          851
        ],
        "uv": [
          0.3544,
          0.9001,
          0.3717,
          0.9044
        ]
      },
      {
        "areaPx": 68,
        "box": [
          322,
          824,
          355,
          828
        ],
        "uv": [
          0.1929,
          0.8757,
          0.2126,
          0.8799
        ]
      }
    ],
    "minComponentPx": 786.2055
  },
  "threshold": {
    "pixelThreshold": 24.0,
    "maxChangedFraction": 0.002,
    "maxMae": 3.0,
    "minComponentPx": 786.2055
  }
}
```

## art/stage-maps/qa/locality-v2/foresta/locality-qa.json

```json
{
  "id": "band y0.72-1",
  "origin": "cli",
  "kind": "box",
  "uv": [
    0.0,
    0.72,
    1.0,
    1.0
  ],
  "status": "fail"
}
```

## art/stage-maps/qa/locality-v2/lungomare/locality-qa.json

```json
{
  "id": "protected band y0.72-1 unchanged",
  "status": "fail",
  "value": {
    "pixels": 439473,
    "changedPx": 2043,
    "changedFraction": 0.0046,
    "mae": 3.8258,
    "p99": 20.3333,
    "largestComponentPx": 24,
    "components": [
      {
        "areaPx": 24,
        "box": [
          988,
          880,
          993,
          889
        ],
        "uv": [
          0.5912,
          0.9352,
          0.5942,
          0.9447
        ]
      },
      {
        "areaPx": 20,
        "box": [
          1024,
          753,
          1031,
          759
        ],
        "uv": [
          0.6127,
          0.8002,
          0.6169,
          0.8066
        ]
      },
      {
        "areaPx": 18,
        "box": [
          1263,
          888,
          1272,
          893
        ],
        "uv": [
          0.7557,
          0.9437,
          0.7611,
          0.949
        ]
      },
      {
        "areaPx": 17,
        "box": [
          1488,
          939,
          1497,
          941
        ],
        "uv": [
          0.8903,
          0.9979,
          0.8956,
          1.0
        ]
      },
      {
        "areaPx": 16,
        "box": [
          1027,
          803,
          1032,
          809
        ],
        "uv": [
          0.6145,
          0.8533,
          0.6175,
          0.8597
        ]
      },
      {
        "areaPx": 16,
        "box": [
          1036,
          926,
          1042,
          930
        ],
        "uv": [
          0.6199,
          0.9841,
          0.6235,
          0.9883
        ]
      },
      {
        "areaPx": 15,
        "box": [
          1029,
          920,
          1034,
          926
        ],
        "uv": [
          0.6157,
          0.9777,
          0.6187,
          0.9841
        ]
      },
      {
        "areaPx": 14,
        "box": [
          1501,
          768,
          1507,
          774
        ],
        "uv": [
          0.898,
          0.8162,
          0.9016,
          0.8225
        ]
      }
    ],
    "minComponentPx": 786.2055
  },
  "threshold": {
    "pixelThreshold": 24.0,
    "maxChangedFraction": 0.002,
    "maxMae": 3.0,
    "minComponentPx": 786.2055
  }
}
```

## art/stage-maps/qa/locality-v2/lungomare/locality-qa.json

```json
{
  "id": "outside the edit unchanged",
  "status": "fail",
  "value": {
    "pixels": 416079,
    "changedPx": 1998,
    "changedFraction": 0.0048,
    "mae": 3.7865,
    "p99": 20.5556,
    "largestComponentPx": 24,
    "components": [
      {
        "areaPx": 24,
        "box": [
          988,
          880,
          993,
          889
        ],
        "uv": [
          0.5912,
          0.9352,
          0.5942,
          0.9447
        ]
      },
      {
        "areaPx": 20,
        "box": [
          1024,
          753,
          1031,
          759
        ],
        "uv": [
          0.6127,
          0.8002,
          0.6169,
          0.8066
        ]
      },
      {
        "areaPx": 18,
        "box": [
          1263,
          888,
          1272,
          893
        ],
        "uv": [
          0.7557,
          0.9437,
          0.7611,
          0.949
        ]
      },
      {
        "areaPx": 17,
        "box": [
          1488,
          939,
          1497,
          941
        ],
        "uv": [
          0.8903,
          0.9979,
          0.8956,
          1.0
        ]
      },
      {
        "areaPx": 16,
        "box": [
          1027,
          803,
          1032,
          809
        ],
        "uv": [
          0.6145,
          0.8533,
          0.6175,
          0.8597
        ]
      },
      {
        "areaPx": 16,
        "box": [
          1036,
          926,
          1042,
          930
        ],
        "uv": [
          0.6199,
          0.9841,
          0.6235,
          0.9883
        ]
      },
      {
        "areaPx": 15,
        "box": [
          1029,
          920,
          1034,
          926
        ],
        "uv": [
          0.6157,
          0.9777,
          0.6187,
          0.9841
        ]
      },
      {
        "areaPx": 14,
        "box": [
          1501,
          768,
          1507,
          774
        ],
        "uv": [
          0.898,
          0.8162,
          0.9016,
          0.8225
        ]
      }
    ],
    "minComponentPx": 786.2055
  },
  "threshold": {
    "pixelThreshold": 24.0,
    "maxChangedFraction": 0.002,
    "maxMae": 3.0,
    "minComponentPx": 786.2055
  }
}
```

## art/stage-maps/qa/locality-v2/lungomare/locality-qa.json

```json
{
  "id": "band y0.72-1",
  "origin": "cli",
  "kind": "box",
  "uv": [
    0.0,
    0.72,
    1.0,
    1.0
  ],
  "status": "fail"
}
```
