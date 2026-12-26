#!/usr/bin/env bash
# Uploads the meeting place of friends to Cloudflare as the Worker "sandwake-rooms".
#   ./deploy.sh          puts it up, or a new version of it
#   ./deploy.sh rest     tells it to rest: nobody can meet, and the game says so
#   ./deploy.sh wake     and back again
# Needs CF_ACCOUNT (account id) and a token with Workers rights in CF_TOKEN.
set -euo pipefail
cd "$(dirname "$0")"
: "${CF_ACCOUNT:?set CF_ACCOUNT to the Cloudflare account id}"
: "${CF_TOKEN:?set CF_TOKEN to an API token with Workers rights}"
API="https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT/workers/scripts/sandwake-rooms"
REST=0; [ "${1:-}" = rest ] && REST=1
# The classes are made with the first upload; later ones keep them.
if curl -fsS -H "Authorization: Bearer $CF_TOKEN" "$API/settings" >/dev/null 2>&1; then
  MIG=''
else
  MIG=',"migrations":{"new_tag":"v1","new_sqlite_classes":["Room","Count"]}'
fi
# (No logs: they would hold addresses.)
META='{"main_module":"rooms.js","compatibility_date":"2025-09-01","observability":{"enabled":false},"bindings":[{"type":"durable_object_namespace","name":"ROOMS","class_name":"Room"},{"type":"durable_object_namespace","name":"COUNT","class_name":"Count"},{"type":"plain_text","name":"REST","text":"'"$REST"'"}]'"$MIG"'}'
curl -fsS -X PUT "$API" -H "Authorization: Bearer $CF_TOKEN" \
  -F "metadata=$META;type=application/json" \
  -F "rooms.js=@rooms.js;type=application/javascript+module" | head -c 400; echo
# So that it answers at workers.dev.
curl -fsS -X POST "$API/subdomain" -H "Authorization: Bearer $CF_TOKEN" -H 'content-type: application/json' -d '{"enabled":true}' >/dev/null
[ "$REST" = 1 ] && echo "uploaded: it rests" || echo "uploaded"
