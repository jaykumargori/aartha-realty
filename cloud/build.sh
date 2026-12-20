set -eu
cd "$(dirname "$0")"
rm -rf src packages
mkdir -p src
for path in ../src/*; do
  case "${path##*/}" in
    index.html|realty.js|realty.css) continue ;;
  esac
  cp -R "$path" src/
done
cp -R ../packages ./packages
cp ../packages/aartha-core/src/ui/styles/style.css src/style.css
cp ../packages/aartha-core/src/ui/styles/suite.css src/suite.css
cp ../packages/aartha-core/src/ui/styles/drawer.css src/drawer.css
if [ -x ./node_modules/.bin/vite ]; then
  ./node_modules/.bin/vite build
elif [ -n "${VITE:-}" ]; then
  "$VITE" build
else
  echo "Install cloud dependencies with bun install before building." >&2
  exit 1
fi
