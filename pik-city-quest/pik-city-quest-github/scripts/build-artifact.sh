#!/usr/bin/env bash
# Hosted prototype build: phone-width layout everywhere (breakpoints pushed out of reach), no device frame.
set -e
cd "$(dirname "$0")/.."
cp src/index.css /tmp/index.css.bak
trap 'cp /tmp/index.css.bak src/index.css' EXIT
cat >> src/index.css <<'CSS'

@theme { --breakpoint-sm: 99999px; --breakpoint-md: 99999px; --breakpoint-lg: 99999px; --breakpoint-xl: 99999px; --breakpoint-2xl: 99999px; }
CSS
ARTIFACT=1 VITE_AUTH_MODE=demo VITE_ROUTER=memory VITE_MOBILE_ONLY=1 npx vite build
