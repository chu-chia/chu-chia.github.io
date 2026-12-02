#!/bin/sh
# 部署到 GitHub Pages：build 後把 dist 推到 gh-pages 分支（Pages 讀這個分支）
set -e
cd "$(dirname "$0")"
npm run build
touch dist/.nojekyll
cd dist
rm -rf .git
git init -q -b gh-pages
find . -type f -not -path './.git/*' -print0 | xargs -0 git add --
git commit -q -m "deploy $(date '+%Y-%m-%d %H:%M')"
git push -f -q https://github.com/chu-chia/chu-chia.github.io.git gh-pages
rm -rf .git
echo "已推到 gh-pages，約 1 分鐘後更新：https://chu-chia.github.io/"
