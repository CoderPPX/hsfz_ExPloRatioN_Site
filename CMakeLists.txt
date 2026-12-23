cmake_minimum_required(VERSION 3.20)

# Compatibility for vendored CMake projects (e.g. libwebp) on CMake 4.x
set(CMAKE_POLICY_VERSION_MINIMUM 3.5 CACHE STRING "Minimum policy version for thirdparty")
set(CMAKE_POLICY_DEFAULT_CMP0069 NEW)

project(ShipaiCampus VERSION 0.1.0 LANGUAGES C CXX)

# Only 64-bit (x64) Windows 10+ and Linux are supported
if(NOT CMAKE_SIZEOF_VOID_P EQUAL 8)
    message(FATAL_ERROR "ShipaiCampus only supports 64-bit (x64) Windows 10+ and Linux.")
endif()

# Strict C++17 across all project targets (no C++20+)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_C_STANDARD 11)
set(CMAKE_C_STANDARD_REQUIRED ON)

# Cross-platform Windows header hygiene
if(WIN32)
    add_compile_definitions(NOMINMAX WIN32_LEAN_AND_MEAN _CRT_SECURE_NO_WARNINGS)
endif()

# Release size & performance optimization: LTO + section GC + strip (applied to thirdparty too)
include(CheckIPOSupported)
check_ipo_supported(RESULT shipaiIpoSupported OUTPUT shipaiIpoError)
if(shipaiIpoSupported)
    set(CMAKE_INTERPROCEDURAL_OPTIMIZATION_RELEASE ON)
    message(STATUS "Release LTO (IPO) enabled")
else()
    message(STATUS "Release LTO (IPO) unavailable: ${shipaiIpoError}")
endif()

if(MSVC)
    add_compile_options($<$<CONFIG:Release>:/Gy> $<$<CONFIG:Release>:/Gw>)
else()
    add_compile_options($<$<CONFIG:Release>:-ffunction-sections> $<$<CONFIG:Release>:-fdata-sections>)
endif()

# ---------------------------------------------------------------------------
# Thirdparty configuration (zero external network downloads)
# ---------------------------------------------------------------------------

# SDL3 (static, disable subsystems not needed by Shipai)
set(SDL_STATIC ON CACHE BOOL "" FORCE)
set(SDL_SHARED OFF CACHE BOOL "" FORCE)
set(SDL_TESTS OFF CACHE BOOL "" FORCE)
set(SDL_TEST_LIBRARY OFF CACHE BOOL "" FORCE)
set(SDL_EXAMPLES OFF CACHE BOOL "" FORCE)
set(SDL_AUDIO OFF CACHE BOOL "" FORCE)
set(SDL_CAMERA OFF CACHE BOOL "" FORCE)
set(SDL_GPU OFF CACHE BOOL "" FORCE)
set(SDL_VULKAN OFF CACHE BOOL "" FORCE)
set(SDL_HAPTIC OFF CACHE BOOL "" FORCE)
set(SDL_JOYSTICK OFF CACHE BOOL "" FORCE)
set(SDL_SENSOR OFF CACHE BOOL "" FORCE)
set(SDL_HIDAPI OFF CACHE BOOL "" FORCE)
set(SDL_DIALOG OFF CACHE BOOL "" FORCE)
add_subdirectory(thirdparty/sdl3 EXCLUDE_FROM_ALL)
if(MSVC)
    # SDL3 appends /GL- to SDL_mslibc.c; skip PCH on it to avoid C4652 with Release /GL
    set_source_files_properties(
        "${CMAKE_SOURCE_DIR}/thirdparty/sdl3/src/stdlib/SDL_mslibc.c"
        DIRECTORY thirdparty/sdl3
        PROPERTIES SKIP_PRECOMPILE_HEADERS ON
    )
endif()

# libwebp (encode + decode only, no CLI tools or extras)
set(WEBP_BUILD_ANIM_UTILS OFF CACHE BOOL "" FORCE)
set(WEBP_BUILD_CWEBP OFF CACHE BOOL "" FORCE)
set(WEBP_BUILD_DWEBP OFF CACHE BOOL "" FORCE)
set(WEBP_BUILD_GIF2WEBP OFF CACHE BOOL "" FORCE)
set(WEBP_BUILD_IMG2WEBP OFF CACHE BOOL "" FORCE)
set(WEBP_BUILD_VWEBP OFF CACHE BOOL "" FORCE)
set(WEBP_BUILD_WEBPINFO OFF CACHE BOOL "" FORCE)
set(WEBP_BUILD_LIBWEBPMUX OFF CACHE BOOL "" FORCE)
set(WEBP_BUILD_WEBPMUX OFF CACHE BOOL "" FORCE)
set(WEBP_BUILD_EXTRAS OFF CACHE BOOL "" FORCE)
set(WEBP_ENABLE_SIMD ON CACHE BOOL "" FORCE)
add_subdirectory(thirdparty/libwebp EXCLUDE_FROM_ALL)

# GLAD2 (OpenGL 4.5 Core loader — linked PRIVATE only to shipaiRenderer!)
add_library(glad STATIC thirdparty/glad/src/gl.c)
target_include_directories(glad PUBLIC thirdparty/glad/include)

# Dear ImGui with official SDL3 + OpenGL3 backends
add_library(imgui STATIC
    thirdparty/imgui/imgui.cpp
    thirdparty/imgui/imgui_draw.cpp
    thirdparty/imgui/imgui_tables.cpp
    thirdparty/imgui/imgui_widgets.cpp
    thirdparty/imgui/backends/imgui_impl_sdl3.cpp
    thirdparty/imgui/backends/imgui_impl_opengl3.cpp
    thirdparty/imgui/misc/cpp/imgui_stdlib.cpp
)
target_include_directories(imgui PUBLIC
    thirdparty/imgui
    thirdparty/imgui/backends
    thirdparty/imgui/misc/cpp
)
target_link_libraries(imgui PUBLIC SDL3::SDL3-static)

# zstd static library (portable C, asm disabled for clean Win64/Linux x64 build)
file(GLOB ZSTD_SOURCES
    thirdparty/zstd/lib/common/*.c
    thirdparty/zstd/lib/compress/*.c
    thirdparty/zstd/lib/decompress/*.c
)
add_library(zstd_static STATIC ${ZSTD_SOURCES})
target_include_directories(zstd_static PUBLIC
    thirdparty/zstd/lib
    thirdparty/zstd/lib/common
)
target_compile_definitions(zstd_static PRIVATE ZSTD_DISABLE_ASM=1)

# MikkTSpace tangent generator
add_library(mikktspace STATIC thirdparty/mikktspace/mikktspace.c)
target_include_directories(mikktspace PUBLIC thirdparty/mikktspace)

# Header-only interface libraries
add_library(glm INTERFACE)
target_include_directories(glm INTERFACE thirdparty/glm)
target_compile_definitions(glm INTERFACE GLM_ENABLE_EXPERIMENTAL GLM_FORCE_RADIANS GLM_FORCE_DEPTH_ZERO_TO_ONE)

add_library(nlohmann_json INTERFACE)
target_include_directories(nlohmann_json INTERFACE thirdparty/nlohmann/include)

add_library(stb INTERFACE)
target_include_directories(stb INTERFACE thirdparty/stb)

add_library(miniaudio INTERFACE)
target_include_directories(miniaudio INTERFACE thirdparty/miniaudio)

# ---------------------------------------------------------------------------
# Project libraries and executables
# ---------------------------------------------------------------------------

# Strict OpenGL isolation: ONLY shipaiRenderer links glad and compiles renderer/
add_library(shipaiRenderer STATIC
    renderer/GlObjects.cpp
    renderer/CampusRenderer.cpp
)
target_include_directories(shipaiRenderer
    PUBLIC
        ${CMAKE_SOURCE_DIR}/common
        ${CMAKE_SOURCE_DIR}/renderer
)
target_link_libraries(shipaiRenderer
    PUBLIC
        glm
    PRIVATE
        glad
        webp
        stb
        nlohmann_json
)
if(UNIX AND NOT APPLE)
    target_link_libraries(shipaiRenderer PRIVATE dl pthread)
endif()

# Warning hygiene for our own code
if(MSVC)
    target_compile_options(shipaiRenderer PRIVATE /W4 /utf-8)
else()
    target_compile_options(shipaiRenderer PRIVATE -Wall -Wextra -Wpedantic)
endif()

# Offline C++ asset cooker (no SDL3 / no OpenGL dependency)
add_executable(shipaiCooker
    tools/cooker/Main.cpp
    tools/cooker/Cooker.cpp
)
target_include_directories(shipaiCooker PRIVATE
    ${CMAKE_SOURCE_DIR}/common
    ${CMAKE_SOURCE_DIR}/tools/cooker
)
target_link_libraries(shipaiCooker PRIVATE
    zstd_static
    webp
    mikktspace
    stb
    nlohmann_json
    glm
)
if(MSVC)
    target_compile_options(shipaiCooker PRIVATE /W4 /utf-8)
    target_link_options(shipaiCooker PRIVATE $<$<CONFIG:Release>:/OPT:REF> $<$<CONFIG:Release>:/OPT:ICF>)
else()
    target_compile_options(shipaiCooker PRIVATE -Wall -Wextra -Wpedantic)
    target_link_options(shipaiCooker PRIVATE $<$<CONFIG:Release>:-Wl,--gc-sections> $<$<CONFIG:Release>:-s>)
endif()
if(UNIX AND NOT APPLE)
    target_link_libraries(shipaiCooker PRIVATE pthread m)
endif()

# Main desktop client
add_executable(shipai
    engine/Main.cpp
    engine/PakArchive.cpp
    engine/SceneData.cpp
    engine/PhysicsWorld.cpp
    engine/CampusWorld.cpp
    engine/AudioEngine.cpp
    engine/StudentSystem.cpp
    engine/UiLayer.cpp
    engine/App.cpp
)
target_include_directories(shipai PRIVATE
    ${CMAKE_SOURCE_DIR}/common
    ${CMAKE_SOURCE_DIR}/engine
    ${CMAKE_SOURCE_DIR}/renderer
)
target_link_libraries(shipai PRIVATE
    shipaiRenderer
    SDL3::SDL3-static
    imgui
    zstd_static
    webp
    glm
    nlohmann_json
    stb
    miniaudio
)
if(MSVC)
    target_compile_options(shipai PRIVATE /W4 /utf-8)
    target_link_options(shipai PRIVATE /SUBSYSTEM:CONSOLE $<$<CONFIG:Release>:/OPT:REF> $<$<CONFIG:Release>:/OPT:ICF>)
else()
    target_compile_options(shipai PRIVATE -Wall -Wextra -Wpedantic)
    target_link_options(shipai PRIVATE $<$<CONFIG:Release>:-Wl,--gc-sections> $<$<CONFIG:Release>:-s>)
endif()
if(UNIX AND NOT APPLE)
    target_link_libraries(shipai PRIVATE pthread dl m)
elseif(MINGW)
    target_link_libraries(shipai PRIVATE ole32)
endif()

# Copy shaders into build dir for dev-mode hot reload (optional helper)
add_custom_target(copy_shaders ALL
    COMMAND ${CMAKE_COMMAND} -E copy_directory
        ${CMAKE_SOURCE_DIR}/renderer/shaders
        ${CMAKE_BINARY_DIR}/shaders
    COMMENT "Copying GLSL shaders to build/shaders"
)
add_dependencies(shipai copy_shaders)

# Explicit non-default asset cooking target (does NOT run during normal builds)
find_program(NODE_EXECUTABLE node)
if(NODE_EXECUTABLE)
    add_custom_target(cook_assets
        COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tools/cook.mjs
            --cooker $<TARGET_FILE:shipaiCooker>
            --out ${CMAKE_BINARY_DIR}/campus.pak
        DEPENDS shipaiCooker
        WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}
        COMMENT "Exporting Lv.2 campus assets and cooking campus.pak"
        USES_TERMINAL
    )
    add_custom_target(package_single_file
        COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tools/packSingleFile.mjs
            --exe $<TARGET_FILE:shipai>
            --pak ${CMAKE_BINARY_DIR}/campus.pak
            --out ${CMAKE_BINARY_DIR}/shipai-standalone$<TARGET_FILE_SUFFIX:shipai>
        DEPENDS shipai cook_assets
        WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}
        COMMENT "Appending campus.pak footer to build standalone single-file executable"
        USES_TERMINAL
    )
endif()
