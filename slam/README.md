# Modified AlvaAR

The SLAM used by `app/`, from [AlvaAR](https://github.com/alanross/AlvaAR) (GPL-3.0). The changes are listed in the top README.

1. Install Emscripten 3.1.42 in `~/tools/emsdk` and CMake 3.27.9 in `~/tools/cmake-3.27.9-linux-x86_64` (`TOOLS=` chooses another folder). Python 3 is needed too.
2. `./fetch-libs.sh` gets OpenCV, Ceres, Sophus, OpenGV and Eigen into `src/libs/` (from AlvaAR at the commit we started from, with the two changes the script explains).
3. `./build.sh libs` builds them once (10-20 minutes).
4. `./build.sh` builds the SLAM and copies it to `../app/public/alva/alva_ar.js`.
