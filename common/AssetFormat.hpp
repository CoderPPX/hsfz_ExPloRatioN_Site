#pragma once

#include <cstdint>
#include <cstring>

namespace shipai {

// ---------------------------------------------------------------------------
// Pak container format (campus.pak + optional appended single-file Footer)
// ---------------------------------------------------------------------------

constexpr char kPakHeaderMagic[8] = {'S', 'H', 'I', 'P', 'P', 'A', 'K', '1'};
constexpr char kPakFooterMagic[8] = {'S', 'H', 'I', 'P', 'F', 'T', 'R', '1'};
constexpr uint32_t kPakFormatVersion = 1u;

constexpr uint32_t kPakFlagZstd         = 1u << 0;
constexpr uint32_t kPakFlagShuffle4     = 1u << 1; // reversible 4-byte plane transpose for float streams
constexpr uint32_t kPakFlagDelta4Planar = 1u << 2; // reversible 4-channel planar + 1D byte delta for RGBA8 grids

struct PakHeader {
    char magic[8];
    uint32_t version;
    uint32_t entryCount;
    uint64_t tableOffset;
    uint64_t tableSize;
};
static_assert(sizeof(PakHeader) == 32, "PakHeader must be 32 bytes");

struct PakEntryDisk {
    uint64_t nameOffset;
    uint32_t nameLen;
    uint32_t flags;
    uint64_t dataOffset;
    uint64_t compressedSize;
    uint64_t rawSize;
};
static_assert(sizeof(PakEntryDisk) == 40, "PakEntryDisk must be 40 bytes");

struct PakFooter {
    char magic[8];
    uint64_t pakSize;
};
static_assert(sizeof(PakFooter) == 16, "PakFooter must be exactly 16 bytes");

// ---------------------------------------------------------------------------
// Scene binary format (scene.bin inside campus.pak)
// ---------------------------------------------------------------------------

constexpr char kSceneHeaderMagic[8] = {'S', 'H', 'P', 'S', 'C', 'E', 'N', '1'};
constexpr uint32_t kSceneFormatVersion = 2u;

struct SceneBinaryHeader {
    char magic[8];
    uint32_t version;
    uint32_t primitiveCount;
    uint32_t primitiveVertexCount;
    uint32_t primitiveIndexCount;
    uint32_t lv2ChunkCount;
    uint32_t lv2InstanceCount;
    uint32_t bakedMeshCount;
    uint32_t bakedVertexCount;
    uint32_t bakedIndexCount;
    uint32_t materialCount;
    uint32_t textureCount;
    uint32_t sceneNodeCount;
    uint32_t reserved;
};
static_assert(sizeof(SceneBinaryHeader) == 60, "SceneBinaryHeader size mismatch");

// Local-space vertex of a deduplicated Lv.2 primitive template (32 bytes)
struct Lv2PrimitiveVertex {
    float px, py, pz;
    float nx, ny, nz;
    float u, v;
};
static_assert(sizeof(Lv2PrimitiveVertex) == 32, "Lv2PrimitiveVertex must be 32 bytes");

struct Lv2PrimitiveDesc {
    uint32_t vertexOffset;
    uint32_t vertexCount;
    uint32_t indexOffset;
    uint32_t indexCount;
};
static_assert(sizeof(Lv2PrimitiveDesc) == 16, "Lv2PrimitiveDesc must be 16 bytes");

// Instance bit flags matching expand_lv2.comp
enum Lv2InstanceFlags : uint32_t {
    kLv2FlagHasUvRect   = 1u << 0,
    kLv2FlagIsUnit      = 1u << 1,
    kLv2FlagIsLeaf      = 1u << 2,
    kLv2FlagIsAlongZ    = 1u << 3,
    kLv2FlagHasRot      = 1u << 4,
    kLv2FlagHasNormCtr  = 1u << 5,
    kLv2FlagIsTallBox   = 1u << 6,
    kLv2FlagIsCylinder  = 1u << 7,
    kLv2FlagIsHedgeBox  = 1u << 8,
    kLv2FlagIsArcLength = 1u << 9,
    kLv2FlagIsUpright   = 1u << 10,
};

// UV generation mode matching world.js World::add()
enum Lv2UvMode : uint32_t {
    kLv2UvNone      = 0u,
    kLv2UvExplicit  = 1u,
    kLv2UvBoxPlanar = 2u,
    kLv2UvWoodGrain = 3u,
    kLv2UvArcLength = 4u,
    kLv2UvUprightCyl = 5u,
    kLv2UvHedgeBox  = 6u,
    kLv2UvUprightWall = 7u,
};

// 208-byte std430-aligned Lv.2 instance record uploaded to GPU SSBO once at startup
struct Lv2InstanceGpu {
    float modelMat[16];     // column-major 4x4 (bytes 0..63)
    float normalMat[12];    // 3x vec4 padded columns of 3x3 normal matrix (bytes 64..111)
    float uvRect[4];        // (x, y, w, h) (bytes 112..127)
    float normalCenter[4];  // (ncx, ncy, ncz, radius) (bytes 128..143)
    float extra0[4];        // (px, pyBase, pz, repeat) (bytes 144..159)
    float extra1[4];        // (sinA, cosA, wScale, cylRunOrBlend) (bytes 160..175)
    uint32_t colorRgba;     // packed R8G8B8A8 (bytes 176..179)
    uint32_t flags;         // low 16: Lv2InstanceFlags, bits 16..23: Lv2UvMode, bits 24..31: aoByte (bytes 180..183)
    uint32_t primId;        // index into Lv2PrimitiveDesc[] (bytes 184..187)
    uint32_t vertexOffset;  // destination base vertex in mega-VBO (bytes 188..191)
    uint32_t indexOffset;   // destination base index in mega-IBO (bytes 192..195)
    float hedgeH;           // hedge box height or wood grain aux (bytes 196..199)
    float hedgeD;           // hedge box depth or normalCenter ao (bytes 200..203)
    uint32_t chunkId;       // owning Lv2Chunk index (bytes 204..207)
};
// Ensure 16-byte std430 stride (208 bytes = 13 * 16)
static_assert(sizeof(Lv2InstanceGpu) == 208, "Lv2InstanceGpu must be 208 bytes (std430 16B aligned)");

// 160-byte compact disk record omitting normalMat[12] (losslessly recomputed from modelMat on load)
struct Lv2InstanceDisk {
    float modelMat[16];     // column-major 4x4 (bytes 0..63)
    float uvRect[4];        // (x, y, w, h) (bytes 64..79)
    float normalCenter[4];  // (ncx, ncy, ncz, radius) (bytes 80..95)
    float extra0[4];        // (px, pyBase, pz, repeat) (bytes 96..111)
    float extra1[4];        // (sinA, cosA, wScale, cylRunOrBlend) (bytes 112..127)
    uint32_t colorRgba;     // packed R8G8B8A8 (bytes 128..131)
    uint32_t flags;         // low 16: Lv2InstanceFlags, bits 16..23: Lv2UvMode, bits 24..31: aoByte (bytes 132..135)
    uint32_t primId;        // index into Lv2PrimitiveDesc[] (bytes 136..139)
    uint32_t vertexOffset;  // destination base vertex in mega-VBO (bytes 140..143)
    uint32_t indexOffset;   // destination base index in mega-IBO (bytes 144..147)
    float hedgeH;           // hedge box height or wood grain aux (bytes 148..151)
    float hedgeD;           // hedge box depth or normalCenter ao (bytes 152..155)
    uint32_t chunkId;       // owning Lv2Chunk index (bytes 156..159)
};
static_assert(sizeof(Lv2InstanceDisk) == 160, "Lv2InstanceDisk must be 160 bytes");

// Expanded GPU vertex used by both Lv.2 mega-VBO and baked static VBO (40 bytes)
struct CampusVertex {
    float px, py, pz;
    float nx, ny, nz;
    float u, v;
    uint32_t colorRgba;     // packed R8G8B8A8 (linear-scaled sRGB byte color matching Three.js vertexColors)
    uint32_t extra;         // reserved (packed contact AO / flags)
};
static_assert(sizeof(CampusVertex) == 40, "CampusVertex must be 40 bytes");

struct Lv2ChunkDesc {
    uint32_t instanceOffset;
    uint32_t instanceCount;
    uint32_t totalVertices;
    uint32_t totalIndices;
    uint32_t materialIndex;
    uint32_t flags;
    float aabbMin[3];
    float aabbMax[3];
    char name[64];
};
static_assert(sizeof(Lv2ChunkDesc) == 112, "Lv2ChunkDesc size mismatch");

struct BakedMeshDesc {
    uint32_t vertexOffset;
    uint32_t vertexCount;
    uint32_t indexOffset;
    uint32_t indexCount;
    uint32_t materialIndex;
    uint32_t flags;
    float aabbMin[3];
    float aabbMax[3];
    char name[64];
};
static_assert(sizeof(BakedMeshDesc) == 112, "BakedMeshDesc size mismatch");

enum MaterialFlags : uint32_t {
    kMatFlagUnlit       = 1u << 0,
    kMatFlagTransparent = 1u << 1,
    kMatFlagDoubleSide  = 1u << 2,
    kMatFlagAntiTile    = 1u << 3,
    kMatFlagMirror      = 1u << 4,
    kMatFlagWater       = 1u << 5,
    kMatFlagFoliage     = 1u << 6,
    kMatFlagLight       = 1u << 7,
    kMatFlagExtWindow   = 1u << 8,
    kMatFlagAlphaTest    = 1u << 9,
    kMatFlagVertexColor  = 1u << 10,
    kMatFlagAdditiveBeam = 1u << 11,
    kMatFlagBrushed      = 1u << 12,
};

struct MaterialDesc {
    int32_t diffuseTex;     // index into TextureDesc[], -1 if none
    int32_t normalRoughTex; // index into TextureDesc[], -1 if none
    float color[4];         // RGBA multiplier
    float roughness;
    float metalness;
    float alphaTest;
    float normalGain;
    float uvOffset[2];
    float uvRepeat[2];
    uint32_t flags;
    uint32_t reserved;
    char name[64];
};
static_assert(sizeof(MaterialDesc) == 128, "MaterialDesc size mismatch");

enum class TextureFormat : uint32_t {
    WebpRgba = 0,
    WebpLinearRgba = 1,
    RawRgba8 = 2,
};

enum TextureFlags : uint32_t {
    kTexFlagSrgb    = 1u << 0,
    kTexFlagRepeat  = 1u << 1,
    kTexFlagMipmaps = 1u << 2,
};

struct TextureDesc {
    uint32_t width;
    uint32_t height;
    uint32_t format; // TextureFormat
    uint32_t flags;  // TextureFlags
    char pakPath[96];
};
static_assert(sizeof(TextureDesc) == 112, "TextureDesc size mismatch");

enum SceneChunkType : int32_t {
    kChunkNone     = 0,
    kChunkLv2      = 1,
    kChunkBaked    = 2,
};

enum SceneNodeFlags : uint32_t {
    kNodeFlagCastShadow     = 1u << 0,
    kNodeFlagVisibleDefault = 1u << 1,
    kNodeFlagMovable        = 1u << 2,
    kNodeFlagNoReceiveShadow = 1u << 3,
};

struct SceneNodeDesc {
    int32_t parentIndex;
    int32_t chunkType;       // SceneChunkType
    int32_t chunkIndex;      // index into Lv2ChunkDesc[] or BakedMeshDesc[]
    int32_t materialOverride;// -1 = use chunk's material
    float worldMat[16];      // column-major 4x4
    float aabbMin[3];        // world-space AABB min
    float aabbMax[3];        // world-space AABB max
    uint32_t flags;          // SceneNodeFlags
    uint32_t reserved;
    char name[64];
};
static_assert(sizeof(SceneNodeDesc) == 176, "SceneNodeDesc size mismatch");

inline void copyFixedName(char* dst, std::size_t dstSize, const char* src) {
    if (dstSize == 0) {
        return;
    }
    std::memset(dst, 0, dstSize);
    if (!src) {
        return;
    }
    const std::size_t len = std::strlen(src);
    std::memcpy(dst, src, len < dstSize - 1 ? len : dstSize - 1);
}

inline uint32_t packRgba8(uint8_t r, uint8_t g, uint8_t b, uint8_t a = 255) {
    return static_cast<uint32_t>(r) |
           (static_cast<uint32_t>(g) << 8) |
           (static_cast<uint32_t>(b) << 16) |
           (static_cast<uint32_t>(a) << 24);
}

} // namespace shipai
