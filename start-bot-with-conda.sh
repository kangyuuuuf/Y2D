#!/usr/bin/env bash
set -euo pipefail

ENV_NAME="${CONDA_ENV_NAME:-yt311}"
CONDA_BIN="${CONDA_EXE:-}"

if [[ -z "${CONDA_BIN}" ]]; then
  if command -v conda >/dev/null 2>&1; then
    CONDA_BIN="$(command -v conda)"
  else
    for candidate in \
      "${HOME}/miniconda3/bin/conda" \
      "${HOME}/anaconda3/bin/conda" \
      "/opt/miniconda3/bin/conda" \
      "/opt/anaconda3/bin/conda"; do
      if [[ -x "${candidate}" ]]; then
        CONDA_BIN="${candidate}"
        break
      fi
    done
  fi
fi

if [[ -z "${CONDA_BIN}" || ! -x "${CONDA_BIN}" ]]; then
  echo "conda binary not found. Set CONDA_EXE or install Conda."
  exit 1
fi

CONDA_BASE="$("${CONDA_BIN}" info --base 2>/dev/null || true)"
if [[ -z "${CONDA_BASE}" || ! -f "${CONDA_BASE}/etc/profile.d/conda.sh" ]]; then
  echo "Unable to locate conda.sh via 'conda info --base'."
  exit 1
fi

source "${CONDA_BASE}/etc/profile.d/conda.sh"
conda activate "${ENV_NAME}"

exec node src/index.js
