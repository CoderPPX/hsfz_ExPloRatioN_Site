#include "App.hpp"

#include "Log.hpp"

#include <SDL3/SDL.h>
#include <glm/gtc/constants.hpp>
#include <glm/gtc/matrix_transform.hpp>

#include <algorithm>
#include <cmath>
#include <filesystem>

namespace shipai {

namespace {

std::filesystem::path findShaderDir(const char* argv0) {
    std::error_code ec;
    const auto exePath = PakArchive::executablePath(argv0);
    const auto exeDir = exePath.empty() ? std::filesystem::current_path(ec) : exePath.parent_path();

    for (const auto& candidate : {
             exeDir / "shaders",
             std::filesystem::current_path(ec) / "build" / "shaders",
             std::filesystem::current_path(ec) / "renderer" / "shaders",
             std::filesystem::path("shaders"),
         }) {
        if (std::filesystem::is_directory(candidate, ec) &&
            std::filesystem::is_regular_file(candidate / "campus.frag", ec)) {
            return candidate;
        }
    }
    return exeDir / "shaders";
}

} // namespace

App::~App() {
    shutdown();
}

void App::showToast(const std::string& msg) {
    m_toastText = msg;
    m_toastTimer = 2.6f;
}

void App::setMouseCaptured(bool captured) {
    if (m_mouseLook == captured) return;
    m_mouseLook = captured;
    m_ui.setMouseCaptured(captured);

    if (!m_window) return;
    int winW = 0, winH = 0;
    SDL_GetWindowSize(m_window, &winW, &winH);
    const float cx = static_cast<float>(winW) * 0.5f;
    const float cy = static_cast<float>(winH) * 0.5f;

    if (captured) {
        SDL_SetWindowRelativeMouseMode(m_window, true);
        SDL_SetWindowMouseGrab(m_window, true);
        SDL_HideCursor();
        m_usingWarpFallback = !SDL_GetWindowRelativeMouseMode(m_window);
        m_ignoreNextMotion = 2;
        if (m_usingWarpFallback && winW > 0 && winH > 0) {
            SDL_WarpMouseInWindow(m_window, cx, cy);
        }
        shipaiLogInfo("Mouse captured (relative=%s)", m_usingWarpFallback ? "fallback-warp" : "yes");
    } else {
        SDL_SetWindowRelativeMouseMode(m_window, false);
        SDL_SetWindowMouseGrab(m_window, false);
        SDL_ShowCursor();
        m_usingWarpFallback = false;
        m_ignoreNextMotion = 0;
        if (winW > 0 && winH > 0) {
            SDL_WarpMouseInWindow(m_window, cx, cy);
            m_ui.syncMousePos(cx, cy);
        } else {
            float mx = 0.0f, my = 0.0f;
            SDL_GetMouseState(&mx, &my);
            m_ui.syncMousePos(mx, my);
        }
        shipaiLogInfo("Mouse released");
    }
}

bool App::init(const char* argv0, const AppOptions& opts) {
    m_opts = opts;

    if (!m_archive.openAuto(argv0, opts.looseAssetsDir, opts.pakPath)) {
        return false;
    }

    std::string campusJson;
    if (m_archive.readText("CampusData.json", campusJson)) {
        m_sceneData.loadFromJson(campusJson);
        m_world.loadFromCampusJson(campusJson);
    } else {
        shipaiLogWarn("CampusData.json missing in archive");
    }
    m_collectedSites.assign(m_sceneData.sites().size(), 0);

    if (!SDL_Init(SDL_INIT_VIDEO | SDL_INIT_EVENTS)) {
        shipaiLogError("SDL_Init failed: %s", SDL_GetError());
        return false;
    }

    SDL_GL_SetAttribute(SDL_GL_CONTEXT_PROFILE_MASK, SDL_GL_CONTEXT_PROFILE_CORE);
    SDL_GL_SetAttribute(SDL_GL_CONTEXT_MAJOR_VERSION, 4);
    SDL_GL_SetAttribute(SDL_GL_CONTEXT_MINOR_VERSION, 5);
#ifndef NDEBUG
    SDL_GL_SetAttribute(SDL_GL_CONTEXT_FLAGS, SDL_GL_CONTEXT_DEBUG_FLAG);
#endif
    SDL_GL_SetAttribute(SDL_GL_DOUBLEBUFFER, 1);
    SDL_GL_SetAttribute(SDL_GL_DEPTH_SIZE, 24);
    SDL_GL_SetAttribute(SDL_GL_STENCIL_SIZE, 8);
    SDL_GL_SetAttribute(SDL_GL_FRAMEBUFFER_SRGB_CAPABLE, 1);

    const SDL_WindowFlags winFlags = SDL_WINDOW_OPENGL | SDL_WINDOW_RESIZABLE | SDL_WINDOW_HIGH_PIXEL_DENSITY;
    m_window = SDL_CreateWindow("聚清漫游 · 石牌校区",
                                opts.width, opts.height, winFlags);
    if (!m_window) {
        shipaiLogError("SDL_CreateWindow failed: %s", SDL_GetError());
        return false;
    }

    m_glContext = SDL_GL_CreateContext(m_window);
    if (!m_glContext) {
        shipaiLogError("SDL_GL_CreateContext failed: %s", SDL_GetError());
        return false;
    }
    SDL_GL_MakeCurrent(m_window, static_cast<SDL_GLContext>(m_glContext));
    SDL_GL_SetSwapInterval(opts.screenshotPath.empty() ? 1 : 0);

    const auto readFn = [this](const std::string& path, std::vector<uint8_t>& out) {
        return m_archive.readEntry(path, out);
    };

    const auto shaderDir = findShaderDir(argv0);
    shipaiLogInfo("Using shader dir: %s (with pak fallback)", shaderDir.string().c_str());
    if (!m_renderer.initGl(reinterpret_cast<GlProcLoader>(&SDL_GL_GetProcAddress), shaderDir, readFn)) {
        return false;
    }

    if (!m_renderer.loadScene(readFn, m_sceneBounds)) {
        return false;
    }

    m_world.bindSceneNodes(m_renderer, m_sceneBounds);

    std::vector<uint8_t> studentsBytes;
    std::string schoolDayJson;
    if (m_archive.readEntry("Students.bytes", studentsBytes) &&
        m_archive.readText("SchoolDay.json", schoolDayJson)) {
        std::vector<StudentModelData> studentModels;
        if (m_students.load(studentsBytes, schoolDayJson, studentModels)) {
            m_renderer.uploadStudentAssets(studentModels);
        }
    }

    if (!m_ui.init(m_window, m_glContext)) {
        return false;
    }

    m_audio.init();

    m_avatar.firstPerson = !opts.startThirdPerson;
    m_avatar.flyMode = false;

    if (opts.hasCustomPose) {
        m_avatar.pos = opts.customPos;
        m_avatar.yaw = opts.customYaw;
        m_avatar.pitch = opts.customPitch;
        m_fovYDeg = 52.0f;
        applyWeather(opts.initialWeather >= 0 ? opts.initialWeather : 0);
    } else if (!m_sceneData.views().empty()) {
        const int idx = std::clamp(opts.initialView, 0,
                                   static_cast<int>(m_sceneData.views().size()) - 1);
        applyViewpoint(idx);
        if (opts.startThirdPerson) {
            m_avatar.firstPerson = false;
        }
    } else {
        applyWeather(0);
    }
    if (opts.initialWeather >= 0) {
        applyWeather(opts.initialWeather);
    }
    m_showDebug = !opts.startHideDebug;
    if (opts.startOpenMap) {
        m_showMap = true;
        m_showFloorPlan = false;
        m_showViews = false;
        m_showHelp = false;
    } else if (opts.startOpenPlanFloor >= 1 && opts.startOpenPlanFloor <= 6) {
        m_showFloorPlan = true;
        m_showMap = false;
        m_showViews = false;
        m_showHelp = false;
        m_selectedPlanFloor = opts.startOpenPlanFloor;
    } else if (opts.startOpenViews) {
        m_showViews = true;
        m_showMap = false;
        m_showFloorPlan = false;
        m_showHelp = false;
    } else if (opts.startOpenHelp) {
        m_showHelp = true;
        m_showMap = false;
        m_showFloorPlan = false;
        m_showViews = false;
    }
    // Silently resolve starting place & mark starting site footprint
    {
        const PlaceInfo info = m_sceneData.describePlace(m_avatar.pos);
        m_placeName = info.name;
        if (info.siteIndex >= 0) {
            markSiteCollected(info.siteIndex, false);
        }
    }
    m_world.updateAvatarTransform(m_avatar, m_renderer, m_sceneBounds);
    return true;
}

void App::applyViewpoint(int index) {
    const auto& views = m_sceneData.views();
    if (views.empty()) return;
    m_currentView = std::clamp(index, 0, static_cast<int>(views.size()) - 1);
    const auto& vp = views[m_currentView];
    m_avatar.seated = false;
    m_avatar.seatIndex = -1;
    m_avatar.firstPerson = true;
    m_avatar.flyMode = false;
    m_avatar.pos = vp.pos;
    m_avatar.yaw = vp.yaw;
    // views.js stores pitch > 0 looking down (Three.js -pitch); C++ forward.y uses +sin(pitch)
    m_avatar.pitch = -vp.pitch;
    m_fovYDeg = std::clamp(2.0f * glm::degrees(std::atan(std::tan(glm::radians(32.0f)) / std::max(vp.lens, 0.7f))),
                           18.0f, 78.0f);

    if (vp.name.find("食堂") != std::string::npos) {
        m_world.setCanteenDividers(m_currentView == 35, m_renderer, m_sceneBounds);
    }
    m_world.setChessClub(vp.name.find("棋艺社") != std::string::npos, m_renderer, m_sceneBounds);
    if (m_currentView == 10 || m_currentView == 16 ||
        vp.name.rfind("舞台", 0) == 0 ||
        vp.name.rfind("体育馆 · ", 0) == 0 ||
        vp.name.rfind("礼堂 · ", 0) == 0) {
        m_world.setAuditoriumShow(m_currentView != 10 && m_currentView != 16, m_renderer, m_sceneBounds);
    }
    if (vp.flag == 0 || vp.flag == 1) {
        m_world.setGraduationBanners(vp.flag == 1, m_renderer, m_sceneBounds);
    }
    if (m_currentView >= 104) {
        m_world.openNearbyBalconyDoor(m_avatar.pos, m_renderer, m_sceneBounds);
    }

    applyWeather(vp.weather);
    m_world.updateAvatarTransform(m_avatar, m_renderer, m_sceneBounds);
    shipaiLogInfo("Viewpoint [%d]: %s (%.2f, %.2f, %.2f) yaw=%.3f pitch=%.3f fov=%.1f",
                  m_currentView, vp.name.c_str(), m_avatar.pos.x, m_avatar.pos.y, m_avatar.pos.z,
                  m_avatar.yaw, m_avatar.pitch, m_fovYDeg);
}

void App::applySite(int index) {
    const auto& sites = m_sceneData.sites();
    if (index < 0 || static_cast<std::size_t>(index) >= sites.size()) return;
    const auto& s = sites[index];
    if (index == 13) {
        m_world.setCanteenDividers(false, m_renderer, m_sceneBounds);
    }
    float guessY = 0.069f;
    if (index == 6) {
        guessY = 2.469f;
    } else if (index == 24 || index == 25) {
        guessY = 2.229f;
    } else if (index == 18 || index == 20 || index == 23) {
        guessY = 0.429f;
    } else if (s.floor > 1) {
        guessY = static_cast<float>(s.floor - 1) * 4.05f;
    } else if (s.floor == 1) {
        guessY = 4.05f + 0.14f;
    }
    m_avatar.seated = false;
    m_avatar.seatIndex = -1;
    m_avatar.pos = glm::vec3(s.xz.x, m_world.physics().sampleHeight(s.xz.x, s.xz.y, guessY), s.xz.y);
    m_avatar.yaw = s.yaw;
    m_avatar.pitch = (index == 12) ? 0.097f : (index == 14 ? -0.22f : (s.floor > 0 ? -0.06f : -0.012f));
    m_fovYDeg = 52.0f;
    m_showMap = false;
    m_showFloorPlan = false;
    m_showViews = false;
    m_showHelp = false;
    markSiteCollected(index, false);
    m_placeName = s.name;
    showToast("已传送至：" + s.name);
}

int App::inferCurrentPlanFloor() const {
    if (m_avatar.pos.y > 3.65f) {
        return std::clamp(static_cast<int>(std::round(m_avatar.pos.y / 4.05f)) + 1, 2, 6);
    }
    return (std::fabs(m_avatar.pos.x) > 26.0f && m_avatar.pos.z > -33.0f && m_avatar.pos.z < 40.0f) ? 1 : 2;
}

void App::applyClassroom(int side, int bayIndex, int floor2To6) {
    if (floor2To6 < 2 || floor2To6 > 6 || bayIndex < 0 || bayIndex > 4) return;
    const CampusRoom* room = m_sceneData.findRoom(side, bayIndex);
    if (!room) return;
    const float guessY = static_cast<float>(floor2To6 - 1) * 4.05f + 0.14f;
    m_avatar.seated = false;
    m_avatar.seatIndex = -1;
    m_avatar.flyMode = false;
    m_avatar.firstPerson = true;
    m_avatar.pos = glm::vec3(
        room->entryXz.x,
        m_world.physics().sampleHeight(room->entryXz.x, room->entryXz.y, guessY),
        room->entryXz.y);
    m_avatar.yaw = room->yaw;
    m_avatar.pitch = -0.065f;
    m_fovYDeg = 52.0f;
    m_showFloorPlan = false;
    m_showMap = false;
    m_showViews = false;
    m_showHelp = false;
    m_world.updateAvatarTransform(m_avatar, m_renderer, m_sceneBounds);
    const std::string wingPrefix = side > 0 ? "东 " : "西 ";
    const std::string roomNum = std::to_string(floor2To6 * 100 + bayIndex + 1);
    const std::string& label = room->classLabels[static_cast<std::size_t>(floor2To6 - 2)];
    showToast("已进入：" + wingPrefix + roomNum + (label.empty() ? "" : (" · " + label)));
}

bool App::anyModalOpen() const {
    return m_showMap || m_showFloorPlan || m_showViews || m_showHelp ||
           m_world.activeModal() != ActiveModal::None;
}

void App::cycleWeather() {
    applyWeather((m_weatherMode + 1) % 4);
    static const char* kLabels[] = {"晴朗 · 09:40", "落日 · 17:42", "阵雨 · 15:10", "雨夜 · 20:15"};
    showToast(kLabels[std::clamp(m_weatherMode, 0, 3)]);
}

void App::toggleFullscreen() {
    if (!m_window) return;
    const bool next = !m_isFullscreen;
    if (SDL_SetWindowFullscreen(m_window, next)) {
        m_isFullscreen = next;
    } else {
        shipaiLogWarn("SDL_SetWindowFullscreen failed: %s", SDL_GetError());
    }
}

void App::markSiteCollected(int index, bool notify) {
    const auto& sites = m_sceneData.sites();
    if (index < 0 || static_cast<std::size_t>(index) >= sites.size() ||
        static_cast<std::size_t>(index) >= m_collectedSites.size()) {
        return;
    }
    if (m_collectedSites[static_cast<std::size_t>(index)] != 0) return;
    m_collectedSites[static_cast<std::size_t>(index)] = 1;
    if (notify) {
        int count = 0;
        for (uint8_t c : m_collectedSites) count += (c != 0 ? 1 : 0);
        if (count == static_cast<int>(sites.size())) {
            showToast("校园足迹已集齐！");
        } else {
            showToast("收集足迹 · " + sites[static_cast<std::size_t>(index)].name +
                      " (" + std::to_string(count) + "/" + std::to_string(sites.size()) + ")");
        }
    }
}

void App::updateFootprints(float dt) {
    m_footprintCheckTimer -= dt;
    if (m_footprintCheckTimer > 0.0f) return;
    m_footprintCheckTimer = 0.25f;

    if (m_avatar.flyMode) {
        m_placeName = "校园鸟瞰";
        return;
    }
    const PlaceInfo info = m_sceneData.describePlace(m_avatar.pos);
    m_placeName = info.name;
    if (info.siteIndex >= 0) {
        markSiteCollected(info.siteIndex, true);
    }
}

void App::applyWeather(int weatherMode) {
    m_weatherMode = std::clamp(weatherMode, 0, 3);
    switch (m_weatherMode) {
    case 0:
        m_nightFactor = 0.0f; m_duskFactor = 0.0f; m_rainFactor = 0.0f;
        m_sunDir = glm::normalize(glm::vec3(109.0f, 186.0f, 102.0f));
        break;
    case 1:
        m_nightFactor = 0.15f; m_duskFactor = 1.0f; m_rainFactor = 0.0f;
        m_sunDir = glm::normalize(glm::vec3(-0.78f, 0.20f, 0.58f));
        break;
    case 2:
        m_nightFactor = 0.12f; m_duskFactor = 0.0f; m_rainFactor = 0.9f;
        m_sunDir = glm::normalize(glm::vec3(0.32f, 0.65f, 0.45f));
        break;
    case 3:
        m_nightFactor = 1.0f; m_duskFactor = 0.0f; m_rainFactor = 1.0f;
        m_sunDir = glm::normalize(glm::vec3(-0.35f, 0.50f, -0.60f));
        break;
    }
    m_audio.setRainLevel(m_rainFactor);
}

void App::updateCameraAndMovement(float dt) {
    if (m_toastTimer > 0.0f) {
        m_toastTimer -= dt;
        if (m_toastTimer <= 0.0f) m_toastText.clear();
    }
    if ((!m_mouseLook && m_ui.wantCaptureKeyboard()) || m_avatar.seated) {
        m_avatar.moveSpeed = 0.0f;
        return;
    }

    const bool* keys = SDL_GetKeyboardState(nullptr);
    // Arrow keys provide smooth keyboard look fallback
    constexpr float kArrowTurnSpeed = 1.85f;
    if (keys[SDL_SCANCODE_LEFT])  m_avatar.yaw -= kArrowTurnSpeed * dt;
    if (keys[SDL_SCANCODE_RIGHT]) m_avatar.yaw += kArrowTurnSpeed * dt;
    if (keys[SDL_SCANCODE_UP])    m_avatar.pitch = std::clamp(m_avatar.pitch + kArrowTurnSpeed * 0.7f * dt, -1.48f, 1.48f);
    if (keys[SDL_SCANCODE_DOWN])  m_avatar.pitch = std::clamp(m_avatar.pitch - kArrowTurnSpeed * 0.7f * dt, -1.48f, 1.48f);

    const bool sprint = keys[SDL_SCANCODE_LSHIFT] || keys[SDL_SCANCODE_RSHIFT];
    const float speed = m_avatar.flyMode ? (sprint ? 26.0f : 10.0f) : (sprint ? 8.2f : 4.2f);

    const float cp = std::cos(m_avatar.pitch);
    const glm::vec3 forward(std::sin(m_avatar.yaw) * cp, std::sin(m_avatar.pitch), -std::cos(m_avatar.yaw) * cp);
    const glm::vec3 flatFwd(std::sin(m_avatar.yaw), 0.0f, -std::cos(m_avatar.yaw));
    const glm::vec3 right(std::cos(m_avatar.yaw), 0.0f, std::sin(m_avatar.yaw));

    glm::vec3 move(0.0f);
    if (m_avatar.flyMode) {
        if (keys[SDL_SCANCODE_W]) move += forward;
        if (keys[SDL_SCANCODE_S]) move -= forward;
        if (keys[SDL_SCANCODE_D]) move += right;
        if (keys[SDL_SCANCODE_A]) move -= right;
        if (keys[SDL_SCANCODE_E] || keys[SDL_SCANCODE_SPACE]) move.y += 1.0f;
        if (keys[SDL_SCANCODE_Q]) move.y -= 1.0f;
        const float len = glm::length(move);
        if (len > 1e-4f) {
            m_avatar.pos += (move / len) * (speed * dt);
            m_avatar.moveSpeed = speed;
        } else {
            m_avatar.moveSpeed = 0.0f;
        }
        m_avatar.grounded = false;
    } else {
        if (keys[SDL_SCANCODE_W]) move += flatFwd;
        if (keys[SDL_SCANCODE_S]) move -= flatFwd;
        if (keys[SDL_SCANCODE_D]) move += right;
        if (keys[SDL_SCANCODE_A]) move -= right;
        const float len = glm::length(move);
        if (len > 1e-4f) {
            const glm::vec3 vel = (move / len) * (speed * dt);
            m_world.physics().movePlayer(m_avatar.pos, vel.x, vel.z);
            m_avatar.moveSpeed = speed;
            m_avatar.walkPhase += dt * (sprint ? 12.5f : 8.5f);
            m_stepTimer -= dt;
            if (m_stepTimer <= 0.0f) {
                m_audio.playFootstep();
                m_stepTimer = sprint ? 0.30f : 0.44f;
            }
        } else {
            m_avatar.moveSpeed = 0.0f;
        }
        m_avatar.grounded = true;
    }
}

void App::renderSingleFrame(float dt) {
    int drawableW = 0, drawableH = 0;
    SDL_GetWindowSizeInPixels(m_window, &drawableW, &drawableH);
    if (drawableW <= 0 || drawableH <= 0) return;

    m_world.tick(dt, m_avatar, m_students, m_renderer, m_sceneBounds);
    updateFootprints(dt);
    if (m_world.consumeLiftDing()) m_audio.playLiftDing();
    if (m_world.consumeDoorSfx()) m_audio.playDoor();

    const float aspect = static_cast<float>(drawableW) / static_cast<float>(drawableH);
    const float cp = std::cos(m_avatar.pitch);
    const glm::vec3 forward(std::sin(m_avatar.yaw) * cp, std::sin(m_avatar.pitch), -std::cos(m_avatar.yaw) * cp);
    const float eyeH = m_avatar.seated ? 1.15f : 1.55f;
    const glm::vec3 eyePivot = m_avatar.pos + glm::vec3(0.0f, eyeH, 0.0f);

    glm::vec3 camPos = eyePivot;
    if (!m_avatar.firstPerson) {
        const glm::vec3 backDir = -forward;
        const float allowed = m_world.physics().cameraLimit(eyePivot, backDir, m_thirdPersonDist, m_avatar.seated);
        camPos = eyePivot + backDir * std::max(0.45f, allowed) + glm::vec3(0.0f, 0.28f, 0.0f);
    }

    const glm::mat4 view = glm::lookAt(camPos, camPos + forward, glm::vec3(0.0f, 1.0f, 0.0f));
    const glm::mat4 proj = makeReverseZPerspective(glm::radians(m_fovYDeg), aspect, 0.12f, 1600.0f);
    const glm::mat4 viewProj = proj * view;

    m_frustum.updateReverseZ(viewProj);
    m_students.update(dt, camPos, m_frustum, m_studentFrame, m_world.auditoriumShowOn());

    FrameParams params{};
    params.view = view;
    params.proj = proj;
    params.viewProj = viewProj;
    params.cameraPos = camPos;
    params.cameraForward = forward;
    params.cameraUp = glm::vec3(0.0f, 1.0f, 0.0f);
    params.sunDir = m_sunDir;
    params.fovYRad = glm::radians(m_fovYDeg);
    params.nearZ = 0.12f;
    params.farZ = 1600.0f;
    params.viewportW = drawableW;
    params.viewportH = drawableH;
    params.timeSec = m_timeSec;
    params.nightFactor = m_nightFactor;
    params.duskFactor = m_duskFactor;
    params.rainFactor = m_rainFactor;
    params.students = &m_studentFrame;
    params.hideAvatarInMainPass = m_avatar.firstPerson;
    params.enableGtao = m_enableGtao;
    params.enableBloom = m_enableBloom;
    params.visibleNodes.reserve(m_sceneBounds.nodes.size());

    for (uint32_t i = 0; i < m_sceneBounds.nodeCount; ++i) {
        const auto& nb = m_sceneBounds.nodes[i];
        if (!nb.visibleDefault || nb.chunkType == 0 || nb.chunkIndex < 0) continue;
        if (m_frustum.intersectsAabb(nb.aabbMin, nb.aabbMax)) {
            params.visibleNodes.push_back(i);
        }
    }

    m_renderer.renderFrame(params);

    m_renderer.prepareForImGui(drawableW, drawableH);
    m_ui.beginFrame();

    UiFrameState uiState{};
    uiState.fps = m_fpsSmooth;
    uiState.frameMs = m_lastFrameMs;
    uiState.currentViewIndex = m_currentView;
    uiState.views = &m_sceneData.views();
    uiState.sites = &m_sceneData.sites();
    uiState.rooms = &m_sceneData.rooms();
    uiState.collectedSites = &m_collectedSites;
    uiState.avatar = &m_avatar;
    uiState.weatherMode = m_weatherMode;
    uiState.showHud = m_showHud;
    uiState.showDebug = m_showDebug;
    uiState.showMap = m_showMap;
    uiState.showFloorPlan = m_showFloorPlan;
    uiState.showViews = m_showViews;
    uiState.showHelp = m_showHelp;
    uiState.isFullscreen = m_isFullscreen;
    uiState.placeName = m_avatar.flyMode ? "校园鸟瞰" : m_placeName;
    uiState.activeLiftFloor = m_avatar.activeLiftIndex >= 0
        ? std::clamp(static_cast<int>(std::round(m_avatar.pos.y / 4.05f)), 0, 5) : -1;
    uiState.selectedPlanFloor = m_selectedPlanFloor;
    uiState.audioMuted = m_audio.isMuted();
    uiState.audioAvailable = m_audio.isAvailable();
    uiState.mouseCaptured = m_mouseLook;
    uiState.gtaoEnabled = m_enableGtao;
    uiState.bloomEnabled = m_enableBloom;
    uiState.renderStats = &m_renderer.stats();
    uiState.assetSourceLabel = m_archive.sourceKindLabel();
    uiState.prompt = m_world.evaluatePrompt(m_avatar, m_students);
    uiState.toastText = m_toastText;
    uiState.world = &m_world;
    uiState.mapCampusTex = m_renderer.getUiTexture("map_campus");
    for (int f = 0; f < 6; ++f) {
        uiState.planFloorTex[f] = m_renderer.getUiTexture("plan_" + std::to_string(f + 1) + "f");
    }
    m_ui.buildHud(uiState);
    m_ui.render();

    m_showDebug = uiState.showDebug;
    m_showMap = uiState.showMap;
    m_showFloorPlan = uiState.showFloorPlan;
    m_showViews = uiState.showViews;
    m_showHelp = uiState.showHelp;
    if (uiState.requestSelectPlanFloor >= 1 && uiState.requestSelectPlanFloor <= 6) {
        m_selectedPlanFloor = uiState.requestSelectPlanFloor;
    }
    if (uiState.requestSelectView) {
        applyViewpoint(uiState.requestedViewIndex);
        m_showViews = false;
        m_showMap = false;
        m_showFloorPlan = false;
        m_showHelp = false;
    }
    if (uiState.requestTeleportSite) applySite(uiState.requestedSiteIndex);
    if (uiState.requestTeleportRoom) {
        applyClassroom(uiState.requestedRoomSide, uiState.requestedRoomBay, uiState.requestedRoomFloor);
    }
    if (uiState.requestWeatherChange) applyWeather(uiState.requestedWeatherMode);
    if (uiState.requestCycleWeather) cycleWeather();
    if (uiState.requestReloadShaders) {
        m_renderer.reloadShaders();
        showToast("已热重载 GLSL 着色器");
    }
    if (uiState.requestToggleFirstPerson) m_avatar.firstPerson = !m_avatar.firstPerson;
    if (uiState.requestToggleFly) {
        m_avatar.flyMode = !m_avatar.flyMode;
        if (!m_avatar.flyMode) {
            m_avatar.pos.y = m_world.physics().sampleHeight(m_avatar.pos.x, m_avatar.pos.z, m_avatar.pos.y);
            showToast("步行碰撞模式");
        } else {
            showToast("飞行俯瞰模式");
        }
    }
    if (uiState.requestToggleDebug) m_showDebug = !m_showDebug;
    if (uiState.requestToggleFullscreen) toggleFullscreen();
    if (uiState.requestToggleMap) {
        m_showMap = !m_showMap;
        if (m_showMap) { m_showFloorPlan = false; m_showViews = false; m_showHelp = false; }
    }
    if (uiState.requestToggleFloorPlan) {
        m_showFloorPlan = !m_showFloorPlan;
        if (m_showFloorPlan) {
            m_showMap = false;
            m_showViews = false;
            m_showHelp = false;
            m_selectedPlanFloor = inferCurrentPlanFloor();
        }
    }
    if (uiState.requestToggleViews) {
        m_showViews = !m_showViews;
        if (m_showViews) { m_showMap = false; m_showFloorPlan = false; m_showHelp = false; }
    }
    if (uiState.requestToggleHelp) {
        m_showHelp = !m_showHelp;
        if (m_showHelp) { m_showMap = false; m_showFloorPlan = false; m_showViews = false; }
    }
    if (uiState.requestInteract && !anyModalOpen()) {
        const auto prompt = m_world.evaluatePrompt(m_avatar, m_students);
        std::string fb;
        if (m_world.triggerInteract(m_avatar, m_students, prompt, fb) && !fb.empty()) {
            showToast(fb);
        }
    }
    if (uiState.requestFaceLiftDoor) {
        m_avatar.firstPerson = true;
        m_avatar.yaw = m_avatar.pos.x > 0.0f ? (glm::pi<float>() * 0.5f) : (-glm::pi<float>() * 0.5f);
        m_avatar.pitch = -0.015f;
        m_fovYDeg = 52.0f;
    }
    if (uiState.requestReturnHome) applySite(0);
    if (anyModalOpen()) {
        setMouseCaptured(false);
    }
    if (uiState.requestToggleMute) m_audio.setMuted(!m_audio.isMuted());
    if (uiState.requestToggleGtao) m_enableGtao = !m_enableGtao;
    if (uiState.requestToggleBloom) m_enableBloom = !m_enableBloom;
    if (uiState.requestToggleBanners) m_world.setGraduationBanners(!m_world.graduationBannersOn(), m_renderer, m_sceneBounds);
    if (uiState.requestToggleShow) m_world.setAuditoriumShow(!m_world.auditoriumShowOn(), m_renderer, m_sceneBounds);
    if (uiState.requestToggleChess) m_world.setChessClub(!m_world.chessClubOn(), m_renderer, m_sceneBounds);
    if (uiState.requestToggleDividers) m_world.setCanteenDividers(!m_world.canteenDividersOn(), m_renderer, m_sceneBounds);
    if (uiState.requestLiftFloor > 0) m_world.commandLift(uiState.requestLiftFloor, m_avatar);
    if (uiState.requestCardBeep) m_audio.playCardBeep();
    if (uiState.requestWaterPour) m_audio.playWaterPour();
    if (uiState.requestUiClick) m_audio.playUiClick();
    if (uiState.requestQuit) m_running = false;

    m_frameIndex++;
    if (!m_opts.screenshotPath.empty() && m_opts.maxFrames > 0 && m_frameIndex >= m_opts.maxFrames) {
        m_renderer.saveFramebufferPng(m_opts.screenshotPath, drawableW, drawableH);
        m_running = false;
    }

    SDL_GL_SwapWindow(m_window);
    m_timeSec += dt;
}

int App::run() {
    uint64_t prevTicks = SDL_GetPerformanceCounter();
    const double freq = static_cast<double>(SDL_GetPerformanceFrequency());

    while (m_running) {
        SDL_Event event{};
        while (SDL_PollEvent(&event)) {
            // Check 3D scene pointer-lock click BEFORE forwarding MOUSE_BUTTON_DOWN to ImGui
            // so ImGui never receives an unmatched button press when entering mouse look.
            if (event.type == SDL_EVENT_MOUSE_BUTTON_DOWN &&
                (event.button.button == SDL_BUTTON_LEFT || event.button.button == SDL_BUTTON_RIGHT) &&
                !m_mouseLook && !anyModalOpen() &&
                !m_ui.isPointOverUi(event.button.x, event.button.y)) {
                setMouseCaptured(true);
                continue;
            }
            m_ui.processEvent(event);
            if (event.type == SDL_EVENT_QUIT) {
                m_running = false;
            } else if (event.type == SDL_EVENT_WINDOW_FOCUS_LOST ||
                       event.type == SDL_EVENT_WINDOW_MINIMIZED) {
                setMouseCaptured(false);
            } else if (event.type == SDL_EVENT_KEY_DOWN && !event.key.repeat) {
                const auto sc = event.key.scancode;
                if (sc == SDL_SCANCODE_ESCAPE) {
                    if (m_world.activeModal() != ActiveModal::None) {
                        m_world.setActiveModal(ActiveModal::None);
                    } else if (m_showMap) {
                        m_showMap = false;
                    } else if (m_showFloorPlan) {
                        m_showFloorPlan = false;
                    } else if (m_showViews) {
                        m_showViews = false;
                    } else if (m_showHelp) {
                        m_showHelp = false;
                    } else if (m_mouseLook) {
                        setMouseCaptured(false);
                        showToast("鼠标已释放 · 点击画面恢复视角控制");
                    }
                } else if (sc == SDL_SCANCODE_F3) {
                    m_showDebug = !m_showDebug;
                } else if (sc == SDL_SCANCODE_F5) {
                    m_renderer.reloadShaders();
                    showToast("已热重载 GLSL 着色器");
                } else if (sc == SDL_SCANCODE_F11) {
                    toggleFullscreen();
                } else if (m_mouseLook || !m_ui.wantCaptureKeyboard()) {
                    if (sc == SDL_SCANCODE_H) m_showHud = !m_showHud;
                    else if (sc == SDL_SCANCODE_M) {
                        m_showMap = !m_showMap;
                        if (m_showMap) {
                            m_showFloorPlan = false;
                            m_showViews = false;
                            m_showHelp = false;
                            setMouseCaptured(false);
                        }
                    } else if (sc == SDL_SCANCODE_L) {
                        m_showFloorPlan = !m_showFloorPlan;
                        if (m_showFloorPlan) {
                            m_showMap = false;
                            m_showViews = false;
                            m_showHelp = false;
                            m_selectedPlanFloor = inferCurrentPlanFloor();
                            setMouseCaptured(false);
                        }
                    } else if (sc == SDL_SCANCODE_P) {
                        m_showViews = !m_showViews;
                        if (m_showViews) {
                            m_showMap = false;
                            m_showFloorPlan = false;
                            m_showHelp = false;
                            setMouseCaptured(false);
                        }
                    } else if (sc == SDL_SCANCODE_SLASH) {
                        m_showHelp = !m_showHelp;
                        if (m_showHelp) {
                            m_showMap = false;
                            m_showFloorPlan = false;
                            m_showViews = false;
                            setMouseCaptured(false);
                        }
                    } else if (sc == SDL_SCANCODE_T) {
                        cycleWeather();
                    } else if (sc == SDL_SCANCODE_B) {
                        m_audio.setMuted(!m_audio.isMuted());
                        showToast(m_audio.isMuted() ? "环境音已静音" : "环境音已开启");
                    } else if (sc == SDL_SCANCODE_R && !anyModalOpen()) {
                        applySite(0);
                    } else if (sc == SDL_SCANCODE_C) {
                        m_avatar.firstPerson = !m_avatar.firstPerson;
                    } else if (sc == SDL_SCANCODE_V) {
                        m_avatar.flyMode = !m_avatar.flyMode;
                        showToast(m_avatar.flyMode ? "飞行俯瞰模式" : "步行碰撞模式");
                    } else if (sc == SDL_SCANCODE_E && !anyModalOpen()) {
                        const auto prompt = m_world.evaluatePrompt(m_avatar, m_students);
                        std::string fb;
                        if (m_world.triggerInteract(m_avatar, m_students, prompt, fb) && !fb.empty()) {
                            showToast(fb);
                        }
                        if (m_world.activeModal() != ActiveModal::None) setMouseCaptured(false);
                    } else if (sc == SDL_SCANCODE_F && !anyModalOpen()) {
                        std::string fb;
                        if (m_world.toggleSeat(m_avatar, m_students, fb) && !fb.empty()) {
                            showToast(fb);
                        }
                    } else if (sc == SDL_SCANCODE_LEFTBRACKET && !m_sceneData.views().empty()) {
                        const int n = static_cast<int>(m_sceneData.views().size());
                        applyViewpoint((m_currentView - 1 + n) % n);
                    } else if (sc == SDL_SCANCODE_RIGHTBRACKET && !m_sceneData.views().empty()) {
                        const int n = static_cast<int>(m_sceneData.views().size());
                        applyViewpoint((m_currentView + 1) % n);
                    } else if (sc >= SDL_SCANCODE_1 && sc <= SDL_SCANCODE_6) {
                        const int num = (sc - SDL_SCANCODE_1) + 1;
                        if (m_avatar.activeLiftIndex >= 0) {
                            m_world.commandLift(num, m_avatar);
                        } else if (num <= 4) {
                            applyWeather(num - 1);
                        }
                    }
                }
            } else if (event.type == SDL_EVENT_MOUSE_WHEEL) {
                if (m_mouseLook || !m_ui.isPointOverUi(event.wheel.mouse_x, event.wheel.mouse_y)) {
                    if (!m_avatar.firstPerson) {
                        m_thirdPersonDist = std::clamp(m_thirdPersonDist - event.wheel.y * 0.35f, 1.6f, 7.5f);
                    } else {
                        m_fovYDeg = std::clamp(m_fovYDeg - event.wheel.y * 2.5f, 20.0f, 75.0f);
                    }
                }
            } else if (event.type == SDL_EVENT_MOUSE_MOTION && m_mouseLook) {
                if (m_ignoreNextMotion > 0) {
                    m_ignoreNextMotion--;
                    continue;
                }
                float dx = event.motion.xrel;
                float dy = event.motion.yrel;
                if (m_usingWarpFallback) {
                    int winW = 0, winH = 0;
                    SDL_GetWindowSize(m_window, &winW, &winH);
                    const float cx = static_cast<float>(winW) * 0.5f;
                    const float cy = static_cast<float>(winH) * 0.5f;
                    dx = event.motion.x - cx;
                    dy = event.motion.y - cy;
                    if (winW > 0 && winH > 0 && (std::fabs(dx) > 0.5f || std::fabs(dy) > 0.5f)) {
                        SDL_WarpMouseInWindow(m_window, cx, cy);
                    }
                }
                if (std::fabs(dx) < 400.0f && std::fabs(dy) < 400.0f) {
                    constexpr float kSens = 0.0024f;
                    m_avatar.yaw += dx * kSens;
                    m_avatar.pitch = std::clamp(m_avatar.pitch - dy * kSens, -1.48f, 1.48f);
                }
            }
        }

        const uint64_t nowTicks = SDL_GetPerformanceCounter();
        const float dt = std::clamp(static_cast<float>((nowTicks - prevTicks) / freq), 0.0005f, 0.1f);
        prevTicks = nowTicks;
        m_lastFrameMs = dt * 1000.0f;
        m_fpsSmooth = m_fpsSmooth * 0.90f + (1.0f / dt) * 0.10f;

        updateCameraAndMovement(dt);
        renderSingleFrame(dt);

        if (m_opts.maxFrames > 0 && m_frameIndex >= m_opts.maxFrames) {
            m_running = false;
        }
    }

    m_renderer.refreshGlErrors();
    const auto& rs = m_renderer.stats();
    shipaiLogInfo("Exit summary: frames=%d drawn=%u culled=%u drawCalls=%u shadowDraws=%u msaa=%d students=%u/%u mirror=%d pond=%d glErrors=%u source=%s",
                  m_frameIndex, rs.drawnNodes, rs.culledNodes, rs.drawCalls, rs.shadowDrawCalls, rs.msaaSamples,
                  rs.activeStudents, rs.totalStudents,
                  rs.mirrorReflectActive ? 1 : 0, rs.waterReflectActive ? 1 : 0,
                  rs.glErrorCount, m_archive.sourceKindLabel());
    return rs.glErrorCount == 0 ? 0 : 2;
}

void App::shutdown() {
    setMouseCaptured(false);
    m_audio.shutdown();
    m_ui.shutdown();
    m_renderer.shutdown();
    if (m_glContext) {
        SDL_GL_DestroyContext(static_cast<SDL_GLContext>(m_glContext));
        m_glContext = nullptr;
    }
    if (m_window) {
        SDL_DestroyWindow(m_window);
        m_window = nullptr;
    }
    SDL_Quit();
}

} // namespace shipai
