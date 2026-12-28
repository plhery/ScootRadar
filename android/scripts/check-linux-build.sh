#!/usr/bin/env bash
# Whether F-Droid, building a release from source, will get the APK we publish: it ships ours only then.
#
#   scripts/check-linux-build.sh <fdroid.apk> <commit>
#
# The release is built on a Mac, F-Droid's copy on Linux. CI's Android run of <commit> builds the fdroid release on Linux
# and keeps its checksum (android.yml, "linux-apk-checksum"), which the APK's has to equal, its signature aside
# (apk-checksum.py). 1.5.18's did not: R8 had worked out the cosine of a constant, whose last digit differs between a Mac
# and Linux (gradle.properties).
set -euo pipefail

apk=$1
commit=$(git -C "$(dirname "$0")" rev-parse --verify "$2^{commit}")
here=$(cd "$(dirname "$0")" && pwd)
github=plhery/ScootRadar

ours=$(python3 "$here/apk-checksum.py" "$apk")
run=$(gh run list --repo "$github" --workflow android.yml --commit "$commit" --event push --status success --limit 1 \
  --json databaseId --jq '.[0].databaseId // empty')
if [ -z "$run" ]; then
  echo "No green Android run on GitHub for $commit: its Linux build is not there to compare with. A run that a later push cancelled can be run again (gh run rerun)" >&2
  exit 1
fi
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
gh run download "$run" --repo "$github" --name linux-apk-checksum --dir "$work"
linux=$(cat "$work/linux-apk-checksum.txt")
if [ "$ours" != "$linux" ]; then
  echo "$apk is not what Linux builds from $commit ($ours here, $linux in Android run $run): F-Droid would refuse it" >&2
  exit 1
fi
echo "Linux builds the same APK from $commit: $ours (Android run $run)"
