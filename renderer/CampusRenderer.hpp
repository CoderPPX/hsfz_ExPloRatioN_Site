#pragma once

#include "StudentTypes.hpp"

#include <glm/glm.hpp>

#include <cstdint>
#include <filesystem>
#include <functional>
#include <string>
#include <vector>

namespace shipai {

struct RenderStats {
    uint32_t lv2Chunks = 0;
    uint32_t lv2Instances = 0;
    uint64_t lv2ExpandedVerts = 0;
    uint64_t lv2ExpandedIndices = 0;
    uint32_t bakedMeshes = 0;
    uint32_t textureCount = 0;
    uint32_t totalNodes = 0;
    uint32_t drawnNodes = 0;
    uint32_t culledNodes = 0;
    uint32_t drawCalls = 0;
    uint32_t shadowDrawCalls = 0;
    uint32_t activeStudents = 0;
    uint32_t totalStudents = 0;
    uint32_t glErrorCount = 0;
    int msaaSamples = 0;
    float lv2ExpandMs = 0.0f;
    bool hasTripleGi = false;
    bool hasProbeAtlas = false;
    bool mirrorReflectActive = false;
    bool waterReflectActive = false;
    bool gtaoActive = true;
    bool bloomActive = true;
    std::string glVersion;
    std::string glRenderer;
};

struct FrameParams {
    glm::mat4 view{1.0f};
    glm::mat4 proj{1.0f};
    glm::mat4 viewProj{1.0f};
    glm::vec3 cameraPos{0.0f};
    glm::vec3 cameraForward{0.0f, 0.0f, -1.0f};
    glm::vec3 cameraUp{0.0f, 1.0f, 0.0f};
    glm::vec3 sunDir{0.45f, 0.72f, 0.52f};
    float fovYRad = 0.87f;
    float nearZ = 0.12f;
    float farZ = 1600.0f;
    int viewportW = 1280;
    int viewportH = 720;
    float timeSec = 0.0f;
    float nightFactor = 0.0f;
    float rainFactor = 0.0f;
    float duskFactor = 0.0f;
    std::vector<uint32_t> visibleNodes;
    const StudentFrameData* students = nullptr;
    bool hideAvatarInMainPass = false;
    bool enableGtao = true;
    bool enableBloom = true;
};

using AssetReadFn = std::function<bool(const std::string& path, std::vector<uint8_t>& outBytes)>;
using GlProcLoader = void* (*)(const char* name);

struct LoadedSceneBounds {
    uint32_t nodeCount = 0;
    struct NodeBounds {
        glm::vec3 aabbMin{0.0f};
        glm::vec3 aabbMax{0.0f};
        int32_t chunkType = 0;
        int32_t chunkIndex = -1;
        bool visibleDefault = true;
    };
    std::vector<NodeBounds> nodes;
};

struct UiTextureInfo {
    std::uintptr_t handle = 0; // Opaque texture handle (castable to ImTextureID)
    int width = 0;
    int height = 0;
};

class CampusRenderer {
public:
    CampusRenderer();
    ~CampusRenderer();
    CampusRenderer(const CampusRenderer&) = delete;
    CampusRenderer& operator=(const CampusRenderer&) = delete;

    // Initialize GLAD2 loader + shaders (reads from disk first, falls back to pak shaders/)
    bool initGl(GlProcLoader loader, const std::filesystem::path& shaderDir,
                const AssetReadFn& pakReadFallback = {});

    // Load scene.bin, run startup Lv.2 Compute Shader expansion, upload textures, probes & 3D GI
    bool loadScene(const AssetReadFn& readAsset, LoadedSceneBounds& outBounds);

    // Upload student meshes once from StudentSystem
    bool uploadStudentAssets(const std::vector<StudentModelData>& models);

    void renderFrame(const FrameParams& params);
    void prepareForImGui(int viewportW, int viewportH);
    void shutdown();
    bool reloadShaders();
    bool saveFramebufferPng(const std::filesystem::path& pngPath, int width, int height);

    const RenderStats& stats() const { return m_stats; }
    void refreshGlErrors();

    // Dynamic SceneNode transform & visibility API (GL-free, strictly typed)
    int32_t findNodeByName(const std::string& name) const;
    std::vector<int32_t> findNodesByPrefix(const std::string& prefix) const;
    std::vector<int32_t> getNodeSubtree(int32_t rootNodeIdx) const;
    int32_t getNodeParent(int32_t nodeIdx) const;
    std::string getNodeName(int32_t nodeIdx) const;
    glm::mat4 getNodeWorldMatrix(int32_t nodeIdx) const;
    void setNodeWorldMatrix(int32_t nodeIdx, const glm::mat4& mat, LoadedSceneBounds* syncBounds = nullptr);
    void setNodeVisible(int32_t nodeIdx, bool visible, LoadedSceneBounds* syncBounds = nullptr);
    void setAvatarNodes(const std::vector<int32_t>& nodeIndices);

    UiTextureInfo getUiTexture(const std::string& key) const;

private:
    struct Impl;
    Impl* m_impl = nullptr;
    RenderStats m_stats{};
};

} // namespace shipai
