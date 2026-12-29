#pragma once

#include <iostream>
#include <string>
#include <chrono>
#include <Eigen/Core>
#include <opencv2/core.hpp>

/*
   Values                       FAST:       AVERAGE:        ACCURATE:
   ----------------------------------------------------------------------------
   frameMaxCellSize_:           50          45              35
   claheEnabled_:               false       false           true
   mapKeyframeFilteringRatio:   0.9         0.9             0.95
   p3pEnabled_ :                true        false           false
   ----------------------------------------------------------------------------
*/

class State
{

public:
    EIGEN_MAKE_ALIGNED_OPERATOR_NEW

    State(double imgWidth, double imgHeight, int frameMaxNumKeypoints);

    void reset();

    double imgWidth_;
    double imgHeight_;

    bool debug_ = false;

    bool slamReadyForInit_ = false;
    bool slamResetRequested_ = false;

    float minAvgRotationParallax_ = 40.0;

    int frameMaxNumKeypoints_;
    int frameMaxCellSize_ = 35;

    // Image pre-processing
    bool claheEnabled_ = false;
    float claheContrastLimit_ = 3;
    int claheTileSize_ = 50;

    // KLT parameters
    bool kltEnabled_ = true;
    bool kltUsePrior_ = true;
    int kltPyramidLevels_ = 3;
    int kltError_ = 30.0;
    int kltWinSizeWH_ = 9;
    cv::Size kltWinSize_ = cv::Size(kltWinSizeWH_, kltWinSizeWH_);
    float kltMaxFbDistance_ = 0.5;

    // Image features
    int trackerMaxIterations_ = 30;
    float trackerMaxPxPrecision_ = 0.01;
    double extractorMaxQuality_ = 0.001;

    // Map Filtering parameters
    float mapMaxDescriptorDistance_ = 0.2;
    float mapMaxProjectionPxDistance_ = 2.0;
    float mapMaxReprojectionError_ = 3.0;
    float mapKeyframeFilteringRatio_ = 0.95;

    bool multiViewRandomEnabled_ = true;
    float multiViewRansacError_ = 3.0;
    int multiViewRansacNumIterations_ = 100;

    bool p3pEnabled_ = true;

    // webar: relocalization. While lost, match the current image against the map instead of throwing it away.
    int relocMaxLostFrames_ = 200;      // ~10 s at 20 fps, then reset the map as before
    int relocMinInliers_ = 15;
    int relocMaxHamming_ = 64;          // of 256 bits (ORB)
    float relocRatio_ = 0.8f;
    int relocRansacIterations_ = 300;

    // webar: debug counters (why the map was reset, where relocalization stopped)
    int dbgResetInitFewKps_ = 0, dbgResetLostTimeout_ = 0, dbgResetBadInit_ = 0, dbgResetFew3d_ = 0;
    int dbgRelocTry_ = 0, dbgRelocFewPts_ = 0, dbgRelocFewMapPts_ = 0, dbgRelocFewMatches_ = 0, dbgRelocRansac_ = 0, dbgRelocPnp_ = 0;
    int dbgLastMatches_ = 0, dbgLastInliers_ = 0, dbgLastMapPts_ = 0, dbgLastPts_ = 0;

    // Bundle Adjustment Parameters – mostly related to Ceres options
    bool baInverseDepthEnabled_ = true;
    int baMinNumCommonKeypointsObservations_ = 25;

    bool robustCostRefineWithL2_ = true;
    float robustCostThreshold_ = 5.9915;
};
