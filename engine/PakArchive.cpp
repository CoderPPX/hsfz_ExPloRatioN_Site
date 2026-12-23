#include "PakArchive.hpp"

#include "AssetFormat.hpp"
#include "Log.hpp"

#include <zstd.h>

#include <cstring>
#include <fstream>
#include <system_error>

#ifdef _WIN32
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#endif

namespace shipai {

namespace {

std::string normalizeKey(std::string s) {
    for (char& ch : s) {
        if (ch == '\\') {
            ch = '/';
        }
    }
    while (s.size() >= 2 && s[0] == '.' && s[1] == '/') {
        s.erase(0, 2);
    }
    return s;
}

void shuffle4Decode(const std::vector<uint8_t>& src, std::vector<uint8_t>& dst) {
    const std::size_t n = src.size();
    const std::size_t groups = n / 4;
    const std::size_t rem = n % 4;
    dst.resize(n);
    const std::size_t b1 = groups;
    const std::size_t b2 = groups * 2;
    const std::size_t b3 = groups * 3;
    for (std::size_t i = 0; i < groups; ++i) {
        dst[i * 4 + 0] = src[i];
        dst[i * 4 + 1] = src[b1 + i];
        dst[i * 4 + 2] = src[b2 + i];
        dst[i * 4 + 3] = src[b3 + i];
    }
    for (std::size_t r = 0; r < rem; ++r) {
        dst[groups * 4 + r] = src[groups * 4 + r];
    }
}

void delta4PlanarDecode(const std::vector<uint8_t>& src, std::vector<uint8_t>& dst) {
    const std::size_t n = src.size();
    const std::size_t pixels = n / 4;
    const std::size_t rem = n % 4;
    dst.resize(n);
    for (std::size_t c = 0; c < 4; ++c) {
        uint8_t prev = 0;
        const std::size_t base = c * pixels;
        for (std::size_t i = 0; i < pixels; ++i) {
            prev = static_cast<uint8_t>(prev + src[base + i]);
            dst[i * 4 + c] = prev;
        }
    }
    for (std::size_t r = 0; r < rem; ++r) {
        dst[pixels * 4 + r] = src[pixels * 4 + r];
    }
}

} // namespace

std::filesystem::path PakArchive::executablePath(const char* argv0) {
    std::error_code ec;
#ifdef _WIN32
    wchar_t buf[MAX_PATH * 4];
    DWORD len = GetModuleFileNameW(nullptr, buf, static_cast<DWORD>(sizeof(buf) / sizeof(buf[0])));
    if (len > 0) {
        return std::filesystem::path(std::wstring(buf, len));
    }
#else
    auto selfPath = std::filesystem::read_symlink("/proc/self/exe", ec);
    if (!ec && !selfPath.empty()) {
        return selfPath;
    }
#endif
    if (argv0 && argv0[0] != '\0') {
        auto canon = std::filesystem::canonical(argv0, ec);
        if (!ec) {
            return canon;
        }
        return std::filesystem::path(argv0);
    }
    return {};
}

const char* PakArchive::sourceKindLabel() const {
    switch (m_sourceKind) {
    case AssetSourceKind::LooseDir:          return "LooseDir";
    case AssetSourceKind::ExternalPak:       return "ExternalPak";
    case AssetSourceKind::EmbeddedFooterPak: return "EmbeddedFooterPak";
    default:                                 return "None";
    }
}

bool PakArchive::openAuto(const char* argv0,
                          const std::string& explicitLooseDir,
                          const std::string& explicitPakPath) {
    std::error_code ec;

    // Tier 1: explicit loose directory or ./campus_assets
    if (!explicitLooseDir.empty()) {
        if (openLooseDir(explicitLooseDir)) {
            return true;
        }
        shipaiLogWarn("Explicit --assets directory failed: %s", explicitLooseDir.c_str());
    }
    if (!explicitPakPath.empty()) {
        std::filesystem::path pakPath(explicitPakPath);
        if (std::filesystem::is_regular_file(pakPath, ec)) {
            const uint64_t size = std::filesystem::file_size(pakPath, ec);
            if (!ec && openPakFile(pakPath, 0, size, AssetSourceKind::ExternalPak)) {
                return true;
            }
        }
        shipaiLogError("Explicit --pak file failed: %s", explicitPakPath.c_str());
        return false;
    }

    const auto exePath = executablePath(argv0);
    const auto exeDir = exePath.empty() ? std::filesystem::current_path(ec) : exePath.parent_path();

    // Check embedded footer FIRST only if exe actually ends with SHIPFTR1
    // (Wait: per spec, check loose -> external pak -> footer so dev builds override footer)
    const std::filesystem::path looseCandidate = std::filesystem::path("campus_assets");
    if (std::filesystem::is_directory(looseCandidate, ec) &&
        std::filesystem::is_regular_file(looseCandidate / "scene.bin", ec)) {
        if (openLooseDir(looseCandidate)) {
            return true;
        }
    }

    // Tier 2: <exeDir>/campus.pak or ./campus.pak
    for (const auto& candidate : {exeDir / "campus.pak", std::filesystem::path("campus.pak")}) {
        if (std::filesystem::is_regular_file(candidate, ec)) {
            const uint64_t size = std::filesystem::file_size(candidate, ec);
            if (!ec && openPakFile(candidate, 0, size, AssetSourceKind::ExternalPak)) {
                return true;
            }
        }
    }

    // Tier 3: appended 16-byte SHIPFTR1 Footer at EOF of running executable
    if (!exePath.empty() && tryOpenFooterFromExe(exePath)) {
        return true;
    }

    shipaiLogError("No campus assets found (checked loose dir, campus.pak, and exe footer).");
    return false;
}

bool PakArchive::tryOpenFooterFromExe(const std::filesystem::path& exePath) {
    std::error_code ec;
    if (!std::filesystem::is_regular_file(exePath, ec)) {
        return false;
    }
    const uint64_t totalSize = std::filesystem::file_size(exePath, ec);
    if (ec || totalSize < sizeof(PakFooter) + sizeof(PakHeader)) {
        return false;
    }

    std::ifstream ifs(exePath, std::ios::binary);
    if (!ifs) {
        return false;
    }
    ifs.seekg(static_cast<std::streamoff>(totalSize - sizeof(PakFooter)));
    PakFooter footer{};
    ifs.read(reinterpret_cast<char*>(&footer), sizeof(footer));
    if (!ifs) {
        return false;
    }
    if (std::memcmp(footer.magic, kPakFooterMagic, sizeof(kPakFooterMagic)) != 0) {
        return false;
    }
    if (footer.pakSize < sizeof(PakHeader) + sizeof(PakFooter) || footer.pakSize > totalSize) {
        shipaiLogWarn("Invalid SHIPFTR1 footer pakSize=%llu (exe=%llu)",
                      static_cast<unsigned long long>(footer.pakSize),
                      static_cast<unsigned long long>(totalSize));
        return false;
    }

    const uint64_t baseOffset = totalSize - footer.pakSize;
    return openPakFile(exePath, baseOffset, footer.pakSize, AssetSourceKind::EmbeddedFooterPak);
}

bool PakArchive::openLooseDir(const std::filesystem::path& dir) {
    std::error_code ec;
    if (!std::filesystem::is_directory(dir, ec)) {
        return false;
    }
    m_sourceKind = AssetSourceKind::LooseDir;
    m_filePath = dir;
    m_sourcePath = dir.string();
    m_pakBaseOffset = 0;
    m_entries.clear();
    for (const auto& entry : std::filesystem::recursive_directory_iterator(dir, ec)) {
        if (!entry.is_regular_file(ec)) {
            continue;
        }
        auto rel = std::filesystem::relative(entry.path(), dir, ec);
        if (!ec) {
            PakEntryInfo info{};
            info.rawSize = entry.file_size(ec);
            m_entries[normalizeKey(rel.generic_string())] = info;
        }
    }
    shipaiLogInfo("Opened loose asset dir: %s (%zu files)", m_sourcePath.c_str(), m_entries.size());
    return !m_entries.empty();
}

bool PakArchive::openPakFile(const std::filesystem::path& path, uint64_t baseOffset,
                             uint64_t pakSize, AssetSourceKind kind) {
    std::ifstream ifs(path, std::ios::binary);
    if (!ifs) {
        return false;
    }
    if (pakSize < sizeof(PakHeader)) {
        return false;
    }

    ifs.seekg(static_cast<std::streamoff>(baseOffset));
    PakHeader header{};
    ifs.read(reinterpret_cast<char*>(&header), sizeof(header));
    if (!ifs) {
        return false;
    }
    if (std::memcmp(header.magic, kPakHeaderMagic, sizeof(kPakHeaderMagic)) != 0 ||
        header.version != kPakFormatVersion) {
        shipaiLogWarn("Invalid PakHeader in %s", path.string().c_str());
        return false;
    }
    if (header.tableOffset + header.tableSize > pakSize) {
        shipaiLogWarn("Corrupt Pak table bounds in %s", path.string().c_str());
        return false;
    }

    std::vector<uint8_t> table(static_cast<std::size_t>(header.tableSize));
    ifs.seekg(static_cast<std::streamoff>(baseOffset + header.tableOffset));
    ifs.read(reinterpret_cast<char*>(table.data()), static_cast<std::streamsize>(table.size()));
    if (!ifs) {
        return false;
    }

    const uint64_t entriesBytes = static_cast<uint64_t>(header.entryCount) * sizeof(PakEntryDisk);
    if (entriesBytes > header.tableSize) {
        shipaiLogWarn("Corrupt Pak entry count in %s", path.string().c_str());
        return false;
    }

    m_entries.clear();
    m_entries.reserve(header.entryCount);
    for (uint32_t i = 0; i < header.entryCount; ++i) {
        PakEntryDisk disk{};
        std::memcpy(&disk, table.data() + i * sizeof(PakEntryDisk), sizeof(PakEntryDisk));
        if (disk.nameOffset + disk.nameLen > header.tableSize ||
            disk.dataOffset + disk.compressedSize > pakSize) {
            shipaiLogWarn("Corrupt Pak entry %u in %s", i, path.string().c_str());
            return false;
        }
        std::string name(reinterpret_cast<const char*>(table.data() + disk.nameOffset),
                         disk.nameLen);
        PakEntryInfo info{};
        info.dataOffset = disk.dataOffset;
        info.compressedSize = disk.compressedSize;
        info.rawSize = disk.rawSize;
        info.flags = disk.flags;
        m_entries[normalizeKey(std::move(name))] = info;
    }

    m_sourceKind = kind;
    m_filePath = path;
    m_sourcePath = path.string();
    m_pakBaseOffset = baseOffset;
    shipaiLogInfo("Opened %s: %s (%zu entries, %.2f MB, offset=%llu)",
                  sourceKindLabel(), m_sourcePath.c_str(), m_entries.size(),
                  static_cast<double>(pakSize) / (1024.0 * 1024.0),
                  static_cast<unsigned long long>(baseOffset));
    return true;
}

bool PakArchive::exists(const std::string& entryName) const {
    return m_entries.find(normalizeKey(entryName)) != m_entries.end();
}

bool PakArchive::readEntry(const std::string& entryName, std::vector<uint8_t>& outBytes) const {
    const std::string key = normalizeKey(entryName);
    auto it = m_entries.find(key);
    if (it == m_entries.end()) {
        return false;
    }

    if (m_sourceKind == AssetSourceKind::LooseDir) {
        const auto fullPath = m_filePath / key;
        std::ifstream ifs(fullPath, std::ios::binary | std::ios::ate);
        if (!ifs) {
            return false;
        }
        const auto size = static_cast<std::size_t>(ifs.tellg());
        ifs.seekg(0);
        outBytes.resize(size);
        if (size > 0) {
            ifs.read(reinterpret_cast<char*>(outBytes.data()), static_cast<std::streamsize>(size));
        }
        return static_cast<bool>(ifs);
    }

    const PakEntryInfo& info = it->second;
    std::ifstream ifs(m_filePath, std::ios::binary);
    if (!ifs) {
        return false;
    }
    ifs.seekg(static_cast<std::streamoff>(m_pakBaseOffset + info.dataOffset));

    if ((info.flags & kPakFlagZstd) == 0) {
        outBytes.resize(static_cast<std::size_t>(info.compressedSize));
        if (!outBytes.empty()) {
            ifs.read(reinterpret_cast<char*>(outBytes.data()),
                     static_cast<std::streamsize>(outBytes.size()));
        }
        return static_cast<bool>(ifs);
    }

    std::vector<uint8_t> compressed(static_cast<std::size_t>(info.compressedSize));
    if (!compressed.empty()) {
        ifs.read(reinterpret_cast<char*>(compressed.data()),
                 static_cast<std::streamsize>(compressed.size()));
    }
    if (!ifs) {
        return false;
    }

    outBytes.resize(static_cast<std::size_t>(info.rawSize));
    const std::size_t res = ZSTD_decompress(outBytes.data(), outBytes.size(),
                                            compressed.data(), compressed.size());
    if (ZSTD_isError(res) || res != outBytes.size()) {
        shipaiLogError("ZSTD_decompress failed for %s: %s", key.c_str(), ZSTD_getErrorName(res));
        outBytes.clear();
        return false;
    }

    if ((info.flags & kPakFlagShuffle4) != 0) {
        std::vector<uint8_t> decoded;
        shuffle4Decode(outBytes, decoded);
        outBytes.swap(decoded);
    } else if ((info.flags & kPakFlagDelta4Planar) != 0) {
        std::vector<uint8_t> decoded;
        delta4PlanarDecode(outBytes, decoded);
        outBytes.swap(decoded);
    }
    return true;
}

bool PakArchive::readText(const std::string& entryName, std::string& outText) const {
    std::vector<uint8_t> bytes;
    if (!readEntry(entryName, bytes)) {
        return false;
    }
    outText.assign(reinterpret_cast<const char*>(bytes.data()), bytes.size());
    return true;
}

} // namespace shipai
