#pragma once

#include <glad/gl.h>
#include <glm/glm.hpp>

#include <cstdint>
#include <filesystem>
#include <functional>
#include <string>
#include <unordered_map>
#include <vector>

namespace shipai {

// ---------------------------------------------------------------------------
// 1. Buffer (OpenGL 4.5 DSA RAII)
// ---------------------------------------------------------------------------
class Buffer {
public:
    Buffer() = default;
    ~Buffer();
    Buffer(const Buffer&) = delete;
    Buffer& operator=(const Buffer&) = delete;
    Buffer(Buffer&& other) noexcept;
    Buffer& operator=(Buffer&& other) noexcept;

    void createImmutable(GLsizeiptr sizeBytes, const void* data, GLbitfield storageFlags);
    void createMutable(GLsizeiptr sizeBytes, const void* data, GLenum usage);
    void upload(GLintptr offset, GLsizeiptr sizeBytes, const void* data) const;
    void bindBase(GLenum target, GLuint index) const;
    void reset();

    GLuint handle() const { return m_id; }
    GLsizeiptr sizeBytes() const { return m_sizeBytes; }
    bool valid() const { return m_id != 0; }

private:
    GLuint m_id = 0;
    GLsizeiptr m_sizeBytes = 0;
};

// ---------------------------------------------------------------------------
// 2. Texture (OpenGL 4.5 DSA RAII, 2D & 3D)
// ---------------------------------------------------------------------------
class Texture {
public:
    Texture() = default;
    ~Texture();
    Texture(const Texture&) = delete;
    Texture& operator=(const Texture&) = delete;
    Texture(Texture&& other) noexcept;
    Texture& operator=(Texture&& other) noexcept;

    void create2D(GLsizei width, GLsizei height, GLenum internalFormat,
                  GLsizei levels, bool repeat, bool anisotropic, bool linearFilter = true);
    void create2DArray(GLsizei width, GLsizei height, GLsizei layers, GLenum internalFormat);
    void upload2D(GLint level, GLint xOffset, GLint yOffset, GLsizei width, GLsizei height,
                  GLenum format, GLenum type, const void* pixels) const;
    void create3D(GLsizei width, GLsizei height, GLsizei depth, GLenum internalFormat,
                  bool clampToEdge = true);
    void upload3D(GLint level, GLsizei width, GLsizei height, GLsizei depth,
                  GLenum format, GLenum type, const void* voxels) const;
    void generateMipmaps() const;
    void bindUnit(GLuint unit) const;
    void reset();

    GLuint handle() const { return m_id; }
    GLenum target() const { return m_target; }
    bool valid() const { return m_id != 0; }

private:
    GLuint m_id = 0;
    GLenum m_target = 0;
};

// ---------------------------------------------------------------------------
// 3. Shader (Vertex/Fragment or Compute, #include + hot-reload)
// ---------------------------------------------------------------------------
class Shader {
public:
    Shader() = default;
    ~Shader();
    Shader(const Shader&) = delete;
    Shader& operator=(const Shader&) = delete;
    Shader(Shader&& other) noexcept;
    Shader& operator=(Shader&& other) noexcept;

    using ReadFallbackFn = std::function<bool(const std::string& relPath, std::string& outText)>;

    bool loadGraphics(const std::filesystem::path& vertPath, const std::filesystem::path& fragPath,
                      ReadFallbackFn fallback = {});
    bool loadCompute(const std::filesystem::path& compPath,
                     ReadFallbackFn fallback = {});
    bool reloadIfChanged();
    bool forceReload();

    void use() const;
    void setInt(const char* name, int value) const;
    void setUint(const char* name, uint32_t value) const;
    void setFloat(const char* name, float value) const;
    void setVec2(const char* name, const glm::vec2& v) const;
    void setVec3(const char* name, const glm::vec3& v) const;
    void setVec4(const char* name, const glm::vec4& v) const;
    void setMat4(const char* name, const glm::mat4& m) const;
    void reset();

    GLuint handle() const { return m_program; }
    bool valid() const { return m_program != 0; }

private:
    bool compileGraphicsInternal(const std::filesystem::path& vertPath,
                                 const std::filesystem::path& fragPath);
    bool compileComputeInternal(const std::filesystem::path& compPath);
    GLint uniformLocation(const char* name) const;
    static std::string preprocessFile(const std::filesystem::path& path,
                                      const ReadFallbackFn& fallback,
                                      std::vector<std::filesystem::path>& outDeps,
                                      int depth = 0);
    static GLuint compileStage(GLenum stage, const std::string& source,
                               const std::string& debugLabel);
    void recordTimestamps(const std::vector<std::filesystem::path>& deps);

    GLuint m_program = 0;
    bool m_isCompute = false;
    std::filesystem::path m_vertPath;
    std::filesystem::path m_fragPath;
    std::filesystem::path m_compPath;
    ReadFallbackFn m_fallback;
    std::vector<std::pair<std::filesystem::path, std::filesystem::file_time_type>> m_watchedFiles;
    mutable std::unordered_map<std::string, GLint> m_uniformCache;
};

// ---------------------------------------------------------------------------
// 4. Framebuffer (OpenGL 4.5 DSA RAII)
// ---------------------------------------------------------------------------
class Framebuffer {
public:
    Framebuffer() = default;
    ~Framebuffer();
    Framebuffer(const Framebuffer&) = delete;
    Framebuffer& operator=(const Framebuffer&) = delete;
    Framebuffer(Framebuffer&& other) noexcept;
    Framebuffer& operator=(Framebuffer&& other) noexcept;

    void create();
    void attachColor(GLuint attachmentIndex, const Texture& tex, GLint level = 0) const;
    void attachDepth(const Texture& tex, GLint level = 0) const;
    void attachDepthLayer(const Texture& tex, GLint layer, GLint level = 0) const;
    void setDrawBufferNone() const;
    bool isComplete() const;
    void bind() const;
    static void bindDefault();
    void reset();

    GLuint handle() const { return m_id; }
    bool valid() const { return m_id != 0; }

private:
    GLuint m_id = 0;
};

// ---------------------------------------------------------------------------
// 5. VertexArray (OpenGL 4.5 DSA RAII)
// ---------------------------------------------------------------------------
class VertexArray {
public:
    VertexArray() = default;
    ~VertexArray();
    VertexArray(const VertexArray&) = delete;
    VertexArray& operator=(const VertexArray&) = delete;
    VertexArray(VertexArray&& other) noexcept;
    VertexArray& operator=(VertexArray&& other) noexcept;

    void create();
    void setVertexBuffer(GLuint bindingIndex, const Buffer& buf, GLintptr offset, GLsizei stride) const;
    void setElementBuffer(const Buffer& buf) const;
    void attribFloat(GLuint attribIndex, GLuint bindingIndex, GLint size, GLenum type,
                     GLboolean normalized, GLuint relativeOffset) const;
    void attribInt(GLuint attribIndex, GLuint bindingIndex, GLint size, GLenum type,
                   GLuint relativeOffset) const;
    void bind() const;
    void reset();

    GLuint handle() const { return m_id; }
    bool valid() const { return m_id != 0; }

private:
    GLuint m_id = 0;
};

// ---------------------------------------------------------------------------
// 6. PipelineState
// ---------------------------------------------------------------------------
enum class CullMode {
    None,
    Back,
    Front,
};

enum class BlendMode {
    Opaque,
    AlphaBlend,
    Additive,
};

struct PipelineState {
    bool depthTest = true;
    bool depthWrite = true;
    GLenum depthFunc = GL_GREATER; // Reverse-Z default
    CullMode cullMode = CullMode::Back;
    BlendMode blendMode = BlendMode::Opaque;
    bool srgbFramebuffer = true;
    bool reverseZ = true;

    void apply() const;
};

// Debug message callback counter
void installGlDebugCallback();
uint32_t getGlErrorCount();
void resetGlErrorCount();

} // namespace shipai
