#include "Cooker.hpp"

#include "Log.hpp"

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
    shipai::CookOptions opts{};
    opts.inputDir = "work/v8/cppExport";
    opts.surfacesDir = "work/v8/webSurfaces";
    opts.shadersDir = "renderer/shaders";
    opts.outputPak = "build/campus.pak";

    for (int i = 1; i < argc; ++i) {
        if (std::strcmp(argv[i], "--in") == 0 && i + 1 < argc) {
            opts.inputDir = argv[++i];
        } else if (std::strcmp(argv[i], "--surfaces") == 0 && i + 1 < argc) {
            opts.surfacesDir = argv[++i];
        } else if (std::strcmp(argv[i], "--shaders") == 0 && i + 1 < argc) {
            opts.shadersDir = argv[++i];
        } else if (std::strcmp(argv[i], "--out") == 0 && i + 1 < argc) {
            opts.outputPak = argv[++i];
        }
    }

    shipaiLogInfo("shipaiCooker: in=%s surfaces=%s shaders=%s out=%s",
                  opts.inputDir.c_str(), opts.surfacesDir.c_str(),
                  opts.shadersDir.c_str(), opts.outputPak.c_str());
    return shipai::runCooker(opts);
}
