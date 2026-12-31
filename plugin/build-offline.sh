#!/usr/bin/env bash
# ------------------------------------------------------------------
#  Offline build for SosStats — no Maven, no paper-api download.
#
#  Compiles against the API stubs in build-stubs/, which mirror the
#  exact class/interface shapes of the Bukkit/Paper methods the plugin
#  uses. The resulting jar links against the real classes at runtime.
#
#  Usage:
#    ./build-offline.sh /path/to/org.eclipse.jdt.core.compiler.batch.jar
#
#  Requires: `java` 21+ on PATH (javac is NOT needed — that's the point)
#            python3 (for packaging)
# ------------------------------------------------------------------
set -euo pipefail

ECJ="${1:-}"
if [[ -z "$ECJ" || ! -f "$ECJ" ]]; then
  echo "usage: $0 /path/to/org.eclipse.jdt.core.compiler.batch-*.jar" >&2
  echo "Get it from the Eclipse JDT downloads page (batch compiler jar)." >&2
  exit 1
fi
if ! command -v python3 >/dev/null; then
  echo "python3 is required for packaging" >&2
  exit 1
fi

JAVA="${JAVA:-java}"
HERE="$(cd "$(dirname "$0")" && pwd)"
BUILD="$HERE/target/offline"
VERSION="1.0.0"
OUT="$HERE/dist/SosStats-$VERSION.jar"

echo "▸ cleaning $BUILD"
rm -rf "$BUILD" && mkdir -p "$BUILD/stubs" "$BUILD/classes" "$HERE/dist"

echo "▸ compiling API stubs"
mapfile -t STUBS < <(find "$HERE/build-stubs" -name '*.java' | sort)
"$JAVA" -cp "$ECJ" org.eclipse.jdt.internal.compiler.batch.Main \
  -source 21 -target 21 -nowarn -d "$BUILD/stubs" "${STUBS[@]}"

echo "▸ compiling plugin"
mapfile -t SOURCES < <(find "$HERE/src/main/java" -name '*.java' | sort)
"$JAVA" -cp "$ECJ" org.eclipse.jdt.internal.compiler.batch.Main \
  -source 21 -target 21 -nowarn -cp "$BUILD/stubs" -d "$BUILD/classes" "${SOURCES[@]}"

echo "▸ packaging jar"
sed "s/\${project.version}/$VERSION/" "$HERE/src/main/resources/plugin.yml" > "$BUILD/plugin.yml"
cp "$HERE/src/main/resources/config.yml" "$BUILD/config.yml"
FIRST_CLASS="$(find "$BUILD/classes" -name '*.class' | head -1)"
python3 - "$BUILD" "$OUT" "$VERSION" "$FIRST_CLASS" <<'PY'
import sys, zipfile, pathlib
build, out, version, first_class = pathlib.Path(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]

manifest = (
    "Manifest-Version: 1.0\n"
    "Created-By: SosStats offline build (Java 21)\n"
    "Implementation-Title: SosStats\n"
    "Implementation-Version: " + version + "\n"
)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("META-INF/MANIFEST.MF", manifest)
    z.writestr("plugin.yml", (build / "plugin.yml").read_text())
    z.writestr("config.yml", (build / "config.yml").read_text())
    for f in sorted((build / "classes").rglob("*.class")):
        z.write(f, f.relative_to(build / "classes").as_posix())

    data = z.read(str(pathlib.Path(first_class).relative_to(build / "classes").as_posix()))
    print("bytecode major version:", int.from_bytes(data[6:8], "big"), "(65 = Java 21)")
    print("wrote", out, pathlib.Path(out).stat().st_size, "bytes")
PY

echo "▸ done"
sha256sum "$OUT"
