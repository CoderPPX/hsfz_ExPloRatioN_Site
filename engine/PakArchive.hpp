#pragma once

#include <cstdint>
#include <filesystem>
#include <string>
#include <unordered_map>
#include <vector>

namespace shipai {

enum class AssetSourceKind {
    None,
    LooseDir,
    ExternalPak,
    EmbeddedFooterPak,
};

struct PakEntryInfo {
    uint64_t dataOffset = 0;
    uint64_t compressedSize = 0;
    uint64_t rawSize = 0;
    uint32_t flags = 0;
};

class PakArchive {
public:
    PakArchive() = default;

    // 3-tier discovery:
    //   1. explicit loose dir (or ./campus_assets/)
    //   2. explicit pak path (or <exeDir>/campus.pak or ./campus.pak)
    //   3. appended 16-byte SHIPFTR1 Footer at EOF of running executable
    bool openAuto(const char* argv0,
                  const std::string& explicitLooseDir,
                  const std::string& explicitPakPath);

    bool openLooseDir(const std::filesystem::path& dir);
    bool openPakFile(const std::filesystem::path& path, uint64_t baseOffset, uint64_t pakSize,
                     AssetSourceKind kind);

    bool exists(const std::string& entryName) const;
    bool readEntry(const std::string& entryName, std::vector<uint8_t>& outBytes) const;
    bool readText(const std::string& entryName, std::string& outText) const;

    AssetSourceKind sourceKind() const { return m_sourceKind; }
    const std::string& sourcePath() const { return m_sourcePath; }
    std::size_t entryCount() const { return m_entries.size(); }
    const char* sourceKindLabel() const;

    static std::filesystem::path executablePath(const char* argv0);

private:
    bool tryOpenFooterFromExe(const std::filesystem::path& exePath);

    AssetSourceKind m_sourceKind = AssetSourceKind::None;
    std::string m_sourcePath;
    std::filesystem::path m_filePath;
    uint64_t m_pakBaseOffset = 0;
    std::unordered_map<std::string, PakEntryInfo> m_entries;
};

} // namespace shipai
