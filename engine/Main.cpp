#include "App.hpp"

#include "Log.hpp"

#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>

#ifdef _WIN32
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#endif

namespace {

void initPlatformConsole() {
#ifdef _WIN32
    SetConsoleOutputCP(CP_UTF8);
    SetConsoleCP(CP_UTF8);
#endif
}

} // namespace

int main(int argc, char** argv) {
    initPlatformConsole();
    shipai::AppOptions opts{};
    for (int i = 1; i < argc; ++i) {
        if (std::strcmp(argv[i], "--assets") == 0 && i + 1 < argc) {
            opts.looseAssetsDir = argv[++i];
        } else if (std::strcmp(argv[i], "--pak") == 0 && i + 1 < argc) {
            opts.pakPath = argv[++i];
        } else if (std::strcmp(argv[i], "--screenshot") == 0 && i + 1 < argc) {
            opts.screenshotPath = argv[++i];
        } else if (std::strcmp(argv[i], "--view") == 0 && i + 1 < argc) {
            opts.initialView = std::atoi(argv[++i]);
        } else if (std::strcmp(argv[i], "--weather") == 0 && i + 1 < argc) {
            opts.initialWeather = std::atoi(argv[++i]);
        } else if (std::strcmp(argv[i], "--frames") == 0 && i + 1 < argc) {
            opts.maxFrames = std::atoi(argv[++i]);
        } else if (std::strcmp(argv[i], "--third-person") == 0) {
            opts.startThirdPerson = true;
        } else if (std::strcmp(argv[i], "--open-map") == 0) {
            opts.startOpenMap = true;
        } else if (std::strcmp(argv[i], "--open-views") == 0) {
            opts.startOpenViews = true;
        } else if (std::strcmp(argv[i], "--open-help") == 0) {
            opts.startOpenHelp = true;
        } else if (std::strcmp(argv[i], "--no-debug") == 0) {
            opts.startHideDebug = true;
        } else if (std::strcmp(argv[i], "--open-plan") == 0 && i + 1 < argc) {
            opts.startOpenPlanFloor = std::atoi(argv[++i]);
        } else if (std::strcmp(argv[i], "--pos") == 0 && i + 1 < argc) {
            float x = 0.0f, y = 0.0f, z = 0.0f;
            if (std::sscanf(argv[++i], "%f,%f,%f", &x, &y, &z) == 3) {
                opts.hasCustomPose = true;
                opts.customPos = glm::vec3(x, y, z);
            }
        } else if (std::strcmp(argv[i], "--yaw") == 0 && i + 1 < argc) {
            opts.customYaw = static_cast<float>(std::atof(argv[++i]));
        } else if (std::strcmp(argv[i], "--pitch") == 0 && i + 1 < argc) {
            opts.customPitch = static_cast<float>(std::atof(argv[++i]));
        } else if (std::strcmp(argv[i], "--size") == 0 && i + 1 < argc) {
            int w = 0, h = 0;
            if (std::sscanf(argv[++i], "%dx%d", &w, &h) == 2 && w > 0 && h > 0) {
                opts.width = w;
                opts.height = h;
            }
        }
    }

    shipai::App app;
    if (!app.init(argc > 0 ? argv[0] : "", opts)) {
        shipaiLogError("Failed to initialize Shipai client");
        return 1;
    }
    return app.run();
}
