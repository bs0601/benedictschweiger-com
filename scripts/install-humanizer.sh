#!/bin/sh
set -eu
cd "$(git rev-parse --show-toplevel)"
hooks="$(git config --get core.hooksPath || git rev-parse --git-path hooks)"
dest="$hooks/pre-commit"
if [ -e "$dest" ] || [ -L "$dest" ]; then
  if grep -qF 'python3 scripts/humanizer.py precommit' "$dest" && [ -x "$dest" ]; then exit 0; fi
  echo "Existing pre-commit hook. Integrate the Essay Writing and Humanizer checks without overwriting it." >&2
  exit 1
fi
if git config --get core.hooksPath >/dev/null; then
  echo "Custom hook path. Install the check in this repository only." >&2
  exit 1
fi
mkdir -p "$hooks"
printf '%s\n' '#!/bin/sh' 'exec python3 scripts/humanizer.py precommit' > "$dest"
chmod 755 "$dest"
echo 'Essay Writing and Humanizer enabled for this checkout.'
