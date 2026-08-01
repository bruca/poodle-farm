#!/usr/bin/env bash
set -euo pipefail

readonly ACTIONLINT_VERSION="1.7.12"
readonly ACTIONLINT_ARCHIVE="actionlint_${ACTIONLINT_VERSION}_linux_amd64.tar.gz"
readonly ACTIONLINT_SHA256="8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8"

POODLE_ACTIONLINT_TMP=$(mktemp -d "${TMPDIR:-/tmp}/poodle-actionlint.XXXXXX")
readonly POODLE_ACTIONLINT_TMP

cleanup() {
  rm -rf -- "$POODLE_ACTIONLINT_TMP"
}
trap cleanup EXIT

curl --proto '=https' --tlsv1.2 --fail --silent --show-error --location \
  "https://github.com/rhysd/actionlint/releases/download/v${ACTIONLINT_VERSION}/${ACTIONLINT_ARCHIVE}" \
  --output "$POODLE_ACTIONLINT_TMP/$ACTIONLINT_ARCHIVE"

printf '%s  %s\n' "$ACTIONLINT_SHA256" "$POODLE_ACTIONLINT_TMP/$ACTIONLINT_ARCHIVE" | sha256sum --check
tar -xzf "$POODLE_ACTIONLINT_TMP/$ACTIONLINT_ARCHIVE" -C "$POODLE_ACTIONLINT_TMP" actionlint
"$POODLE_ACTIONLINT_TMP/actionlint" "$@"
