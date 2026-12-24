#!/usr/bin/env bash
# Uploads the crash sites to Cloudflare as the Worker "sandwake-fallen".
# Needs CF_ACCOUNT (account id) and a token with Workers rights in CF_TOKEN.
set -euo pipefail
cd "$(dirname "$0")"
: "${CF_ACCOUNT:?set CF_ACCOUNT to the Cloudflare account id}"
: "${CF_TOKEN:?set CF_TOKEN to an API token with Workers rights}"
API="https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT/workers/scripts/sandwake-fallen"
# The class of the days is made with the first upload; later ones keep it.
if curl -fsS -H "Authorization: Bearer $CF_TOKEN" "$API/settings" >/dev/null 2>&1; then
  MIG=''
else
  MIG=',"migrations":{"new_tag":"v1","new_sqlite_classes":["Day"]}'
fi
# (No logs: they would hold addresses.)
META='{"main_module":"fallen.js","compatibility_date":"2025-09-01","observability":{"enabled":false},"bindings":[{"type":"durable_object_namespace","name":"DAYS","class_name":"Day"}]'"$MIG"'}'
curl -fsS -X PUT "$API" -H "Authorization: Bearer $CF_TOKEN" \
  -F "metadata=$META;type=application/json" \
  -F "fallen.js=@fallen.js;type=application/javascript+module" | head -c 400; echo
# So that it answers at workers.dev.
curl -fsS -X POST "$API/subdomain" -H "Authorization: Bearer $CF_TOKEN" -H 'content-type: application/json' -d '{"enabled":true}' >/dev/null
echo "uploaded"
