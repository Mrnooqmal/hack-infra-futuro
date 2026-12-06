#!/usr/bin/env bash
set -euo pipefail

STAGE="${STAGE:-dev}"
DIST_DIR="${DIST_DIR:-frontend/dist}"
CONFIG_PREFIX="/hif-${STAGE}/config"
CACHE_CONTROL="public,max-age=300"
REQUIRED_VARIABLES=(VITE_DATA_BASE_URL VITE_MAP_STYLE_URL VITE_CASE_FILE_MODE)

fail() {
  printf 'publish-frontend: %s\n' "$1" >&2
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

for variable in "${REQUIRED_VARIABLES[@]}"; do
  [ -n "${!variable:-}" ] || fail "$variable must be set"
done
command -v aws >/dev/null || fail "aws cli is required"

rm -rf "$DIST_DIR"
npm run -s build -w frontend
[ -f "$DIST_DIR/index.html" ] || fail "build did not produce $DIST_DIR/index.html"

bucket="$(read_setting published-data-bucket-name)"
data_prefix="$(read_setting published-data-prefix)"
[ -n "${data_prefix%/}" ] || fail "published-data-prefix must not be empty"
distribution_id="$(resolve_distribution_id)"

aws s3 sync "$DIST_DIR/assets" "s3://${bucket}/assets/" --cache-control "$CACHE_CONTROL" --only-show-errors
aws s3 cp "$DIST_DIR/index.html" "s3://${bucket}/index.html" --cache-control "$CACHE_CONTROL" --content-type 'text/html' --only-show-errors
aws s3 sync "$DIST_DIR" "s3://${bucket}/" --exclude "${data_prefix%/}/*" --delete --cache-control "$CACHE_CONTROL" --only-show-errors

aws cloudfront create-invalidation \
  --distribution-id "$distribution_id" \
  --paths '/index.html' '/' \
  --query 'Invalidation.Id' --output text >/dev/null

printf 'publish-frontend: %s published to s3://%s, invalidation requested\n' "$DIST_DIR" "$bucket"
