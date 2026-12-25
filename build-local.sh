set -eu
ESBUILD="${ESBUILD:-./local/node_modules/.bin/esbuild}"
if [ ! -x "$ESBUILD" ]; then
  ESBUILD=esbuild
fi
NODE_PATH="$PWD/local/node_modules" "$ESBUILD" local/main.jsx --bundle --minify --outfile=src/realty.js
# style.css imports suite.css and drawer.css, so its own rules must come after theirs.
{
  cat \
    packages/aartha-core/src/ui/styles/suite.css \
    packages/aartha-core/src/ui/styles/drawer.css
  grep -v "^@import '\./" packages/aartha-core/src/ui/styles/style.css
  cat src/edition.css \
    packages/aartha-core/src/theme/aartha-fonts.css \
    packages/aartha-core/src/theme/aartha-theme.css
} > src/realty.css
