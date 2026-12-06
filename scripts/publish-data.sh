#!/usr/bin/env bash
set -euo pipefail

STAGE="${STAGE:-dev}"
SOURCE_DIR="${SOURCE_DIR:-data/processed}"
CONFIG_PREFIX="/hif-${STAGE}/config"
CONTENT_TYPE="application/json"
CACHE_CONTROL="public,max-age=300"

fail() {
  printf 'publish-data: %s\n' "$1" >&2
  exit 1
}

read_setting() {
  aws ssm get-parameter --name "${CONFIG_PREFIX}/$1" --query 'Parameter.Value' --output text
}

resolve_distribution_id() {
  if [ -n "${DISTRIBUTION_ID:-}" ]; then
    printf '%s' "$DISTRIBUTION_ID"
    return
  fi
  terraform -chdir=infra output -raw distribution_id
}

[ -d "$SOURCE_DIR" ] || fail "source directory $SOURCE_DIR not found, run it from the repository root"
command -v aws >/dev/null || fail "aws cli is required"

bucket="$(read_setting published-data-bucket-name)"
prefix="$(read_setting published-data-prefix)"
distribution_id="$(resolve_distribution_id)"
target="s3://${bucket}/${prefix%/}"

aws s3 cp "$SOURCE_DIR" "$target/" \
  --recursive \
  --exclude '*' --include '*.json' --include '*.geojson' \
  --content-type "$CONTENT_TYPE" \
  --cache-control "$CACHE_CONTROL" \
  --only-show-errors

aws cloudfront create-invalidation \
  --distribution-id "$distribution_id" \
  --paths "/${prefix%/}/*" \
  --query 'Invalidation.Id' --output text >/dev/null

published="$(find "$SOURCE_DIR" -type f \( -name '*.json' -o -name '*.geojson' \) | wc -l)"
printf 'publish-data: %s files from %s to %s, invalidation requested\n' "$published" "$SOURCE_DIR" "$target"
