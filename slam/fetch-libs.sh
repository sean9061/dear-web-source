#!/bin/bash
# Get the libraries the SLAM is linked with into src/libs/: the ones in the AlvaAR repository, with two changes.
set -euo pipefail
cd "$(dirname "$0")"
[ -e src/libs/opencv ] && { echo "src/libs is already there"; exit 0; }
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
git clone --filter=blob:none --no-checkout https://github.com/alanross/AlvaAR.git "$T/alva"
git -C "$T/alva" checkout 7796af500ee92001ac2a9888363ff64d7a3bee75
mkdir -p src/libs && cp -r "$T/alva/src/libs/." src/libs/
# 1. files are missing from the Eigen in AlvaAR: use the official 3.4.0
curl -fsSL https://gitlab.com/libeigen/eigen/-/archive/3.4.0/eigen-3.4.0.tar.gz -o "$T/eigen.tar.gz"
echo "8586084f71f9bde545ee7fa6d00288b264a2b7ac3607b974e54d13e7162c1c72  $T/eigen.tar.gz" | sha256sum -c -
rm -rf src/libs/eigen && mkdir src/libs/eigen && tar -xzf "$T/eigen.tar.gz" -C src/libs/eigen --strip-components=1
# 2. -march=native does not exist for WebAssembly
sed -i 's/add_definitions (-march=native)/# webar: no -march for wasm/' src/libs/opengv/CMakeLists.txt
