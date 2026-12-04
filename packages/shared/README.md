# @possession/shared

| Import                       | Runtime        | Contents                                                              |
| ---------------------------- | -------------- | --------------------------------------------------------------------- |
| `@possession/shared`         | browser + node | types, `encodeEventMessage`, `matchIdHash`, event/team codes          |
| `@possession/shared/replay`  | node           | zod replay schema, `loadReplay`, `scoreFromEvents`                    |
| `@possession/shared/client`  | node           | typed Anchor client, PDAs, `signEvent`, `buildIngestTx`, generated IDL |

`src/idl/` is generated: run `pnpm program:build` after changing the program (it calls `pnpm sync:idl`).
