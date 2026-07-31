#!/usr/bin/env bash
set -euo pipefail

BRANCH="${1:-agent-update}"
MESSAGE="${2:-agent update}"

cd "$(dirname "$0")/.."

git checkout -B "$BRANCH"
git add .
git commit -m "$MESSAGE"

git push -u origin "$BRANCH"
