"""Prints the SHA-256 of an APK without its signature: the same for the unsigned build and for that build signed.

    python3 apk-checksum.py <apk>

F-Droid ships ScootRadar's own APK, with its signature, only when the one it builds from source on Linux is the same to
the byte. CI builds that one on Linux too and prints this number, which a release built on the Mac has to match before
it goes out (check-linux-build.sh).
"""
import hashlib
import struct
import sys

MAGIC = b"APK Sig Block 42"


def checksum(apk: bytes) -> str:
    # The end of the zip: 22 bytes, and a comment, which no APK of ours has.
    end = apk[-22:]
    if end[:4] != b"PK\5\6":
        sys.exit("not an APK, or one with a comment at its end")
    directory = struct.unpack("<I", end[16:20])[0]
    files = apk[:directory]
    if files[-16:] == MAGIC:
        size = struct.unpack("<Q", files[-24:-16])[0]
        files = files[: -(size + 8)]
    # A signer may fill up to a round place with zeros before its block, and moves the zip's directory by both.
    parts = (files.rstrip(b"\0"), apk[directory:-22], end[:16] + end[20:])
    return hashlib.sha256(b"".join(parts)).hexdigest()


if __name__ == "__main__":
    with open(sys.argv[1], "rb") as file:
        print(checksum(file.read()))
