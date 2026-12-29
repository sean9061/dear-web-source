#!/bin/bash
# Build our modified AlvaAR (GPL-3.0, from github.com/alanross/AlvaAR @ 7796af5) to public/alva/alva_ar.js.
#   slam/build.sh libs   # once: Eigen, OpenCV, Sophus, Ceres, OpenGV -> slam/src/libs/build (slow, ~10-20 min)
#   slam/build.sh        # the SLAM itself (fast), then copies the bundle into public/alva/
# Toolchain (not in git): Emscripten 3.1.42 in ~/tools/emsdk, cmake 3.27 in ~/tools/cmake-3.27.9-linux-x86_64.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
TOOLS="${TOOLS:-$HOME/tools}"
source "$TOOLS/emsdk/emsdk_env.sh" >/dev/null 2>&1
export PATH="$TOOLS/cmake-3.27.9-linux-x86_64/bin:$PATH"
# OpenCV's build_js.py is run with "python"
mkdir -p "$HERE/.bin"; ln -sf "$(command -v python3)" "$HERE/.bin/python"; export PATH="$HERE/.bin:$PATH"

EMSCRIPTEN_DIR="$EMSDK/upstream/emscripten"
TOOLCHAIN="$EMSCRIPTEN_DIR/cmake/Modules/Platform/Emscripten.cmake"
LIB_ROOT="$HERE/src/libs"
INSTALL_DIR="$LIB_ROOT/build"
BUILD_FLAGS="-O3 -std=c++17"
JOBS="${JOBS:-$(nproc)}"

cm() { emcmake cmake .. -DCMAKE_BUILD_TYPE=Release -DCMAKE_CXX_STANDARD=17 -DCMAKE_TOOLCHAIN_FILE="$TOOLCHAIN" \
  -DCMAKE_CXX_FLAGS="$BUILD_FLAGS" -DCMAKE_C_FLAGS="$BUILD_FLAGS" -DBUILD_SHARED_LIBS=OFF "$@"; emmake make -j"$JOBS" install; }

build_libs() {
  echo "== eigen";  rm -rf "$LIB_ROOT/eigen/build"; mkdir -p "$LIB_ROOT/eigen/build"; cd "$LIB_ROOT/eigen/build"
  cm -DCMAKE_INSTALL_PREFIX="$INSTALL_DIR/eigen/"
  echo "== opencv"; rm -rf "$INSTALL_DIR/opencv" "$LIB_ROOT/opencv/build"
  python "$LIB_ROOT/opencv/platforms/js/build_js.py" "$LIB_ROOT/opencv/build" --build_wasm --emscripten_dir "$EMSCRIPTEN_DIR"
  cp -r "$LIB_ROOT/opencv/build" "$INSTALL_DIR/opencv/"
  echo "== sophus"; rm -rf "$LIB_ROOT/Sophus/build"; mkdir -p "$LIB_ROOT/Sophus/build"; cd "$LIB_ROOT/Sophus/build"
  cm -DCMAKE_INSTALL_PREFIX="$INSTALL_DIR/Sophus/" -DEIGEN3_INCLUDE_DIR="$LIB_ROOT/eigen/" -DBUILD_SOPHUS_TESTS=OFF -DBUILD_SOPHUS_EXAMPLES=OFF
  echo "== ceres";  rm -rf "$LIB_ROOT/ceres-solver/build"; mkdir -p "$LIB_ROOT/ceres-solver/build"; cd "$LIB_ROOT/ceres-solver/build"
  cm -DCMAKE_INSTALL_PREFIX="$INSTALL_DIR/ceres-solver/" -DBUILD_EXAMPLES=OFF -DBUILD_TESTING=OFF -DEIGENSPARSE=ON \
     -DCERES_THREADING_MODEL=NO_THREADS -DMINIGLOG=ON -DEigen3_DIR="$LIB_ROOT/eigen/build/"
  find "$INSTALL_DIR/ceres-solver/include" -type f -name '*.h' -exec sed -i 's#glog/logging.h#ceres/internal/miniglog/glog/logging.h#g' {} +
  echo "== opengv"; rm -rf "$LIB_ROOT/opengv/build"; mkdir -p "$LIB_ROOT/opengv/build"; cd "$LIB_ROOT/opengv/build"
  cm -DCMAKE_INSTALL_PREFIX="$INSTALL_DIR/opengv/" -DEIGEN_INCLUDE_DIR="$LIB_ROOT/eigen/"
}

build_slam() {
  mkdir -p "$HERE/src/slam/build"; cd "$HERE/src/slam/build"
  emcmake cmake .. -DCMAKE_TOOLCHAIN_FILE="$TOOLCHAIN" -DDIST_DIR="$HERE/dist" -DCMAKE_BUILD_TYPE="${BUILD_TYPE:-Release}"
  emmake make -j"$JOBS"
  mkdir -p "$HERE/dist"; cp alva_ar.js "$HERE/dist/alva_ar.js"
  # the pages import /alva/alva_ar.js (the JS class AlvaAR comes from src/system.js via --extern-post-js):
  for d in "$HERE/../app/public/alva"; do cp "$HERE/dist/alva_ar.js" "$d/alva_ar.js"; ls -la "$d/alva_ar.js"; done
}

case "${1:-slam}" in
  libs) build_libs ;;
  opengv) LIB_ONLY=1; cd "$LIB_ROOT/opengv"; rm -rf build; mkdir build; cd build; cm -DCMAKE_INSTALL_PREFIX="$INSTALL_DIR/opengv/" -DEIGEN_INCLUDE_DIR="$LIB_ROOT/eigen/" ;;
  slam) build_slam ;;
  all) build_libs; build_slam ;;
  *) echo "usage: $0 [libs|slam|all]"; exit 2 ;;
esac
