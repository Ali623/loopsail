#!/bin/sh
set -eu
cd "$(dirname "$0")/../docs"
{
  printf '%s\n' '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Why I built LoopSail</title><link rel="stylesheet" href="site.css"></head><body><header><strong><a href="index.html"><img src="loopsail-logo.png" width="64" height="64" alt="">LoopSail</a></strong><a href="index.html#try">Try an example</a></header><main><article>'
  pandoc --from=gfm --to=html5 --no-highlight LoopSail-Blog.md
  printf '%s\n' '</article></main></body></html>'
} > article.html
