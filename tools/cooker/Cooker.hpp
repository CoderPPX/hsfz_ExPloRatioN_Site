#pragma once

#include <string>

namespace shipai {

struct CookOptions {
    std::string inputDir;
    std::string surfacesDir;
    std::string shadersDir;
    std::string outputPak;
};

int runCooker(const CookOptions& opts);

} // namespace shipai
