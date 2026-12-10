#!/usr/bin/env bash
set -euo pipefail

base=$1
shift

check_asset() {
  local asset=$1 status
  if status=$(curl --silent --show-error --connect-timeout 5 --max-time 15 \
    --output /dev/null --write-out '%{http_code}' "$base/$asset"); then
    printf '%s → HTTP %s\n' "$asset" "$status"
    [[ $status == 200 ]]
  else
    printf '%s → 전송 실패 (HTTP %s)\n' "$asset" "$status" >&2
    return 1
  fi
}

retry=()
for asset in "$@"; do
  if ! check_asset "$asset"; then
    retry+=("$asset")
  fi
done

if ((${#retry[@]} > 0)); then
  printf '%d개 자산을 다시 확인합니다.\n' "${#retry[@]}"
  sleep 15
  failed=0
  for asset in "${retry[@]}"; do
    if ! check_asset "$asset"; then
      printf '::error::CDN 요청 재시도 실패: %s/%s\n' "$base" "$asset"
      failed=1
    fi
  done
  exit "$failed"
fi
