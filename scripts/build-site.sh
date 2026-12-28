#!/bin/sh
# 웹에 올릴 파일만 골라 폴더에 담습니다. docs/, .claude/, CLAUDE.md는 빠집니다.
# 쓰는 법: sh scripts/build-site.sh <담을 폴더>
set -eu
out=${1:?담을 폴더를 적어 주세요}
cd "$(dirname "$0")/.."
mkdir -p "$out"
rm -rf "$out/css" "$out/js" "$out/data" "$out/icons"
cp -R ./*.html css js data icons manifest.webmanifest sw.js "$out/"
touch "$out/.nojekyll"
