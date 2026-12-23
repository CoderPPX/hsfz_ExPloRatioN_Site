#pragma once

#include <cstdarg>
#include <cstdio>
#include <cstdlib>

namespace shipai {

inline void logMessage(const char* level, const char* fmt, ...) {
    std::fprintf(stderr, "[%s] ", level);
    va_list args;
    va_start(args, fmt);
    std::vfprintf(stderr, fmt, args);
    va_end(args);
    std::fprintf(stderr, "\n");
    std::fflush(stderr);
}

} // namespace shipai

#define shipaiLogInfo(...)  ::shipai::logMessage("INFO", __VA_ARGS__)
#define shipaiLogWarn(...)  ::shipai::logMessage("WARN", __VA_ARGS__)
#define shipaiLogError(...) ::shipai::logMessage("ERR ", __VA_ARGS__)

#define SHIPAI_ASSERT(cond, ...)                                               \
    do {                                                                       \
        if (!(cond)) {                                                         \
            shipaiLogError("Assertion failed (%s:%d): %s", __FILE__, __LINE__, \
                           #cond);                                             \
            std::abort();                                                      \
        }                                                                      \
    } while (0)
