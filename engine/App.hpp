#pragma once

#include "AudioEngine.hpp"
#include "AvatarState.hpp"
#include "CampusRenderer.hpp"
#include "CampusWorld.hpp"
#include "Frustum.hpp"
#include "PakArchive.hpp"
#include "SceneData.hpp"
#include "StudentSystem.hpp"
#include "UiLayer.hpp"

#include <glm/glm.hpp>

#include <string>

struct SDL_Window;

namespace shipai {

struct AppOptions {
    std::string looseAssetsDir;
    std::string pakPath;
    std::string screenshotPath;
    int width = 1280;
    int height = 720;
    int initialView = 0;
    int initialWeather = -1;
    int maxFrames = 0;
    bool startThirdPerson = false;
    bool startOpenMap = false;
    bool startOpenViews = false;
    bool startOpenHelp = false;
    bool startHideDebug = false;
    int startOpenPlanFloor = 0;
    bool hasCustomPose = false;
    glm::vec3 customPos{0.0f};
    float customYaw = 0.0f;
    float customPitch = 0.0f;
};

class App {
public:
    App() = default;
    ~App();
    App(const App&) = delete;
    App& operator=(const App&) = delete;

    bool init(const char* argv0, const AppOptions& opts);
    int run();
    void shutdown();

private:
    void applyViewpoint(int index);
    void applySite(int index);
    void applyClassroom(int side, int bayIndex, int floor2To6);
    void applyWeather(int weatherMode);
    void cycleWeather();
    void toggleFullscreen();
    bool anyModalOpen() const;
    void markSiteCollected(int index, bool notify);
    void updateFootprints(float dt);
    int inferCurrentPlanFloor() const;
    void setMouseCaptured(bool captured);
    void updateCameraAndMovement(float dt);
    void renderSingleFrame(float dt);
    void showToast(const std::string& msg);

    AppOptions m_opts{};
    SDL_Window* m_window = nullptr;
    void* m_glContext = nullptr;

    PakArchive m_archive;
    SceneData m_sceneData;
    CampusWorld m_world;
    AudioEngine m_audio;
    StudentSystem m_students;
    StudentFrameData m_studentFrame;
    LoadedSceneBounds m_sceneBounds;
    CampusRenderer m_renderer;
    UiLayer m_ui;
    Frustum m_frustum;
    AvatarState m_avatar;

    float m_fovYDeg = 52.0f;
    float m_thirdPersonDist = 3.85f;
    int m_currentView = 0;
    int m_weatherMode = 0;
    float m_nightFactor = 0.0f;
    float m_duskFactor = 0.0f;
    float m_rainFactor = 0.0f;
    glm::vec3 m_sunDir{0.46f, 0.72f, 0.52f};

    bool m_running = true;
    bool m_showHud = true;
    bool m_showDebug = true;
    bool m_showMap = false;
    bool m_showFloorPlan = false;
    bool m_showViews = false;
    bool m_showHelp = false;
    bool m_isFullscreen = false;
    std::string m_placeName = "聚清园";
    int m_selectedPlanFloor = 2;
    std::vector<uint8_t> m_collectedSites;
    float m_footprintCheckTimer = 0.0f;
    bool m_mouseLook = false;
    bool m_usingWarpFallback = false;
    bool m_enableGtao = true;
    bool m_enableBloom = true;
    int m_ignoreNextMotion = 0;
    float m_timeSec = 0.0f;
    float m_fpsSmooth = 60.0f;
    float m_lastFrameMs = 16.67f;
    float m_stepTimer = 0.0f;
    int m_frameIndex = 0;
    std::string m_toastText;
    float m_toastTimer = 0.0f;
};

} // namespace shipai
