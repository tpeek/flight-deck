#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if command -v fnm >/dev/null; then
 eval "$(fnm env)"
 if ! command -v node >/dev/null; then fnm use 22.22.2; fi
fi
if ! curl -fsS http://127.0.0.1:11434/api/tags >/dev/null; then open -a Ollama; fi
url=http://127.0.0.1:48312
if curl -fsS "$url/" | grep -q '<title>Flight Deck</title>'; then open "$url"; exit; fi
(sleep 1; open "$url") &
node tools/serve.js
