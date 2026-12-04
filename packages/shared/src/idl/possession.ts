/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/possession.json`.
 */
export type Possession = {
  "address": "6Ji6N6pzAPfRTRKTFhzFLZpjkz2f7JHwtDnJPTEz95zS",
  "metadata": {
    "name": "possession",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Possession: live football micro-moment LMSR markets"
  },
  "instructions": [
    {
      "name": "buy",
      "discriminator": [
        102,
        6,
        61,
        18,
        1,
        218,
        235,
        234
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "claim",
      "discriminator": [
        62,
        198,
        214,
        193,
        213,
        159,
        108,
        210
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "createMarket",
      "discriminator": [
        103,
        226,
        97,
        235,
        200,
        188,
        251,
        254
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "createSquad",
      "discriminator": [
        5,
        221,
        149,
        143,
        156,
        81,
        164,
        46
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "fundVault",
      "docs": [
        "Transfer `amount` settlement tokens from the funder into the vault."
      ],
      "discriminator": [
        26,
        33,
        207,
        242,
        119,
        108,
        134,
        73
      ],
      "accounts": [
        {
          "name": "funder",
          "signer": true
        },
        {
          "name": "houseConfig",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  111,
                  117,
                  115,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "usdcMint",
          "relations": [
            "houseConfig"
          ]
        },
        {
          "name": "funderTokenAccount",
          "writable": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "ingestEvent",
      "docs": [
        "Apply one oracle-signed event (verified via the Ed25519 precompile)."
      ],
      "discriminator": [
        53,
        2,
        33,
        45,
        38,
        1,
        9,
        232
      ],
      "accounts": [
        {
          "name": "relayer",
          "docs": [
            "Anyone may relay a signed event; authenticity comes from the Ed25519 check."
          ],
          "signer": true
        },
        {
          "name": "matchState",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  116,
                  99,
                  104
                ]
              },
              {
                "kind": "account",
                "path": "match_state.match_id",
                "account": "matchState"
              }
            ]
          }
        },
        {
          "name": "instructions",
          "address": "Sysvar1nstructions1111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "event",
          "type": {
            "defined": {
              "name": "matchEventArgs"
            }
          }
        }
      ]
    },
    {
      "name": "initMatch",
      "docs": [
        "Create the [\"match\", match_id] state account. House authority only."
      ],
      "discriminator": [
        168,
        73,
        110,
        30,
        58,
        141,
        39,
        145
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true,
          "relations": [
            "houseConfig"
          ]
        },
        {
          "name": "houseConfig",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  111,
                  117,
                  115,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "matchState",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  116,
                  99,
                  104
                ]
              },
              {
                "kind": "arg",
                "path": "matchId"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "matchId",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "initializeHouse",
      "docs": [
        "Create the [\"house\"] config PDA and [\"vault\"] token account. Upgrade authority only."
      ],
      "discriminator": [
        180,
        46,
        86,
        125,
        135,
        107,
        214,
        28
      ],
      "accounts": [
        {
          "name": "upgradeAuthority",
          "docs": [
            "Must be the program's upgrade authority; pays for the accounts."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "program",
          "address": "6Ji6N6pzAPfRTRKTFhzFLZpjkz2f7JHwtDnJPTEz95zS"
        },
        {
          "name": "programData"
        },
        {
          "name": "houseConfig",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  111,
                  117,
                  115,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "vault",
          "docs": [
            "Vault token account, owned by the house_config PDA."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "tokenProgram"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "houseAuthority",
          "type": "pubkey"
        },
        {
          "name": "oraclePubkey",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "resolve",
      "discriminator": [
        246,
        150,
        236,
        206,
        108,
        63,
        58,
        10
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "sell",
      "discriminator": [
        51,
        230,
        133,
        164,
        1,
        127,
        131,
        173
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "setStatus",
      "docs": [
        "Kickoff (Scheduled -> Live) or full time (Live -> FullTime). Oracle-signed."
      ],
      "discriminator": [
        181,
        184,
        224,
        203,
        193,
        29,
        177,
        224
      ],
      "accounts": [
        {
          "name": "oracle",
          "docs": [
            "The match's oracle must sign the transaction."
          ],
          "signer": true,
          "relations": [
            "matchState"
          ]
        },
        {
          "name": "matchState",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  116,
                  99,
                  104
                ]
              },
              {
                "kind": "account",
                "path": "match_state.match_id",
                "account": "matchState"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "status",
          "type": {
            "defined": {
              "name": "matchStatus"
            }
          }
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "houseConfig",
      "discriminator": [
        194,
        237,
        216,
        79,
        135,
        254,
        7,
        212
      ]
    },
    {
      "name": "matchState",
      "discriminator": [
        250,
        209,
        137,
        70,
        235,
        96,
        121,
        216
      ]
    }
  ],
  "events": [
    {
      "name": "eventIngested",
      "discriminator": [
        7,
        19,
        99,
        140,
        111,
        198,
        14,
        194
      ]
    },
    {
      "name": "matchStatusChanged",
      "discriminator": [
        138,
        49,
        136,
        20,
        172,
        87,
        57,
        212
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "zeroAmount",
      "msg": "Amount must be greater than zero"
    },
    {
      "code": 6001,
      "name": "notUpgradeAuthority",
      "msg": "Signer is not the program's upgrade authority"
    },
    {
      "code": 6002,
      "name": "invalidProgramData",
      "msg": "ProgramData account does not belong to this program"
    },
    {
      "code": 6003,
      "name": "matchNotLive",
      "msg": "Match is not live"
    },
    {
      "code": 6004,
      "name": "invalidStatusTransition",
      "msg": "Invalid match status transition"
    },
    {
      "code": 6005,
      "name": "invalidSeq",
      "msg": "Event seq must be last_seq + 1"
    },
    {
      "code": 6006,
      "name": "minuteWentBackwards",
      "msg": "Event minute is earlier than the current match minute"
    },
    {
      "code": 6007,
      "name": "minuteOutOfRange",
      "msg": "Event minute is out of range"
    },
    {
      "code": 6008,
      "name": "invalidEventType",
      "msg": "Unknown event type"
    },
    {
      "code": 6009,
      "name": "invalidTeam",
      "msg": "Unknown team"
    },
    {
      "code": 6010,
      "name": "missingEd25519Instruction",
      "msg": "Missing Ed25519 verify instruction before ingest_event"
    },
    {
      "code": 6011,
      "name": "malformedEd25519Instruction",
      "msg": "Malformed Ed25519 verify instruction"
    },
    {
      "code": 6012,
      "name": "wrongOracleKey",
      "msg": "Event was not signed by the match oracle"
    },
    {
      "code": 6013,
      "name": "messageMismatch",
      "msg": "Signed message does not match the event"
    },
    {
      "code": 6014,
      "name": "overflow",
      "msg": "Arithmetic overflow"
    }
  ],
  "types": [
    {
      "name": "eventIngested",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "matchId",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "seq",
            "type": "u32"
          },
          {
            "name": "minute",
            "type": "u8"
          },
          {
            "name": "eventType",
            "type": "u8"
          },
          {
            "name": "team",
            "type": "u8"
          },
          {
            "name": "home",
            "type": {
              "defined": {
                "name": "teamCounts"
              }
            }
          },
          {
            "name": "away",
            "type": {
              "defined": {
                "name": "teamCounts"
              }
            }
          }
        ]
      }
    },
    {
      "name": "houseConfig",
      "docs": [
        "Global house settings. PDA seeds: [\"house\"]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "authority",
            "docs": [
              "House authority (house keypair)."
            ],
            "type": "pubkey"
          },
          {
            "name": "oraclePubkey",
            "docs": [
              "Oracle allowed to sign match events."
            ],
            "type": "pubkey"
          },
          {
            "name": "usdcMint",
            "docs": [
              "Settlement token mint (pUSDC on devnet)."
            ],
            "type": "pubkey"
          },
          {
            "name": "vaultBump",
            "docs": [
              "Bump of the [\"vault\"] token account PDA."
            ],
            "type": "u8"
          },
          {
            "name": "bump",
            "docs": [
              "Bump of this PDA."
            ],
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "matchEventArgs",
      "docs": [
        "Event fields supplied to ingest_event (match id comes from the MatchState account)."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "seq",
            "type": "u32"
          },
          {
            "name": "minute",
            "type": "u8"
          },
          {
            "name": "eventType",
            "type": "u8"
          },
          {
            "name": "team",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "matchState",
      "docs": [
        "Live state of one match. PDA seeds: [\"match\", match_id]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "matchId",
            "docs": [
              "sha256 of the off-chain match id string."
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "matchStatus"
              }
            }
          },
          {
            "name": "minute",
            "type": "u8"
          },
          {
            "name": "lastSeq",
            "type": "u32"
          },
          {
            "name": "home",
            "type": {
              "defined": {
                "name": "teamCounts"
              }
            }
          },
          {
            "name": "away",
            "type": {
              "defined": {
                "name": "teamCounts"
              }
            }
          },
          {
            "name": "oracle",
            "docs": [
              "Oracle key copied from HouseConfig at init_match."
            ],
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "matchStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "scheduled"
          },
          {
            "name": "live"
          },
          {
            "name": "fullTime"
          }
        ]
      }
    },
    {
      "name": "matchStatusChanged",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "matchId",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "matchStatus"
              }
            }
          },
          {
            "name": "minute",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "teamCounts",
      "docs": [
        "Per-team tallies of the micro-moments markets trade on."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "goals",
            "type": "u16"
          },
          {
            "name": "cards",
            "type": "u16"
          },
          {
            "name": "corners",
            "type": "u16"
          },
          {
            "name": "shotsOnTarget",
            "type": "u16"
          }
        ]
      }
    }
  ]
};
