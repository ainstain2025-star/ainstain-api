#!/bin/sh
# Controllo VERO della sintassi: «node --check file.js» su un modulo ES non segnala gli errori (29/12/2026: due deploy falliti). Si controlla una copia .mjs.
d=$(mktemp -d); ko=0
for f in $(git ls-files 'api/*.js' 'api/**/*.js'); do cp "$f" "$d/x.mjs"; node --check "$d/x.mjs" 2>"$d/e" || { ko=1; echo "ROTTO $f"; head -5 "$d/e" | cut -c1-200; }; done
# Vercel Hobby: massimo 12 funzioni non-edge; contano anche i file in api/lib (non quelli in cartelle con "_"). 30/12/2026: deploy rifiutato alla tredicesima.
n=0; for f in $(git ls-files 'api/*.js' 'api/**/*.js' | sort -u | grep -v '/_'); do grep -q "runtime: *['\"]edge" "$f" || n=$((n+1)); done
echo "funzioni non-edge: $n/12"; [ $n -le 12 ] || ko=1
[ $ko = 0 ] && echo "SINTASSI OK"; exit $ko
