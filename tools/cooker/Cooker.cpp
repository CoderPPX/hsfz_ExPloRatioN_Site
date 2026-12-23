#include "Cooker.hpp"

#include "AssetFormat.hpp"
#include "Log.hpp"

#include <mikktspace.h>
#include <nlohmann/json.hpp>
#define STB_IMAGE_IMPLEMENTATION
#include <stb_image.h>
#include <webp/encode.h>
#include <zstd.h>

#include <glm/glm.hpp>
#include <glm/gtc/type_ptr.hpp>

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <limits>
#include <string>
#include <vector>

namespace shipai {

namespace {

using Json = nlohmann::json;
namespace fs = std::filesystem;

bool readFileBytes(const fs::path& path, std::vector<uint8_t>& out) {
    std::ifstream ifs(path, std::ios::binary | std::ios::ate);
    if (!ifs) {
        return false;
    }
    const auto sz = static_cast<std::size_t>(ifs.tellg());
    ifs.seekg(0);
    out.resize(sz);
    if (sz > 0) {
        ifs.read(reinterpret_cast<char*>(out.data()), static_cast<std::streamsize>(sz));
    }
    return static_cast<bool>(ifs);
}

void transformAabb(const float mat[16], const float localMin[3], const float localMax[3],
                   float outMin[3], float outMax[3]) {
    const glm::mat4 m = glm::make_mat4(mat);
    glm::vec3 bMin(std::numeric_limits<float>::max());
    glm::vec3 bMax(std::numeric_limits<float>::lowest());
    for (int i = 0; i < 8; ++i) {
        const glm::vec4 corner(
            (i & 1) ? localMax[0] : localMin[0],
            (i & 2) ? localMax[1] : localMin[1],
            (i & 4) ? localMax[2] : localMin[2],
            1.0f);
        const glm::vec3 world(m * corner);
        bMin = glm::min(bMin, world);
        bMax = glm::max(bMax, world);
    }
    outMin[0] = bMin.x; outMin[1] = bMin.y; outMin[2] = bMin.z;
    outMax[0] = bMax.x; outMax[1] = bMax.y; outMax[2] = bMax.z;
}

struct MikkContext {
    const CampusVertex* vertices = nullptr;
    const uint32_t* indices = nullptr;
    uint32_t indexCount = 0;
    uint32_t tangentCount = 0;
};

int mikkGetNumFaces(const SMikkTSpaceContext* ctx) {
    const auto* self = static_cast<const MikkContext*>(ctx->m_pUserData);
    return static_cast<int>(self->indexCount / 3);
}

int mikkGetNumVerticesOfFace(const SMikkTSpaceContext*, const int) { return 3; }

void mikkGetPosition(const SMikkTSpaceContext* ctx, float out[3], int face, int vert) {
    const auto* self = static_cast<const MikkContext*>(ctx->m_pUserData);
    const auto& v = self->vertices[self->indices[face * 3 + vert]];
    out[0] = v.px; out[1] = v.py; out[2] = v.pz;
}

void mikkGetNormal(const SMikkTSpaceContext* ctx, float out[3], int face, int vert) {
    const auto* self = static_cast<const MikkContext*>(ctx->m_pUserData);
    const auto& v = self->vertices[self->indices[face * 3 + vert]];
    out[0] = v.nx; out[1] = v.ny; out[2] = v.nz;
}

void mikkGetTexCoord(const SMikkTSpaceContext* ctx, float out[2], int face, int vert) {
    const auto* self = static_cast<const MikkContext*>(ctx->m_pUserData);
    const auto& v = self->vertices[self->indices[face * 3 + vert]];
    out[0] = v.u; out[1] = v.v;
}

void mikkSetTSpaceBasic(const SMikkTSpaceContext* ctx, const float[], const float,
                        const int, const int) {
    auto* self = static_cast<MikkContext*>(ctx->m_pUserData);
    self->tangentCount++;
}

uint32_t validateTangentsMikk(const std::vector<CampusVertex>& allVerts,
                              const std::vector<uint32_t>& allIdx,
                              const BakedMeshDesc& mesh) {
    if (mesh.indexCount < 3 || mesh.vertexCount < 3) {
        return 0;
    }
    SMikkTSpaceInterface iface{};
    iface.m_getNumFaces = mikkGetNumFaces;
    iface.m_getNumVerticesOfFace = mikkGetNumVerticesOfFace;
    iface.m_getPosition = mikkGetPosition;
    iface.m_getNormal = mikkGetNormal;
    iface.m_getTexCoord = mikkGetTexCoord;
    iface.m_setTSpaceBasic = mikkSetTSpaceBasic;

    MikkContext mctx{};
    mctx.vertices = allVerts.data() + mesh.vertexOffset;
    mctx.indices = allIdx.data() + mesh.indexOffset;
    mctx.indexCount = mesh.indexCount;

    SMikkTSpaceContext ctx{};
    ctx.m_pInterface = &iface;
    ctx.m_pUserData = &mctx;
    genTangSpaceDefault(&ctx);
    return mctx.tangentCount;
}

struct PakWriteItem {
    std::string name;
    std::vector<uint8_t> data;
    uint64_t rawSize = 0;
    uint32_t flags = 0;
};

enum class CompressMode {
    None,
    Generic,
    Binary32,
    RgbaGrid,
};

struct ZstdContextGuard {
    ZSTD_CCtx* ctx = nullptr;
    ZstdContextGuard() {
        ctx = ZSTD_createCCtx();
        if (ctx) {
            ZSTD_CCtx_setParameter(ctx, ZSTD_c_compressionLevel, 22);
            // 64 MiB window stays safely <= ZSTD_WINDOWLOG_LIMIT_DEFAULT (27)
            ZSTD_CCtx_setParameter(ctx, ZSTD_c_windowLog, 26);
            ZSTD_CCtx_setParameter(ctx, ZSTD_c_enableLongDistanceMatching, 1);
        }
    }
    ~ZstdContextGuard() {
        if (ctx) ZSTD_freeCCtx(ctx);
    }
    ZstdContextGuard(const ZstdContextGuard&) = delete;
    ZstdContextGuard& operator=(const ZstdContextGuard&) = delete;
};

void shuffle4Encode(const std::vector<uint8_t>& src, std::vector<uint8_t>& dst) {
    const std::size_t n = src.size();
    const std::size_t groups = n / 4;
    const std::size_t rem = n % 4;
    dst.resize(n);
    const std::size_t b1 = groups;
    const std::size_t b2 = groups * 2;
    const std::size_t b3 = groups * 3;
    for (std::size_t i = 0; i < groups; ++i) {
        dst[i] = src[i * 4 + 0];
        dst[b1 + i] = src[i * 4 + 1];
        dst[b2 + i] = src[i * 4 + 2];
        dst[b3 + i] = src[i * 4 + 3];
    }
    for (std::size_t r = 0; r < rem; ++r) {
        dst[groups * 4 + r] = src[groups * 4 + r];
    }
}

void delta4PlanarEncode(const std::vector<uint8_t>& src, std::vector<uint8_t>& dst) {
    const std::size_t n = src.size();
    const std::size_t pixels = n / 4;
    const std::size_t rem = n % 4;
    dst.resize(n);
    for (std::size_t c = 0; c < 4; ++c) {
        uint8_t prev = 0;
        const std::size_t base = c * pixels;
        for (std::size_t i = 0; i < pixels; ++i) {
            const uint8_t v = src[i * 4 + c];
            dst[base + i] = static_cast<uint8_t>(v - prev);
            prev = v;
        }
    }
    for (std::size_t r = 0; r < rem; ++r) {
        dst[pixels * 4 + r] = src[pixels * 4 + r];
    }
}

bool compressZstdMax(ZSTD_CCtx* ctx, const std::vector<uint8_t>& src, std::vector<uint8_t>& dst) {
    if (src.empty()) {
        dst.clear();
        return false;
    }
    const std::size_t bound = ZSTD_compressBound(src.size());
    dst.resize(bound);
    const std::size_t res = ctx
        ? ZSTD_compress2(ctx, dst.data(), dst.size(), src.data(), src.size())
        : ZSTD_compress(dst.data(), dst.size(), src.data(), src.size(), 19);
    if (ZSTD_isError(res)) {
        shipaiLogWarn("ZSTD_compress2 failed: %s", ZSTD_getErrorName(res));
        dst.clear();
        return false;
    }
    dst.resize(res);
    return true;
}

void addPakItem(std::vector<PakWriteItem>& items, ZSTD_CCtx* cctx, const std::string& name,
                const std::vector<uint8_t>& raw, CompressMode mode) {
    PakWriteItem item{};
    item.name = name;
    item.rawSize = raw.size();
    item.data = raw;
    item.flags = 0;

    if (mode != CompressMode::None && raw.size() > 64) {
        std::vector<uint8_t> bestComp;
        uint32_t bestFlags = 0;

        std::vector<uint8_t> directComp;
        if (compressZstdMax(cctx, raw, directComp) && directComp.size() + 16 < raw.size()) {
            bestComp = std::move(directComp);
            bestFlags = kPakFlagZstd;
        }

        if (mode == CompressMode::Binary32 && raw.size() >= 16) {
            std::vector<uint8_t> filtered, filtComp;
            shuffle4Encode(raw, filtered);
            if (compressZstdMax(cctx, filtered, filtComp) &&
                filtComp.size() + 16 < raw.size() &&
                (bestFlags == 0 || filtComp.size() < bestComp.size())) {
                bestComp = std::move(filtComp);
                bestFlags = kPakFlagZstd | kPakFlagShuffle4;
            }
        } else if (mode == CompressMode::RgbaGrid && raw.size() >= 16) {
            std::vector<uint8_t> filtered, filtComp;
            delta4PlanarEncode(raw, filtered);
            if (compressZstdMax(cctx, filtered, filtComp) &&
                filtComp.size() + 16 < raw.size() &&
                (bestFlags == 0 || filtComp.size() < bestComp.size())) {
                bestComp = std::move(filtComp);
                bestFlags = kPakFlagZstd | kPakFlagDelta4Planar;
            }
        }

        if (bestFlags != 0) {
            item.data = std::move(bestComp);
            item.flags = bestFlags;
            if (bestFlags & (kPakFlagShuffle4 | kPakFlagDelta4Planar)) {
                shipaiLogInfo("  [max-lossless] %s: %.2f MB -> %.2f MB (flags=0x%x)",
                              name.c_str(),
                              static_cast<double>(raw.size()) / (1024.0 * 1024.0),
                              static_cast<double>(item.data.size()) / (1024.0 * 1024.0),
                              bestFlags);
            }
        }
    }
    items.push_back(std::move(item));
}

bool encodePngToWebp(const fs::path& pngPath, bool lossless, bool exactAlpha, int& outW, int& outH,
                     std::vector<uint8_t>& outWebp) {
    // Load via std::ifstream + memory decode so non-ASCII Windows paths work reliably
    std::vector<uint8_t> pngBytes;
    if (!readFileBytes(pngPath, pngBytes) || pngBytes.empty()) {
        shipaiLogError("Failed to read PNG file: %s", pngPath.string().c_str());
        return false;
    }

    int comp = 0;
    unsigned char* rgba = stbi_load_from_memory(
        pngBytes.data(), static_cast<int>(pngBytes.size()), &outW, &outH, &comp, 4);
    if (!rgba) {
        shipaiLogError("stbi_load_from_memory failed for %s", pngPath.string().c_str());
        return false;
    }

    if (lossless) {
        WebPConfig cfg;
        WebPPicture pic;
        WebPMemoryWriter writer;
        WebPMemoryWriterInit(&writer);
        const bool okInit = WebPConfigInit(&cfg) &&
                            WebPConfigLosslessPreset(&cfg, 9) &&
                            WebPPictureInit(&pic);
        if (!okInit) {
            stbi_image_free(rgba);
            shipaiLogError("WebP lossless config init failed for %s", pngPath.string().c_str());
            return false;
        }
        cfg.exact = exactAlpha ? 1 : 0;
        pic.use_argb = 1;
        pic.width = outW;
        pic.height = outH;
        pic.writer = WebPMemoryWrite;
        pic.custom_ptr = &writer;
        const bool ok = WebPPictureImportRGBA(&pic, rgba, outW * 4) && WebPEncode(&cfg, &pic);
        WebPPictureFree(&pic);
        stbi_image_free(rgba);
        if (!ok || writer.size == 0) {
            WebPMemoryWriterClear(&writer);
            shipaiLogError("WebP lossless encode failed for %s", pngPath.string().c_str());
            return false;
        }
        outWebp.assign(writer.mem, writer.mem + writer.size);
        WebPMemoryWriterClear(&writer);
        return true;
    }

    uint8_t* webpPtr = nullptr;
    const std::size_t webpSize = WebPEncodeRGBA(rgba, outW, outH, outW * 4, 86.0f, &webpPtr);
    stbi_image_free(rgba);
    if (webpSize == 0 || !webpPtr) {
        shipaiLogError("WebP encode failed for %s", pngPath.string().c_str());
        return false;
    }
    outWebp.assign(webpPtr, webpPtr + webpSize);
    WebPFree(webpPtr);
    return true;
}

template <typename T>
void appendVector(std::vector<uint8_t>& dst, const std::vector<T>& vec) {
    if (vec.empty()) {
        return;
    }
    const std::size_t bytes = vec.size() * sizeof(T);
    const std::size_t off = dst.size();
    dst.resize(off + bytes);
    std::memcpy(dst.data() + off, vec.data(), bytes);
}

} // namespace

int runCooker(const CookOptions& opts) {
    const fs::path inDir(opts.inputDir);
    const fs::path surfacesDir(opts.surfacesDir);
    const fs::path outPak(opts.outputPak);
    ZstdContextGuard zstdCtx;

    std::vector<uint8_t> manifestBytes;
    if (!readFileBytes(inDir / "scene_manifest.json", manifestBytes)) {
        shipaiLogError("Missing scene_manifest.json in %s", opts.inputDir.c_str());
        return 1;
    }
    const Json manifest = Json::parse(manifestBytes.begin(), manifestBytes.end());

    // Load exported binary streams
    std::vector<uint8_t> pvBytes, piBytes, instBytes, bvBytes, biBytes;
    if (!readFileBytes(inDir / "lv2_prim_verts.bin", pvBytes) ||
        !readFileBytes(inDir / "lv2_prim_indices.bin", piBytes) ||
        !readFileBytes(inDir / "lv2_instances.bin", instBytes) ||
        !readFileBytes(inDir / "baked_verts.bin", bvBytes) ||
        !readFileBytes(inDir / "baked_indices.bin", biBytes)) {
        shipaiLogError("Failed to read exported binary geometry streams from %s", opts.inputDir.c_str());
        return 1;
    }

    // Parse descriptors
    std::vector<Lv2PrimitiveDesc> primDescs;
    for (const auto& j : manifest.at("primDescs")) {
        Lv2PrimitiveDesc d{};
        d.vertexOffset = j.at("vertexOffset").get<uint32_t>();
        d.vertexCount = j.at("vertexCount").get<uint32_t>();
        d.indexOffset = j.at("indexOffset").get<uint32_t>();
        d.indexCount = j.at("indexCount").get<uint32_t>();
        primDescs.push_back(d);
    }

    std::vector<Lv2ChunkDesc> lv2Chunks;
    uint64_t totalExpandedVerts = 0;
    uint64_t totalExpandedIndices = 0;
    for (const auto& j : manifest.at("lv2Chunks")) {
        Lv2ChunkDesc c{};
        c.instanceOffset = j.at("instanceOffset").get<uint32_t>();
        c.instanceCount = j.at("instanceCount").get<uint32_t>();
        c.totalVertices = j.at("totalVertices").get<uint32_t>();
        c.totalIndices = j.at("totalIndices").get<uint32_t>();
        c.materialIndex = j.at("materialIndex").get<uint32_t>();
        for (int k = 0; k < 3; ++k) {
            c.aabbMin[k] = j.at("aabbMin")[k].get<float>();
            c.aabbMax[k] = j.at("aabbMax")[k].get<float>();
        }
        copyFixedName(c.name, sizeof(c.name), j.at("name").get<std::string>().c_str());
        totalExpandedVerts += c.totalVertices;
        totalExpandedIndices += c.totalIndices;
        lv2Chunks.push_back(c);
    }

    std::vector<BakedMeshDesc> bakedMeshes;
    for (const auto& j : manifest.at("bakedMeshes")) {
        BakedMeshDesc b{};
        b.vertexOffset = j.at("vertexOffset").get<uint32_t>();
        b.vertexCount = j.at("vertexCount").get<uint32_t>();
        b.indexOffset = j.at("indexOffset").get<uint32_t>();
        b.indexCount = j.at("indexCount").get<uint32_t>();
        b.materialIndex = j.at("materialIndex").get<uint32_t>();
        for (int k = 0; k < 3; ++k) {
            b.aabbMin[k] = j.at("aabbMin")[k].get<float>();
            b.aabbMax[k] = j.at("aabbMax")[k].get<float>();
        }
        copyFixedName(b.name, sizeof(b.name), j.at("name").get<std::string>().c_str());
        bakedMeshes.push_back(b);
    }

    // Validate tangents on baked meshes via MikkTSpace
    const auto* bakedVertPtr = reinterpret_cast<const CampusVertex*>(bvBytes.data());
    const std::size_t bakedVertCount = bvBytes.size() / sizeof(CampusVertex);
    const auto* bakedIdxPtr = reinterpret_cast<const uint32_t*>(biBytes.data());
    const std::size_t bakedIdxCount = biBytes.size() / sizeof(uint32_t);
    std::vector<CampusVertex> bakedVertVec(bakedVertPtr, bakedVertPtr + bakedVertCount);
    std::vector<uint32_t> bakedIdxVec(bakedIdxPtr, bakedIdxPtr + bakedIdxCount);
    uint64_t mikkTangents = 0;
    for (const auto& bm : bakedMeshes) {
        mikkTangents += validateTangentsMikk(bakedVertVec, bakedIdxVec, bm);
    }

    // Process textures & build Pak items
    std::vector<PakWriteItem> pakItems;
    std::vector<TextureDesc> texDescs;
    const auto& jTextures = manifest.at("textures");
    uint64_t rawTexBytes = 0;
    uint64_t packedTexBytes = 0;
    int pngConverted = 0;

    for (std::size_t i = 0; i < jTextures.size(); ++i) {
        const auto& jt = jTextures[i];
        const std::string fileRel = jt.at("file").get<std::string>();
        const bool isWebpRef = jt.at("isWebpRef").get<bool>();
        const bool isLinear = jt.at("isLinear").get<bool>();
        const bool repeat = jt.at("repeat").get<bool>();
        const std::string texName = jt.at("name").get<std::string>();

        TextureDesc td{};
        td.width = jt.at("width").get<uint32_t>();
        td.height = jt.at("height").get<uint32_t>();
        td.format = static_cast<uint32_t>(isLinear ? TextureFormat::WebpLinearRgba : TextureFormat::WebpRgba);
        td.flags = kTexFlagMipmaps | (isLinear ? 0u : kTexFlagSrgb) | (repeat ? kTexFlagRepeat : 0u);

        std::string pakPath;
        if (isWebpRef) {
            if (fileRel.find("heroFace") != std::string::npos) {
                shipaiLogError("Refusing to cook private portrait texture: %s", fileRel.c_str());
                return 1;
            }
            const fs::path srcPath = surfacesDir / fs::path(fileRel).filename();
            std::vector<uint8_t> webpBytes;
            if (!readFileBytes(srcPath, webpBytes)) {
                shipaiLogError("Missing referenced webSurface: %s", srcPath.string().c_str());
                return 1;
            }
            pakPath = "textures/" + srcPath.filename().string();
            rawTexBytes += webpBytes.size();
            packedTexBytes += webpBytes.size();
            addPakItem(pakItems, zstdCtx.ctx, pakPath, webpBytes, CompressMode::None);
        } else {
            const fs::path pngPath = inDir / fileRel;
            std::vector<uint8_t> pngRaw;
            readFileBytes(pngPath, pngRaw);
            rawTexBytes += pngRaw.size();

            int w = 0, h = 0;
            std::vector<uint8_t> webpBytes;
            const bool isLabel = texName.find("标牌") != std::string::npos || fileRel.find("label") != std::string::npos;
            const bool lossless = isLinear || isLabel;
            if (!encodePngToWebp(pngPath, lossless, /*exactAlpha=*/isLinear, w, h, webpBytes)) {
                return 1;
            }
            td.width = static_cast<uint32_t>(w);
            td.height = static_cast<uint32_t>(h);
            pakPath = "textures/" + fs::path(fileRel).stem().string() + ".webp";
            packedTexBytes += webpBytes.size();
            addPakItem(pakItems, zstdCtx.ctx, pakPath, webpBytes, CompressMode::None);
            pngConverted++;
        }

        copyFixedName(td.pakPath, sizeof(td.pakPath), pakPath.c_str());
        texDescs.push_back(td);
    }

    // Materials
    std::vector<MaterialDesc> matDescs;
    for (const auto& jm : manifest.at("materials")) {
        MaterialDesc m{};
        m.diffuseTex = jm.at("diffuseTex").get<int32_t>();
        m.normalRoughTex = jm.at("normalTex").get<int32_t>();
        for (int k = 0; k < 4; ++k) {
            m.color[k] = jm.at("color")[k].get<float>();
        }
        m.roughness = jm.at("roughness").get<float>();
        m.metalness = jm.at("metalness").get<float>();
        m.alphaTest = jm.at("alphaTest").get<float>();
        m.normalGain = jm.at("normalGain").get<float>();
        m.uvOffset[0] = jm.at("uvOffset")[0].get<float>();
        m.uvOffset[1] = jm.at("uvOffset")[1].get<float>();
        m.uvRepeat[0] = jm.at("uvRepeat")[0].get<float>();
        m.uvRepeat[1] = jm.at("uvRepeat")[1].get<float>();
        m.flags = jm.at("flags").get<uint32_t>();
        copyFixedName(m.name, sizeof(m.name), jm.at("name").get<std::string>().c_str());
        matDescs.push_back(m);
    }

    // Scene nodes with world-space AABBs
    std::vector<SceneNodeDesc> nodeDescs;
    for (const auto& jn : manifest.at("nodes")) {
        SceneNodeDesc n{};
        n.parentIndex = jn.at("parentIndex").get<int32_t>();
        n.chunkType = jn.at("chunkType").get<int32_t>();
        n.chunkIndex = jn.at("chunkIndex").get<int32_t>();
        n.materialOverride = jn.at("materialIndex").get<int32_t>();
        for (int k = 0; k < 16; ++k) {
            n.worldMat[k] = jn.at("worldMat")[k].get<float>();
        }
        n.flags = jn.at("flags").get<uint32_t>();
        copyFixedName(n.name, sizeof(n.name), jn.at("name").get<std::string>().c_str());

        if (n.chunkType == kChunkLv2 && n.chunkIndex >= 0 &&
            static_cast<std::size_t>(n.chunkIndex) < lv2Chunks.size()) {
            const auto& ch = lv2Chunks[n.chunkIndex];
            transformAabb(n.worldMat, ch.aabbMin, ch.aabbMax, n.aabbMin, n.aabbMax);
        } else if (n.chunkType == kChunkBaked && n.chunkIndex >= 0 &&
                   static_cast<std::size_t>(n.chunkIndex) < bakedMeshes.size()) {
            const auto& bm = bakedMeshes[n.chunkIndex];
            transformAabb(n.worldMat, bm.aabbMin, bm.aabbMax, n.aabbMin, n.aabbMax);
        }
        nodeDescs.push_back(n);
    }

    // Compact Lv2InstanceGpu (208B) -> Lv2InstanceDisk (160B) by omitting recomputable normalMat[12]
    if (instBytes.size() % sizeof(Lv2InstanceGpu) != 0) {
        shipaiLogError("lv2_instances.bin size (%zu) is not a multiple of Lv2InstanceGpu (%zu)",
                       instBytes.size(), sizeof(Lv2InstanceGpu));
        return 1;
    }
    const std::size_t instCount = instBytes.size() / sizeof(Lv2InstanceGpu);
    std::vector<Lv2InstanceDisk> diskInstances(instCount);
    for (std::size_t i = 0; i < instCount; ++i) {
        Lv2InstanceGpu g{};
        std::memcpy(&g, instBytes.data() + i * sizeof(Lv2InstanceGpu), sizeof(Lv2InstanceGpu));
        auto& d = diskInstances[i];
        std::memcpy(d.modelMat, g.modelMat, sizeof(d.modelMat));
        std::memcpy(d.uvRect, g.uvRect, sizeof(d.uvRect));
        std::memcpy(d.normalCenter, g.normalCenter, sizeof(d.normalCenter));
        std::memcpy(d.extra0, g.extra0, sizeof(d.extra0));
        std::memcpy(d.extra1, g.extra1, sizeof(d.extra1));
        d.colorRgba = g.colorRgba;
        d.flags = g.flags;
        d.primId = g.primId;
        d.vertexOffset = g.vertexOffset;
        d.indexOffset = g.indexOffset;
        d.hedgeH = g.hedgeH;
        d.hedgeD = g.hedgeD;
        d.chunkId = g.chunkId;
    }

    // Build scene.bin (v2)
    SceneBinaryHeader hdr{};
    std::memcpy(hdr.magic, kSceneHeaderMagic, sizeof(kSceneHeaderMagic));
    hdr.version = kSceneFormatVersion;
    hdr.primitiveCount = static_cast<uint32_t>(primDescs.size());
    hdr.primitiveVertexCount = static_cast<uint32_t>(pvBytes.size() / sizeof(Lv2PrimitiveVertex));
    hdr.primitiveIndexCount = static_cast<uint32_t>(piBytes.size() / sizeof(uint32_t));
    hdr.lv2ChunkCount = static_cast<uint32_t>(lv2Chunks.size());
    hdr.lv2InstanceCount = static_cast<uint32_t>(instCount);
    hdr.bakedMeshCount = static_cast<uint32_t>(bakedMeshes.size());
    hdr.bakedVertexCount = static_cast<uint32_t>(bakedVertCount);
    hdr.bakedIndexCount = static_cast<uint32_t>(bakedIdxCount);
    hdr.materialCount = static_cast<uint32_t>(matDescs.size());
    hdr.textureCount = static_cast<uint32_t>(texDescs.size());
    hdr.sceneNodeCount = static_cast<uint32_t>(nodeDescs.size());

    std::vector<uint8_t> sceneBin;
    sceneBin.reserve(sizeof(hdr) + pvBytes.size() + piBytes.size() +
                     diskInstances.size() * sizeof(Lv2InstanceDisk) +
                     bvBytes.size() + biBytes.size() + 1024 * 1024);
    sceneBin.resize(sizeof(hdr));
    std::memcpy(sceneBin.data(), &hdr, sizeof(hdr));
    appendVector(sceneBin, primDescs);
    appendVector(sceneBin, pvBytes);
    appendVector(sceneBin, piBytes);
    appendVector(sceneBin, lv2Chunks);
    appendVector(sceneBin, diskInstances);
    appendVector(sceneBin, bakedMeshes);
    appendVector(sceneBin, bvBytes);
    appendVector(sceneBin, biBytes);
    appendVector(sceneBin, matDescs);
    appendVector(sceneBin, texDescs);
    appendVector(sceneBin, nodeDescs);

    addPakItem(pakItems, zstdCtx.ctx, "scene.bin", sceneBin, CompressMode::Binary32);

    // CampusData.json
    std::vector<uint8_t> campusDataBytes;
    if (readFileBytes(inDir / "CampusData.json", campusDataBytes)) {
        addPakItem(pakItems, zstdCtx.ctx, "CampusData.json", campusDataBytes, CompressMode::Generic);
    } else {
        shipaiLogWarn("CampusData.json not found in %s", opts.inputDir.c_str());
    }

    // Shared surface maps (patina, places, canopy)
    for (const char* name : {"patina.webp", "patinaNR.webp", "places.webp", "canopy.webp", "canopyNR.webp"}) {
        const fs::path p = surfacesDir / name;
        std::vector<uint8_t> bytes;
        if (readFileBytes(p, bytes)) {
            addPakItem(pakItems, zstdCtx.ctx, std::string("surfaces/") + name, bytes, CompressMode::None);
        }
    }

    // Static baked UI map & floorplan textures (lossless WebP preset 9)
    int uiMapCount = 0;
    uint64_t uiMapBytes = 0;
    const fs::path uiDir = inDir / "ui";
    if (fs::is_directory(uiDir)) {
        std::vector<fs::path> uiPngs;
        for (const auto& entry : fs::directory_iterator(uiDir)) {
            if (!entry.is_regular_file()) continue;
            if (entry.path().extension() == ".png") {
                uiPngs.push_back(entry.path());
            }
        }
        std::sort(uiPngs.begin(), uiPngs.end());
        for (const auto& pngPath : uiPngs) {
            int w = 0, h = 0;
            std::vector<uint8_t> webpBytes;
            if (!encodePngToWebp(pngPath, /*lossless=*/true, /*exactAlpha=*/false, w, h, webpBytes)) {
                return 1;
            }
            const std::string pakName = "ui/" + pngPath.stem().string() + ".webp";
            uiMapBytes += webpBytes.size();
            addPakItem(pakItems, zstdCtx.ctx, pakName, webpBytes, CompressMode::None);
            uiMapCount++;
        }
    }
    shipaiLogInfo("  UI maps packed  : %d (%.1f KB)", uiMapCount,
                  static_cast<double>(uiMapBytes) / 1024.0);

    // Offline-baked triple 3D GI volumes (legacy indirect.rg intentionally omitted)
    for (const char* name : {"skyGI.rgba", "lampGI.rgba", "dirGI.rgba"}) {
        const fs::path p = inDir / "gi" / name;
        std::vector<uint8_t> bytes;
        if (readFileBytes(p, bytes)) {
            addPakItem(pakItems, zstdCtx.ctx, std::string("gi/") + name, bytes, CompressMode::RgbaGrid);
        }
    }

    // Student data (optional during Phase 2, packaged for Phase 3)
    if (std::vector<uint8_t> bytes; readFileBytes(inDir / "Students.bytes", bytes)) {
        addPakItem(pakItems, zstdCtx.ctx, "Students.bytes", bytes, CompressMode::Binary32);
    }
    if (std::vector<uint8_t> bytes; readFileBytes(inDir / "SchoolDay.json", bytes)) {
        addPakItem(pakItems, zstdCtx.ctx, "SchoolDay.json", bytes, CompressMode::Generic);
    }

    // GLSL shaders (enables standalone single-file footer execution from any cwd)
    int shaderCount = 0;
    if (!opts.shadersDir.empty() && fs::is_directory(opts.shadersDir)) {
        for (const auto& entry : fs::recursive_directory_iterator(opts.shadersDir)) {
            if (!entry.is_regular_file()) continue;
            const std::string ext = entry.path().extension().string();
            if (ext != ".glsl" && ext != ".vert" && ext != ".frag" && ext != ".comp") continue;
            std::vector<uint8_t> bytes;
            if (readFileBytes(entry.path(), bytes)) {
                const auto rel = fs::relative(entry.path(), opts.shadersDir);
                addPakItem(pakItems, zstdCtx.ctx, "shaders/" + rel.generic_string(), bytes, CompressMode::Generic);
                shaderCount++;
            }
        }
    }
    shipaiLogInfo("  Shaders packed  : %d from %s", shaderCount, opts.shadersDir.c_str());

    // Write campus.pak
    if (outPak.has_parent_path()) {
        fs::create_directories(outPak.parent_path());
    }
    std::ofstream ofs(outPak, std::ios::binary | std::ios::trunc);
    if (!ofs) {
        shipaiLogError("Failed to open output pak: %s", opts.outputPak.c_str());
        return 1;
    }

    PakHeader pakHdr{};
    std::memcpy(pakHdr.magic, kPakHeaderMagic, sizeof(kPakHeaderMagic));
    pakHdr.version = kPakFormatVersion;
    pakHdr.entryCount = static_cast<uint32_t>(pakItems.size());
    ofs.write(reinterpret_cast<const char*>(&pakHdr), sizeof(pakHdr));

    uint64_t dataCursor = sizeof(PakHeader);
    std::vector<PakEntryDisk> diskEntries;
    std::string stringPool;
    diskEntries.reserve(pakItems.size());

    uint64_t totalRaw = 0;
    for (const auto& item : pakItems) {
        PakEntryDisk de{};
        de.nameOffset = static_cast<uint64_t>(pakItems.size() * sizeof(PakEntryDisk) + stringPool.size());
        de.nameLen = static_cast<uint32_t>(item.name.size());
        de.flags = item.flags;
        de.dataOffset = dataCursor;
        de.compressedSize = item.data.size();
        de.rawSize = item.rawSize;
        stringPool.append(item.name);

        if (!item.data.empty()) {
            ofs.write(reinterpret_cast<const char*>(item.data.data()),
                      static_cast<std::streamsize>(item.data.size()));
            dataCursor += item.data.size();
        }
        diskEntries.push_back(de);
        totalRaw += item.rawSize;
    }

    const uint64_t tableOffset = dataCursor;
    const uint64_t tableSize = static_cast<uint64_t>(diskEntries.size() * sizeof(PakEntryDisk) + stringPool.size());
    ofs.write(reinterpret_cast<const char*>(diskEntries.data()),
              static_cast<std::streamsize>(diskEntries.size() * sizeof(PakEntryDisk)));
    ofs.write(stringPool.data(), static_cast<std::streamsize>(stringPool.size()));

    const uint64_t totalPakSize = tableOffset + tableSize + sizeof(PakFooter);
    PakFooter footer{};
    std::memcpy(footer.magic, kPakFooterMagic, sizeof(kPakFooterMagic));
    footer.pakSize = totalPakSize;
    ofs.write(reinterpret_cast<const char*>(&footer), sizeof(footer));

    // Patch header
    pakHdr.tableOffset = tableOffset;
    pakHdr.tableSize = tableSize;
    ofs.seekp(0);
    ofs.write(reinterpret_cast<const char*>(&pakHdr), sizeof(pakHdr));
    ofs.close();

    shipaiLogInfo("=== shipaiCooker summary ===");
    shipaiLogInfo("  Lv.2 primitives : %u (%u verts, %u idx)",
                  hdr.primitiveCount, hdr.primitiveVertexCount, hdr.primitiveIndexCount);
    shipaiLogInfo("  Lv.2 chunks     : %u (%u instances -> %llu expanded verts, %llu idx)",
                  hdr.lv2ChunkCount, hdr.lv2InstanceCount,
                  static_cast<unsigned long long>(totalExpandedVerts),
                  static_cast<unsigned long long>(totalExpandedIndices));
    shipaiLogInfo("  Baked meshes    : %u (%u verts, %u idx, %llu MikkTSpace tangents)",
                  hdr.bakedMeshCount, hdr.bakedVertexCount, hdr.bakedIndexCount,
                  static_cast<unsigned long long>(mikkTangents));
    shipaiLogInfo("  Materials/Nodes : %u mats, %u nodes", hdr.materialCount, hdr.sceneNodeCount);
    shipaiLogInfo("  Textures        : %u total (%d PNG->WebP, raw %.2f MB -> packed %.2f MB)",
                  hdr.textureCount, pngConverted,
                  static_cast<double>(rawTexBytes) / (1024.0 * 1024.0),
                  static_cast<double>(packedTexBytes) / (1024.0 * 1024.0));
    shipaiLogInfo("  Output Pak      : %s (%.2f MB raw -> %.2f MB pak, %zu entries, 16B footer OK)",
                  opts.outputPak.c_str(),
                  static_cast<double>(totalRaw) / (1024.0 * 1024.0),
                  static_cast<double>(totalPakSize) / (1024.0 * 1024.0),
                  pakItems.size());
    return 0;
}

} // namespace shipai
