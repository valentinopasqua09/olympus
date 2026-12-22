#!/bin/sh
# Refuses private files, personal emails and secrets anywhere in the repository or its history.
set -e
if git log --all --name-only --format= | grep -iE '(^|/)(Life_tracker_.*|private/.*|\.env(\..*)?|.*\.pem)$' | grep -v '\.env\.example$'; then
  echo "Private file found in the history."; exit 1
fi
PATTERN='sb_secret_[A-Za-z0-9]|sbp_[a-f0-9]{20}|gh[pousr]_[A-Za-z0-9]{20}|github_pat_|BEGIN [A-Z ]*PRIVATE KEY|"d": *"[A-Za-z0-9_-]{40}|service_role.{0,20}eyJ|[A-Za-z0-9._%+-]+@(gmail|icloud|outlook|hotmail|privaterelay|student)[A-Za-z0-9.-]*'
if git grep -nIE "$PATTERN" -- . ':!scripts/guard.sh'; then
  echo "Secret or personal data found."; exit 1
fi
if git log --all --format='%ae%n%ce' | sort -u | grep -vE '^(.*@users\.noreply\.github\.com|noreply@github\.com)$'; then
  echo "A commit shows a personal email."; exit 1
fi
if [ -f Life_tracker_build_prompt_v2.md ]; then node scripts/private-check.ts; fi
echo "Guard: clean."
