// Généré par outils/embarquer.py depuis donnees/ : ne pas modifier à la main.
// Données sous CC BY 4.0 (donnees/LICENSE) ; empreintes : celles des fichiers de donnees/.
export const manifest = {
  "format": 1,
  "exports": [
    {
      "country": "CM",
      "version": "CM 2026.11.0",
      "sha256": "d6bf7b9b2582e1e136595980619d6ed645f3730c1385694ffe4f8b06fa17f514",
      "published_at": "2026-11-24T00:00:00Z",
      "origin": "seed",
      "file": "CM.json"
    }
  ]
};
export const documents = [{
  "format": 1,
  "country": "CM",
  "version": "CM 2026.11.0",
  "origin": "seed",
  "published_at": "2026-11-24T00:00:00Z",
  "license": "CC-BY-4.0",
  "rules": {
    "calling_code": "237",
    "national_lengths": [
      9
    ],
    "trunk_prefix": null,
    "international_prefixes": [
      "00"
    ],
    "display_groups": {
      "9": [
        1,
        2,
        2,
        2,
        2
      ]
    },
    "legacy": [
      {
        "length": 8,
        "until": "2014-11",
        "prepend": [
          {
            "starts_with": [
              "2",
              "3"
            ],
            "add": "2"
          },
          {
            "starts_with": [],
            "add": "6"
          }
        ]
      }
    ],
    "short_codes": [
      "1XX",
      "1YZ",
      "8XX",
      "8XXX"
    ]
  },
  "operators": {
    "camtel": {
      "name": "Camtel",
      "state": "active",
      "absorbed_by": null,
      "momo_rail": null
    },
    "mtn": {
      "name": "MTN Cameroon",
      "state": "active",
      "absorbed_by": null,
      "momo_rail": "MTN_MOMO_CMR"
    },
    "nexttel": {
      "name": "Nexttel",
      "state": "active",
      "absorbed_by": null,
      "momo_rail": null
    },
    "orange": {
      "name": "Orange Cameroun",
      "state": "active",
      "absorbed_by": null,
      "momo_rail": "ORANGE_CMR"
    }
  },
  "ranges": {
    "22": {
      "type": "fixed_line",
      "operator": "camtel",
      "confidence": "regulator_only",
      "sources": [
        "regulator"
      ],
      "note": {
        "fr": "Blocs ouverts hors 222 : 2200 à 2208, 2215, 2216, 2230, 2231, 2265 à 2269, 227X, 228X, 2298",
        "en": "Blocks open besides 222: 2200 to 2208, 2215, 2216, 2230, 2231, 2265 to 2269, 227X, 228X, 2298"
      }
    },
    "222": {
      "type": "fixed_line",
      "operator": "camtel",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ],
      "note": {
        "fr": "Le PNN ouvre 2 2XXX XXXX par blocs ; libphonenumber ne valide que 222 et 233",
        "en": "The numbering plan opens 2 2XXX XXXX in blocks; libphonenumber only validates 222 and 233"
      }
    },
    "23": {
      "type": "fixed_line",
      "operator": "camtel",
      "confidence": "regulator_only",
      "sources": [
        "regulator"
      ],
      "note": {
        "fr": "Blocs ouverts hors 233 (extraction du PDF incomplète sur ce tableau, à relire sur l'original)",
        "en": "Blocks open besides 233 (incomplete PDF extraction for this table, to be checked against the original)"
      }
    },
    "233": {
      "type": "fixed_line",
      "operator": "camtel",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "242": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "libphonenumber : ancien service mobile de Camtel, classé mobile ; le PNN ne les liste pas",
        "en": "libphonenumber: former Camtel mobile service, classed as mobile; the numbering plan does not list them"
      }
    },
    "243": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "libphonenumber : ancien service mobile de Camtel, classé mobile ; le PNN ne les liste pas",
        "en": "libphonenumber: former Camtel mobile service, classed as mobile; the numbering plan does not list them"
      }
    },
    "26": {
      "type": "fixed_line",
      "operator": null,
      "confidence": "unassigned",
      "sources": [
        "regulator"
      ],
      "note": {
        "fr": "Réservé à la téléphonie rurale (zone B, fournisseur P)",
        "en": "Reserved for rural telephony (zone B, provider P)"
      }
    },
    "60": {
      "type": "mobile",
      "operator": null,
      "confidence": "unassigned",
      "sources": [
        "regulator"
      ],
      "note": {
        "fr": "Réservé pour exigences ultérieures",
        "en": "Reserved for future requirements"
      }
    },
    "61": {
      "type": "mobile",
      "operator": null,
      "confidence": "unassigned",
      "sources": [
        "regulator"
      ],
      "note": {
        "fr": "Disponible",
        "en": "Available"
      }
    },
    "620": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "621": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6220": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6221": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6222": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6223": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6224": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6225": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6226": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "libphonenumber donne tout 62 à Camtel ; le PNN s'arrête à 6225",
        "en": "libphonenumber gives all of 62 to Camtel; the national numbering plan stops at 6225"
      }
    },
    "6227": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "libphonenumber donne tout 62 à Camtel ; le PNN s'arrête à 6225",
        "en": "libphonenumber gives all of 62 to Camtel; the national numbering plan stops at 6225"
      }
    },
    "6228": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "libphonenumber donne tout 62 à Camtel ; le PNN s'arrête à 6225",
        "en": "libphonenumber gives all of 62 to Camtel; the national numbering plan stops at 6225"
      }
    },
    "6229": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "libphonenumber donne tout 62 à Camtel ; le PNN s'arrête à 6225",
        "en": "libphonenumber gives all of 62 to Camtel; the national numbering plan stops at 6225"
      }
    },
    "623": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Idem : libphonenumber seul",
        "en": "Same: libphonenumber only"
      }
    },
    "624": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Idem : libphonenumber seul",
        "en": "Same: libphonenumber only"
      }
    },
    "625": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Idem : libphonenumber seul",
        "en": "Same: libphonenumber only"
      }
    },
    "626": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Idem : libphonenumber seul",
        "en": "Same: libphonenumber only"
      }
    },
    "627": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Idem : libphonenumber seul",
        "en": "Same: libphonenumber only"
      }
    },
    "628": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Idem : libphonenumber seul",
        "en": "Same: libphonenumber only"
      }
    },
    "629": {
      "type": "mobile",
      "operator": "camtel",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Idem : libphonenumber seul",
        "en": "Same: libphonenumber only"
      }
    },
    "63": {
      "type": "mobile",
      "operator": null,
      "confidence": "unassigned",
      "sources": [
        "regulator"
      ],
      "note": {
        "fr": "Disponible",
        "en": "Available"
      }
    },
    "640": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "observed",
      "sources": [
        "field",
        "public_database"
      ],
      "note": {
        "fr": "PNN : 64x disponible. Exploité par Orange (observé sur le terrain), et libphonenumber le valide",
        "en": "Numbering plan: 64x available. In use by Orange (observed in the field), and libphonenumber validates it"
      }
    },
    "641": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "observed",
      "sources": [
        "field",
        "public_database"
      ],
      "note": {
        "fr": "PNN : 64x disponible. Exploité par Orange (observé sur le terrain), et libphonenumber le valide",
        "en": "Numbering plan: 64x available. In use by Orange (observed in the field), and libphonenumber validates it"
      }
    },
    "642": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "libphonenumber le valide comme mobile Orange ; ni le PNN ni le terrain ne le confirment",
        "en": "libphonenumber validates it as Orange mobile; neither the numbering plan nor field observation confirms it"
      }
    },
    "643": {
      "type": "mobile",
      "operator": null,
      "confidence": "unassigned",
      "sources": [
        "regulator"
      ],
      "note": {
        "fr": "libphonenumber attribue 64 à Orange mais ne valide que 640 à 642",
        "en": "libphonenumber assigns 64 to Orange but only validates 640 to 642"
      }
    },
    "644": {
      "type": "mobile",
      "operator": null,
      "confidence": "unassigned",
      "sources": [
        "regulator"
      ],
      "note": {
        "fr": "libphonenumber attribue 64 à Orange mais ne valide que 640 à 642",
        "en": "libphonenumber assigns 64 to Orange but only validates 640 to 642"
      }
    },
    "645": {
      "type": "mobile",
      "operator": null,
      "confidence": "unassigned",
      "sources": [
        "regulator"
      ],
      "note": {
        "fr": "libphonenumber attribue 64 à Orange mais ne valide que 640 à 642",
        "en": "libphonenumber assigns 64 to Orange but only validates 640 to 642"
      }
    },
    "646": {
      "type": "mobile",
      "operator": null,
      "confidence": "unassigned",
      "sources": [
        "regulator"
      ],
      "note": {
        "fr": "libphonenumber attribue 64 à Orange mais ne valide que 640 à 642",
        "en": "libphonenumber assigns 64 to Orange but only validates 640 to 642"
      }
    },
    "647": {
      "type": "mobile",
      "operator": null,
      "confidence": "unassigned",
      "sources": [
        "regulator"
      ],
      "note": {
        "fr": "libphonenumber attribue 64 à Orange mais ne valide que 640 à 642",
        "en": "libphonenumber assigns 64 to Orange but only validates 640 to 642"
      }
    },
    "648": {
      "type": "mobile",
      "operator": null,
      "confidence": "unassigned",
      "sources": [
        "regulator"
      ],
      "note": {
        "fr": "libphonenumber attribue 64 à Orange mais ne valide que 640 à 642",
        "en": "libphonenumber assigns 64 to Orange but only validates 640 to 642"
      }
    },
    "649": {
      "type": "mobile",
      "operator": null,
      "confidence": "unassigned",
      "sources": [
        "regulator"
      ],
      "note": {
        "fr": "libphonenumber attribue 64 à Orange mais ne valide que 640 à 642",
        "en": "libphonenumber assigns 64 to Orange but only validates 640 to 642"
      }
    },
    "650": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "651": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "652": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "653": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6540": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6541": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6542": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6543": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6544": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6545": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "65460": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "65461": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Trou dans le PNN (il liste 54 60X, 54 68X, 54 69X)",
        "en": "Gap in the numbering plan (it lists 54 60X, 54 68X, 54 69X)"
      }
    },
    "65462": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Trou dans le PNN (il liste 54 60X, 54 68X, 54 69X)",
        "en": "Gap in the numbering plan (it lists 54 60X, 54 68X, 54 69X)"
      }
    },
    "65463": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Trou dans le PNN (il liste 54 60X, 54 68X, 54 69X)",
        "en": "Gap in the numbering plan (it lists 54 60X, 54 68X, 54 69X)"
      }
    },
    "65464": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Trou dans le PNN (il liste 54 60X, 54 68X, 54 69X)",
        "en": "Gap in the numbering plan (it lists 54 60X, 54 68X, 54 69X)"
      }
    },
    "65465": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Trou dans le PNN (il liste 54 60X, 54 68X, 54 69X)",
        "en": "Gap in the numbering plan (it lists 54 60X, 54 68X, 54 69X)"
      }
    },
    "65466": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Trou dans le PNN (il liste 54 60X, 54 68X, 54 69X)",
        "en": "Gap in the numbering plan (it lists 54 60X, 54 68X, 54 69X)"
      }
    },
    "65467": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Trou dans le PNN (il liste 54 60X, 54 68X, 54 69X)",
        "en": "Gap in the numbering plan (it lists 54 60X, 54 68X, 54 69X)"
      }
    },
    "65468": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "65469": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6547": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6548": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6549": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "655": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "656": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "657": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "658": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "659": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "66": {
      "type": "mobile",
      "operator": "nexttel",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ],
      "note": {
        "fr": "Attribué à Viettel Cameroun, marque Nexttel",
        "en": "Assigned to Viettel Cameroun, Nexttel brand"
      }
    },
    "67": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "680": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "681": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "682": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "683": {
      "type": "mobile",
      "operator": "mtn",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "684": {
      "type": "mobile",
      "operator": "nexttel",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Absent du PNN",
        "en": "Not in the numbering plan"
      }
    },
    "685": {
      "type": "mobile",
      "operator": "nexttel",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "686": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "687": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6880": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6881": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6882": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6883": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6884": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6885": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6886": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6887": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "6888": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "68890": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "68891": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "68892": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "68893": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "68894": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "68895": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "688960": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "688961": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "688962": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "688963": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "688964": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "688965": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Hors des tranches du PNN",
        "en": "Outside the numbering plan's blocks"
      }
    },
    "688966": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Hors des tranches du PNN",
        "en": "Outside the numbering plan's blocks"
      }
    },
    "688967": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Hors des tranches du PNN",
        "en": "Outside the numbering plan's blocks"
      }
    },
    "688968": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Hors des tranches du PNN",
        "en": "Outside the numbering plan's blocks"
      }
    },
    "688969": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Hors des tranches du PNN",
        "en": "Outside the numbering plan's blocks"
      }
    },
    "68897": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Hors des tranches du PNN",
        "en": "Outside the numbering plan's blocks"
      }
    },
    "68898": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Hors des tranches du PNN",
        "en": "Outside the numbering plan's blocks"
      }
    },
    "68899": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Hors des tranches du PNN",
        "en": "Outside the numbering plan's blocks"
      }
    },
    "689": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "Absent du PNN",
        "en": "Not in the numbering plan"
      }
    },
    "69": {
      "type": "mobile",
      "operator": "orange",
      "confidence": "regulator_only",
      "sources": [
        "regulator",
        "public_database"
      ]
    },
    "88": {
      "type": "special",
      "operator": null,
      "confidence": "contested",
      "sources": [
        "public_database"
      ],
      "note": {
        "fr": "libphonenumber : numéros verts à 8 ou 9 chiffres. Le PNN range tout le 8 en services à valeur ajoutée, avec un découpage plus fin",
        "en": "libphonenumber: toll-free numbers with 8 or 9 digits. The numbering plan puts all of 8 under value-added services, with a finer split"
      }
    }
  }
}];
