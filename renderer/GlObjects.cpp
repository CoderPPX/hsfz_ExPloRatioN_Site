#include "GlObjects.hpp"

#include "Log.hpp"

#include <atomic>
#include <fstream>
#include <sstream>
#include <utility>

namespace shipai {

namespace {

std::atomic<uint32_t> g_glErrorCount{0};

void GLAPIENTRY glDebugCallback(GLenum source, GLenum type, GLuint id, GLenum severity,
                                GLsizei /*length*/, const GLchar* message, const void* /*userParam*/) {
    if (severity == GL_DEBUG_SEVERITY_NOTIFICATION) {
        return;
    }
    const char* srcStr =
        source == GL_DEBUG_SOURCE_API ? "API" :
        source == GL_DEBUG_SOURCE_WINDOW_SYSTEM ? "WIN" :
        source == GL_DEBUG_SOURCE_SHADER_COMPILER ? "SHADER" :
        source == GL_DEBUG_SOURCE_THIRD_PARTY ? "3RDPARTY" :
        source == GL_DEBUG_SOURCE_APPLICATION ? "APP" : "OTHER";

    if (severity == GL_DEBUG_SEVERITY_HIGH || type == GL_DEBUG_TYPE_ERROR) {
        g_glErrorCount.fetch_add(1, std::memory_order_relaxed);
        shipaiLogError("[GL %s id=%u] %s", srcStr, id, message);
    } else if (severity == GL_DEBUG_SEVERITY_MEDIUM) {
        shipaiLogWarn("[GL %s id=%u] %s", srcStr, id, message);
    }
}

} // namespace

void installGlDebugCallback() {
    GLint flags = 0;
    glGetIntegerv(GL_CONTEXT_FLAGS, &flags);
    if (flags & GL_CONTEXT_FLAG_DEBUG_BIT) {
        glEnable(GL_DEBUG_OUTPUT);
        glEnable(GL_DEBUG_OUTPUT_SYNCHRONOUS);
        glDebugMessageCallback(glDebugCallback, nullptr);
        glDebugMessageControl(GL_DONT_CARE, GL_DONT_CARE, GL_DEBUG_SEVERITY_NOTIFICATION,
                              0, nullptr, GL_FALSE);
        glDebugMessageControl(GL_DONT_CARE, GL_DEBUG_TYPE_PERFORMANCE, GL_DONT_CARE,
                              0, nullptr, GL_FALSE);
        shipaiLogInfo("GL debug output enabled");
    } else {
        glEnable(GL_DEBUG_OUTPUT);
        glDebugMessageCallback(glDebugCallback, nullptr);
        glDebugMessageControl(GL_DONT_CARE, GL_DONT_CARE, GL_DEBUG_SEVERITY_NOTIFICATION,
                              0, nullptr, GL_FALSE);
        glDebugMessageControl(GL_DONT_CARE, GL_DEBUG_TYPE_PERFORMANCE, GL_DONT_CARE,
                              0, nullptr, GL_FALSE);
    }
}

uint32_t getGlErrorCount() { return g_glErrorCount.load(std::memory_order_relaxed); }
void resetGlErrorCount() { g_glErrorCount.store(0, std::memory_order_relaxed); }

// ---------------------------------------------------------------------------
// Buffer
// ---------------------------------------------------------------------------
Buffer::~Buffer() { reset(); }

Buffer::Buffer(Buffer&& other) noexcept
    : m_id(std::exchange(other.m_id, 0)),
      m_sizeBytes(std::exchange(other.m_sizeBytes, 0)) {}

Buffer& Buffer::operator=(Buffer&& other) noexcept {
    if (this != &other) {
        reset();
        m_id = std::exchange(other.m_id, 0);
        m_sizeBytes = std::exchange(other.m_sizeBytes, 0);
    }
    return *this;
}

void Buffer::createImmutable(GLsizeiptr sizeBytes, const void* data, GLbitfield storageFlags) {
    reset();
    glCreateBuffers(1, &m_id);
    glNamedBufferStorage(m_id, sizeBytes, data, storageFlags);
    m_sizeBytes = sizeBytes;
}

void Buffer::createMutable(GLsizeiptr sizeBytes, const void* data, GLenum usage) {
    reset();
    glCreateBuffers(1, &m_id);
    glNamedBufferData(m_id, sizeBytes, data, usage);
    m_sizeBytes = sizeBytes;
}

void Buffer::upload(GLintptr offset, GLsizeiptr sizeBytes, const void* data) const {
    if (m_id != 0 && sizeBytes > 0) {
        glNamedBufferSubData(m_id, offset, sizeBytes, data);
    }
}

void Buffer::bindBase(GLenum target, GLuint index) const {
    glBindBufferBase(target, index, m_id);
}

void Buffer::reset() {
    if (m_id != 0) {
        glDeleteBuffers(1, &m_id);
        m_id = 0;
        m_sizeBytes = 0;
    }
}

// ---------------------------------------------------------------------------
// Texture
// ---------------------------------------------------------------------------
Texture::~Texture() { reset(); }

Texture::Texture(Texture&& other) noexcept
    : m_id(std::exchange(other.m_id, 0)),
      m_target(std::exchange(other.m_target, 0)) {}

Texture& Texture::operator=(Texture&& other) noexcept {
    if (this != &other) {
        reset();
        m_id = std::exchange(other.m_id, 0);
        m_target = std::exchange(other.m_target, 0);
    }
    return *this;
}

void Texture::create2D(GLsizei width, GLsizei height, GLenum internalFormat,
                       GLsizei levels, bool repeat, bool anisotropic, bool linearFilter) {
    reset();
    m_target = GL_TEXTURE_2D;
    glCreateTextures(GL_TEXTURE_2D, 1, &m_id);
    glTextureStorage2D(m_id, levels, internalFormat, width, height);

    const GLint wrap = repeat ? GL_REPEAT : GL_CLAMP_TO_EDGE;
    glTextureParameteri(m_id, GL_TEXTURE_WRAP_S, wrap);
    glTextureParameteri(m_id, GL_TEXTURE_WRAP_T, wrap);
    if (levels > 1) {
        glTextureParameteri(m_id, GL_TEXTURE_MIN_FILTER,
                            linearFilter ? GL_LINEAR_MIPMAP_LINEAR : GL_NEAREST_MIPMAP_NEAREST);
    } else {
        glTextureParameteri(m_id, GL_TEXTURE_MIN_FILTER, linearFilter ? GL_LINEAR : GL_NEAREST);
    }
    glTextureParameteri(m_id, GL_TEXTURE_MAG_FILTER, linearFilter ? GL_LINEAR : GL_NEAREST);
    if (anisotropic) {
        GLfloat maxAniso = 1.0f;
        glGetFloatv(GL_MAX_TEXTURE_MAX_ANISOTROPY, &maxAniso);
        if (maxAniso > 8.0f) {
            maxAniso = 8.0f;
        }
        glTextureParameterf(m_id, GL_TEXTURE_MAX_ANISOTROPY, maxAniso);
    }
}

void Texture::create2DArray(GLsizei width, GLsizei height, GLsizei layers, GLenum internalFormat) {
    reset();
    m_target = GL_TEXTURE_2D_ARRAY;
    glCreateTextures(GL_TEXTURE_2D_ARRAY, 1, &m_id);
    glTextureStorage3D(m_id, 1, internalFormat, width, height, layers);
    glTextureParameteri(m_id, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_BORDER);
    glTextureParameteri(m_id, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_BORDER);
    const float border[4] = {1.0f, 1.0f, 1.0f, 1.0f};
    glTextureParameterfv(m_id, GL_TEXTURE_BORDER_COLOR, border);
    glTextureParameteri(m_id, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    glTextureParameteri(m_id, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
}

void Texture::upload2D(GLint level, GLint xOffset, GLint yOffset, GLsizei width, GLsizei height,
                       GLenum format, GLenum type, const void* pixels) const {
    glTextureSubImage2D(m_id, level, xOffset, yOffset, width, height, format, type, pixels);
}

void Texture::create3D(GLsizei width, GLsizei height, GLsizei depth, GLenum internalFormat,
                       bool clampToEdge) {
    reset();
    m_target = GL_TEXTURE_3D;
    glCreateTextures(GL_TEXTURE_3D, 1, &m_id);
    glTextureStorage3D(m_id, 1, internalFormat, width, height, depth);
    const GLint wrap = clampToEdge ? GL_CLAMP_TO_EDGE : GL_REPEAT;
    glTextureParameteri(m_id, GL_TEXTURE_WRAP_S, wrap);
    glTextureParameteri(m_id, GL_TEXTURE_WRAP_T, wrap);
    glTextureParameteri(m_id, GL_TEXTURE_WRAP_R, wrap);
    glTextureParameteri(m_id, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    glTextureParameteri(m_id, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
}

void Texture::upload3D(GLint level, GLsizei width, GLsizei height, GLsizei depth,
                       GLenum format, GLenum type, const void* voxels) const {
    glTextureSubImage3D(m_id, level, 0, 0, 0, width, height, depth, format, type, voxels);
}

void Texture::generateMipmaps() const {
    if (m_id != 0) {
        glGenerateTextureMipmap(m_id);
    }
}

void Texture::bindUnit(GLuint unit) const {
    glBindTextureUnit(unit, m_id);
}

void Texture::reset() {
    if (m_id != 0) {
        glDeleteTextures(1, &m_id);
        m_id = 0;
        m_target = 0;
    }
}

// ---------------------------------------------------------------------------
// Shader
// ---------------------------------------------------------------------------
Shader::~Shader() { reset(); }

Shader::Shader(Shader&& other) noexcept
    : m_program(std::exchange(other.m_program, 0)),
      m_isCompute(other.m_isCompute),
      m_vertPath(std::move(other.m_vertPath)),
      m_fragPath(std::move(other.m_fragPath)),
      m_compPath(std::move(other.m_compPath)),
      m_fallback(std::move(other.m_fallback)),
      m_watchedFiles(std::move(other.m_watchedFiles)),
      m_uniformCache(std::move(other.m_uniformCache)) {}

Shader& Shader::operator=(Shader&& other) noexcept {
    if (this != &other) {
        reset();
        m_program = std::exchange(other.m_program, 0);
        m_isCompute = other.m_isCompute;
        m_vertPath = std::move(other.m_vertPath);
        m_fragPath = std::move(other.m_fragPath);
        m_compPath = std::move(other.m_compPath);
        m_fallback = std::move(other.m_fallback);
        m_watchedFiles = std::move(other.m_watchedFiles);
        m_uniformCache = std::move(other.m_uniformCache);
    }
    return *this;
}

std::string Shader::preprocessFile(const std::filesystem::path& path,
                                   const ReadFallbackFn& fallback,
                                   std::vector<std::filesystem::path>& outDeps,
                                   int depth) {
    if (depth > 8) {
        shipaiLogError("Shader #include depth exceeded at %s", path.string().c_str());
        return {};
    }
    std::string rawText;
    std::error_code ec;
    if (!path.empty() && std::filesystem::is_regular_file(path, ec)) {
        std::ifstream ifs(path);
        if (ifs) {
            std::ostringstream rawOss;
            rawOss << ifs.rdbuf();
            rawText = rawOss.str();
            outDeps.push_back(path);
        }
    }
    if (rawText.empty() && fallback) {
        const std::string key = "shaders/" + path.filename().generic_string();
        if (!fallback(key, rawText)) {
            shipaiLogError("Failed to read shader from disk or pak: %s", key.c_str());
            return {};
        }
    }
    if (rawText.empty()) {
        shipaiLogError("Failed to open shader file: %s", path.string().c_str());
        return {};
    }

    std::istringstream iss(rawText);
    std::ostringstream oss;
    std::string line;
    const auto dir = path.parent_path();
    while (std::getline(iss, line)) {
        const auto pos = line.find("#include");
        if (pos != std::string::npos) {
            const auto firstQuote = line.find('"', pos);
            const auto secondQuote = firstQuote != std::string::npos ? line.find('"', firstQuote + 1) : std::string::npos;
            if (firstQuote != std::string::npos && secondQuote != std::string::npos) {
                const std::string incName = line.substr(firstQuote + 1, secondQuote - firstQuote - 1);
                oss << preprocessFile(dir / incName, fallback, outDeps, depth + 1) << '\n';
                continue;
            }
        }
        oss << line << '\n';
    }
    return oss.str();
}

GLuint Shader::compileStage(GLenum stage, const std::string& source, const std::string& debugLabel) {
    GLuint shader = glCreateShader(stage);
    const char* src = source.c_str();
    glShaderSource(shader, 1, &src, nullptr);
    glCompileShader(shader);

    GLint ok = 0;
    glGetShaderiv(shader, GL_COMPILE_STATUS, &ok);
    if (!ok) {
        GLint logLen = 0;
        glGetShaderiv(shader, GL_INFO_LOG_LENGTH, &logLen);
        std::string info(logLen > 0 ? logLen : 1, '\0');
        glGetShaderInfoLog(shader, static_cast<GLsizei>(info.size()), nullptr, info.data());
        shipaiLogError("Shader compile error (%s):\n%s", debugLabel.c_str(), info.c_str());
        glDeleteShader(shader);
        return 0;
    }
    return shader;
}

void Shader::recordTimestamps(const std::vector<std::filesystem::path>& deps) {
    m_watchedFiles.clear();
    std::error_code ec;
    for (const auto& p : deps) {
        const auto t = std::filesystem::last_write_time(p, ec);
        if (!ec) {
            m_watchedFiles.emplace_back(p, t);
        }
    }
}

bool Shader::compileGraphicsInternal(const std::filesystem::path& vertPath,
                                     const std::filesystem::path& fragPath) {
    std::vector<std::filesystem::path> deps;
    const std::string vertSrc = preprocessFile(vertPath, m_fallback, deps);
    const std::string fragSrc = preprocessFile(fragPath, m_fallback, deps);
    if (vertSrc.empty() || fragSrc.empty()) {
        return false;
    }
    GLuint vs = compileStage(GL_VERTEX_SHADER, vertSrc, vertPath.string());
    if (vs == 0) {
        return false;
    }
    GLuint fs = compileStage(GL_FRAGMENT_SHADER, fragSrc, fragPath.string());
    if (fs == 0) {
        glDeleteShader(vs);
        return false;
    }

    GLuint prog = glCreateProgram();
    glAttachShader(prog, vs);
    glAttachShader(prog, fs);
    glLinkProgram(prog);
    glDeleteShader(vs);
    glDeleteShader(fs);

    GLint linked = 0;
    glGetProgramiv(prog, GL_LINK_STATUS, &linked);
    if (!linked) {
        GLint logLen = 0;
        glGetProgramiv(prog, GL_INFO_LOG_LENGTH, &logLen);
        std::string info(logLen > 0 ? logLen : 1, '\0');
        glGetProgramInfoLog(prog, static_cast<GLsizei>(info.size()), nullptr, info.data());
        shipaiLogError("Shader link error (%s + %s):\n%s",
                       vertPath.string().c_str(), fragPath.string().c_str(), info.c_str());
        glDeleteProgram(prog);
        return false;
    }

    if (m_program != 0) {
        glDeleteProgram(m_program);
    }
    m_program = prog;
    m_isCompute = false;
    m_vertPath = vertPath;
    m_fragPath = fragPath;
    m_uniformCache.clear();
    recordTimestamps(deps);
    return true;
}

bool Shader::compileComputeInternal(const std::filesystem::path& compPath) {
    std::vector<std::filesystem::path> deps;
    const std::string compSrc = preprocessFile(compPath, m_fallback, deps);
    if (compSrc.empty()) {
        return false;
    }
    GLuint cs = compileStage(GL_COMPUTE_SHADER, compSrc, compPath.string());
    if (cs == 0) {
        return false;
    }

    GLuint prog = glCreateProgram();
    glAttachShader(prog, cs);
    glLinkProgram(prog);
    glDeleteShader(cs);

    GLint linked = 0;
    glGetProgramiv(prog, GL_LINK_STATUS, &linked);
    if (!linked) {
        GLint logLen = 0;
        glGetProgramiv(prog, GL_INFO_LOG_LENGTH, &logLen);
        std::string info(logLen > 0 ? logLen : 1, '\0');
        glGetProgramInfoLog(prog, static_cast<GLsizei>(info.size()), nullptr, info.data());
        shipaiLogError("Compute shader link error (%s):\n%s",
                       compPath.string().c_str(), info.c_str());
        glDeleteProgram(prog);
        return false;
    }

    if (m_program != 0) {
        glDeleteProgram(m_program);
    }
    m_program = prog;
    m_isCompute = true;
    m_compPath = compPath;
    m_uniformCache.clear();
    recordTimestamps(deps);
    return true;
}

bool Shader::loadGraphics(const std::filesystem::path& vertPath,
                          const std::filesystem::path& fragPath,
                          ReadFallbackFn fallback) {
    m_fallback = std::move(fallback);
    return compileGraphicsInternal(vertPath, fragPath);
}

bool Shader::loadCompute(const std::filesystem::path& compPath,
                         ReadFallbackFn fallback) {
    m_fallback = std::move(fallback);
    return compileComputeInternal(compPath);
}

bool Shader::reloadIfChanged() {
    std::error_code ec;
    for (const auto& [path, oldTime] : m_watchedFiles) {
        const auto now = std::filesystem::last_write_time(path, ec);
        if (!ec && now != oldTime) {
            return forceReload();
        }
    }
    return false;
}

bool Shader::forceReload() {
    const bool ok = m_isCompute
        ? compileComputeInternal(m_compPath)
        : compileGraphicsInternal(m_vertPath, m_fragPath);
    if (ok) {
        shipaiLogInfo("Reloaded shader: %s",
                      (m_isCompute ? m_compPath : m_fragPath).string().c_str());
    }
    return ok;
}

void Shader::use() const { glUseProgram(m_program); }

GLint Shader::uniformLocation(const char* name) const {
    auto it = m_uniformCache.find(name);
    if (it != m_uniformCache.end()) {
        return it->second;
    }
    const GLint loc = glGetUniformLocation(m_program, name);
    m_uniformCache.emplace(name, loc);
    return loc;
}

void Shader::setInt(const char* name, int value) const {
    const GLint loc = uniformLocation(name);
    if (loc >= 0) glProgramUniform1i(m_program, loc, value);
}

void Shader::setUint(const char* name, uint32_t value) const {
    const GLint loc = uniformLocation(name);
    if (loc >= 0) glProgramUniform1ui(m_program, loc, value);
}

void Shader::setFloat(const char* name, float value) const {
    const GLint loc = uniformLocation(name);
    if (loc >= 0) glProgramUniform1f(m_program, loc, value);
}

void Shader::setVec2(const char* name, const glm::vec2& v) const {
    const GLint loc = uniformLocation(name);
    if (loc >= 0) glProgramUniform2fv(m_program, loc, 1, &v.x);
}

void Shader::setVec3(const char* name, const glm::vec3& v) const {
    const GLint loc = uniformLocation(name);
    if (loc >= 0) glProgramUniform3fv(m_program, loc, 1, &v.x);
}

void Shader::setVec4(const char* name, const glm::vec4& v) const {
    const GLint loc = uniformLocation(name);
    if (loc >= 0) glProgramUniform4fv(m_program, loc, 1, &v.x);
}

void Shader::setMat4(const char* name, const glm::mat4& m) const {
    const GLint loc = uniformLocation(name);
    if (loc >= 0) glProgramUniformMatrix4fv(m_program, loc, 1, GL_FALSE, &m[0][0]);
}

void Shader::reset() {
    if (m_program != 0) {
        glDeleteProgram(m_program);
        m_program = 0;
        m_uniformCache.clear();
    }
}

// ---------------------------------------------------------------------------
// Framebuffer
// ---------------------------------------------------------------------------
Framebuffer::~Framebuffer() { reset(); }

Framebuffer::Framebuffer(Framebuffer&& other) noexcept
    : m_id(std::exchange(other.m_id, 0)) {}

Framebuffer& Framebuffer::operator=(Framebuffer&& other) noexcept {
    if (this != &other) {
        reset();
        m_id = std::exchange(other.m_id, 0);
    }
    return *this;
}

void Framebuffer::create() {
    reset();
    glCreateFramebuffers(1, &m_id);
}

void Framebuffer::attachColor(GLuint attachmentIndex, const Texture& tex, GLint level) const {
    glNamedFramebufferTexture(m_id, GL_COLOR_ATTACHMENT0 + attachmentIndex, tex.handle(), level);
}

void Framebuffer::attachDepth(const Texture& tex, GLint level) const {
    glNamedFramebufferTexture(m_id, GL_DEPTH_ATTACHMENT, tex.handle(), level);
}

void Framebuffer::attachDepthLayer(const Texture& tex, GLint layer, GLint level) const {
    glNamedFramebufferTextureLayer(m_id, GL_DEPTH_ATTACHMENT, tex.handle(), level, layer);
}

void Framebuffer::setDrawBufferNone() const {
    glNamedFramebufferDrawBuffer(m_id, GL_NONE);
    glNamedFramebufferReadBuffer(m_id, GL_NONE);
}

bool Framebuffer::isComplete() const {
    return glCheckNamedFramebufferStatus(m_id, GL_FRAMEBUFFER) == GL_FRAMEBUFFER_COMPLETE;
}

void Framebuffer::bind() const { glBindFramebuffer(GL_FRAMEBUFFER, m_id); }
void Framebuffer::bindDefault() { glBindFramebuffer(GL_FRAMEBUFFER, 0); }

void Framebuffer::reset() {
    if (m_id != 0) {
        glDeleteFramebuffers(1, &m_id);
        m_id = 0;
    }
}

// ---------------------------------------------------------------------------
// VertexArray
// ---------------------------------------------------------------------------
VertexArray::~VertexArray() { reset(); }

VertexArray::VertexArray(VertexArray&& other) noexcept
    : m_id(std::exchange(other.m_id, 0)) {}

VertexArray& VertexArray::operator=(VertexArray&& other) noexcept {
    if (this != &other) {
        reset();
        m_id = std::exchange(other.m_id, 0);
    }
    return *this;
}

void VertexArray::create() {
    reset();
    glCreateVertexArrays(1, &m_id);
}

void VertexArray::setVertexBuffer(GLuint bindingIndex, const Buffer& buf,
                                  GLintptr offset, GLsizei stride) const {
    glVertexArrayVertexBuffer(m_id, bindingIndex, buf.handle(), offset, stride);
}

void VertexArray::setElementBuffer(const Buffer& buf) const {
    glVertexArrayElementBuffer(m_id, buf.handle());
}

void VertexArray::attribFloat(GLuint attribIndex, GLuint bindingIndex, GLint size,
                              GLenum type, GLboolean normalized, GLuint relativeOffset) const {
    glEnableVertexArrayAttrib(m_id, attribIndex);
    glVertexArrayAttribFormat(m_id, attribIndex, size, type, normalized, relativeOffset);
    glVertexArrayAttribBinding(m_id, attribIndex, bindingIndex);
}

void VertexArray::attribInt(GLuint attribIndex, GLuint bindingIndex, GLint size,
                            GLenum type, GLuint relativeOffset) const {
    glEnableVertexArrayAttrib(m_id, attribIndex);
    glVertexArrayAttribIFormat(m_id, attribIndex, size, type, relativeOffset);
    glVertexArrayAttribBinding(m_id, attribIndex, bindingIndex);
}

void VertexArray::bind() const { glBindVertexArray(m_id); }

void VertexArray::reset() {
    if (m_id != 0) {
        glDeleteVertexArrays(1, &m_id);
        m_id = 0;
    }
}

// ---------------------------------------------------------------------------
// PipelineState
// ---------------------------------------------------------------------------
void PipelineState::apply() const {
    if (reverseZ) {
        glClipControl(GL_LOWER_LEFT, GL_ZERO_TO_ONE);
    } else {
        glClipControl(GL_LOWER_LEFT, GL_NEGATIVE_ONE_TO_ONE);
    }

    if (depthTest) {
        glEnable(GL_DEPTH_TEST);
        glDepthFunc(depthFunc);
    } else {
        glDisable(GL_DEPTH_TEST);
    }
    glDepthMask(depthWrite ? GL_TRUE : GL_FALSE);

    if (cullMode == CullMode::None) {
        glDisable(GL_CULL_FACE);
    } else {
        glEnable(GL_CULL_FACE);
        glCullFace(cullMode == CullMode::Back ? GL_BACK : GL_FRONT);
        glFrontFace(GL_CCW);
    }

    if (blendMode == BlendMode::AlphaBlend) {
        glEnable(GL_BLEND);
        glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    } else if (blendMode == BlendMode::Additive) {
        glEnable(GL_BLEND);
        glBlendFunc(GL_SRC_ALPHA, GL_ONE);
    } else {
        glDisable(GL_BLEND);
    }

    if (srgbFramebuffer) {
        glEnable(GL_FRAMEBUFFER_SRGB);
    } else {
        glDisable(GL_FRAMEBUFFER_SRGB);
    }
}

} // namespace shipai
