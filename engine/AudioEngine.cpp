#include "AudioEngine.hpp"

#include "Log.hpp"

#define MINIAUDIO_IMPLEMENTATION
#include <miniaudio.h>

#include <algorithm>
#include <cmath>
#include <cstring>

namespace shipai {

namespace {

void audioDataCallback(ma_device* pDevice, void* pOutput, const void* /*pInput*/, ma_uint32 frameCount) {
    auto* self = static_cast<AudioEngine*>(pDevice->pUserData);
    auto* out = static_cast<float*>(pOutput);
    if (self) {
        self->mixSamples(out, static_cast<unsigned int>(frameCount));
    } else {
        std::memset(out, 0, frameCount * 2 * sizeof(float));
    }
}

} // namespace

AudioEngine::~AudioEngine() {
    shutdown();
}

bool AudioEngine::init() {
    m_remStep = m_remDoor = m_remDing = m_remClick = m_remBeep = m_remWater = 0;
    m_lpRain = m_lpWind = m_dingPhase = m_beepPhase = 0.0f;
    auto* dev = new ma_device();
    ma_device_config config = ma_device_config_init(ma_device_type_playback);
    config.playback.format = ma_format_f32;
    config.playback.channels = 2;
    config.sampleRate = 48000;
    config.dataCallback = audioDataCallback;
    config.pUserData = this;

    if (ma_device_init(nullptr, &config, dev) != MA_SUCCESS) {
        shipaiLogWarn("AudioEngine: no playback device available, running silent");
        delete dev;
        m_available = false;
        return false;
    }
    if (ma_device_start(dev) != MA_SUCCESS) {
        shipaiLogWarn("AudioEngine: failed to start device, running silent");
        ma_device_uninit(dev);
        delete dev;
        m_available = false;
        return false;
    }

    m_device = dev;
    m_available = true;
    shipaiLogInfo("AudioEngine initialized via miniaudio (48 kHz stereo)");
    return true;
}

void AudioEngine::shutdown() {
    if (m_device) {
        auto* dev = static_cast<ma_device*>(m_device);
        ma_device_uninit(dev);
        delete dev;
        m_device = nullptr;
    }
    m_remStep = m_remDoor = m_remDing = m_remClick = m_remBeep = m_remWater = 0;
    m_available = false;
}

void AudioEngine::setRainLevel(float level) {
    m_rainLevel.store(level < 0.0f ? 0.0f : (level > 1.0f ? 1.0f : level));
}

void AudioEngine::setMuted(bool muted) { m_muted.store(muted); }
void AudioEngine::playFootstep() { m_sfxStep.store(2400); }
void AudioEngine::playDoor() { m_sfxDoor.store(7200); }
void AudioEngine::playLiftDing() { m_sfxDing.store(24000); }
void AudioEngine::playUiClick() { m_sfxClick.store(1200); }
void AudioEngine::playCardBeep() { m_sfxBeep.store(6400); }
void AudioEngine::playWaterPour() { m_sfxWater.store(36000); }

void AudioEngine::mixSamples(float* out, unsigned int frameCount) {
    if (m_muted.load(std::memory_order_relaxed)) {
        std::memset(out, 0, frameCount * 2 * sizeof(float));
        return;
    }

    const float rain = m_rainLevel.load(std::memory_order_relaxed);
    int sStep = m_sfxStep.exchange(0);
    int sDoor = m_sfxDoor.exchange(0);
    int sDing = m_sfxDing.exchange(0);
    int sClick = m_sfxClick.exchange(0);
    int sBeep = m_sfxBeep.exchange(0);
    int sWater = m_sfxWater.exchange(0);

    if (sStep > 0) m_remStep = sStep;
    if (sDoor > 0) m_remDoor = sDoor;
    if (sDing > 0) { m_remDing = sDing; m_dingPhase = 0.0f; }
    if (sClick > 0) m_remClick = sClick;
    if (sBeep > 0) { m_remBeep = sBeep; m_beepPhase = 0.0f; }
    if (sWater > 0) m_remWater = sWater;

    for (unsigned int i = 0; i < frameCount; ++i) {
        m_rng = m_rng * 1664525u + 1013904223u;
        const float noise = (static_cast<float>(m_rng >> 8) / 8388608.0f) - 1.0f;

        // Gentle breeze & filtered rain ambience
        m_lpWind += (noise - m_lpWind) * 0.015f;
        m_lpRain += (noise - m_lpRain) * 0.24f;
        float sample = m_lpWind * 0.018f + (noise - m_lpRain) * rain * 0.055f + m_lpRain * rain * 0.032f;

        if (m_remStep > 0) {
            const float env = static_cast<float>(m_remStep) / 2400.0f;
            sample += m_lpRain * env * 0.14f;
            m_remStep--;
        }
        if (m_remDoor > 0) {
            const float env = static_cast<float>(m_remDoor) / 7200.0f;
            sample += std::sin(env * 30.0f) * env * 0.05f + m_lpWind * env * 0.12f;
            m_remDoor--;
        }
        if (m_remDing > 0) {
            const float env = static_cast<float>(m_remDing) / 24000.0f;
            m_dingPhase += 2.0f * 3.14159265f * 880.0f / 48000.0f;
            sample += (std::sin(m_dingPhase) * 0.7f + std::sin(m_dingPhase * 2.0f) * 0.2f) * env * env * 0.12f;
            m_remDing--;
        }
        if (m_remClick > 0) {
            const float env = static_cast<float>(m_remClick) / 1200.0f;
            sample += noise * env * env * 0.07f;
            m_remClick--;
        }
        if (m_remBeep > 0) {
            const float env = static_cast<float>(m_remBeep) / 6400.0f;
            m_beepPhase += 2.0f * 3.14159265f * 1320.0f / 48000.0f;
            sample += std::sin(m_beepPhase) * env * 0.10f;
            m_remBeep--;
        }
        if (m_remWater > 0) {
            const float env = std::min(1.0f, static_cast<float>(m_remWater) / 6000.0f);
            sample += (m_lpRain * 0.7f + noise * 0.3f) * env * 0.09f;
            m_remWater--;
        }

        if (sample > 0.8f) sample = 0.8f;
        if (sample < -0.8f) sample = -0.8f;
        out[i * 2 + 0] = sample;
        out[i * 2 + 1] = sample;
    }
}

} // namespace shipai
