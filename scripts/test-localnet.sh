#!/usr/bin/env bash
# Run program integration tests against a throwaway local validator (Agave 4.x, sBPFv3).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

BIN="${SOLANA_BIN_DIR:-$ROOT/.tools/solana-release/bin}"
VALIDATOR="$BIN/solana-test-validator"
KEYGEN="$BIN/solana-keygen"
PORT="${LOCALNET_PORT:-18899}"
TEST_DIR="$ROOT/.tools/test"
AUTH="$TEST_DIR/upgrade-authority.json"
PROGRAM_ID="$(grep -oE 'declare_id!\("[^"]+' programs/possession/src/lib.rs | cut -d'"' -f2)"
SO="$ROOT/target/deploy/possession.so"

[ -x "$VALIDATOR" ] || { echo "Missing $VALIDATOR (Agave 4.x). See README."; exit 1; }
[ -f "$SO" ] || { echo "Missing $SO. Run: pnpm program:build"; exit 1; }
mkdir -p "$TEST_DIR"
[ -f "$AUTH" ] || "$KEYGEN" new --no-bip39-passphrase --silent --force -o "$AUTH" >/dev/null

"$VALIDATOR" --reset --quiet --ledger "$TEST_DIR/ledger" \
  --rpc-port "$PORT" --faucet-port $((PORT + 1000)) \
  --upgradeable-program "$PROGRAM_ID" "$SO" "$AUTH" >"$TEST_DIR/validator.log" 2>&1 &
VPID=$!
trap 'kill $VPID 2>/dev/null; wait $VPID 2>/dev/null || true' EXIT

for _ in $(seq 1 60); do
  curl -sf -X POST -H 'content-type: application/json' \
    -d '{"jsonrpc":"2.0","id":1,"method":"getHealth"}' "http://127.0.0.1:$PORT" | grep -q '"ok"' && break
  sleep 1
done

RPC_URL="http://127.0.0.1:$PORT" UPGRADE_AUTHORITY_KEYPAIR="$AUTH" \
  pnpm --filter @possession/scripts exec tsx --test --test-concurrency=1 tests/*.test.ts
