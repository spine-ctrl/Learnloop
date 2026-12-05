#!/usr/bin/env bash
set -euo pipefail

usage() {
  echo "Usage: ./scripts/publish.sh \"<stage-name>\" \"<message>\""
  exit 1
}

[ $# -eq 2 ] || usage
stage_name="$1"
message="$2"
[ -n "$stage_name" ] || usage
[ -n "$message" ] || usage

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"

expected="https://github.com/spine-ctrl/Learnloop.git"
origin_url=$(git remote get-url origin 2>/dev/null || true)
if [ "$origin_url" != "$expected" ]; then
  echo "publish: BLOCKED. origin must be exactly $expected"
  echo "  got: ${origin_url:-<missing>}"
  exit 1
fi

echo "publish: running checks..."
./scripts/check.sh

echo
echo "publish: git status"
git status

echo
echo "publish: files that will be considered (git add -A, no -f):"
git add -A --dry-run

# stage (no -f)
git add -A

# nothing to commit?
if git diff --cached --quiet; then
  echo "publish: nothing to commit. exiting cleanly."
  exit 0
fi

echo
echo "publish: staged files"
git diff --cached --name-only

# run pre-commit checks explicitly (also runs as hook)
./scripts/git-hooks/pre-commit

commit_msg="$stage_name: $message"
git commit -m "$commit_msg"

echo
echo "publish: pushing to origin main (no force)..."
git push origin main

echo
echo "publish: done."
echo "commit: $(git rev-parse HEAD)"
echo "repo: https://github.com/spine-ctrl/Learnloop"
