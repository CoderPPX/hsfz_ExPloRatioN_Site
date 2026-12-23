#pragma once

#include "AvatarState.hpp"
#include "CampusRenderer.hpp"
#include "CampusWorld.hpp"
#include "SceneData.hpp"

#include <glm/glm.hpp>

#include <array>
#include <cstdint>
#include <string>
#include <vector>

struct SDL_Window;
union SDL_Event;

namespace shipai {

struct UiFrameState {
    float fps = 0.0f;
    float frameMs = 0.0f;
    int currentViewIndex = 0;
    const std::vector<Viewpoint>* views = nullptr;
    const std::vector<CampusSite>* sites = nullptr;
    const std::vector<CampusRoom>* rooms = nullptr;
    const std::vector<uint8_t>* collectedSites = nullptr;
    const AvatarState* avatar = nullptr;
    int weatherMode = 0;
    bool showHud = true;
    bool showDebug = true;
    bool showMap = false;
    bool showFloorPlan = false;
    bool showViews = false;
    bool showHelp = false;
    bool isFullscreen = false;
    std::string placeName = "聚清园";
    int activeLiftFloor = -1; // 0..5 inside lift, -1 otherwise
    int selectedPlanFloor = 2;
    bool audioMuted = false;
    bool audioAvailable = false;
    bool mouseCaptured = false;
    bool gtaoEnabled = true;
    bool bloomEnabled = true;
    const RenderStats* renderStats = nullptr;
    const char* assetSourceLabel = "None";
    InteractPrompt prompt{};
    std::string toastText;
    CampusWorld* world = nullptr;
    UiTextureInfo mapCampusTex{};
    std::array<UiTextureInfo, 6> planFloorTex{};

    // Actions written back by UI
    bool requestSelectView = false;
    int requestedViewIndex = 0;
    bool requestTeleportSite = false;
    int requestedSiteIndex = 0;
    bool requestTeleportRoom = false;
    int requestedRoomSide = 1;
    int requestedRoomBay = 0;
    int requestedRoomFloor = 2;
    int requestSelectPlanFloor = 0;
    bool requestReloadShaders = false;
    bool requestWeatherChange = false;
    int requestedWeatherMode = 0;
    bool requestCycleWeather = false;
    bool requestToggleFirstPerson = false;
    bool requestToggleFly = false;
    bool requestToggleDebug = false;
    bool requestToggleFullscreen = false;
    bool requestToggleMap = false;
    bool requestToggleFloorPlan = false;
    bool requestToggleViews = false;
    bool requestToggleHelp = false;
    bool requestToggleMute = false;
    bool requestToggleBanners = false;
    bool requestToggleShow = false;
    bool requestToggleChess = false;
    bool requestToggleDividers = false;
    bool requestInteract = false;
    bool requestFaceLiftDoor = false;
    bool requestReturnHome = false;
    int requestLiftFloor = 0;
    bool requestCardBeep = false;
    bool requestWaterPour = false;
    bool requestUiClick = false;
    bool requestToggleGtao = false;
    bool requestToggleBloom = false;
    bool requestQuit = false;
};

class UiLayer {
public:
    UiLayer() = default;
    ~UiLayer();
    UiLayer(const UiLayer&) = delete;
    UiLayer& operator=(const UiLayer&) = delete;

    bool init(SDL_Window* window, void* glContext);
    void shutdown();
    void processEvent(const SDL_Event& event);
    void beginFrame();
    void buildHud(UiFrameState& state);
    void render();

    bool wantCaptureMouse() const;
    bool wantCaptureKeyboard() const;
    bool isPointerOverUi() const;
    bool isPointOverUi(float x, float y) const;
    void setMouseCaptured(bool captured);
    void syncMousePos(float x, float y);
    const std::string& loadedFontPath() const { return m_loadedFontPath; }

private:
    struct UiRect {
        float x0 = 0.0f;
        float y0 = 0.0f;
        float x1 = 0.0f;
        float y1 = 0.0f;
    };

    bool loadSystemChineseFont();
    void recordCurrentWindowRect();
    void drawHudBackdrop();
    void drawPlaceBadge(const UiFrameState& state);
    void drawLiftBar(UiFrameState& state);
    void drawTopRightBar(UiFrameState& state);
    void drawBottomToolbar(UiFrameState& state);
    void drawPromptsAndToast(UiFrameState& state, bool anyModal);
    void drawDebugWindow(UiFrameState& state);
    void drawMiniMap(UiFrameState& state);
    void drawCampusMap(UiFrameState& state);
    void drawFloorPlan(UiFrameState& state);
    void drawViewsModal(UiFrameState& state);
    void drawHelpModal(UiFrameState& state);
    void drawModals(UiFrameState& state);

    bool m_initialized = false;
    bool m_mouseCaptured = false;
    std::string m_loadedFontPath;
    std::string m_shopFeedback;
    std::vector<UiRect> m_uiRects;

    // Interactive campus atlas state
    float m_mapZoom = 1.0f;
    glm::vec2 m_mapPan{0.0f, 0.0f}; // offset in world meters from default center (0, -35)
    bool m_mapDragging = false;
    glm::vec2 m_mapPressPos{0.0f, 0.0f};
    int m_hoveredSiteIdx = -1;
    std::array<char, 64> m_mapSearch{};

    // Viewpoints browser state
    std::array<char, 64> m_viewSearch{};
    std::vector<int> m_sortedViewIndices;
};

} // namespace shipai
