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
      "docs": [
        "Buy shares at a quote signed by the house quote signer."
      ],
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
          "name": "owner",
          "writable": true,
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
          "name": "matchState",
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
          },
          "relations": [
            "market"
          ]
        },
        {
          "name": "market",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "matchState"
              },
              {
                "kind": "account",
                "path": "market.market_id",
                "account": "market"
              }
            ]
          }
        },
        {
          "name": "position",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  115,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "market"
              },
              {
                "kind": "account",
                "path": "owner"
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
          "name": "ownerTokenAccount",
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
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "instructions",
          "address": "Sysvar1nstructions1111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "quote",
          "type": {
            "defined": {
              "name": "quote"
            }
          }
        }
      ]
    },
    {
      "name": "claim",
      "docs": [
        "Pay out winning shares after resolution."
      ],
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
          "name": "owner",
          "signer": true,
          "relations": [
            "position"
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
          "name": "market",
          "relations": [
            "position"
          ]
        },
        {
          "name": "position",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  115,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "market"
              },
              {
                "kind": "account",
                "path": "owner"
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
          "name": "ownerTokenAccount",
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
      "args": []
    },
    {
      "name": "createMarket",
      "docs": [
        "Create a \"<scope> <stat> >= threshold\" market. House authority only; match Scheduled or Live."
      ],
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
          "name": "market",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "matchState"
              },
              {
                "kind": "arg",
                "path": "marketId"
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
          "name": "marketId",
          "type": "u16"
        },
        {
          "name": "stat",
          "type": {
            "defined": {
              "name": "stat"
            }
          }
        },
        {
          "name": "scope",
          "type": {
            "defined": {
              "name": "scope"
            }
          }
        },
        {
          "name": "threshold",
          "type": "u16"
        },
        {
          "name": "maxLiability",
          "type": "u64"
        }
      ]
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
        },
        {
          "name": "quoteSigner",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "migrateHouseConfig",
      "docs": [
        "v1 -> v2: realloc HouseConfig in place and set `quote_signer`. House authority only."
      ],
      "discriminator": [
        98,
        212,
        4,
        204,
        116,
        128,
        57,
        253
      ],
      "accounts": [
        {
          "name": "authority",
          "docs": [
            "Must equal the authority stored in the v1 HouseConfig."
          ],
          "writable": true,
          "signer": true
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
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "quoteSigner",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "resolveMarket",
      "docs": [
        "Permissionless resolution from on-chain match counts."
      ],
      "discriminator": [
        155,
        23,
        80,
        173,
        46,
        74,
        23,
        239
      ],
      "accounts": [
        {
          "name": "matchState",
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
          },
          "relations": [
            "market"
          ]
        },
        {
          "name": "market",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "matchState"
              },
              {
                "kind": "account",
                "path": "market.market_id",
                "account": "market"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "sell",
      "docs": [
        "Sell shares at a quote signed by the house quote signer."
      ],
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
          "name": "owner",
          "writable": true,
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
          "name": "matchState",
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
          },
          "relations": [
            "market"
          ]
        },
        {
          "name": "market",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "matchState"
              },
              {
                "kind": "account",
                "path": "market.market_id",
                "account": "market"
              }
            ]
          }
        },
        {
          "name": "position",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  115,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "market"
              },
              {
                "kind": "account",
                "path": "owner"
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
          "name": "ownerTokenAccount",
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
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "instructions",
          "address": "Sysvar1nstructions1111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "quote",
          "type": {
            "defined": {
              "name": "quote"
            }
          }
        }
      ]
    },
    {
      "name": "setQuoteSigner",
      "docs": [
        "Rotate the key that signs LMSR quotes. House authority only."
      ],
      "discriminator": [
        46,
        83,
        192,
        40,
        181,
        242,
        52,
        106
      ],
      "accounts": [
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "houseConfig"
          ]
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
        }
      ],
      "args": [
        {
          "name": "quoteSigner",
          "type": "pubkey"
        }
      ]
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
      "name": "market",
      "discriminator": [
        219,
        190,
        213,
        55,
        0,
        227,
        198,
        154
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
    },
    {
      "name": "position",
      "discriminator": [
        170,
        188,
        143,
        228,
        122,
        64,
        247,
        208
      ]
    }
  ],
  "events": [
    {
      "name": "claimed",
      "discriminator": [
        217,
        192,
        123,
        72,
        108,
        150,
        248,
        33
      ]
    },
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
      "name": "filled",
      "discriminator": [
        134,
        4,
        17,
        63,
        221,
        45,
        177,
        173
      ]
    },
    {
      "name": "marketCreated",
      "discriminator": [
        88,
        184,
        130,
        231,
        226,
        84,
        6,
        58
      ]
    },
    {
      "name": "marketResolved",
      "discriminator": [
        89,
        67,
        230,
        95,
        143,
        106,
        199,
        202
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
    },
    {
      "code": 6015,
      "name": "alreadyMigrated",
      "msg": "HouseConfig is already migrated"
    },
    {
      "code": 6016,
      "name": "invalidHouseConfig",
      "msg": "Account is not a v1 HouseConfig"
    },
    {
      "code": 6017,
      "name": "matchClosedForMarkets",
      "msg": "Matches must be Scheduled or Live to add markets"
    },
    {
      "code": 6018,
      "name": "invalidThreshold",
      "msg": "Threshold must be at least 1"
    },
    {
      "code": 6019,
      "name": "wrongQuoteSigner",
      "msg": "Quote was not signed by the house quote signer"
    },
    {
      "code": 6020,
      "name": "quoteMarketMismatch",
      "msg": "Quote is for a different market"
    },
    {
      "code": 6021,
      "name": "quoteOwnerMismatch",
      "msg": "Quote owner does not match the transaction signer"
    },
    {
      "code": 6022,
      "name": "quoteActionMismatch",
      "msg": "Quote action does not match the instruction"
    },
    {
      "code": 6023,
      "name": "invalidSide",
      "msg": "Unknown side"
    },
    {
      "code": 6024,
      "name": "quoteExpired",
      "msg": "Quote has expired"
    },
    {
      "code": 6025,
      "name": "staleQuote",
      "msg": "Quote was priced before the latest match event"
    },
    {
      "code": 6026,
      "name": "invalidNonce",
      "msg": "Quote nonce must be the position's last nonce + 1"
    },
    {
      "code": 6027,
      "name": "zeroShares",
      "msg": "Shares must be greater than zero"
    },
    {
      "code": 6028,
      "name": "marketNotOpen",
      "msg": "Market is not open"
    },
    {
      "code": 6029,
      "name": "insufficientShares",
      "msg": "Not enough shares to sell"
    },
    {
      "code": 6030,
      "name": "liabilityExceeded",
      "msg": "Trade would exceed the market's max liability"
    },
    {
      "code": 6031,
      "name": "notResolvable",
      "msg": "Market cannot be resolved yet"
    },
    {
      "code": 6032,
      "name": "marketNotResolved",
      "msg": "Market is not resolved"
    },
    {
      "code": 6033,
      "name": "unauthorized",
      "msg": "Signer is not the house authority"
    },
    {
      "code": 6034,
      "name": "nothingToClaim",
      "msg": "Nothing to claim"
    }
  ],
  "types": [
    {
      "name": "claimed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "market",
            "type": "pubkey"
          },
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "shares",
            "type": "u64"
          },
          {
            "name": "usdc",
            "type": "u64"
          }
        ]
      }
    },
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
      "name": "filled",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "market",
            "type": "pubkey"
          },
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "side",
            "type": "u8"
          },
          {
            "name": "action",
            "type": "u8"
          },
          {
            "name": "shares",
            "type": "u64"
          },
          {
            "name": "usdc",
            "type": "u64"
          },
          {
            "name": "nonce",
            "type": "u64"
          },
          {
            "name": "yesSharesOutstanding",
            "type": "u64"
          },
          {
            "name": "noSharesOutstanding",
            "type": "u64"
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
          },
          {
            "name": "quoteSigner",
            "docs": [
              "Signs off-chain LMSR quotes (house bot, .keys/quoter.json). Added in v2: appended so",
              "v1 accounts migrate in place with `migrate_house_config` (realloc + write)."
            ],
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "market",
      "docs": [
        "\"<scope> <stat> >= threshold\" for one match. PDA seeds: [\"market\", match_state, market_id (u16 LE)]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "matchState",
            "type": "pubkey"
          },
          {
            "name": "marketId",
            "type": "u16"
          },
          {
            "name": "stat",
            "type": {
              "defined": {
                "name": "stat"
              }
            }
          },
          {
            "name": "scope",
            "type": {
              "defined": {
                "name": "scope"
              }
            }
          },
          {
            "name": "threshold",
            "type": "u16"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "marketStatus"
              }
            }
          },
          {
            "name": "yesSharesOutstanding",
            "docs": [
              "Outstanding shares, 6 decimals."
            ],
            "type": "u64"
          },
          {
            "name": "noSharesOutstanding",
            "type": "u64"
          },
          {
            "name": "netCollected",
            "docs": [
              "Net pUSDC taken in by this market (buys minus sells). Can go negative."
            ],
            "type": "i64"
          },
          {
            "name": "maxLiability",
            "docs": [
              "Cap on worst-case house loss: max(yes, no) outstanding - net_collected."
            ],
            "type": "u64"
          },
          {
            "name": "resolvedMinute",
            "docs": [
              "Match minute when the market resolved (0 while open)."
            ],
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "marketCreated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "market",
            "type": "pubkey"
          },
          {
            "name": "matchState",
            "type": "pubkey"
          },
          {
            "name": "marketId",
            "type": "u16"
          },
          {
            "name": "stat",
            "type": {
              "defined": {
                "name": "stat"
              }
            }
          },
          {
            "name": "scope",
            "type": {
              "defined": {
                "name": "scope"
              }
            }
          },
          {
            "name": "threshold",
            "type": "u16"
          },
          {
            "name": "maxLiability",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "marketResolved",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "market",
            "type": "pubkey"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "marketStatus"
              }
            }
          },
          {
            "name": "count",
            "type": "u32"
          },
          {
            "name": "minute",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "marketStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "open"
          },
          {
            "name": "resolvedYes"
          },
          {
            "name": "resolvedNo"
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
      "name": "position",
      "docs": [
        "A user's shares in one market. PDA seeds: [\"position\", market, owner]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "market",
            "type": "pubkey"
          },
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "yesShares",
            "type": "u64"
          },
          {
            "name": "noShares",
            "type": "u64"
          },
          {
            "name": "costBasis",
            "docs": [
              "Net pUSDC spent (buys minus sells), saturating at 0."
            ],
            "type": "u64"
          },
          {
            "name": "nonce",
            "docs": [
              "Last quote nonce used; the next quote must carry nonce + 1 (replay protection)."
            ],
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "quote",
      "docs": [
        "Quote signed off-chain by HouseConfig.quote_signer. The signed bytes are its Borsh",
        "encoding (102 bytes); must match `encodeQuote` in packages/shared."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "market",
            "type": "pubkey"
          },
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "side",
            "type": "u8"
          },
          {
            "name": "action",
            "type": "u8"
          },
          {
            "name": "shares",
            "docs": [
              "Shares, 6 decimals."
            ],
            "type": "u64"
          },
          {
            "name": "usdcAmount",
            "docs": [
              "pUSDC paid (buy) or received (sell), 6 decimals."
            ],
            "type": "u64"
          },
          {
            "name": "matchLastSeq",
            "docs": [
              "MatchState.last_seq the price was computed at; any new event invalidates the quote."
            ],
            "type": "u32"
          },
          {
            "name": "expiresAt",
            "docs": [
              "Unix seconds."
            ],
            "type": "i64"
          },
          {
            "name": "nonce",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "scope",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "total"
          },
          {
            "name": "home"
          },
          {
            "name": "away"
          }
        ]
      }
    },
    {
      "name": "stat",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "goals"
          },
          {
            "name": "cards"
          },
          {
            "name": "corners"
          },
          {
            "name": "shotsOnTarget"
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
