#pragma once

#include <atomic>
#include <cstdint>

namespace shipai {

class AudioEngine {
public:
    AudioEngine() = default;
    ~AudioEngine();
    AudioEngine(const AudioEngine&) = delete;
    AudioEngine& operator=(const AudioEngine&) = delete;

    bool init();
    void shutdown();

    void setRainLevel(float level);
    void setMuted(bool muted);
    bool isMuted() const { return m_muted.load(); }
    bool isAvailable() const { return m_available; }

    void playFootstep();
    void playDoor();
    void playLiftDing();
    void playUiClick();
    void playCardBeep();
    void playWaterPour();

    // Called from audio thread
    void mixSamples(float* outInterleaved, unsigned int frameCount);

private:
    bool m_available = false;
    void* m_device = nullptr;

    std::atomic<bool> m_muted{false};
    std::atomic<float> m_rainLevel{0.0f};
    std::atomic<int> m_sfxStep{0};
    std::atomic<int> m_sfxDoor{0};
    std::atomic<int> m_sfxDing{0};
    std::atomic<int> m_sfxClick{0};
    std::atomic<int> m_sfxBeep{0};
    std::atomic<int> m_sfxWater{0};

    uint32_t m_rng = 0x13579BDFu;
    float m_lpRain = 0.0f;
    float m_lpWind = 0.0f;
    float m_dingPhase = 0.0f;
    float m_beepPhase = 0.0f;

    int m_remStep = 0;
    int m_remDoor = 0;
    int m_remDing = 0;
    int m_remClick = 0;
    int m_remBeep = 0;
    int m_remWater = 0;
};

} // namespace shipai
