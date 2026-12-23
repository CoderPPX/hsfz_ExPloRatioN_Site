#include "CampusRenderer.hpp"

#include "AssetFormat.hpp"
#include "GlObjects.hpp"
#include "Log.hpp"

#include <glad/gl.h>
#include <glm/gtc/matrix_inverse.hpp>
#include <glm/gtc/matrix_transform.hpp>
#include <glm/gtc/type_ptr.hpp>
#include <webp/decode.h>

#define STB_IMAGE_WRITE_IMPLEMENTATION
#include <stb_image_write.h>

#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstring>
#include <fstream>
#include <limits>
#include <unordered_map>
#include <vector>

namespace shipai {

namespace {

constexpr int kShadowSize = 2048;
constexpr int kShadowCascades = 3;
constexpr int kBloomMips = 5;
constexpr int kPondReflectW = 640;
constexpr int kPondReflectH = 360;
constexpr float kMirrorPlaneZ = -22.3285f;
constexpr float kPondPlaneY = 0.088f;
constexpr int kRainStreakCount = 3500;

struct GpuChunkRange {
    uint32_t baseVertex = 0;
    uint32_t baseIndex = 0;
    uint32_t indexCount = 0;
    uint32_t materialIndex = 0;
};

struct DrawItem {
    uint32_t nodeIndex = 0;
    uint32_t materialIndex = 0;
    int32_t chunkType = 0;
    uint32_t chunkIndex = 0;
    float distSq = 0.0f;
};

struct StudentMeshRange {
    uint32_t baseVertex = 0;
    uint32_t baseIndex = 0;
    uint32_t indexCount = 0;
};

struct LocalFrustum {
    std::array<glm::vec4, 6> planes{};

    void updateReverseZ(const glm::mat4& vp) {
        const glm::vec4 r0(vp[0][0], vp[1][0], vp[2][0], vp[3][0]);
        const glm::vec4 r1(vp[0][1], vp[1][1], vp[2][1], vp[3][1]);
        const glm::vec4 r2(vp[0][2], vp[1][2], vp[2][2], vp[3][2]);
        const glm::vec4 r3(vp[0][3], vp[1][3], vp[2][3], vp[3][3]);
        auto norm = [](glm::vec4 p) {
            float l = std::sqrt(p.x * p.x + p.y * p.y + p.z * p.z);
            return l > 1e-6f ? p / l : p;
        };
        planes[0] = norm(r3 + r0);
        planes[1] = norm(r3 - r0);
        planes[2] = norm(r3 + r1);
        planes[3] = norm(r3 - r1);
        planes[4] = norm(r3 - r2);
        planes[5] = norm(r2);
    }

    // Standard OpenGL [-1, 1] ortho frustum (used for CSM light-space culling)
    void updateStandardOrtho(const glm::mat4& vp) {
        const glm::vec4 r0(vp[0][0], vp[1][0], vp[2][0], vp[3][0]);
        const glm::vec4 r1(vp[0][1], vp[1][1], vp[2][1], vp[3][1]);
        const glm::vec4 r2(vp[0][2], vp[1][2], vp[2][2], vp[3][2]);
        const glm::vec4 r3(vp[0][3], vp[1][3], vp[2][3], vp[3][3]);
        auto norm = [](glm::vec4 p) {
            float l = std::sqrt(p.x * p.x + p.y * p.y + p.z * p.z);
            return l > 1e-6f ? p / l : p;
        };
        planes[0] = norm(r3 + r0);
        planes[1] = norm(r3 - r0);
        planes[2] = norm(r3 + r1);
        planes[3] = norm(r3 - r1);
        planes[4] = norm(r3 + r2);
        planes[5] = norm(r3 - r2);
    }

    bool intersects(const float bMin[3], const float bMax[3]) const {
        for (const auto& p : planes) {
            float px = p.x >= 0.0f ? bMax[0] : bMin[0];
            float py = p.y >= 0.0f ? bMax[1] : bMin[1];
            float pz = p.z >= 0.0f ? bMax[2] : bMin[2];
            if (p.x * px + p.y * py + p.z * pz + p.w < 0.0f) return false;
        }
        return true;
    }
};

glm::mat4 makeReverseZProj(float fovYRad, float aspect, float nearZ, float farZ) {
    const float f = 1.0f / std::tan(fovYRad * 0.5f);
    glm::mat4 m(0.0f);
    m[0][0] = f / aspect;
    m[1][1] = f;
    m[2][2] = nearZ / (farZ - nearZ);
    m[2][3] = -1.0f;
    m[3][2] = (farZ * nearZ) / (farZ - nearZ);
    return m;
}

template <typename T>
bool readSpanFromBlob(const std::vector<uint8_t>& blob, std::size_t& cursor,
                      std::size_t count, std::vector<T>& out) {
    const std::size_t bytes = count * sizeof(T);
    if (cursor + bytes > blob.size()) {
        return false;
    }
    out.resize(count);
    if (bytes > 0) {
        std::memcpy(out.data(), blob.data() + cursor, bytes);
    }
    cursor += bytes;
    return true;
}

GLsizei calcMipLevels(int w, int h) {
    int maxDim = std::max(w, h);
    GLsizei levels = 1;
    while (maxDim > 1) {
        maxDim >>= 1;
        levels++;
    }
    return levels;
}

} // namespace

struct CampusRenderer::Impl {
    std::filesystem::path shaderDir;

    Shader expandShader;
    Shader campusShader;
    Shader skyShader;
    Shader depthShader;
    Shader shadowShader;
    Shader rainShader;
    Shader studentShader;
    Shader contactShader;
    Shader gtaoShader;
    Shader gtaoBlurShader;
    Shader bloomDownShader;
    Shader bloomUpShader;
    Shader postShader;

    Buffer lv2Vbo, lv2Ibo;
    VertexArray lv2Vao;
    Buffer bakedVbo, bakedIbo;
    VertexArray bakedVao;
    VertexArray skyVao;
    VertexArray rainVao;
    VertexArray postVao;

    // Student GPU buffers
    Buffer studentVbo, studentIbo;
    VertexArray studentVao;
    Buffer studentInstSsbo;
    Buffer studentBonesSsbo;
    std::vector<StudentMeshRange> studentMeshes;
    Buffer contactVbo;
    VertexArray contactVao;

    // CSM Shadow Map (2048x2048x3) + per-cascade cache
    Texture shadowMap;
    Framebuffer shadowFbo;
    glm::mat4 lightSpaceMats[kShadowCascades]{};
    glm::vec4 cascadeSplits{22.0f, 75.0f, 230.0f, 0.0f};
    std::vector<DrawItem> shadowCasters;
    glm::vec3 cachedCascadeCenter[kShadowCascades]{};
    glm::vec3 cachedSunDir{0.0f};
    bool cascadeDirty[kShadowCascades] = {true, true, true};

    // Main Linear HDR 4x MSAA Scene Target + Resolved Color/Depth + GTAO + Bloom
    GLuint msaaFbo = 0;
    GLuint msaaColorTex = 0;
    GLuint msaaDepthTex = 0;
    Framebuffer hdrResolveFbo;
    Texture hdrColorTex;
    Framebuffer depthResolveFbo;
    Texture resolvedDepthTex;
    Texture aoRawTex;
    Texture aoBlurTex;
    std::array<Texture, kBloomMips> bloomMips;
    std::array<glm::ivec2, kBloomMips> bloomSizes{};
    int hdrW = 0;
    int hdrH = 0;
    int halfW = 0;
    int halfH = 0;
    int msaaSamples = 1;

    // Planar Reflection Targets (pure linear RGBA16F)
    Framebuffer pondFbo;
    Texture pondColorTex;
    Texture pondDepthTex;
    GLuint mirrorMsaaFbo = 0;
    GLuint mirrorMsaaColorRb = 0;
    GLuint mirrorMsaaDepthRb = 0;
    Framebuffer mirrorResolveFbo;
    Texture mirrorColorTex;
    int mirrorW = 0;
    int mirrorH = 0;

    // Textures
    Texture whiteTex;
    Texture flatNormalTex;
    Texture skyGiTex;
    Texture lampGiTex;
    Texture dirGiTex;
    Texture erosionTex;
    Texture microNormalTex;
    Texture probesTex;

    struct UiTextureEntry {
        Texture tex;
        int width = 0;
        int height = 0;
    };
    std::unordered_map<std::string, UiTextureEntry> uiTextures;

    std::vector<Texture> textures;
    std::vector<MaterialDesc> materials;
    std::vector<GpuChunkRange> lv2Chunks;
    std::vector<BakedMeshDesc> bakedMeshes;
    std::vector<SceneNodeDesc> nodes;
    std::vector<std::array<float, 3>> chunkLocalMin;
    std::vector<std::array<float, 3>> chunkLocalMax;
    std::vector<uint8_t> nodeIsAvatar;
    std::vector<uint8_t> nodeVisible;
    std::vector<std::vector<int32_t>> nodeChildren;

    bool hasTripleGi = false;
    bool hasProbeAtlas = false;

    ~Impl() {
        releaseGl();
    }

    void releaseGl() {
        destroyMirrorMsaa();
        destroyMainHdrTargets();

        expandShader.reset();
        campusShader.reset();
        skyShader.reset();
        depthShader.reset();
        shadowShader.reset();
        rainShader.reset();
        studentShader.reset();
        contactShader.reset();
        gtaoShader.reset();
        gtaoBlurShader.reset();
        bloomDownShader.reset();
        bloomUpShader.reset();
        postShader.reset();

        lv2Vbo.reset();
        lv2Ibo.reset();
        lv2Vao.reset();
        bakedVbo.reset();
        bakedIbo.reset();
        bakedVao.reset();
        skyVao.reset();
        rainVao.reset();
        postVao.reset();

        studentVbo.reset();
        studentIbo.reset();
        studentVao.reset();
        studentInstSsbo.reset();
        studentBonesSsbo.reset();
        contactVbo.reset();
        contactVao.reset();

        shadowMap.reset();
        shadowFbo.reset();

        hdrResolveFbo.reset();
        hdrColorTex.reset();
        depthResolveFbo.reset();
        resolvedDepthTex.reset();
        aoRawTex.reset();
        aoBlurTex.reset();
        for (auto& m : bloomMips) {
            m.reset();
        }

        pondFbo.reset();
        pondColorTex.reset();
        pondDepthTex.reset();
        mirrorResolveFbo.reset();
        mirrorColorTex.reset();

        whiteTex.reset();
        flatNormalTex.reset();
        skyGiTex.reset();
        lampGiTex.reset();
        dirGiTex.reset();
        erosionTex.reset();
        microNormalTex.reset();
        probesTex.reset();

        for (auto& t : textures) {
            t.reset();
        }
        uiTextures.clear();
    }

    void markShadowsDirty() {
        cascadeDirty[0] = cascadeDirty[1] = cascadeDirty[2] = true;
    }

    void destroyMainHdrTargets() {
        if (msaaFbo) { glDeleteFramebuffers(1, &msaaFbo); msaaFbo = 0; }
        if (msaaColorTex) { glDeleteTextures(1, &msaaColorTex); msaaColorTex = 0; }
        if (msaaDepthTex) { glDeleteTextures(1, &msaaDepthTex); msaaDepthTex = 0; }
        hdrW = hdrH = halfW = halfH = 0;
    }

    void ensureMainHdrTargets(int w, int h) {
        w = std::max(64, w);
        h = std::max(64, h);
        if (msaaFbo != 0 && hdrW == w && hdrH == h) {
            return;
        }
        destroyMainHdrTargets();
        hdrW = w;
        hdrH = h;
        halfW = std::max(1, w / 2);
        halfH = std::max(1, h / 2);

        GLint maxSamples = 1;
        glGetIntegerv(GL_MAX_SAMPLES, &maxSamples);
        msaaSamples = std::min<int>(maxSamples, 4);

        glCreateFramebuffers(1, &msaaFbo);
        glCreateTextures(GL_TEXTURE_2D_MULTISAMPLE, 1, &msaaColorTex);
        glTextureStorage2DMultisample(msaaColorTex, msaaSamples, GL_RGBA16F, hdrW, hdrH, GL_TRUE);
        glNamedFramebufferTexture(msaaFbo, GL_COLOR_ATTACHMENT0, msaaColorTex, 0);

        glCreateTextures(GL_TEXTURE_2D_MULTISAMPLE, 1, &msaaDepthTex);
        glTextureStorage2DMultisample(msaaDepthTex, msaaSamples, GL_DEPTH_COMPONENT32F, hdrW, hdrH, GL_TRUE);
        glNamedFramebufferTexture(msaaFbo, GL_DEPTH_ATTACHMENT, msaaDepthTex, 0);

        if (glCheckNamedFramebufferStatus(msaaFbo, GL_FRAMEBUFFER) != GL_FRAMEBUFFER_COMPLETE) {
            shipaiLogError("Main MSAA HDR FBO incomplete!");
        }

        hdrColorTex.create2D(hdrW, hdrH, GL_RGBA16F, 1, false, false, true);
        hdrResolveFbo.create();
        hdrResolveFbo.attachColor(0, hdrColorTex);
        if (!hdrResolveFbo.isComplete()) {
            shipaiLogError("HDR resolve FBO incomplete!");
        }

        resolvedDepthTex.create2D(hdrW, hdrH, GL_DEPTH_COMPONENT32F, 1, false, false, false);
        depthResolveFbo.create();
        depthResolveFbo.attachDepth(resolvedDepthTex);
        depthResolveFbo.setDrawBufferNone();
        if (!depthResolveFbo.isComplete()) {
            shipaiLogError("Depth resolve FBO incomplete!");
        }

        aoRawTex.create2D(halfW, halfH, GL_R8, 1, false, false, true);
        aoBlurTex.create2D(halfW, halfH, GL_R8, 1, false, false, true);

        int bw = halfW;
        int bh = halfH;
        for (int i = 0; i < kBloomMips; ++i) {
            bloomSizes[i] = glm::ivec2(bw, bh);
            bloomMips[i].create2D(bw, bh, GL_RGBA16F, 1, false, false, true);
            bw = std::max(1, bw / 2);
            bh = std::max(1, bh / 2);
        }

        shipaiLogInfo("Created Main HDR pipeline: %dx%d @ %dx MSAA, half-res GTAO %dx%d, %d-mip Bloom",
                      hdrW, hdrH, msaaSamples, halfW, halfH, kBloomMips);
    }

    void destroyMirrorMsaa() {
        if (mirrorMsaaFbo) { glDeleteFramebuffers(1, &mirrorMsaaFbo); mirrorMsaaFbo = 0; }
        if (mirrorMsaaColorRb) { glDeleteRenderbuffers(1, &mirrorMsaaColorRb); mirrorMsaaColorRb = 0; }
        if (mirrorMsaaDepthRb) { glDeleteRenderbuffers(1, &mirrorMsaaDepthRb); mirrorMsaaDepthRb = 0; }
        mirrorW = mirrorH = 0;
    }

    void ensureMirrorTargets(int w, int h) {
        if (mirrorMsaaFbo != 0 && mirrorW == w && mirrorH == h) {
            return;
        }
        destroyMirrorMsaa();
        mirrorW = std::max(64, w);
        mirrorH = std::max(64, h);

        GLint maxSamples = 1;
        glGetIntegerv(GL_MAX_SAMPLES, &maxSamples);
        const GLsizei samples = std::min<GLsizei>(maxSamples, 4);

        glCreateFramebuffers(1, &mirrorMsaaFbo);
        glCreateRenderbuffers(1, &mirrorMsaaColorRb);
        glNamedRenderbufferStorageMultisample(mirrorMsaaColorRb, samples, GL_RGBA16F, mirrorW, mirrorH);
        glNamedFramebufferRenderbuffer(mirrorMsaaFbo, GL_COLOR_ATTACHMENT0, GL_RENDERBUFFER, mirrorMsaaColorRb);

        glCreateRenderbuffers(1, &mirrorMsaaDepthRb);
        glNamedRenderbufferStorageMultisample(mirrorMsaaDepthRb, samples, GL_DEPTH_COMPONENT32F, mirrorW, mirrorH);
        glNamedFramebufferRenderbuffer(mirrorMsaaFbo, GL_DEPTH_ATTACHMENT, GL_RENDERBUFFER, mirrorMsaaDepthRb);

        mirrorColorTex.create2D(mirrorW, mirrorH, GL_RGBA16F, 1, false, false, true);
        mirrorResolveFbo.create();
        mirrorResolveFbo.attachColor(0, mirrorColorTex);
    }

    void createRenderTargets() {
        shadowMap.create2DArray(kShadowSize, kShadowSize, kShadowCascades, GL_DEPTH_COMPONENT32F);
        shadowFbo.create();
        shadowFbo.attachDepthLayer(shadowMap, 0);
        shadowFbo.setDrawBufferNone();

        pondColorTex.create2D(kPondReflectW, kPondReflectH, GL_RGBA16F, 1, false, false, true);
        pondDepthTex.create2D(kPondReflectW, kPondReflectH, GL_DEPTH_COMPONENT32F, 1, false, false, false);
        pondFbo.create();
        pondFbo.attachColor(0, pondColorTex);
        pondFbo.attachDepth(pondDepthTex);
    }

    void createFallbackTextures() {
        const uint8_t whitePx[4] = {255, 255, 255, 255};
        whiteTex.create2D(1, 1, GL_SRGB8_ALPHA8, 1, true, false, true);
        whiteTex.upload2D(0, 0, 0, 1, 1, GL_RGBA, GL_UNSIGNED_BYTE, whitePx);

        const uint8_t flatNr[4] = {128, 128, 128, 255};
        flatNormalTex.create2D(1, 1, GL_RGBA8, 1, true, false, true);
        flatNormalTex.upload2D(0, 0, 0, 1, 1, GL_RGBA, GL_UNSIGNED_BYTE, flatNr);

        const uint8_t skyDef[4] = {173, 186, 199, 245};
        skyGiTex.create3D(1, 1, 1, GL_RGBA8, true);
        skyGiTex.upload3D(0, 1, 1, 1, GL_RGBA, GL_UNSIGNED_BYTE, skyDef);

        const uint8_t lampDef[4] = {0, 0, 0, 128};
        lampGiTex.create3D(1, 1, 1, GL_RGBA8, true);
        lampGiTex.upload3D(0, 1, 1, 1, GL_RGBA, GL_UNSIGNED_BYTE, lampDef);

        const uint8_t dirDef[4] = {128, 255, 128, 90};
        dirGiTex.create3D(1, 1, 1, GL_RGBA8, true);
        dirGiTex.upload3D(0, 1, 1, 1, GL_RGBA, GL_UNSIGNED_BYTE, dirDef);

        const uint8_t eroDef[4] = {128, 120, 128, 255};
        erosionTex.create2D(1, 1, GL_RGBA8, 1, true, false, true);
        erosionTex.upload2D(0, 0, 0, 1, 1, GL_RGBA, GL_UNSIGNED_BYTE, eroDef);

        const uint8_t microDef[4] = {128, 128, 194, 255};
        microNormalTex.create2D(1, 1, GL_RGBA8, 1, true, false, true);
        microNormalTex.upload2D(0, 0, 0, 1, 1, GL_RGBA, GL_UNSIGNED_BYTE, microDef);

        const uint8_t probeDef[4] = {120, 145, 180, 255};
        probesTex.create2D(1, 1, GL_SRGB8_ALPHA8, 1, false, false, true);
        probesTex.upload2D(0, 0, 0, 1, 1, GL_RGBA, GL_UNSIGNED_BYTE, probeDef);
    }

    static bool uploadWebpTexture(Texture& outTex, const std::vector<uint8_t>& bytes,
                                  bool srgb, bool repeat, bool mipmaps, bool flipY = true,
                                  int* outW = nullptr, int* outH = nullptr) {
        int w = 0, h = 0;
        uint8_t* rgba = WebPDecodeRGBA(bytes.data(), bytes.size(), &w, &h);
        if (!rgba || w <= 0 || h <= 0) {
            return false;
        }
        if (outW) *outW = w;
        if (outH) *outH = h;
        const uint8_t* uploadPtr = rgba;
        std::vector<uint8_t> flipped;
        if (flipY) {
            const std::size_t rowBytes = static_cast<std::size_t>(w) * 4;
            flipped.resize(rowBytes * static_cast<std::size_t>(h));
            for (int y = 0; y < h; ++y) {
                std::memcpy(flipped.data() + static_cast<std::size_t>(y) * rowBytes,
                            rgba + static_cast<std::size_t>(h - 1 - y) * rowBytes, rowBytes);
            }
            uploadPtr = flipped.data();
        }

        const GLsizei levels = mipmaps ? calcMipLevels(w, h) : 1;
        outTex.create2D(w, h, srgb ? GL_SRGB8_ALPHA8 : GL_RGBA8, levels, repeat, mipmaps, true);
        outTex.upload2D(0, 0, 0, w, h, GL_RGBA, GL_UNSIGNED_BYTE, uploadPtr);
        if (levels > 1) {
            outTex.generateMipmaps();
        }
        WebPFree(rgba);
        return true;
    }

    static void setupCampusVao(VertexArray& vao, const Buffer& vbo, const Buffer& ibo) {
        vao.create();
        vao.setVertexBuffer(0, vbo, 0, sizeof(CampusVertex));
        vao.setElementBuffer(ibo);
        vao.attribFloat(0, 0, 3, GL_FLOAT, GL_FALSE, offsetof(CampusVertex, px));
        vao.attribFloat(1, 0, 3, GL_FLOAT, GL_FALSE, offsetof(CampusVertex, nx));
        vao.attribFloat(2, 0, 2, GL_FLOAT, GL_FALSE, offsetof(CampusVertex, u));
        vao.attribFloat(3, 0, 4, GL_UNSIGNED_BYTE, GL_TRUE, offsetof(CampusVertex, colorRgba));
        vao.attribInt(4, 0, 1, GL_UNSIGNED_INT, offsetof(CampusVertex, extra));
    }

    void rebuildShadowCasters() {
        shadowCasters.clear();
        shadowCasters.reserve(nodes.size() / 2);
        for (uint32_t ni = 0; ni < nodes.size(); ++ni) {
            const auto& n = nodes[ni];
            if (n.chunkType == kChunkNone || n.chunkIndex < 0) continue;
            if ((n.flags & kNodeFlagCastShadow) == 0) continue;
            uint32_t matIdx = n.materialOverride >= 0 ? static_cast<uint32_t>(n.materialOverride)
                : (n.chunkType == kChunkLv2 ? lv2Chunks[n.chunkIndex].materialIndex
                                            : bakedMeshes[n.chunkIndex].materialIndex);
            if (matIdx >= materials.size()) continue;
            if ((materials[matIdx].flags & kMatFlagTransparent) != 0) continue;
            shadowCasters.push_back({ni, matIdx, n.chunkType, static_cast<uint32_t>(n.chunkIndex), 0.0f});
        }
        std::sort(shadowCasters.begin(), shadowCasters.end(), [](const DrawItem& a, const DrawItem& b) {
            if (a.materialIndex != b.materialIndex) return a.materialIndex < b.materialIndex;
            return a.chunkType < b.chunkType;
        });
        markShadowsDirty();
    }

    uint32_t renderShadowPass(const FrameParams& params) {
        if (params.nightFactor > 0.96f) {
            return 0;
        }

        const glm::vec3 sunDir = glm::normalize(params.sunDir);
        const bool sunMoved = glm::dot(sunDir, cachedSunDir) < 0.9999f;
        if (sunMoved) {
            cachedSunDir = sunDir;
            markShadowsDirty();
        }

        const glm::mat4 invView = glm::inverse(params.view);
        const float aspect = static_cast<float>(std::max(1, params.viewportW)) /
                             static_cast<float>(std::max(1, params.viewportH));
        const float splits[kShadowCascades + 1] = {
            params.nearZ, cascadeSplits.x, cascadeSplits.y, cascadeSplits.z
        };
        const float moveThresholds[kShadowCascades] = {0.35f, 6.0f, 20.0f};

        bool needAny = false;
        glm::mat4 candidateMats[kShadowCascades]{};
        glm::vec3 candidateCenters[kShadowCascades]{};
        bool renderMask[kShadowCascades] = {false, false, false};

        for (int ci = 0; ci < kShadowCascades; ++ci) {
            const float nZ = splits[ci];
            const float fZ = splits[ci + 1];
            const glm::mat4 subProj = glm::perspectiveRH_NO(params.fovYRad, aspect, nZ, fZ);
            const glm::mat4 invSub = glm::inverse(subProj);

            glm::vec3 center(0.0f);
            glm::vec3 corners[8];
            int idx = 0;
            for (int x = 0; x < 2; ++x)
                for (int y = 0; y < 2; ++y)
                    for (int z = 0; z < 2; ++z) {
                        glm::vec4 v = invSub * glm::vec4(x ? 1.0f : -1.0f, y ? 1.0f : -1.0f, z ? 1.0f : -1.0f, 1.0f);
                        v /= v.w;
                        corners[idx] = glm::vec3(invView * v);
                        center += corners[idx];
                        idx++;
                    }
            center /= 8.0f;

            if (!cascadeDirty[ci] && glm::distance(center, cachedCascadeCenter[ci]) <= moveThresholds[ci]) {
                continue;
            }

            float radius = 0.0f;
            for (int i = 0; i < 8; ++i) {
                radius = std::max(radius, glm::length(corners[i] - center));
            }
            radius = std::ceil(radius * 4.0f) * 0.25f;

            const glm::vec3 up = std::fabs(sunDir.y) > 0.96f ? glm::vec3(0.0f, 0.0f, 1.0f) : glm::vec3(0.0f, 1.0f, 0.0f);
            const glm::mat4 lightView = glm::lookAt(center + sunDir * (radius + 95.0f), center, up);

            const float texelsPerUnit = static_cast<float>(kShadowSize) / (radius * 2.0f);
            glm::vec4 origin = lightView * glm::vec4(0.0f, 0.0f, 0.0f, 1.0f);
            origin *= texelsPerUnit;
            const glm::vec4 rounded = glm::round(origin);
            const glm::vec2 snapNdc = glm::vec2(rounded.x - origin.x, rounded.y - origin.y) *
                                      (2.0f / static_cast<float>(kShadowSize));

            glm::mat4 lightProj = glm::orthoRH_NO(-radius, radius, -radius, radius, 1.0f, radius * 2.0f + 190.0f);
            lightProj[3][0] += snapNdc.x;
            lightProj[3][1] += snapNdc.y;

            candidateMats[ci] = lightProj * lightView;
            candidateCenters[ci] = center;
            renderMask[ci] = true;
            needAny = true;
        }

        if (!needAny) {
            return 0;
        }

        glClipControl(GL_LOWER_LEFT, GL_NEGATIVE_ONE_TO_ONE);
        glViewport(0, 0, kShadowSize, kShadowSize);
        glEnable(GL_DEPTH_TEST);
        glDepthFunc(GL_LESS);
        glDepthMask(GL_TRUE);
        glColorMask(GL_FALSE, GL_FALSE, GL_FALSE, GL_FALSE);
        glDisable(GL_BLEND);
        glDisable(GL_FRAMEBUFFER_SRGB);
        glEnable(GL_CULL_FACE);
        glCullFace(GL_BACK);

        shadowFbo.bind();
        shadowShader.use();
        shadowShader.setInt("uDiffuseMap", 0);

        uint32_t shadowDraws = 0;
        for (int ci = 0; ci < kShadowCascades; ++ci) {
            if (!renderMask[ci]) continue;

            // Only update matrix when cascade is re-rendered so cached cascades stay world-locked
            lightSpaceMats[ci] = candidateMats[ci];
            cachedCascadeCenter[ci] = candidateCenters[ci];
            cascadeDirty[ci] = false;

            LocalFrustum lightFrustum;
            lightFrustum.updateStandardOrtho(lightSpaceMats[ci]);

            shadowFbo.attachDepthLayer(shadowMap, ci);
            glClearDepth(1.0);
            glClear(GL_DEPTH_BUFFER_BIT);
            shadowShader.setMat4("uLightSpaceMat", lightSpaceMats[ci]);

            uint32_t boundMat = UINT32_MAX;
            int32_t boundVao = -1;
            for (const auto& item : shadowCasters) {
                if (item.nodeIndex < nodeVisible.size() && !nodeVisible[item.nodeIndex]) continue;
                const auto& n = nodes[item.nodeIndex];
                if (!lightFrustum.intersects(n.aabbMin, n.aabbMax)) continue;

                const auto& mat = materials[item.materialIndex];
                if (item.materialIndex != boundMat) {
                    boundMat = item.materialIndex;
                    const bool hasDiff = mat.diffuseTex >= 0 &&
                        static_cast<std::size_t>(mat.diffuseTex) < textures.size() &&
                        textures[mat.diffuseTex].valid();
                    (hasDiff ? textures[mat.diffuseTex] : whiteTex).bindUnit(0);
                    shadowShader.setUint("uMatFlags", mat.flags | (hasDiff ? (1u << 17) : 0u));
                    shadowShader.setFloat("uAlphaTest", mat.alphaTest);
                    shadowShader.setVec4("uUvXform",
                        glm::vec4(mat.uvOffset[0], mat.uvOffset[1], mat.uvRepeat[0], mat.uvRepeat[1]));
                    if (mat.flags & kMatFlagDoubleSide) glDisable(GL_CULL_FACE);
                    else glEnable(GL_CULL_FACE);
                }
                if (item.chunkType != boundVao) {
                    boundVao = item.chunkType;
                    if (item.chunkType == kChunkLv2) lv2Vao.bind();
                    else bakedVao.bind();
                }
                shadowShader.setMat4("uModel", glm::make_mat4(n.worldMat));
                if (item.chunkType == kChunkLv2) {
                    const auto& ch = lv2Chunks[item.chunkIndex];
                    const void* idxOff = reinterpret_cast<const void*>(
                        static_cast<uintptr_t>(ch.baseIndex) * sizeof(uint32_t));
                    glDrawElements(GL_TRIANGLES, static_cast<GLsizei>(ch.indexCount), GL_UNSIGNED_INT, idxOff);
                } else {
                    const auto& bm = bakedMeshes[item.chunkIndex];
                    const void* idxOff = reinterpret_cast<const void*>(
                        static_cast<uintptr_t>(bm.indexOffset) * sizeof(uint32_t));
                    glDrawElementsBaseVertex(GL_TRIANGLES, static_cast<GLsizei>(bm.indexCount),
                                             GL_UNSIGNED_INT, idxOff, static_cast<GLint>(bm.vertexOffset));
                }
                shadowDraws++;
            }
        }
        glColorMask(GL_TRUE, GL_TRUE, GL_TRUE, GL_TRUE);
        Framebuffer::bindDefault();
        return shadowDraws;
    }

    void drawStudentsPass(const glm::mat4& view, const glm::mat4& viewProj,
                          const glm::vec3& camPos, const FrameParams& params,
                          const glm::vec4& clipPlane, bool useClip, bool drawShadows) {
        if (!params.students || params.students->activeCount == 0 || studentMeshes.empty()) {
            return;
        }
        const auto& sd = *params.students;

        PipelineState ps{};
        ps.depthTest = true;
        ps.depthWrite = true;
        ps.depthFunc = GL_GREATER;
        ps.cullMode = CullMode::None;
        ps.blendMode = BlendMode::Opaque;
        ps.srgbFramebuffer = false; // Linear HDR target
        ps.reverseZ = true;
        ps.apply();

        if (useClip) {
            glEnable(GL_CLIP_DISTANCE0);
        } else {
            glDisable(GL_CLIP_DISTANCE0);
        }

        studentShader.use();
        studentShader.setMat4("uViewProj", viewProj);
        studentShader.setMat4("uView", view);
        studentShader.setVec3("uCameraPos", camPos);
        studentShader.setVec3("uSunDir", glm::normalize(params.sunDir));
        studentShader.setFloat("uNight", params.nightFactor);
        studentShader.setFloat("uRain", params.rainFactor);
        studentShader.setFloat("uDusk", params.duskFactor);
        studentShader.setInt("uHasTripleGi", hasTripleGi ? 1 : 0);
        studentShader.setVec4("uGiA", glm::vec4(0.30f, 0.104f, 0.19f, 0.52f));
        studentShader.setVec4("uGiB", glm::vec4(1.45f, 1.14f, 0.68f, 0.58f));
        studentShader.setVec4("uClipPlane", clipPlane);
        studentShader.setInt("uUseClipPlane", useClip ? 1 : 0);
        studentShader.setInt("uSkyGi", 2);
        studentShader.setInt("uLampGi", 3);
        studentShader.setInt("uDirGi", 4);

        skyGiTex.bindUnit(2);
        lampGiTex.bindUnit(3);
        dirGiTex.bindUnit(4);

        studentInstSsbo.bindBase(GL_SHADER_STORAGE_BUFFER, 6);
        studentBonesSsbo.bindBase(GL_SHADER_STORAGE_BUFFER, 7);
        studentVao.bind();

        for (const auto& batch : sd.batches) {
            if (batch.modelId >= studentMeshes.size() || batch.count == 0) continue;
            const auto& mr = studentMeshes[batch.modelId];
            studentShader.setUint("uBaseSlot", batch.baseSlot);
            const void* idxOff = reinterpret_cast<const void*>(
                static_cast<uintptr_t>(mr.baseIndex) * sizeof(uint32_t));
            glDrawElementsInstancedBaseVertex(GL_TRIANGLES,
                                              static_cast<GLsizei>(mr.indexCount),
                                              GL_UNSIGNED_INT, idxOff,
                                              static_cast<GLsizei>(batch.count),
                                              static_cast<GLint>(mr.baseVertex));
        }

        if (drawShadows && !sd.contactShadows.empty()) {
            glDisable(GL_CLIP_DISTANCE0);
            PipelineState cs{};
            cs.depthTest = true;
            cs.depthWrite = false;
            cs.depthFunc = GL_GREATER;
            cs.cullMode = CullMode::None;
            cs.blendMode = BlendMode::AlphaBlend;
            cs.srgbFramebuffer = false;
            cs.reverseZ = true;
            cs.apply();
            contactShader.use();
            contactShader.setMat4("uViewProj", viewProj);
            contactVao.bind();
            glDrawArraysInstanced(GL_TRIANGLES, 0, 6, static_cast<GLsizei>(sd.contactShadows.size()));
        }
    }

    void runPostProcessCompute(const FrameParams& params) {
        const GLuint gxHalf = static_cast<GLuint>((halfW + 7) / 8);
        const GLuint gyHalf = static_cast<GLuint>((halfH + 7) / 8);

        // 1. Half-res GTAO + depth-aware bilateral blur
        if (params.enableGtao) {
            gtaoShader.use();
            gtaoShader.setMat4("uInvProj", glm::inverse(params.proj));
            gtaoShader.setVec2("uFullRes", glm::vec2(hdrW, hdrH));
            gtaoShader.setVec2("uHalfRes", glm::vec2(halfW, halfH));
            gtaoShader.setFloat("uRadius", 1.35f);
            gtaoShader.setFloat("uNearZ", params.nearZ);
            gtaoShader.setInt("uDepthTex", 0);
            resolvedDepthTex.bindUnit(0);
            glBindImageTexture(0, aoRawTex.handle(), 0, GL_FALSE, 0, GL_WRITE_ONLY, GL_R8);
            glDispatchCompute(gxHalf, gyHalf, 1);
            glMemoryBarrier(GL_SHADER_IMAGE_ACCESS_BARRIER_BIT | GL_TEXTURE_FETCH_BARRIER_BIT);

            gtaoBlurShader.use();
            gtaoBlurShader.setVec2("uHalfRes", glm::vec2(halfW, halfH));
            gtaoBlurShader.setInt("uAoIn", 0);
            gtaoBlurShader.setInt("uDepthTex", 1);
            aoRawTex.bindUnit(0);
            resolvedDepthTex.bindUnit(1);
            glBindImageTexture(0, aoBlurTex.handle(), 0, GL_FALSE, 0, GL_WRITE_ONLY, GL_R8);
            glDispatchCompute(gxHalf, gyHalf, 1);
            glMemoryBarrier(GL_SHADER_IMAGE_ACCESS_BARRIER_BIT | GL_TEXTURE_FETCH_BARRIER_BIT);
        }

        // 2. 5-mip HDR Bloom (Karis downsample + progressive tent upsample)
        if (params.enableBloom) {
            bloomDownShader.use();
            bloomDownShader.setInt("uSrc", 0);
            bloomDownShader.setFloat("uThreshold", 1.15f);
            bloomDownShader.setFloat("uKnee", 0.55f);

            for (int i = 0; i < kBloomMips; ++i) {
                const auto& dstSz = bloomSizes[i];
                const glm::ivec2 srcSz = (i == 0) ? glm::ivec2(hdrW, hdrH) : bloomSizes[i - 1];
                bloomDownShader.setVec2("uDstSize", glm::vec2(dstSz.x, dstSz.y));
                bloomDownShader.setVec2("uSrcTexel", glm::vec2(1.0f / srcSz.x, 1.0f / srcSz.y));
                bloomDownShader.setInt("uFirstPass", i == 0 ? 1 : 0);
                (i == 0 ? hdrColorTex : bloomMips[i - 1]).bindUnit(0);
                glBindImageTexture(0, bloomMips[i].handle(), 0, GL_FALSE, 0, GL_WRITE_ONLY, GL_RGBA16F);
                glDispatchCompute(static_cast<GLuint>((dstSz.x + 7) / 8),
                                  static_cast<GLuint>((dstSz.y + 7) / 8), 1);
                glMemoryBarrier(GL_SHADER_IMAGE_ACCESS_BARRIER_BIT | GL_TEXTURE_FETCH_BARRIER_BIT);
            }

            bloomUpShader.use();
            bloomUpShader.setInt("uSrc", 0);
            bloomUpShader.setFloat("uRadius", 1.0f);
            for (int i = kBloomMips - 2; i >= 0; --i) {
                const auto& dstSz = bloomSizes[i];
                const auto& srcSz = bloomSizes[i + 1];
                bloomUpShader.setVec2("uDstSize", glm::vec2(dstSz.x, dstSz.y));
                bloomUpShader.setVec2("uSrcTexel", glm::vec2(1.0f / srcSz.x, 1.0f / srcSz.y));
                bloomMips[i + 1].bindUnit(0);
                glBindImageTexture(0, bloomMips[i].handle(), 0, GL_FALSE, 0, GL_READ_WRITE, GL_RGBA16F);
                glDispatchCompute(static_cast<GLuint>((dstSz.x + 7) / 8),
                                  static_cast<GLuint>((dstSz.y + 7) / 8), 1);
                glMemoryBarrier(GL_SHADER_IMAGE_ACCESS_BARRIER_BIT | GL_TEXTURE_FETCH_BARRIER_BIT);
            }
        }
    }

    uint32_t renderScenePass(const glm::mat4& view, const glm::mat4& viewProj,
                             const glm::vec3& camPos, int vpW, int vpH,
                             const FrameParams& params,
                             const std::vector<uint32_t>& visibleList,
                             bool inReflectPass,
                             bool useDepthPrepass,
                             const glm::vec4& clipPlane,
                             bool useClip,
                             uint32_t skipMatFlag,
                             const Texture* planarTex,
                             const glm::mat4& planarMat,
                             float waterReflectOn,
                             float mirrorReflectOn) {
        glViewport(0, 0, vpW, vpH);

        PipelineState clearState{};
        clearState.depthTest = true;
        clearState.depthWrite = true;
        clearState.depthFunc = GL_GREATER;
        clearState.srgbFramebuffer = false; // Linear HDR target
        clearState.reverseZ = true;
        clearState.apply();
        glClearColor(0.28f, 0.45f, 0.72f, 1.0f);
        glClearDepth(0.0);
        glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);

        std::vector<DrawItem> opaqueQueue;
        std::vector<DrawItem> transQueue;
        opaqueQueue.reserve(visibleList.size());

        for (uint32_t ni : visibleList) {
            if (ni >= nodes.size()) continue;
            if (ni < nodeVisible.size() && !nodeVisible[ni]) continue;
            if (!inReflectPass && params.hideAvatarInMainPass && ni < nodeIsAvatar.size() && nodeIsAvatar[ni]) continue;
            const auto& node = nodes[ni];
            if (node.chunkType == kChunkNone || node.chunkIndex < 0) continue;

            uint32_t matIdx = 0;
            if (node.materialOverride >= 0 &&
                static_cast<std::size_t>(node.materialOverride) < materials.size()) {
                matIdx = static_cast<uint32_t>(node.materialOverride);
            } else if (node.chunkType == kChunkLv2 &&
                       static_cast<std::size_t>(node.chunkIndex) < lv2Chunks.size()) {
                matIdx = lv2Chunks[node.chunkIndex].materialIndex;
            } else if (node.chunkType == kChunkBaked &&
                       static_cast<std::size_t>(node.chunkIndex) < bakedMeshes.size()) {
                matIdx = bakedMeshes[node.chunkIndex].materialIndex;
            }
            if (matIdx >= materials.size()) continue;

            const auto& mat = materials[matIdx];
            if (skipMatFlag != 0 && (mat.flags & skipMatFlag) != 0) continue;

            const glm::vec3 center = 0.5f * (glm::vec3(node.aabbMin[0], node.aabbMin[1], node.aabbMin[2]) +
                                             glm::vec3(node.aabbMax[0], node.aabbMax[1], node.aabbMax[2]));
            const glm::vec3 diff = center - camPos;
            const DrawItem item{ni, matIdx, node.chunkType, static_cast<uint32_t>(node.chunkIndex), glm::dot(diff, diff)};
            if ((mat.flags & kMatFlagTransparent) != 0) transQueue.push_back(item);
            else opaqueQueue.push_back(item);
        }

        // Front-to-back within material minimizes overdraw during Depth Prepass
        std::sort(opaqueQueue.begin(), opaqueQueue.end(), [](const DrawItem& a, const DrawItem& b) {
            if (a.materialIndex != b.materialIndex) return a.materialIndex < b.materialIndex;
            if (a.chunkType != b.chunkType) return a.chunkType < b.chunkType;
            return a.distSq < b.distSq;
        });
        std::sort(transQueue.begin(), transQueue.end(), [](const DrawItem& a, const DrawItem& b) {
            return a.distSq > b.distSq;
        });

        auto setClipState = [](bool on) {
            if (on) glEnable(GL_CLIP_DISTANCE0);
            else glDisable(GL_CLIP_DISTANCE0);
        };

        // 1. Opaque Depth Prepass (eliminates Forward overdraw!)
        if (useDepthPrepass && !opaqueQueue.empty()) {
            setClipState(useClip);
            glColorMask(GL_FALSE, GL_FALSE, GL_FALSE, GL_FALSE);
            glEnable(GL_DEPTH_TEST);
            glDepthFunc(GL_GREATER);
            glDepthMask(GL_TRUE);
            glDisable(GL_BLEND);

            depthShader.use();
            depthShader.setMat4("uViewProj", viewProj);
            depthShader.setVec4("uClipPlane", clipPlane);
            depthShader.setInt("uUseClipPlane", useClip ? 1 : 0);
            depthShader.setInt("uDiffuseMap", 0);

            uint32_t boundMat = UINT32_MAX;
            int32_t boundVao = -1;
            for (const auto& item : opaqueQueue) {
                const auto& node = nodes[item.nodeIndex];
                const auto& mat = materials[item.materialIndex];
                if (item.materialIndex != boundMat) {
                    boundMat = item.materialIndex;
                    const bool hasDiff = mat.diffuseTex >= 0 &&
                        static_cast<std::size_t>(mat.diffuseTex) < textures.size() &&
                        textures[mat.diffuseTex].valid();
                    (hasDiff ? textures[mat.diffuseTex] : whiteTex).bindUnit(0);
                    depthShader.setUint("uMatFlags", mat.flags | (hasDiff ? (1u << 17) : 0u));
                    depthShader.setFloat("uAlphaTest", mat.alphaTest);
                    depthShader.setVec4("uUvXform",
                        glm::vec4(mat.uvOffset[0], mat.uvOffset[1], mat.uvRepeat[0], mat.uvRepeat[1]));
                    if (mat.flags & kMatFlagDoubleSide) glDisable(GL_CULL_FACE);
                    else { glEnable(GL_CULL_FACE); glCullFace(GL_BACK); }
                }
                if (item.chunkType != boundVao) {
                    boundVao = item.chunkType;
                    if (item.chunkType == kChunkLv2) lv2Vao.bind();
                    else bakedVao.bind();
                }
                depthShader.setMat4("uModel", glm::make_mat4(node.worldMat));
                if (item.chunkType == kChunkLv2) {
                    const auto& ch = lv2Chunks[item.chunkIndex];
                    const void* idxOff = reinterpret_cast<const void*>(
                        static_cast<uintptr_t>(ch.baseIndex) * sizeof(uint32_t));
                    glDrawElements(GL_TRIANGLES, static_cast<GLsizei>(ch.indexCount), GL_UNSIGNED_INT, idxOff);
                } else {
                    const auto& bm = bakedMeshes[item.chunkIndex];
                    const void* idxOff = reinterpret_cast<const void*>(
                        static_cast<uintptr_t>(bm.indexOffset) * sizeof(uint32_t));
                    glDrawElementsBaseVertex(GL_TRIANGLES, static_cast<GLsizei>(bm.indexCount),
                                             GL_UNSIGNED_INT, idxOff, static_cast<GLint>(bm.vertexOffset));
                }
            }
            glColorMask(GL_TRUE, GL_TRUE, GL_TRUE, GL_TRUE);
        }

        // 2. Sky fullscreen triangle (skips occluded pixels when Depth Prepass ran!)
        {
            setClipState(false);
            PipelineState skyState{};
            skyState.depthTest = useDepthPrepass;
            skyState.depthWrite = false;
            skyState.depthFunc = GL_EQUAL;
            skyState.cullMode = CullMode::None;
            skyState.srgbFramebuffer = false;
            skyState.reverseZ = true;
            skyState.apply();

            skyShader.use();
            skyShader.setMat4("uInvViewProj", glm::inverse(viewProj));
            skyShader.setVec3("uSunDir", glm::normalize(params.sunDir));
            skyShader.setFloat("uNight", params.nightFactor);
            skyShader.setFloat("uDusk", params.duskFactor);
            skyShader.setFloat("uRain", params.rainFactor);
            skyVao.bind();
            glDrawArrays(GL_TRIANGLES, 0, 3);
        }

        // 3. Main lighting pass (GL_EQUAL on opaque when prepass enabled -> ZERO overdraw!)
        setClipState(useClip);
        campusShader.use();
        campusShader.setMat4("uView", view);
        campusShader.setMat4("uViewProj", viewProj);
        campusShader.setVec3("uCameraPos", camPos);
        campusShader.setVec3("uSunDir", glm::normalize(params.sunDir));
        campusShader.setFloat("uTime", params.timeSec);
        campusShader.setFloat("uNight", params.nightFactor);
        campusShader.setFloat("uRain", params.rainFactor);
        campusShader.setFloat("uDusk", params.duskFactor);
        campusShader.setInt("uHasTripleGi", hasTripleGi ? 1 : 0);
        campusShader.setVec4("uGiA", glm::vec4(0.30f, 0.104f, 0.19f, 0.52f));
        campusShader.setVec4("uGiB", glm::vec4(1.45f, 1.14f, 0.68f, 0.58f));
        campusShader.setVec4("uClipPlane", clipPlane);
        campusShader.setInt("uUseClipPlane", useClip ? 1 : 0);
        campusShader.setFloat("uReflectionGain", hasProbeAtlas ? 0.92f : 0.0f);
        campusShader.setFloat("uInReflectPass", inReflectPass ? 1.0f : 0.0f);
        campusShader.setFloat("uWaterReflectOn", waterReflectOn);
        campusShader.setFloat("uMirrorReflectOn", mirrorReflectOn);
        campusShader.setMat4("uPlanarReflectMat", planarMat);
        campusShader.setVec4("uCascadeSplits", cascadeSplits);

        for (int ci = 0; ci < kShadowCascades; ++ci) {
            const std::string name = "uLightSpaceMats[" + std::to_string(ci) + "]";
            campusShader.setMat4(name.c_str(), lightSpaceMats[ci]);
        }

        campusShader.setInt("uDiffuseMap", 0);
        campusShader.setInt("uNormalRoughMap", 1);
        campusShader.setInt("uSkyGi", 2);
        campusShader.setInt("uLampGi", 3);
        campusShader.setInt("uDirGi", 4);
        campusShader.setInt("uErosionMap", 5);
        campusShader.setInt("uMicroNormalMap", 6);
        campusShader.setInt("uCampusProbes", 7);
        campusShader.setInt("uShadowMap", 8);
        campusShader.setInt("uPlanarReflectTex", 9);

        skyGiTex.bindUnit(2);
        lampGiTex.bindUnit(3);
        dirGiTex.bindUnit(4);
        erosionTex.bindUnit(5);
        microNormalTex.bindUnit(6);
        probesTex.bindUnit(7);
        shadowMap.bindUnit(8);
        (planarTex ? *planarTex : pondColorTex).bindUnit(9);

        uint32_t drawCalls = 0;
        uint32_t boundMat = UINT32_MAX;
        int32_t boundVaoType = -1;

        auto drawPass = [&](const std::vector<DrawItem>& queue, bool transparent) {
            for (const auto& item : queue) {
                const auto& node = nodes[item.nodeIndex];
                const auto& mat = materials[item.materialIndex];

                if (item.materialIndex != boundMat) {
                    boundMat = item.materialIndex;
                    const bool isBeam = (mat.flags & kMatFlagAdditiveBeam) != 0;
                    PipelineState ps{};
                    ps.depthTest = true;
                    ps.depthWrite = (transparent || isBeam) ? false : !useDepthPrepass;
                    ps.depthFunc = (!transparent && useDepthPrepass) ? GL_EQUAL : GL_GREATER;
                    ps.cullMode = ((mat.flags & kMatFlagDoubleSide) || isBeam) ? CullMode::None : CullMode::Back;
                    ps.blendMode = isBeam ? BlendMode::Additive
                                 : (transparent ? BlendMode::AlphaBlend : BlendMode::Opaque);
                    ps.srgbFramebuffer = false;
                    ps.reverseZ = true;
                    ps.apply();

                    const bool hasDiff = mat.diffuseTex >= 0 &&
                        static_cast<std::size_t>(mat.diffuseTex) < textures.size() &&
                        textures[mat.diffuseTex].valid();
                    const bool hasNr = mat.normalRoughTex >= 0 &&
                        static_cast<std::size_t>(mat.normalRoughTex) < textures.size() &&
                        textures[mat.normalRoughTex].valid();

                    (hasDiff ? textures[mat.diffuseTex] : whiteTex).bindUnit(0);
                    (hasNr ? textures[mat.normalRoughTex] : flatNormalTex).bindUnit(1);

                    campusShader.setVec4("uMatColor",
                        glm::vec4(mat.color[0], mat.color[1], mat.color[2], mat.color[3]));
                    campusShader.setVec4("uMatParams",
                        glm::vec4(mat.roughness, mat.metalness, mat.alphaTest, mat.normalGain));
                    campusShader.setVec4("uUvXform",
                        glm::vec4(mat.uvOffset[0], mat.uvOffset[1], mat.uvRepeat[0], mat.uvRepeat[1]));
                    campusShader.setUint("uMatFlags",
                        mat.flags | (hasNr ? (1u << 16) : 0u) | (hasDiff ? (1u << 17) : 0u));
                }

                if (item.chunkType != boundVaoType) {
                    boundVaoType = item.chunkType;
                    if (item.chunkType == kChunkLv2) lv2Vao.bind();
                    else bakedVao.bind();
                }

                const glm::mat4 model = glm::make_mat4(node.worldMat);
                const glm::mat4 normalMat = glm::mat4(glm::inverseTranspose(glm::mat3(model)));
                campusShader.setMat4("uModel", model);
                campusShader.setMat4("uNormalMat", normalMat);

                if (item.chunkType == kChunkLv2) {
                    const auto& ch = lv2Chunks[item.chunkIndex];
                    const void* idxOff = reinterpret_cast<const void*>(
                        static_cast<uintptr_t>(ch.baseIndex) * sizeof(uint32_t));
                    glDrawElements(GL_TRIANGLES, static_cast<GLsizei>(ch.indexCount), GL_UNSIGNED_INT, idxOff);
                } else {
                    const auto& bm = bakedMeshes[item.chunkIndex];
                    const void* idxOff = reinterpret_cast<const void*>(
                        static_cast<uintptr_t>(bm.indexOffset) * sizeof(uint32_t));
                    glDrawElementsBaseVertex(GL_TRIANGLES, static_cast<GLsizei>(bm.indexCount),
                                             GL_UNSIGNED_INT, idxOff, static_cast<GLint>(bm.vertexOffset));
                }
                drawCalls++;
            }
        };

        drawPass(opaqueQueue, false);
        drawStudentsPass(view, viewProj, camPos, params, clipPlane, useClip, !inReflectPass);
        setClipState(useClip);
        campusShader.use();
        boundVaoType = -1;
        boundMat = UINT32_MAX;
        drawPass(transQueue, true);

        setClipState(false);
        if (!inReflectPass && params.rainFactor > 0.02f) {
            PipelineState rs{};
            rs.depthTest = true;
            rs.depthWrite = false;
            rs.depthFunc = GL_GREATER;
            rs.cullMode = CullMode::None;
            rs.blendMode = BlendMode::AlphaBlend;
            rs.srgbFramebuffer = false;
            rs.reverseZ = true;
            rs.apply();

            rainShader.use();
            rainShader.setMat4("uViewProj", viewProj);
            rainShader.setVec3("uCameraPos", camPos);
            rainShader.setFloat("uTime", params.timeSec);
            rainShader.setFloat("uRain", params.rainFactor);
            rainShader.setFloat("uNight", params.nightFactor);
            rainShader.setInt("uSkyGi", 2);
            skyGiTex.bindUnit(2);
            rainVao.bind();
            glDrawArraysInstanced(GL_TRIANGLES, 0, 6, kRainStreakCount);
            drawCalls++;
        }

        return drawCalls;
    }
};

CampusRenderer::CampusRenderer() : m_impl(new Impl()) {}
CampusRenderer::~CampusRenderer() { delete m_impl; }

bool CampusRenderer::initGl(GlProcLoader loader, const std::filesystem::path& shaderDir,
                            const AssetReadFn& pakReadFallback) {
    const int ver = gladLoadGL(reinterpret_cast<GLADloadfunc>(loader));
    if (ver == 0) {
        shipaiLogError("gladLoadGL failed");
        return false;
    }

    const char* glVer = reinterpret_cast<const char*>(glGetString(GL_VERSION));
    const char* glRen = reinterpret_cast<const char*>(glGetString(GL_RENDERER));
    m_stats.glVersion = glVer ? glVer : "unknown";
    m_stats.glRenderer = glRen ? glRen : "unknown";
    shipaiLogInfo("OpenGL loaded: %s | %s", m_stats.glVersion.c_str(), m_stats.glRenderer.c_str());

    installGlDebugCallback();
    m_impl->shaderDir = shaderDir;

    Shader::ReadFallbackFn fallback;
    if (pakReadFallback) {
        fallback = [pakReadFallback](const std::string& relPath, std::string& outText) {
            std::vector<uint8_t> bytes;
            if (!pakReadFallback(relPath, bytes)) return false;
            outText.assign(reinterpret_cast<const char*>(bytes.data()), bytes.size());
            return true;
        };
    }

    if (!m_impl->expandShader.loadCompute(shaderDir / "expand_lv2.comp", fallback) ||
        !m_impl->campusShader.loadGraphics(shaderDir / "campus.vert", shaderDir / "campus.frag", fallback) ||
        !m_impl->skyShader.loadGraphics(shaderDir / "sky.vert", shaderDir / "sky.frag", fallback) ||
        !m_impl->depthShader.loadGraphics(shaderDir / "depth.vert", shaderDir / "depth.frag", fallback) ||
        !m_impl->shadowShader.loadGraphics(shaderDir / "shadow.vert", shaderDir / "shadow.frag", fallback) ||
        !m_impl->rainShader.loadGraphics(shaderDir / "rain.vert", shaderDir / "rain.frag", fallback) ||
        !m_impl->studentShader.loadGraphics(shaderDir / "student.vert", shaderDir / "student.frag", fallback) ||
        !m_impl->contactShader.loadGraphics(shaderDir / "contact.vert", shaderDir / "contact.frag", fallback) ||
        !m_impl->gtaoShader.loadCompute(shaderDir / "gtao.comp", fallback) ||
        !m_impl->gtaoBlurShader.loadCompute(shaderDir / "gtao_blur.comp", fallback) ||
        !m_impl->bloomDownShader.loadCompute(shaderDir / "bloom_down.comp", fallback) ||
        !m_impl->bloomUpShader.loadCompute(shaderDir / "bloom_up.comp", fallback) ||
        !m_impl->postShader.loadGraphics(shaderDir / "postprocess.vert", shaderDir / "postprocess.frag", fallback)) {
        shipaiLogError("Failed to compile renderer shaders from %s (or pak fallback)", shaderDir.string().c_str());
        return false;
    }

    m_impl->skyVao.create();
    m_impl->rainVao.create();
    m_impl->postVao.create();
    m_impl->createFallbackTextures();
    m_impl->createRenderTargets();

    glClipControl(GL_LOWER_LEFT, GL_ZERO_TO_ONE);
    glEnable(GL_TEXTURE_CUBE_MAP_SEAMLESS);
    glDisable(GL_FRAMEBUFFER_SRGB);
    return true;
}

bool CampusRenderer::loadScene(const AssetReadFn& readAsset, LoadedSceneBounds& outBounds) {
    std::vector<uint8_t> blob;
    if (!readAsset("scene.bin", blob) || blob.size() < sizeof(SceneBinaryHeader)) {
        shipaiLogError("Failed to read valid scene.bin");
        return false;
    }

    SceneBinaryHeader hdr{};
    std::memcpy(&hdr, blob.data(), sizeof(hdr));
    if (std::memcmp(hdr.magic, kSceneHeaderMagic, sizeof(kSceneHeaderMagic)) != 0 ||
        hdr.version != kSceneFormatVersion) {
        shipaiLogError("Invalid scene.bin magic/version");
        return false;
    }

    std::size_t cursor = sizeof(hdr);
    std::vector<Lv2PrimitiveDesc> primDescs;
    std::vector<Lv2PrimitiveVertex> primVerts;
    std::vector<uint32_t> primIndices;
    std::vector<Lv2ChunkDesc> rawChunks;
    std::vector<Lv2InstanceDisk> diskInstances;
    std::vector<BakedMeshDesc> bakedMeshes;
    std::vector<CampusVertex> bakedVerts;
    std::vector<uint32_t> bakedIndices;
    std::vector<MaterialDesc> materials;
    std::vector<TextureDesc> texDescs;
    std::vector<SceneNodeDesc> nodes;

    if (!readSpanFromBlob(blob, cursor, hdr.primitiveCount, primDescs) ||
        !readSpanFromBlob(blob, cursor, hdr.primitiveVertexCount, primVerts) ||
        !readSpanFromBlob(blob, cursor, hdr.primitiveIndexCount, primIndices) ||
        !readSpanFromBlob(blob, cursor, hdr.lv2ChunkCount, rawChunks) ||
        !readSpanFromBlob(blob, cursor, hdr.lv2InstanceCount, diskInstances) ||
        !readSpanFromBlob(blob, cursor, hdr.bakedMeshCount, bakedMeshes) ||
        !readSpanFromBlob(blob, cursor, hdr.bakedVertexCount, bakedVerts) ||
        !readSpanFromBlob(blob, cursor, hdr.bakedIndexCount, bakedIndices) ||
        !readSpanFromBlob(blob, cursor, hdr.materialCount, materials) ||
        !readSpanFromBlob(blob, cursor, hdr.textureCount, texDescs) ||
        !readSpanFromBlob(blob, cursor, hdr.sceneNodeCount, nodes)) {
        shipaiLogError("Truncated scene.bin payload");
        return false;
    }

    // Losslessly expand Lv2InstanceDisk (160B) -> Lv2InstanceGpu (208B) and recompute normalMat
    std::vector<Lv2InstanceGpu> instances(diskInstances.size());
    for (std::size_t i = 0; i < diskInstances.size(); ++i) {
        const auto& d = diskInstances[i];
        auto& g = instances[i];
        std::memcpy(g.modelMat, d.modelMat, sizeof(d.modelMat));
        const glm::mat3 m3(glm::make_mat4(d.modelMat));
        const float det = glm::determinant(m3);
        const glm::mat3 nm = (std::fabs(det) > 1e-12f) ? glm::transpose(glm::inverse(m3)) : glm::mat3(0.0f);
        g.normalMat[0] = nm[0][0]; g.normalMat[1] = nm[0][1]; g.normalMat[2] = nm[0][2]; g.normalMat[3] = 0.0f;
        g.normalMat[4] = nm[1][0]; g.normalMat[5] = nm[1][1]; g.normalMat[6] = nm[1][2]; g.normalMat[7] = 0.0f;
        g.normalMat[8] = nm[2][0]; g.normalMat[9] = nm[2][1]; g.normalMat[10] = nm[2][2]; g.normalMat[11] = 0.0f;
        std::memcpy(g.uvRect, d.uvRect, sizeof(d.uvRect));
        std::memcpy(g.normalCenter, d.normalCenter, sizeof(d.normalCenter));
        std::memcpy(g.extra0, d.extra0, sizeof(d.extra0));
        std::memcpy(g.extra1, d.extra1, sizeof(d.extra1));
        g.colorRgba = d.colorRgba;
        g.flags = d.flags;
        g.primId = d.primId;
        g.vertexOffset = d.vertexOffset;
        g.indexOffset = d.indexOffset;
        g.hedgeH = d.hedgeH;
        g.hedgeD = d.hedgeD;
        g.chunkId = d.chunkId;
    }

    m_impl->lv2Chunks.clear();
    m_impl->lv2Chunks.reserve(rawChunks.size());
    std::vector<uint32_t> chunkBaseVert(rawChunks.size(), 0);
    std::vector<uint32_t> chunkBaseIdx(rawChunks.size(), 0);
    uint64_t totalMegaVerts = 0;
    uint64_t totalMegaIdx = 0;

    for (std::size_t ci = 0; ci < rawChunks.size(); ++ci) {
        chunkBaseVert[ci] = static_cast<uint32_t>(totalMegaVerts);
        chunkBaseIdx[ci] = static_cast<uint32_t>(totalMegaIdx);
        m_impl->lv2Chunks.push_back({
            static_cast<uint32_t>(totalMegaVerts),
            static_cast<uint32_t>(totalMegaIdx),
            rawChunks[ci].totalIndices,
            rawChunks[ci].materialIndex
        });
        totalMegaVerts += rawChunks[ci].totalVertices;
        totalMegaIdx += rawChunks[ci].totalIndices;
    }

    for (auto& inst : instances) {
        if (inst.chunkId < chunkBaseVert.size()) {
            inst.vertexOffset += chunkBaseVert[inst.chunkId];
            inst.indexOffset += chunkBaseIdx[inst.chunkId];
        }
    }

    const auto t0 = std::chrono::steady_clock::now();
    if (!instances.empty() && totalMegaVerts > 0 && totalMegaIdx > 0) {
        Buffer primDescSsbo, primVertSsbo, primIdxSsbo, instSsbo;
        primDescSsbo.createImmutable(static_cast<GLsizeiptr>(primDescs.size() * sizeof(Lv2PrimitiveDesc)),
                                     primDescs.data(), 0);
        primVertSsbo.createImmutable(static_cast<GLsizeiptr>(primVerts.size() * sizeof(Lv2PrimitiveVertex)),
                                     primVerts.data(), 0);
        primIdxSsbo.createImmutable(static_cast<GLsizeiptr>(primIndices.size() * sizeof(uint32_t)),
                                    primIndices.data(), 0);
        instSsbo.createImmutable(static_cast<GLsizeiptr>(instances.size() * sizeof(Lv2InstanceGpu)),
                                 instances.data(), 0);

        m_impl->lv2Vbo.createImmutable(static_cast<GLsizeiptr>(totalMegaVerts * sizeof(CampusVertex)), nullptr, 0);
        m_impl->lv2Ibo.createImmutable(static_cast<GLsizeiptr>(totalMegaIdx * sizeof(uint32_t)), nullptr, 0);

        primDescSsbo.bindBase(GL_SHADER_STORAGE_BUFFER, 0);
        primVertSsbo.bindBase(GL_SHADER_STORAGE_BUFFER, 1);
        primIdxSsbo.bindBase(GL_SHADER_STORAGE_BUFFER, 2);
        instSsbo.bindBase(GL_SHADER_STORAGE_BUFFER, 3);
        m_impl->lv2Vbo.bindBase(GL_SHADER_STORAGE_BUFFER, 4);
        m_impl->lv2Ibo.bindBase(GL_SHADER_STORAGE_BUFFER, 5);

        constexpr uint32_t kExpandGroupsX = 256u;
        const uint32_t instCount = static_cast<uint32_t>(instances.size());
        const GLuint groupsX = static_cast<GLuint>(std::min(instCount, kExpandGroupsX));
        const GLuint groupsY = static_cast<GLuint>((instCount + kExpandGroupsX - 1u) / kExpandGroupsX);
        m_impl->expandShader.use();
        m_impl->expandShader.setUint("uInstanceCount", instCount);
        glDispatchCompute(groupsX, groupsY, 1);
        glMemoryBarrier(GL_VERTEX_ATTRIB_ARRAY_BARRIER_BIT | GL_ELEMENT_ARRAY_BARRIER_BIT |
                        GL_SHADER_STORAGE_BARRIER_BIT);
        glFinish();

        Impl::setupCampusVao(m_impl->lv2Vao, m_impl->lv2Vbo, m_impl->lv2Ibo);
    }
    const auto t1 = std::chrono::steady_clock::now();
    m_stats.lv2ExpandMs = std::chrono::duration<float, std::milli>(t1 - t0).count();

    m_impl->bakedMeshes = std::move(bakedMeshes);
    if (!bakedVerts.empty() && !bakedIndices.empty()) {
        m_impl->bakedVbo.createImmutable(static_cast<GLsizeiptr>(bakedVerts.size() * sizeof(CampusVertex)),
                                         bakedVerts.data(), 0);
        m_impl->bakedIbo.createImmutable(static_cast<GLsizeiptr>(bakedIndices.size() * sizeof(uint32_t)),
                                         bakedIndices.data(), 0);
        Impl::setupCampusVao(m_impl->bakedVao, m_impl->bakedVbo, m_impl->bakedIbo);
    }

    m_impl->textures.clear();
    m_impl->textures.resize(texDescs.size());
    for (std::size_t i = 0; i < texDescs.size(); ++i) {
        const auto& td = texDescs[i];
        std::vector<uint8_t> imgBytes;
        if (!readAsset(td.pakPath, imgBytes)) continue;
        Impl::uploadWebpTexture(m_impl->textures[i], imgBytes,
                                (td.flags & kTexFlagSrgb) != 0,
                                (td.flags & kTexFlagRepeat) != 0,
                                (td.flags & kTexFlagMipmaps) != 0, true);
    }

    std::vector<uint8_t> patinaBytes, patinaNrBytes, placesBytes;
    if (readAsset("surfaces/patina.webp", patinaBytes)) {
        Impl::uploadWebpTexture(m_impl->erosionTex, patinaBytes, false, true, true, true);
    }
    if (readAsset("surfaces/patinaNR.webp", patinaNrBytes)) {
        Impl::uploadWebpTexture(m_impl->microNormalTex, patinaNrBytes, false, true, true, true);
    }
    if (readAsset("surfaces/places.webp", placesBytes)) {
        m_impl->hasProbeAtlas = Impl::uploadWebpTexture(m_impl->probesTex, placesBytes, true, false, true, false);
    }

    // Load static UI map & teaching-wing floorplan textures (linear upload for ImGui, flipY=false)
    m_impl->uiTextures.clear();
    for (const char* key : {"map_campus", "plan_1f", "plan_2f", "plan_3f", "plan_4f", "plan_5f", "plan_6f"}) {
        std::vector<uint8_t> uiBytes;
        const std::string pakPath = std::string("ui/") + key + ".webp";
        if (!readAsset(pakPath, uiBytes)) {
            continue;
        }
        Impl::UiTextureEntry entry{};
        if (Impl::uploadWebpTexture(entry.tex, uiBytes, /*srgb=*/false, /*repeat=*/false,
                                    /*mipmaps=*/true, /*flipY=*/false, &entry.width, &entry.height)) {
            m_impl->uiTextures.emplace(key, std::move(entry));
        }
    }
    shipaiLogInfo("Loaded %zu UI map/floorplan textures", m_impl->uiTextures.size());

    for (auto& mat : materials) {
        const std::string mn(mat.name);
        if (mn.find("glass") != std::string::npos ||
            mn.find("Glass") != std::string::npos ||
            mn == "glazing" ||
            mn == "window" ||
            mn.find("玻璃") != std::string::npos ||
            mn.find("透明篮板") != std::string::npos) {
            mat.flags |= kMatFlagExtWindow;
            mat.roughness = 0.115f;
        }
        if (mn == "mirror") mat.flags |= kMatFlagMirror;
        if (mn == "water") mat.flags |= kMatFlagWater;
        if (mn == "brushed") mat.flags |= kMatFlagBrushed;
        if (mn.find("镀金") != std::string::npos || mn.find("保温台") != std::string::npos) {
            mat.roughness = 0.27f;
            mat.metalness = 0.88f;
        }
        if (mn == "sanded" || mn == "jindeStone" ||
            mn.find("灰麻") != std::string::npos ||
            mn.find("芝麻灰") != std::string::npos ||
            mn.find("釉面地砖") != std::string::npos) {
            mat.roughness = 0.45f;
        }
        if (mn.find("地胶") != std::string::npos) {
            mat.roughness = 0.32f;
        }
        if (mn == "舞台追光") {
            mat.flags |= kMatFlagAdditiveBeam | kMatFlagDoubleSide | kMatFlagTransparent | kMatFlagUnlit;
        }
    }

    constexpr std::size_t kExpectedGiBytes = 220u * 26u * 150u * 4u;
    std::vector<uint8_t> skyBytes, lampBytes, dirBytes;
    const bool hasSky = readAsset("gi/skyGI.rgba", skyBytes) && skyBytes.size() == kExpectedGiBytes;
    const bool hasLamp = readAsset("gi/lampGI.rgba", lampBytes) && lampBytes.size() == kExpectedGiBytes;
    const bool hasDir = readAsset("gi/dirGI.rgba", dirBytes) && dirBytes.size() == kExpectedGiBytes;
    if (hasSky) {
        m_impl->skyGiTex.create3D(220, 26, 150, GL_RGBA8, true);
        m_impl->skyGiTex.upload3D(0, 220, 26, 150, GL_RGBA, GL_UNSIGNED_BYTE, skyBytes.data());
    }
    if (hasLamp) {
        m_impl->lampGiTex.create3D(220, 26, 150, GL_RGBA8, true);
        m_impl->lampGiTex.upload3D(0, 220, 26, 150, GL_RGBA, GL_UNSIGNED_BYTE, lampBytes.data());
    }
    if (hasDir) {
        m_impl->dirGiTex.create3D(220, 26, 150, GL_RGBA8, true);
        m_impl->dirGiTex.upload3D(0, 220, 26, 150, GL_RGBA, GL_UNSIGNED_BYTE, dirBytes.data());
    }
    m_impl->hasTripleGi = hasSky && hasLamp;

    m_impl->chunkLocalMin.resize(rawChunks.size());
    m_impl->chunkLocalMax.resize(rawChunks.size());
    for (std::size_t ci = 0; ci < rawChunks.size(); ++ci) {
        for (int k = 0; k < 3; ++k) {
            m_impl->chunkLocalMin[ci][k] = rawChunks[ci].aabbMin[k];
            m_impl->chunkLocalMax[ci][k] = rawChunks[ci].aabbMax[k];
        }
    }

    m_impl->materials = std::move(materials);
    m_impl->nodes = std::move(nodes);
    m_impl->nodeVisible.assign(m_impl->nodes.size(), 1);
    m_impl->nodeIsAvatar.assign(m_impl->nodes.size(), 0);
    m_impl->nodeChildren.assign(m_impl->nodes.size(), {});
    for (std::size_t i = 0; i < m_impl->nodes.size(); ++i) {
        const auto& n = m_impl->nodes[i];
        m_impl->nodeVisible[i] = (n.flags & kNodeFlagVisibleDefault) != 0 ? 1 : 0;
        if (n.parentIndex >= 0 && static_cast<std::size_t>(n.parentIndex) < m_impl->nodes.size()) {
            m_impl->nodeChildren[n.parentIndex].push_back(static_cast<int32_t>(i));
        }
    }

    m_impl->rebuildShadowCasters();

    outBounds.nodeCount = static_cast<uint32_t>(m_impl->nodes.size());
    outBounds.nodes.resize(m_impl->nodes.size());
    for (std::size_t i = 0; i < m_impl->nodes.size(); ++i) {
        const auto& n = m_impl->nodes[i];
        outBounds.nodes[i] = {
            glm::vec3(n.aabbMin[0], n.aabbMin[1], n.aabbMin[2]),
            glm::vec3(n.aabbMax[0], n.aabbMax[1], n.aabbMax[2]),
            n.chunkType, n.chunkIndex, m_impl->nodeVisible[i] != 0
        };
    }

    m_stats.lv2Chunks = static_cast<uint32_t>(m_impl->lv2Chunks.size());
    m_stats.lv2Instances = static_cast<uint32_t>(instances.size());
    m_stats.lv2ExpandedVerts = totalMegaVerts;
    m_stats.lv2ExpandedIndices = totalMegaIdx;
    m_stats.bakedMeshes = static_cast<uint32_t>(m_impl->bakedMeshes.size());
    m_stats.textureCount = static_cast<uint32_t>(m_impl->textures.size());
    m_stats.totalNodes = static_cast<uint32_t>(m_impl->nodes.size());
    m_stats.hasTripleGi = m_impl->hasTripleGi;
    m_stats.hasProbeAtlas = m_impl->hasProbeAtlas;
    m_stats.glErrorCount = getGlErrorCount();

    shipaiLogInfo("Lv.2 Compute expand: %u instances -> %llu verts in %.2f ms (shadowCasters=%zu, tripleGI=%s, probes24=%s)",
                  m_stats.lv2Instances, static_cast<unsigned long long>(totalMegaVerts),
                  m_stats.lv2ExpandMs, m_impl->shadowCasters.size(),
                  m_impl->hasTripleGi ? "yes" : "no",
                  m_impl->hasProbeAtlas ? "yes" : "no");
    return true;
}

bool CampusRenderer::uploadStudentAssets(const std::vector<StudentModelData>& models) {
    if (models.empty()) return false;
    std::vector<StudentVertex> allVerts;
    std::vector<uint32_t> allIdx;
    m_impl->studentMeshes.clear();
    m_impl->studentMeshes.reserve(models.size());

    for (const auto& m : models) {
        StudentMeshRange r{};
        r.baseVertex = static_cast<uint32_t>(allVerts.size());
        r.baseIndex = static_cast<uint32_t>(allIdx.size());
        r.indexCount = static_cast<uint32_t>(m.indices.size());
        allVerts.insert(allVerts.end(), m.vertices.begin(), m.vertices.end());
        allIdx.insert(allIdx.end(), m.indices.begin(), m.indices.end());
        m_impl->studentMeshes.push_back(r);
    }

    m_impl->studentVbo.createImmutable(static_cast<GLsizeiptr>(allVerts.size() * sizeof(StudentVertex)),
                                       allVerts.data(), 0);
    m_impl->studentIbo.createImmutable(static_cast<GLsizeiptr>(allIdx.size() * sizeof(uint32_t)),
                                       allIdx.data(), 0);

    m_impl->studentVao.create();
    m_impl->studentVao.setVertexBuffer(0, m_impl->studentVbo, 0, sizeof(StudentVertex));
    m_impl->studentVao.setElementBuffer(m_impl->studentIbo);
    m_impl->studentVao.attribFloat(0, 0, 3, GL_FLOAT, GL_FALSE, offsetof(StudentVertex, px));
    m_impl->studentVao.attribFloat(1, 0, 3, GL_FLOAT, GL_FALSE, offsetof(StudentVertex, nx));
    m_impl->studentVao.attribFloat(2, 0, 4, GL_UNSIGNED_BYTE, GL_TRUE, offsetof(StudentVertex, colorRgba));
    m_impl->studentVao.attribFloat(3, 0, 2, GL_UNSIGNED_BYTE, GL_FALSE, offsetof(StudentVertex, joint));
    m_impl->studentVao.attribFloat(4, 0, 2, GL_UNSIGNED_BYTE, GL_FALSE, offsetof(StudentVertex, otherJoint));
    m_impl->studentVao.attribFloat(5, 0, 3, GL_FLOAT, GL_FALSE, offsetof(StudentVertex, fx));

    m_impl->studentInstSsbo.createMutable(
        static_cast<GLsizeiptr>(kMaxActiveStudents * sizeof(StudentInstanceGpu)), nullptr, GL_DYNAMIC_DRAW);
    m_impl->studentBonesSsbo.createMutable(
        static_cast<GLsizeiptr>(kMaxActiveStudents * kStudentBoneRows * sizeof(glm::vec4)), nullptr, GL_DYNAMIC_DRAW);

    m_impl->contactVbo.createMutable(
        static_cast<GLsizeiptr>(kMaxActiveStudents * sizeof(glm::vec4)), nullptr, GL_DYNAMIC_DRAW);
    m_impl->contactVao.create();
    m_impl->contactVao.setVertexBuffer(0, m_impl->contactVbo, 0, sizeof(glm::vec4));
    m_impl->contactVao.attribFloat(0, 0, 4, GL_FLOAT, GL_FALSE, 0);
    glVertexArrayBindingDivisor(m_impl->contactVao.handle(), 0, 1);

    shipaiLogInfo("Uploaded %zu student LOD meshes (%zu verts, %zu idx)",
                  models.size(), allVerts.size(), allIdx.size());
    return true;
}

void CampusRenderer::renderFrame(const FrameParams& params) {
    m_impl->ensureMainHdrTargets(params.viewportW, params.viewportH);
    m_stats.msaaSamples = m_impl->msaaSamples;
    m_stats.gtaoActive = params.enableGtao;
    m_stats.bloomActive = params.enableBloom;

    // 0. Upload active student frame data once
    if (params.students && params.students->activeCount > 0) {
        const auto& sd = *params.students;
        m_impl->studentInstSsbo.upload(0, static_cast<GLsizeiptr>(sd.instances.size() * sizeof(StudentInstanceGpu)),
                                       sd.instances.data());
        m_impl->studentBonesSsbo.upload(0, static_cast<GLsizeiptr>(sd.bones.size() * sizeof(glm::vec4)),
                                        sd.bones.data());
        if (!sd.contactShadows.empty()) {
            m_impl->contactVbo.upload(0, static_cast<GLsizeiptr>(sd.contactShadows.size() * sizeof(glm::vec4)),
                                      sd.contactShadows.data());
        }
        m_stats.activeStudents = sd.activeCount;
        m_stats.totalStudents = sd.totalPopulation;
    } else {
        m_stats.activeStudents = 0;
    }

    // 1. Culled & cached 3-cascade directional sun shadow map
    m_stats.shadowDrawCalls = m_impl->renderShadowPass(params);

    // 2. Real-time planar reflection pass (pure linear HDR, NO alternate-frame skipping!)
    const float aspect = static_cast<float>(std::max(1, params.viewportW)) /
                         static_cast<float>(std::max(1, params.viewportH));
    glm::mat4 planarMat(1.0f);
    const Texture* planarTex = nullptr;
    float waterRefOn = 0.0f;
    float mirrorRefOn = 0.0f;

    const float ax = std::fabs(params.cameraPos.x);
    const bool nearMirror = (ax > 19.5f && ax < 39.0f &&
                             params.cameraPos.z < -22.34f && params.cameraPos.z > -36.5f &&
                             params.cameraForward.z > -0.35f);

    if (nearMirror) {
        m_impl->ensureMirrorTargets(params.viewportW, params.viewportH);
        glm::vec3 rPos = params.cameraPos; rPos.z = 2.0f * kMirrorPlaneZ - rPos.z;
        glm::vec3 rFwd = params.cameraForward; rFwd.z = -rFwd.z;
        glm::vec3 rUp = params.cameraUp; rUp.z = -rUp.z;
        if (std::fabs(glm::dot(glm::normalize(rFwd), glm::normalize(rUp))) > 0.99f) rUp = glm::vec3(0.0f, 1.0f, 0.0f);

        const glm::mat4 rView = glm::lookAt(rPos, rPos + rFwd, rUp);
        const glm::mat4 rProj = makeReverseZProj(params.fovYRad, aspect, params.nearZ, 260.0f);
        const glm::mat4 rVp = rProj * rView;
        planarMat = rVp;
        planarTex = &m_impl->mirrorColorTex;
        mirrorRefOn = 1.0f;

        LocalFrustum rf; rf.updateReverseZ(rVp);
        std::vector<uint32_t> refVisible;
        refVisible.reserve(m_impl->nodes.size() / 4);
        for (uint32_t i = 0; i < m_impl->nodes.size(); ++i) {
            const auto& n = m_impl->nodes[i];
            if (i >= m_impl->nodeVisible.size() || !m_impl->nodeVisible[i] ||
                n.chunkType == kChunkNone || n.chunkIndex < 0) continue;
            if (rf.intersects(n.aabbMin, n.aabbMax)) refVisible.push_back(i);
        }

        glBindFramebuffer(GL_FRAMEBUFFER, m_impl->mirrorMsaaFbo);
        m_impl->renderScenePass(rView, rVp, rPos, m_impl->mirrorW, m_impl->mirrorH, params, refVisible,
                                true, true, glm::vec4(0.0f, 0.0f, -1.0f, kMirrorPlaneZ + 0.01f), true,
                                kMatFlagMirror, nullptr, glm::mat4(1.0f), 0.0f, 0.0f);
        glBlitNamedFramebuffer(m_impl->mirrorMsaaFbo, m_impl->mirrorResolveFbo.handle(),
                               0, 0, m_impl->mirrorW, m_impl->mirrorH,
                               0, 0, m_impl->mirrorW, m_impl->mirrorH,
                               GL_COLOR_BUFFER_BIT, GL_LINEAR);
        Framebuffer::bindDefault();
    } else {
        const float pondDist = glm::length(params.cameraPos - glm::vec3(0.0f, kPondPlaneY, 0.0f));
        LocalFrustum mainFrustum; mainFrustum.updateReverseZ(params.viewProj);
        const float pMin[3] = {-16.0f, kPondPlaneY - 0.5f, -16.0f};
        const float pMax[3] = { 16.0f, kPondPlaneY + 0.5f,  16.0f};
        if (pondDist < 58.0f && params.cameraPos.y > kPondPlaneY + 0.1f && mainFrustum.intersects(pMin, pMax)) {
            glm::vec3 rPos = params.cameraPos; rPos.y = 2.0f * kPondPlaneY - rPos.y;
            glm::vec3 rFwd = params.cameraForward; rFwd.y = -rFwd.y;
            glm::vec3 rUp = params.cameraUp; rUp.y = -rUp.y;
            if (std::fabs(glm::dot(glm::normalize(rFwd), glm::normalize(rUp))) > 0.99f) rUp = glm::vec3(0.0f, 0.0f, 1.0f);

            const glm::mat4 rView = glm::lookAt(rPos, rPos + rFwd, rUp);
            const glm::mat4 rProj = makeReverseZProj(params.fovYRad, aspect, params.nearZ, 135.0f);
            const glm::mat4 rVp = rProj * rView;
            planarMat = rVp;
            planarTex = &m_impl->pondColorTex;
            waterRefOn = 1.0f;

            LocalFrustum rf; rf.updateReverseZ(rVp);
            std::vector<uint32_t> refVisible;
            refVisible.reserve(m_impl->nodes.size() / 4);
            for (uint32_t i = 0; i < m_impl->nodes.size(); ++i) {
                const auto& n = m_impl->nodes[i];
                if (i >= m_impl->nodeVisible.size() || !m_impl->nodeVisible[i] ||
                    n.chunkType == kChunkNone || n.chunkIndex < 0) continue;
                if (rf.intersects(n.aabbMin, n.aabbMax)) refVisible.push_back(i);
            }

            m_impl->pondFbo.bind();
            m_impl->renderScenePass(rView, rVp, rPos, kPondReflectW, kPondReflectH, params, refVisible,
                                    true, false, glm::vec4(0.0f, 1.0f, 0.0f, -(kPondPlaneY - 0.02f)), true,
                                    kMatFlagWater, nullptr, glm::mat4(1.0f), 0.0f, 0.0f);
            Framebuffer::bindDefault();
        }
    }

    m_stats.mirrorReflectActive = (mirrorRefOn > 0.5f);
    m_stats.waterReflectActive = (waterRefOn > 0.5f);

    // 3. Main camera pass into Linear HDR 4x MSAA FBO with Depth Prepass
    glBindFramebuffer(GL_FRAMEBUFFER, m_impl->msaaFbo);
    const uint32_t draws = m_impl->renderScenePass(
        params.view, params.viewProj, params.cameraPos,
        m_impl->hdrW, m_impl->hdrH, params, params.visibleNodes,
        false, true, glm::vec4(0.0f), false, 0,
        planarTex, planarMat, waterRefOn, mirrorRefOn);

    // Resolve MSAA color & depth to single-sample textures
    glBlitNamedFramebuffer(m_impl->msaaFbo, m_impl->hdrResolveFbo.handle(),
                           0, 0, m_impl->hdrW, m_impl->hdrH,
                           0, 0, m_impl->hdrW, m_impl->hdrH,
                           GL_COLOR_BUFFER_BIT, GL_NEAREST);
    glBlitNamedFramebuffer(m_impl->msaaFbo, m_impl->depthResolveFbo.handle(),
                           0, 0, m_impl->hdrW, m_impl->hdrH,
                           0, 0, m_impl->hdrW, m_impl->hdrH,
                           GL_DEPTH_BUFFER_BIT, GL_NEAREST);

    // 4. Half-res Compute GTAO + 5-mip HDR Bloom
    m_impl->runPostProcessCompute(params);

    // 5. Final fullscreen composite -> default framebuffer (single exact sRGB OETF)
    Framebuffer::bindDefault();
    glViewport(0, 0, params.viewportW, params.viewportH);
    glDisable(GL_DEPTH_TEST);
    glDepthMask(GL_FALSE);
    glDisable(GL_BLEND);
    glDisable(GL_CULL_FACE);
    glDisable(GL_CLIP_DISTANCE0);
    glDisable(GL_FRAMEBUFFER_SRGB);

    m_impl->postShader.use();
    m_impl->postShader.setInt("uHdrColor", 0);
    m_impl->postShader.setInt("uAoTex", 1);
    m_impl->postShader.setInt("uBloomTex", 2);
    m_impl->postShader.setInt("uDepthTex", 3);
    m_impl->postShader.setMat4("uInvViewProj", glm::inverse(params.viewProj));
    m_impl->postShader.setVec3("uCameraPos", params.cameraPos);
    m_impl->postShader.setFloat("uNight", params.nightFactor);
    m_impl->postShader.setVec4("uTone", glm::vec4(1.08f, 0.72f, 1.04f, 1.02f));
    m_impl->postShader.setFloat("uAoStrength", 0.85f);
    m_impl->postShader.setFloat("uBloomStrength", 0.055f + 0.095f * params.nightFactor);
    m_impl->postShader.setInt("uEnableAo", params.enableGtao ? 1 : 0);
    m_impl->postShader.setInt("uEnableBloom", params.enableBloom ? 1 : 0);

    m_impl->hdrColorTex.bindUnit(0);
    m_impl->aoBlurTex.bindUnit(1);
    m_impl->bloomMips[0].bindUnit(2);
    m_impl->resolvedDepthTex.bindUnit(3);
    m_impl->postVao.bind();
    glDrawArrays(GL_TRIANGLES, 0, 3);

    m_stats.drawnNodes = static_cast<uint32_t>(params.visibleNodes.size());
    m_stats.culledNodes = m_stats.totalNodes >= m_stats.drawnNodes
        ? (m_stats.totalNodes - m_stats.drawnNodes) : 0;
    m_stats.drawCalls = draws;
    m_stats.glErrorCount = getGlErrorCount();
}

void CampusRenderer::prepareForImGui(int viewportW, int viewportH) {
    glViewport(0, 0, viewportW, viewportH);
    glClipControl(GL_LOWER_LEFT, GL_NEGATIVE_ONE_TO_ONE);
    glDisable(GL_FRAMEBUFFER_SRGB);
    glDepthFunc(GL_LESS);
    glDepthMask(GL_TRUE);
    glDisable(GL_CULL_FACE);
    glDisable(GL_CLIP_DISTANCE0);
    glEnable(GL_BLEND);
}

void CampusRenderer::shutdown() {
    if (m_impl) {
        m_impl->releaseGl();
    }
}

bool CampusRenderer::reloadShaders() {
    bool changed = false;
    changed |= m_impl->campusShader.forceReload();
    changed |= m_impl->skyShader.forceReload();
    changed |= m_impl->depthShader.forceReload();
    changed |= m_impl->shadowShader.forceReload();
    changed |= m_impl->rainShader.forceReload();
    changed |= m_impl->studentShader.forceReload();
    changed |= m_impl->contactShader.forceReload();
    changed |= m_impl->gtaoShader.forceReload();
    changed |= m_impl->gtaoBlurShader.forceReload();
    changed |= m_impl->bloomDownShader.forceReload();
    changed |= m_impl->bloomUpShader.forceReload();
    changed |= m_impl->postShader.forceReload();
    return changed;
}

namespace {
void writePngStreamCallback(void* context, void* data, int size) {
    auto* ofs = static_cast<std::ofstream*>(context);
    if (ofs && data && size > 0) {
        ofs->write(static_cast<const char*>(data), static_cast<std::streamsize>(size));
    }
}
} // namespace

bool CampusRenderer::saveFramebufferPng(const std::filesystem::path& pngPath, int width, int height) {
    std::vector<uint8_t> pixels(static_cast<std::size_t>(width) * static_cast<std::size_t>(height) * 4);
    glPixelStorei(GL_PACK_ALIGNMENT, 1);
    glReadPixels(0, 0, width, height, GL_RGBA, GL_UNSIGNED_BYTE, pixels.data());
    std::ofstream ofs(pngPath, std::ios::binary | std::ios::trunc);
    if (!ofs) {
        shipaiLogError("Failed to open screenshot PNG for write: %s", pngPath.string().c_str());
        return false;
    }
    stbi_flip_vertically_on_write(1);
    const int ok = stbi_write_png_to_func(writePngStreamCallback, &ofs, width, height, 4, pixels.data(), width * 4);
    if (!ok || !ofs.good()) {
        shipaiLogError("Failed to write screenshot PNG: %s", pngPath.string().c_str());
        return false;
    }
    shipaiLogInfo("Saved screenshot: %s (%dx%d)", pngPath.string().c_str(), width, height);
    return true;
}

void CampusRenderer::refreshGlErrors() {
    m_stats.glErrorCount = getGlErrorCount();
}

int32_t CampusRenderer::findNodeByName(const std::string& name) const {
    for (std::size_t i = 0; i < m_impl->nodes.size(); ++i) {
        if (name == m_impl->nodes[i].name) return static_cast<int32_t>(i);
    }
    return -1;
}

std::vector<int32_t> CampusRenderer::findNodesByPrefix(const std::string& prefix) const {
    std::vector<int32_t> out;
    for (std::size_t i = 0; i < m_impl->nodes.size(); ++i) {
        if (std::strncmp(m_impl->nodes[i].name, prefix.c_str(), prefix.size()) == 0) {
            out.push_back(static_cast<int32_t>(i));
        }
    }
    return out;
}

std::vector<int32_t> CampusRenderer::getNodeSubtree(int32_t rootNodeIdx) const {
    std::vector<int32_t> out;
    if (rootNodeIdx < 0 || static_cast<std::size_t>(rootNodeIdx) >= m_impl->nodes.size()) return out;
    std::vector<int32_t> stack{rootNodeIdx};
    while (!stack.empty()) {
        const int32_t cur = stack.back();
        stack.pop_back();
        out.push_back(cur);
        for (int32_t ch : m_impl->nodeChildren[cur]) stack.push_back(ch);
    }
    return out;
}

int32_t CampusRenderer::getNodeParent(int32_t nodeIdx) const {
    if (nodeIdx < 0 || static_cast<std::size_t>(nodeIdx) >= m_impl->nodes.size()) return -1;
    return m_impl->nodes[nodeIdx].parentIndex;
}

std::string CampusRenderer::getNodeName(int32_t nodeIdx) const {
    if (nodeIdx < 0 || static_cast<std::size_t>(nodeIdx) >= m_impl->nodes.size()) return {};
    return m_impl->nodes[nodeIdx].name;
}

glm::mat4 CampusRenderer::getNodeWorldMatrix(int32_t nodeIdx) const {
    if (nodeIdx < 0 || static_cast<std::size_t>(nodeIdx) >= m_impl->nodes.size()) return glm::mat4(1.0f);
    return glm::make_mat4(m_impl->nodes[nodeIdx].worldMat);
}

void CampusRenderer::setNodeWorldMatrix(int32_t nodeIdx, const glm::mat4& mat,
                                        LoadedSceneBounds* syncBounds) {
    if (nodeIdx < 0 || static_cast<std::size_t>(nodeIdx) >= m_impl->nodes.size()) return;
    auto& n = m_impl->nodes[nodeIdx];
    const bool changed = std::memcmp(n.worldMat, glm::value_ptr(mat), sizeof(float) * 16) != 0;
    std::memcpy(n.worldMat, glm::value_ptr(mat), sizeof(float) * 16);

    glm::vec3 lMin(0.0f), lMax(0.0f);
    bool hasLocal = false;
    if (n.chunkType == kChunkLv2 && n.chunkIndex >= 0 &&
        static_cast<std::size_t>(n.chunkIndex) < m_impl->chunkLocalMin.size()) {
        const auto& mn = m_impl->chunkLocalMin[n.chunkIndex];
        const auto& mx = m_impl->chunkLocalMax[n.chunkIndex];
        lMin = glm::vec3(mn[0], mn[1], mn[2]);
        lMax = glm::vec3(mx[0], mx[1], mx[2]);
        hasLocal = true;
    } else if (n.chunkType == kChunkBaked && n.chunkIndex >= 0 &&
               static_cast<std::size_t>(n.chunkIndex) < m_impl->bakedMeshes.size()) {
        const auto& bm = m_impl->bakedMeshes[n.chunkIndex];
        lMin = glm::vec3(bm.aabbMin[0], bm.aabbMin[1], bm.aabbMin[2]);
        lMax = glm::vec3(bm.aabbMax[0], bm.aabbMax[1], bm.aabbMax[2]);
        hasLocal = true;
    }
    if (hasLocal) {
        glm::vec3 wMin(std::numeric_limits<float>::max());
        glm::vec3 wMax(std::numeric_limits<float>::lowest());
        for (int c = 0; c < 8; ++c) {
            const glm::vec3 corner(
                (c & 1) ? lMax.x : lMin.x,
                (c & 2) ? lMax.y : lMin.y,
                (c & 4) ? lMax.z : lMin.z);
            const glm::vec3 wp(mat * glm::vec4(corner, 1.0f));
            wMin = glm::min(wMin, wp);
            wMax = glm::max(wMax, wp);
        }
        n.aabbMin[0] = wMin.x; n.aabbMin[1] = wMin.y; n.aabbMin[2] = wMin.z;
        n.aabbMax[0] = wMax.x; n.aabbMax[1] = wMax.y; n.aabbMax[2] = wMax.z;
        if (syncBounds && static_cast<std::size_t>(nodeIdx) < syncBounds->nodes.size()) {
            syncBounds->nodes[nodeIdx].aabbMin = wMin;
            syncBounds->nodes[nodeIdx].aabbMax = wMax;
        }
    }
    if (changed && (n.flags & kNodeFlagCastShadow) != 0 &&
        (static_cast<std::size_t>(nodeIdx) >= m_impl->nodeIsAvatar.size() || !m_impl->nodeIsAvatar[nodeIdx])) {
        m_impl->cascadeDirty[0] = true;
    }
}

void CampusRenderer::setNodeVisible(int32_t nodeIdx, bool visible, LoadedSceneBounds* syncBounds) {
    if (nodeIdx < 0 || static_cast<std::size_t>(nodeIdx) >= m_impl->nodes.size()) return;
    const uint8_t newVal = visible ? 1 : 0;
    if (m_impl->nodeVisible[nodeIdx] != newVal) {
        m_impl->nodeVisible[nodeIdx] = newVal;
        if ((m_impl->nodes[nodeIdx].flags & kNodeFlagCastShadow) != 0) {
            m_impl->markShadowsDirty();
        }
    }
    if (syncBounds && static_cast<std::size_t>(nodeIdx) < syncBounds->nodes.size()) {
        syncBounds->nodes[nodeIdx].visibleDefault = visible;
    }
}

void CampusRenderer::setAvatarNodes(const std::vector<int32_t>& nodeIndices) {
    std::fill(m_impl->nodeIsAvatar.begin(), m_impl->nodeIsAvatar.end(), static_cast<uint8_t>(0));
    for (int32_t idx : nodeIndices) {
        if (idx >= 0 && static_cast<std::size_t>(idx) < m_impl->nodeIsAvatar.size()) {
            m_impl->nodeIsAvatar[idx] = 1;
        }
    }
}

UiTextureInfo CampusRenderer::getUiTexture(const std::string& key) const {
    if (!m_impl) return {};
    const auto it = m_impl->uiTextures.find(key);
    if (it == m_impl->uiTextures.end()) return {};
    return UiTextureInfo{
        static_cast<std::uintptr_t>(it->second.tex.handle()),
        it->second.width,
        it->second.height,
    };
}

} // namespace shipai
