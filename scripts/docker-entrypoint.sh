#!/bin/sh
set -e

mkdir -p /app/data/worlds

# Seed built-in world cartridges into mounted volume without overwriting user files.
if [ -d /app/seed/worlds ]; then
  for file in /app/seed/worlds/*.json; do
    [ -e "$file" ] || continue
    base=$(basename "$file")
    if [ ! -f "/app/data/worlds/$base" ]; then
      cp "$file" "/app/data/worlds/$base"
    fi
  done
fi

exec node server.js
