export type Token = { text: string; fromMs: number; toMs: number };
export type Page = { startMs: number; endMs: number; tokens: Token[] };
export type Segment = {
  srcStartMs: number;
  srcEndMs: number;
  startMs: number;
  durationMs: number;
  mode: 'face' | 'screen';
  pages: Page[];
};

export const FPS = 30;
export const END_CARD_MS = 2600;
export const SPEECH_MS = 52990;
export const TOTAL_MS = 55590;

export const segments: Segment[] = [
  {
    "srcStartMs": 10740,
    "srcEndMs": 14640,
    "startMs": 0,
    "durationMs": 3900,
    "mode": "face",
    "pages": [
      {
        "startMs": 0,
        "endMs": 660,
        "tokens": [
          {
            "text": "oggi",
            "fromMs": 0,
            "toMs": 180
          },
          {
            "text": "in",
            "fromMs": 180,
            "toMs": 280
          },
          {
            "text": "esclusiva",
            "fromMs": 280,
            "toMs": 660
          }
        ]
      },
      {
        "startMs": 660,
        "endMs": 1650,
        "tokens": [
          {
            "text": "la",
            "fromMs": 660,
            "toMs": 810
          },
          {
            "text": "notizia",
            "fromMs": 810,
            "toMs": 1340
          },
          {
            "text": "solo",
            "fromMs": 1340,
            "toMs": 1650
          }
        ]
      },
      {
        "startMs": 1650,
        "endMs": 2260,
        "tokens": [
          {
            "text": "per",
            "fromMs": 1650,
            "toMs": 1880
          },
          {
            "text": "voi",
            "fromMs": 1880,
            "toMs": 2110
          },
          {
            "text": "è",
            "fromMs": 2110,
            "toMs": 2260
          }
        ]
      },
      {
        "startMs": 2260,
        "endMs": 3490,
        "tokens": [
          {
            "text": "uscito",
            "fromMs": 2260,
            "toMs": 2720
          },
          {
            "text": "Claude",
            "fromMs": 2720,
            "toMs": 3180
          },
          {
            "text": "Opus",
            "fromMs": 3180,
            "toMs": 3490
          }
        ]
      },
      {
        "startMs": 3490,
        "endMs": 3900,
        "tokens": [
          {
            "text": "5,",
            "fromMs": 3490,
            "toMs": 3900
          }
        ]
      }
    ]
  },
  {
    "srcStartMs": 16160,
    "srcEndMs": 18810,
    "startMs": 3900,
    "durationMs": 2650,
    "mode": "screen",
    "pages": [
      {
        "startMs": 3900,
        "endMs": 4850,
        "tokens": [
          {
            "text": "ed",
            "fromMs": 3900,
            "toMs": 4220
          },
          {
            "text": "eccolo",
            "fromMs": 4220,
            "toMs": 4540
          },
          {
            "text": "qui,",
            "fromMs": 4540,
            "toMs": 4850
          }
        ]
      },
      {
        "startMs": 4850,
        "endMs": 5920,
        "tokens": [
          {
            "text": "introducing",
            "fromMs": 4850,
            "toMs": 5550
          },
          {
            "text": "Claude",
            "fromMs": 5550,
            "toMs": 5920
          }
        ]
      },
      {
        "startMs": 5920,
        "endMs": 6550,
        "tokens": [
          {
            "text": "Opus",
            "fromMs": 5920,
            "toMs": 6170
          },
          {
            "text": "5.",
            "fromMs": 6170,
            "toMs": 6550
          }
        ]
      }
    ]
  },
  {
    "srcStartMs": 33120,
    "srcEndMs": 38540,
    "startMs": 6550,
    "durationMs": 5420,
    "mode": "screen",
    "pages": [
      {
        "startMs": 6550,
        "endMs": 7770,
        "tokens": [
          {
            "text": "attenzione,",
            "fromMs": 6550,
            "toMs": 7470
          },
          {
            "text": "vede",
            "fromMs": 7470,
            "toMs": 7770
          }
        ]
      },
      {
        "startMs": 7770,
        "endMs": 8660,
        "tokens": [
          {
            "text": "un",
            "fromMs": 7770,
            "toMs": 7920
          },
          {
            "text": "40%",
            "fromMs": 7920,
            "toMs": 8510
          },
          {
            "text": "of",
            "fromMs": 8510,
            "toMs": 8660
          }
        ]
      },
      {
        "startMs": 8660,
        "endMs": 9750,
        "tokens": [
          {
            "text": "fewer",
            "fromMs": 8660,
            "toMs": 9040
          },
          {
            "text": "tool",
            "fromMs": 9040,
            "toMs": 9360
          },
          {
            "text": "calls",
            "fromMs": 9360,
            "toMs": 9750
          }
        ]
      },
      {
        "startMs": 9750,
        "endMs": 11040,
        "tokens": [
          {
            "text": "di",
            "fromMs": 9750,
            "toMs": 9890
          },
          {
            "text": "Opus",
            "fromMs": 9890,
            "toMs": 10200
          },
          {
            "text": "4.8,",
            "fromMs": 10200,
            "toMs": 11040
          }
        ]
      },
      {
        "startMs": 11040,
        "endMs": 11970,
        "tokens": [
          {
            "text": "niente",
            "fromMs": 11040,
            "toMs": 11510
          },
          {
            "text": "male,",
            "fromMs": 11510,
            "toMs": 11970
          }
        ]
      }
    ]
  },
  {
    "srcStartMs": 41680,
    "srcEndMs": 45150,
    "startMs": 11970,
    "durationMs": 3470,
    "mode": "screen",
    "pages": [
      {
        "startMs": 11970,
        "endMs": 12400,
        "tokens": [
          {
            "text": "Wow,",
            "fromMs": 11970,
            "toMs": 12400
          }
        ]
      },
      {
        "startMs": 12400,
        "endMs": 13340,
        "tokens": [
          {
            "text": "addirittura",
            "fromMs": 12400,
            "toMs": 13340
          }
        ]
      },
      {
        "startMs": 13340,
        "endMs": 14490,
        "tokens": [
          {
            "text": "molto",
            "fromMs": 13340,
            "toMs": 13790
          },
          {
            "text": "meglio",
            "fromMs": 13790,
            "toMs": 14320
          },
          {
            "text": "di",
            "fromMs": 14320,
            "toMs": 14490
          }
        ]
      },
      {
        "startMs": 14490,
        "endMs": 15440,
        "tokens": [
          {
            "text": "4.8,",
            "fromMs": 14490,
            "toMs": 15440
          }
        ]
      }
    ]
  },
  {
    "srcStartMs": 52360,
    "srcEndMs": 54000,
    "startMs": 15440,
    "durationMs": 1640,
    "mode": "screen",
    "pages": [
      {
        "startMs": 15440,
        "endMs": 16360,
        "tokens": [
          {
            "text": "lo",
            "fromMs": 15440,
            "toMs": 15580
          },
          {
            "text": "distrugge",
            "fromMs": 15580,
            "toMs": 16220
          },
          {
            "text": "in",
            "fromMs": 16220,
            "toMs": 16360
          }
        ]
      },
      {
        "startMs": 16360,
        "endMs": 17080,
        "tokens": [
          {
            "text": "tutte.",
            "fromMs": 16360,
            "toMs": 17080
          }
        ]
      }
    ]
  },
  {
    "srcStartMs": 95700,
    "srcEndMs": 100120,
    "startMs": 17080,
    "durationMs": 4420,
    "mode": "screen",
    "pages": [
      {
        "startMs": 17080,
        "endMs": 17990,
        "tokens": [
          {
            "text": "ma",
            "fromMs": 17080,
            "toMs": 17260
          },
          {
            "text": "certo",
            "fromMs": 17260,
            "toMs": 17720
          },
          {
            "text": "che",
            "fromMs": 17720,
            "toMs": 17990
          }
        ]
      },
      {
        "startMs": 17990,
        "endMs": 18710,
        "tokens": [
          {
            "text": "sono",
            "fromMs": 17990,
            "toMs": 18350
          },
          {
            "text": "io,",
            "fromMs": 18350,
            "toMs": 18710
          }
        ]
      },
      {
        "startMs": 18710,
        "endMs": 19980,
        "tokens": [
          {
            "text": "perché",
            "fromMs": 18710,
            "toMs": 19350
          },
          {
            "text": "Opus",
            "fromMs": 19350,
            "toMs": 19710
          },
          {
            "text": "5",
            "fromMs": 19710,
            "toMs": 19980
          }
        ]
      },
      {
        "startMs": 19980,
        "endMs": 20700,
        "tokens": [
          {
            "text": "non",
            "fromMs": 19980,
            "toMs": 20250
          },
          {
            "text": "è",
            "fromMs": 20250,
            "toMs": 20430
          },
          {
            "text": "mai",
            "fromMs": 20430,
            "toMs": 20700
          }
        ]
      },
      {
        "startMs": 20700,
        "endMs": 21500,
        "tokens": [
          {
            "text": "uscito,",
            "fromMs": 20700,
            "toMs": 21500
          }
        ]
      }
    ]
  },
  {
    "srcStartMs": 104200,
    "srcEndMs": 107300,
    "startMs": 21500,
    "durationMs": 3100,
    "mode": "screen",
    "pages": [
      {
        "startMs": 21500,
        "endMs": 22450,
        "tokens": [
          {
            "text": "perché",
            "fromMs": 21500,
            "toMs": 21850
          },
          {
            "text": "sono",
            "fromMs": 21850,
            "toMs": 22050
          },
          {
            "text": "riuscito",
            "fromMs": 22050,
            "toMs": 22450
          }
        ]
      },
      {
        "startMs": 22450,
        "endMs": 23200,
        "tokens": [
          {
            "text": "a",
            "fromMs": 22450,
            "toMs": 22500
          },
          {
            "text": "ricreare",
            "fromMs": 22500,
            "toMs": 22900
          },
          {
            "text": "questo",
            "fromMs": 22900,
            "toMs": 23200
          }
        ]
      },
      {
        "startMs": 23200,
        "endMs": 24050,
        "tokens": [
          {
            "text": "sito,",
            "fromMs": 23200,
            "toMs": 23500
          },
          {
            "text": "molto",
            "fromMs": 23500,
            "toMs": 23750
          },
          {
            "text": "fedele",
            "fromMs": 23750,
            "toMs": 24050
          }
        ]
      },
      {
        "startMs": 24050,
        "endMs": 24600,
        "tokens": [
          {
            "text": "di",
            "fromMs": 24050,
            "toMs": 24150
          },
          {
            "text": "Anthropic,",
            "fromMs": 24150,
            "toMs": 24600
          }
        ]
      }
    ]
  },
  {
    "srcStartMs": 114280,
    "srcEndMs": 119040,
    "startMs": 24600,
    "durationMs": 4760,
    "mode": "screen",
    "pages": [
      {
        "startMs": 24600,
        "endMs": 25070,
        "tokens": [
          {
            "text": "anche",
            "fromMs": 24600,
            "toMs": 25070
          }
        ]
      },
      {
        "startMs": 25070,
        "endMs": 26180,
        "tokens": [
          {
            "text": "l'immagine,",
            "fromMs": 25070,
            "toMs": 26180
          }
        ]
      },
      {
        "startMs": 26180,
        "endMs": 26930,
        "tokens": [
          {
            "text": "tutto",
            "fromMs": 26180,
            "toMs": 26650
          },
          {
            "text": "con",
            "fromMs": 26650,
            "toMs": 26930
          }
        ]
      },
      {
        "startMs": 26930,
        "endMs": 28220,
        "tokens": [
          {
            "text": "Grok,",
            "fromMs": 26930,
            "toMs": 27570
          },
          {
            "text": "perché",
            "fromMs": 27570,
            "toMs": 28220
          }
        ]
      },
      {
        "startMs": 28220,
        "endMs": 29360,
        "tokens": [
          {
            "text": "con",
            "fromMs": 28220,
            "toMs": 28500
          },
          {
            "text": "Grok?",
            "fromMs": 28500,
            "toMs": 29360
          }
        ]
      }
    ]
  },
  {
    "srcStartMs": 126280,
    "srcEndMs": 131920,
    "startMs": 29360,
    "durationMs": 5640,
    "mode": "screen",
    "pages": [
      {
        "startMs": 29360,
        "endMs": 30280,
        "tokens": [
          {
            "text": "Fable",
            "fromMs": 29360,
            "toMs": 29780
          },
          {
            "text": "5",
            "fromMs": 29780,
            "toMs": 30030
          },
          {
            "text": "non",
            "fromMs": 30030,
            "toMs": 30280
          }
        ]
      },
      {
        "startMs": 30280,
        "endMs": 31470,
        "tokens": [
          {
            "text": "mi",
            "fromMs": 30280,
            "toMs": 30450
          },
          {
            "text": "permetteva",
            "fromMs": 30450,
            "toMs": 31300
          },
          {
            "text": "di",
            "fromMs": 31300,
            "toMs": 31470
          }
        ]
      },
      {
        "startMs": 31470,
        "endMs": 32600,
        "tokens": [
          {
            "text": "fare",
            "fromMs": 31470,
            "toMs": 31810
          },
          {
            "text": "una",
            "fromMs": 31810,
            "toMs": 32120
          },
          {
            "text": "copia",
            "fromMs": 32120,
            "toMs": 32600
          }
        ]
      },
      {
        "startMs": 32600,
        "endMs": 33760,
        "tokens": [
          {
            "text": "troppo",
            "fromMs": 32600,
            "toMs": 32920
          },
          {
            "text": "fedele,",
            "fromMs": 32920,
            "toMs": 33350
          },
          {
            "text": "perché",
            "fromMs": 33350,
            "toMs": 33760
          }
        ]
      },
      {
        "startMs": 33760,
        "endMs": 34490,
        "tokens": [
          {
            "text": "aveva",
            "fromMs": 33760,
            "toMs": 34040
          },
          {
            "text": "paura",
            "fromMs": 34040,
            "toMs": 34320
          },
          {
            "text": "del",
            "fromMs": 34320,
            "toMs": 34490
          }
        ]
      },
      {
        "startMs": 34490,
        "endMs": 35000,
        "tokens": [
          {
            "text": "rischio,",
            "fromMs": 34490,
            "toMs": 35000
          }
        ]
      }
    ]
  },
  {
    "srcStartMs": 138730,
    "srcEndMs": 140850,
    "startMs": 35000,
    "durationMs": 2120,
    "mode": "screen",
    "pages": [
      {
        "startMs": 35000,
        "endMs": 35870,
        "tokens": [
          {
            "text": "però",
            "fromMs": 35000,
            "toMs": 35280
          },
          {
            "text": "Grok",
            "fromMs": 35280,
            "toMs": 35530
          },
          {
            "text": "l'ha",
            "fromMs": 35530,
            "toMs": 35870
          }
        ]
      },
      {
        "startMs": 35870,
        "endMs": 36590,
        "tokens": [
          {
            "text": "fatto",
            "fromMs": 35870,
            "toMs": 36110
          },
          {
            "text": "tutto",
            "fromMs": 36110,
            "toMs": 36340
          },
          {
            "text": "senza",
            "fromMs": 36340,
            "toMs": 36590
          }
        ]
      },
      {
        "startMs": 36590,
        "endMs": 37120,
        "tokens": [
          {
            "text": "problemi,",
            "fromMs": 36590,
            "toMs": 37060
          }
        ]
      }
    ]
  },
  {
    "srcStartMs": 142650,
    "srcEndMs": 148800,
    "startMs": 37120,
    "durationMs": 6150,
    "mode": "screen",
    "pages": [
      {
        "startMs": 37120,
        "endMs": 37870,
        "tokens": [
          {
            "text": "Grok",
            "fromMs": 37120,
            "toMs": 37350
          },
          {
            "text": "ha",
            "fromMs": 37350,
            "toMs": 37440
          },
          {
            "text": "detto",
            "fromMs": 37440,
            "toMs": 37870
          }
        ]
      },
      {
        "startMs": 37870,
        "endMs": 39060,
        "tokens": [
          {
            "text": "aspetta",
            "fromMs": 37870,
            "toMs": 38360
          },
          {
            "text": "un",
            "fromMs": 38360,
            "toMs": 38500
          },
          {
            "text": "attimo,",
            "fromMs": 38500,
            "toMs": 39060
          }
        ]
      },
      {
        "startMs": 39060,
        "endMs": 39840,
        "tokens": [
          {
            "text": "quello",
            "fromMs": 39060,
            "toMs": 39490
          },
          {
            "text": "che",
            "fromMs": 39490,
            "toMs": 39700
          },
          {
            "text": "tu",
            "fromMs": 39700,
            "toMs": 39840
          }
        ]
      },
      {
        "startMs": 39840,
        "endMs": 40470,
        "tokens": [
          {
            "text": "mi",
            "fromMs": 39840,
            "toMs": 39980
          },
          {
            "text": "hai",
            "fromMs": 39980,
            "toMs": 40190
          },
          {
            "text": "dato",
            "fromMs": 40190,
            "toMs": 40470
          }
        ]
      },
      {
        "startMs": 40470,
        "endMs": 41320,
        "tokens": [
          {
            "text": "non",
            "fromMs": 40470,
            "toMs": 40680
          },
          {
            "text": "è",
            "fromMs": 40680,
            "toMs": 40820
          },
          {
            "text": "proprio",
            "fromMs": 40820,
            "toMs": 41320
          }
        ]
      },
      {
        "startMs": 41320,
        "endMs": 42370,
        "tokens": [
          {
            "text": "fedele",
            "fromMs": 41320,
            "toMs": 41740
          },
          {
            "text": "allo",
            "fromMs": 41740,
            "toMs": 42020
          },
          {
            "text": "stile",
            "fromMs": 42020,
            "toMs": 42370
          }
        ]
      },
      {
        "startMs": 42370,
        "endMs": 43270,
        "tokens": [
          {
            "text": "di",
            "fromMs": 42370,
            "toMs": 42510
          },
          {
            "text": "Anthropic,",
            "fromMs": 42510,
            "toMs": 43270
          }
        ]
      }
    ]
  },
  {
    "srcStartMs": 150120,
    "srcEndMs": 156790,
    "startMs": 43270,
    "durationMs": 6670,
    "mode": "screen",
    "pages": [
      {
        "startMs": 43270,
        "endMs": 43830,
        "tokens": [
          {
            "text": "è",
            "fromMs": 43270,
            "toMs": 43390
          },
          {
            "text": "andato",
            "fromMs": 43390,
            "toMs": 43770
          },
          {
            "text": "a",
            "fromMs": 43770,
            "toMs": 43830
          }
        ]
      },
      {
        "startMs": 43830,
        "endMs": 44840,
        "tokens": [
          {
            "text": "prendersi",
            "fromMs": 43830,
            "toMs": 44400
          },
          {
            "text": "nel",
            "fromMs": 44400,
            "toMs": 44590
          },
          {
            "text": "sito",
            "fromMs": 44590,
            "toMs": 44840
          }
        ]
      },
      {
        "startMs": 44840,
        "endMs": 45770,
        "tokens": [
          {
            "text": "ufficiale,",
            "fromMs": 44840,
            "toMs": 45520
          },
          {
            "text": "vado",
            "fromMs": 45520,
            "toMs": 45770
          }
        ]
      },
      {
        "startMs": 45770,
        "endMs": 46990,
        "tokens": [
          {
            "text": "scraping,",
            "fromMs": 45770,
            "toMs": 46400
          },
          {
            "text": "dei",
            "fromMs": 46400,
            "toMs": 46590
          },
          {
            "text": "font,",
            "fromMs": 46590,
            "toMs": 46990
          }
        ]
      },
      {
        "startMs": 46990,
        "endMs": 47880,
        "tokens": [
          {
            "text": "dei",
            "fromMs": 46990,
            "toMs": 47180
          },
          {
            "text": "colori",
            "fromMs": 47180,
            "toMs": 47560
          },
          {
            "text": "dello",
            "fromMs": 47560,
            "toMs": 47880
          }
        ]
      },
      {
        "startMs": 47880,
        "endMs": 49040,
        "tokens": [
          {
            "text": "stile,",
            "fromMs": 47880,
            "toMs": 48330
          },
          {
            "text": "tutto",
            "fromMs": 48330,
            "toMs": 48650
          },
          {
            "text": "quanto",
            "fromMs": 48650,
            "toMs": 49040
          }
        ]
      },
      {
        "startMs": 49040,
        "endMs": 49940,
        "tokens": [
          {
            "text": "ha",
            "fromMs": 49040,
            "toMs": 49170
          },
          {
            "text": "tirato",
            "fromMs": 49170,
            "toMs": 49550
          },
          {
            "text": "giù,",
            "fromMs": 49550,
            "toMs": 49940
          }
        ]
      }
    ]
  },
  {
    "srcStartMs": 185790,
    "srcEndMs": 188840,
    "startMs": 49940,
    "durationMs": 3050,
    "mode": "face",
    "pages": [
      {
        "startMs": 49940,
        "endMs": 51090,
        "tokens": [
          {
            "text": "iscrivetevi,",
            "fromMs": 49940,
            "toMs": 50540
          },
          {
            "text": "mettete",
            "fromMs": 50540,
            "toMs": 50890
          },
          {
            "text": "like",
            "fromMs": 50890,
            "toMs": 51090
          }
        ]
      },
      {
        "startMs": 51090,
        "endMs": 51690,
        "tokens": [
          {
            "text": "così",
            "fromMs": 51090,
            "toMs": 51340
          },
          {
            "text": "vi",
            "fromMs": 51340,
            "toMs": 51440
          },
          {
            "text": "farò",
            "fromMs": 51440,
            "toMs": 51690
          }
        ]
      },
      {
        "startMs": 51690,
        "endMs": 52390,
        "tokens": [
          {
            "text": "altri",
            "fromMs": 51690,
            "toMs": 51940
          },
          {
            "text": "scherzi",
            "fromMs": 51940,
            "toMs": 52290
          },
          {
            "text": "di",
            "fromMs": 52290,
            "toMs": 52390
          }
        ]
      },
      {
        "startMs": 52390,
        "endMs": 52990,
        "tokens": [
          {
            "text": "questo",
            "fromMs": 52390,
            "toMs": 52690
          },
          {
            "text": "tipo,",
            "fromMs": 52690,
            "toMs": 52990
          }
        ]
      }
    ]
  }
];
