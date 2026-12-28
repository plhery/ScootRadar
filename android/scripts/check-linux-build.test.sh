#!/usr/bin/env bash
# apk-checksum.py on a small zip, unsigned and with a signing block, and check-linux-build.sh against a fake gh: the
# Linux build the same, another, and none.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
python3 - "$work" <<'PY'
import struct
import sys
import zipfile

work = sys.argv[1]
for name, text in (("unsigned", "one"), ("another", "two")):
    with zipfile.ZipFile(f"{work}/{name}.apk", "w") as apk:
        apk.writestr(zipfile.ZipInfo("classes.dex"), text)
with open(f"{work}/unsigned.apk", "rb") as file:
    apk = file.read()
directory = struct.unpack("<I", apk[-6:-2])[0]
# As apksigner leaves it: zeros up to a round place, the signing block, then the directory, its place moved.
block = b"signature"
size = struct.pack("<Q", len(block) + 24)
signature = b"\0" * 40 + size + block + size + b"APK Sig Block 42"
moved = struct.pack("<I", directory + len(signature))
with open(f"{work}/signed.apk", "wb") as file:
    file.write(apk[:directory] + signature + apk[directory:-6] + moved + apk[-2:])
PY
checksum() { python3 "$here/apk-checksum.py" "$work/$1.apk"; }
[ "$(checksum unsigned)" = "$(checksum signed)" ] || { echo "the signature changes the checksum" >&2; exit 1; }
[ "$(checksum unsigned)" != "$(checksum another)" ] || { echo "another APK has the same checksum" >&2; exit 1; }

mkdir "$work/bin"
cat > "$work/bin/gh" <<'GH'
#!/usr/bin/env bash
# A fake `gh run` for one green run, whose Linux build's checksum is $LINUX; none when that is empty.
set -eu
case $2 in
  list) if [ -n "$LINUX" ]; then echo 1; fi ;;
  download)
    while [ "$1" != --dir ]; do shift; done
    echo "$LINUX" > "$2/linux-apk-checksum.txt" ;;
  *) exit 2 ;;
esac
GH
chmod +x "$work/bin/gh"
# Runs the check with the Linux checksum $1; $2 is whether it should pass.
case_() {
  local result=ok
  env PATH="$work/bin:$PATH" LINUX="$1" "$here/check-linux-build.sh" "$work/signed.apk" HEAD \
    > "$work/out" 2>&1 || result=failed
  [ "$result" = "$2" ] || { echo "Linux '$1': $result, not $2" >&2; cat "$work/out" >&2; exit 1; }
}
case_ "$(checksum unsigned)" ok
case_ "$(checksum another)" failed
case_ "" failed
echo "check-linux-build: ok"
