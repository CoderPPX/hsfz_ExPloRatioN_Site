#include "StudentSystem.hpp"

#include "Log.hpp"

#include <glm/gtc/matrix_transform.hpp>
#include <nlohmann/json.hpp>

#include <algorithm>
#include <cmath>
#include <cstring>

namespace shipai {

namespace {

class BinaryReader {
public:
    explicit BinaryReader(const std::vector<uint8_t>& buf) : m_buf(buf) {}

    bool readRaw(void* dst, std::size_t n) {
        if (m_pos + n > m_buf.size()) return false;
        std::memcpy(dst, m_buf.data() + m_pos, n);
        m_pos += n;
        return true;
    }
    bool readI32(int32_t& v) { return readRaw(&v, 4); }
    bool readF32(float& v) { return readRaw(&v, 4); }
    bool readU8(uint8_t& v) { return readRaw(&v, 1); }

    std::size_t pos() const { return m_pos; }
    std::size_t size() const { return m_buf.size(); }

private:
    const std::vector<uint8_t>& m_buf;
    std::size_t m_pos = 0;
};

float wrapAngle(float ang) {
    return std::atan2(std::sin(ang), std::cos(ang));
}

float repeat01(float v) {
    v -= std::floor(v);
    return v < 0.0f ? v + 1.0f : v;
}

} // namespace

uint32_t StudentSystem::nextRand() {
    m_rngState = m_rngState * 1664525u + 1013904223u;
    return m_rngState;
}

bool StudentSystem::load(const std::vector<uint8_t>& studentsBytes,
                         const std::string& schoolDayJson,
                         std::vector<StudentModelData>& outModels) {
    outModels.clear();
    m_clips.clear();
    m_nodes.clear();
    m_actors.clear();

    BinaryReader reader(studentsBytes);
    int32_t modelCount = 0;
    if (!reader.readI32(modelCount) || modelCount <= 0 || modelCount > 64) {
        shipaiLogError("Invalid Students.bytes model count: %d", modelCount);
        return false;
    }
    outModels.resize(static_cast<std::size_t>(modelCount));

    for (int32_t mi = 0; mi < modelCount; ++mi) {
        int32_t vertCount = 0, idxCount = 0;
        if (!reader.readI32(vertCount) || !reader.readI32(idxCount) || vertCount < 0 || idxCount < 0) {
            shipaiLogError("Corrupt Students.bytes mesh header %d", mi);
            return false;
        }
        auto& md = outModels[mi];
        md.vertices.resize(static_cast<std::size_t>(vertCount));
        md.indices.resize(static_cast<std::size_t>(idxCount));

        std::vector<float> pos(static_cast<std::size_t>(vertCount) * 3);
        std::vector<float> norm(static_cast<std::size_t>(vertCount) * 3);
        std::vector<uint8_t> col(static_cast<std::size_t>(vertCount) * 3);
        std::vector<uint8_t> joint(static_cast<std::size_t>(vertCount));
        std::vector<uint8_t> surface(static_cast<std::size_t>(vertCount));
        std::vector<uint8_t> blend(static_cast<std::size_t>(vertCount) * 2);
        std::vector<uint8_t> flow(static_cast<std::size_t>(vertCount) * 3);

        if (!reader.readRaw(pos.data(), pos.size() * 4) ||
            !reader.readRaw(norm.data(), norm.size() * 4) ||
            !reader.readRaw(col.data(), col.size()) ||
            !reader.readRaw(joint.data(), joint.size()) ||
            !reader.readRaw(surface.data(), surface.size()) ||
            !reader.readRaw(blend.data(), blend.size()) ||
            !reader.readRaw(flow.data(), flow.size()) ||
            !reader.readRaw(md.indices.data(), md.indices.size() * 4)) {
            shipaiLogError("Truncated Students.bytes mesh payload %d", mi);
            return false;
        }

        for (int32_t i = 0; i < vertCount; ++i) {
            auto& v = md.vertices[i];
            v.px = pos[i * 3 + 0];
            v.py = pos[i * 3 + 1];
            v.pz = pos[i * 3 + 2];
            v.nx = norm[i * 3 + 0];
            v.ny = norm[i * 3 + 1];
            v.nz = norm[i * 3 + 2];
            v.colorRgba = static_cast<uint32_t>(col[i * 3 + 0]) |
                          (static_cast<uint32_t>(col[i * 3 + 1]) << 8) |
                          (static_cast<uint32_t>(col[i * 3 + 2]) << 16) |
                          (255u << 24);
            v.joint = joint[i];
            v.surface = surface[i];
            v.otherJoint = blend[i * 2 + 0];
            v.weight = blend[i * 2 + 1];
            v.fx = (static_cast<float>(flow[i * 3 + 0]) - 128.0f) / 127.0f;
            v.fy = (static_cast<float>(flow[i * 3 + 1]) - 128.0f) / 127.0f;
            v.fz = (static_cast<float>(flow[i * 3 + 2]) - 128.0f) / 127.0f;
        }
    }

    int32_t clipCount = 0;
    if (!reader.readI32(clipCount) || clipCount < 0 || clipCount > 128) {
        shipaiLogError("Invalid Students.bytes clip count: %d", clipCount);
        return false;
    }
    for (int32_t ci = 0; ci < clipCount; ++ci) {
        uint8_t nameLen = 0;
        if (!reader.readU8(nameLen)) return false;
        std::string name(nameLen, '\0');
        if (nameLen > 0 && !reader.readRaw(name.data(), nameLen)) return false;
        Clip clip{};
        if (!reader.readF32(clip.duration) || !reader.readI32(clip.count) || clip.count <= 0) {
            shipaiLogError("Invalid clip '%s' in Students.bytes", name.c_str());
            return false;
        }
        const std::size_t vecCount = static_cast<std::size_t>(clip.count) * kStudentBoneRows;
        clip.keys.resize(vecCount);
        if (!reader.readRaw(clip.keys.data(), vecCount * sizeof(glm::vec4))) {
            shipaiLogError("Truncated clip keys '%s'", name.c_str());
            return false;
        }
        m_clips.emplace(std::move(name), std::move(clip));
    }

    auto idleIt = m_clips.find("idle");
    m_idleClip = (idleIt != m_clips.end()) ? &idleIt->second : nullptr;

    // Parse SchoolDay.json
    try {
        const auto doc = nlohmann::json::parse(schoolDayJson);
        if (doc.contains("nodes")) {
            for (const auto& jn : doc["nodes"]) {
                Waypoint wp{};
                wp.pos = glm::vec3(jn.value("x", 0.0f), jn.value("y", 0.0f), jn.value("z", 0.0f));
                if (jn.contains("links")) {
                    for (const auto& lk : jn["links"]) wp.links.push_back(lk.get<int>());
                }
                if (jn.contains("offset")) {
                    for (const auto& of : jn["offset"]) wp.offset.push_back(of.get<float>());
                }
                m_nodes.push_back(std::move(wp));
            }
        }
        if (doc.contains("actors")) {
            for (const auto& ja : doc["actors"]) {
                Actor a{};
                a.x = ja.value("x", 0.0f);
                a.y = ja.value("y", 0.0f);
                a.z = ja.value("z", 0.0f);
                a.a = ja.value("a", 0.0f);
                a.face = a.a;
                a.scale = ja.value("scale", 1.0f);
                a.speed = ja.value("speed", 1.2f);
                a.phase = ja.value("phase", 0.0f);
                a.restPhase = a.blinkPhase = a.phase;
                a.rate = ja.value("rate", 1.0f);
                a.act = ja.value("act", "idle");
                a.look = std::clamp(ja.value("look", 0), 0, 11);
                a.from = ja.value("from", -1);
                a.to = ja.value("to", -1);
                a.home = ja.value("home", -1);
                a.seated = (a.act == "read" || a.act == "write" || a.act == "chat" ||
                            a.act == "watch" || a.act == "dine" || a.act == "eat");
                a.run = (a.act == "run");
                a.stage = (a.act == "lead" || a.act == "sing");
                a.ball = (a.act == "shoot" || a.act == "guard" || a.act == "pass");
                const bool hall = a.stage || a.act == "watch";
                const float range = a.run ? 95.0f : (a.to >= 0 ? 78.0f : ((hall || a.ball) ? 62.0f : (a.act == "sleep" ? 22.0f : 32.0f)));
                a.range2 = range * range;

                if (a.act == "walk" && a.from >= 0 && a.from < static_cast<int>(m_nodes.size())) {
                    const auto& fn = m_nodes[a.from];
                    for (std::size_t li = 0; li < fn.links.size() && li < fn.offset.size(); ++li) {
                        if (fn.links[li] == a.to) {
                            a.width = fn.offset[li];
                            break;
                        }
                    }
                }
                auto cit = m_clips.find(a.act);
                a.clip = (cit != m_clips.end()) ? &cit->second : m_idleClip;
                m_actors.push_back(std::move(a));
            }
        }
    } catch (const std::exception& e) {
        shipaiLogError("Failed to parse SchoolDay.json: %s", e.what());
        return false;
    }

    shipaiLogInfo("Loaded Students: %zu actors, %zu models, %zu clips, %zu waypoints",
                  m_actors.size(), outModels.size(), m_clips.size(), m_nodes.size());
    return !outModels.empty() && !m_actors.empty();
}

void StudentSystem::update(float dt, const glm::vec3& cameraPos, const Frustum& frustum,
                           StudentFrameData& outFrame, bool showStageActors) {
    outFrame.instances.clear();
    outFrame.bones.clear();
    outFrame.contactShadows.clear();
    outFrame.batches.clear();
    outFrame.totalPopulation = static_cast<uint32_t>(m_actors.size());
    outFrame.activeCount = 0;

    if (m_actors.empty()) return;

    struct Candidate {
        uint32_t index;
        float distSq;
        uint32_t modelId;
    };
    std::vector<Candidate> candidates;
    candidates.reserve(256);

    const float safeDt = std::clamp(dt, 0.0f, 0.05f);

    for (std::size_t idx = 0; idx < m_actors.size(); ++idx) {
        auto& a = m_actors[idx];
        if (!a.clip || a.clip->count <= 0) continue;

        if (a.greeting > 0.0f) {
            a.greeting = std::max(0.0f, a.greeting - safeDt);
        }
        a.speedFactor += ((a.wait > 0.0f || a.greeting > 0.0f ? 0.0f : a.pace) - a.speedFactor) * std::min(1.0f, 10.0f * safeDt);

        if (a.to < 0 || a.to >= static_cast<int>(m_nodes.size()) || a.from < 0 ||
            a.from >= static_cast<int>(m_nodes.size())) {
            const float dur = std::max(0.1f, a.clip->duration);
            a.phase = repeat01(a.phase + safeDt * a.rate / dur);
        } else {
            a.restPhase = repeat01(a.restPhase + safeDt / 4.2f);
            a.blinkPhase = repeat01(a.blinkPhase + safeDt / (3.04f + 0.185f * static_cast<float>(a.look)));
            const float lastX = a.x;
            const float lastZ = a.z;
            a.wait = std::max(0.0f, a.wait - safeDt);
            const auto& dst = m_nodes[a.to];
            const float dx = dst.pos.x - a.x;
            const float dy = dst.pos.y - a.y;
            const float dz = dst.pos.z - a.z;
            const float d = std::sqrt(dx * dx + dy * dy + dz * dz);

            if (a.wait <= 0.0f) {
                const float step = a.speed * safeDt * a.speedFactor;
                if (d <= step && !dst.links.empty()) {
                    a.x = dst.pos.x; a.y = dst.pos.y; a.z = dst.pos.z;
                    const int prev = a.from;
                    int next = dst.links[0];
                    if (a.home >= 0) {
                        next = prev;
                    } else if (dst.links.size() > 1) {
                        for (int tries = 0; tries < 6; ++tries) {
                            next = dst.links[nextRand() % dst.links.size()];
                            if (next != prev) break;
                        }
                    }
                    if (!a.run && (next == prev || (nextRand() % 100) < 9)) {
                        a.wait = 0.38f + 1.94f * (static_cast<float>(nextRand() & 0xFFFFu) / 65535.0f);
                    }
                    a.from = a.to;
                    a.to = next;
                    a.pace = 1.0f;
                    if (!a.run) {
                        for (std::size_t li = 0; li < dst.links.size() && li < dst.offset.size(); ++li) {
                            if (dst.links[li] == next) {
                                a.width = dst.offset[li];
                                break;
                            }
                        }
                    }
                    if (next >= 0 && next < static_cast<int>(m_nodes.size())) {
                        const auto& np = m_nodes[next].pos;
                        a.face = std::atan2(np.x - a.x, np.z - a.z);
                    }
                } else if (d > 1e-4f) {
                    const float f = step / d;
                    a.x += dx * f; a.y += dy * f; a.z += dz * f;
                }
            }
            const float ds = std::hypot(a.x - lastX, a.z - lastZ);
            a.phase = repeat01(a.phase + ds / (std::max(0.5f, a.scale) * (a.run ? 2.43f : 1.3674f) *
                                               std::max(0.1f, std::sqrt(std::max(0.01f, a.speedFactor)))));
            const float r = wrapAngle(a.face - a.a);
            if (std::fabs(r) > 0.001f) {
                a.a += r * std::min(1.0f, safeDt * (a.run ? 16.0f : 8.0f));
            }
            const auto& npFrom = m_nodes[a.from].pos;
            const auto& npTo = m_nodes[a.to].pos;
            const float dFrom = std::hypot(a.x - npFrom.x, a.z - npFrom.z);
            const float dTo = std::hypot(a.x - npTo.x, a.z - npTo.z);
            a.side = a.width * std::min(1.0f, 1.4f * std::min(dFrom, dTo));
        }

        // Compute rendered world position & cull
        if (a.stage && !showStageActors) continue;
        const float px = a.x - a.side * std::cos(a.face);
        const float py = a.y;
        const float pz = a.z + a.side * std::sin(a.face);
        const glm::vec3 diff(px - cameraPos.x, py + 0.9f - cameraPos.y, pz - cameraPos.z);
        const float distSq = glm::dot(diff, diff);
        if (distSq > a.range2) continue;

        const glm::vec3 bMin(px - 0.6f, py - 0.1f, pz - 0.6f);
        const glm::vec3 bMax(px + 0.6f, py + 1.95f * a.scale, pz + 0.6f);
        if (!frustum.intersectsAabb(bMin, bMax)) continue;

        const uint32_t modelId = static_cast<uint32_t>(a.look + (distSq < 26.0f * 26.0f ? 0 : 12));
        candidates.push_back({static_cast<uint32_t>(idx), distSq, modelId});
    }

    if (candidates.empty()) return;

    std::sort(candidates.begin(), candidates.end(),
              [](const Candidate& x, const Candidate& y) { return x.distSq < y.distSq; });
    if (candidates.size() > kMaxActiveStudents) {
        candidates.resize(kMaxActiveStudents);
    }
    // Group by modelId so we issue at most 24 instanced draw calls
    std::sort(candidates.begin(), candidates.end(),
              [](const Candidate& x, const Candidate& y) { return x.modelId < y.modelId; });

    const uint32_t activeCount = static_cast<uint32_t>(candidates.size());
    outFrame.instances.reserve(activeCount);
    outFrame.bones.resize(static_cast<std::size_t>(activeCount) * kStudentBoneRows);
    outFrame.contactShadows.reserve(activeCount);
    outFrame.activeCount = activeCount;

    constexpr float kTwoPi = 6.283185307f;
    uint32_t slot = 0;
    while (slot < activeCount) {
        const uint32_t modelId = candidates[slot].modelId;
        const uint32_t batchStart = slot;
        while (slot < activeCount && candidates[slot].modelId == modelId) {
            const auto& a = m_actors[candidates[slot].index];
            const glm::vec3 pos(a.x - a.side * std::cos(a.face), a.y, a.z + a.side * std::sin(a.face));
            glm::mat4 mat = glm::translate(glm::mat4(1.0f), pos);
            mat = glm::rotate(mat, a.a, glm::vec3(0.0f, 1.0f, 0.0f));
            mat = glm::scale(mat, glm::vec3(a.scale));

            const Clip& c = *a.clip;
            const float t = a.phase * static_cast<float>(c.count);
            const int k0 = static_cast<int>(std::floor(t)) % c.count;
            const int k1 = (k0 + 1) % c.count;
            const float frac = t - std::floor(t);
            const std::size_t i0 = static_cast<std::size_t>(k0) * kStudentBoneRows;
            const std::size_t i1 = static_cast<std::size_t>(k1) * kStudentBoneRows;
            const std::size_t dstOff = static_cast<std::size_t>(slot) * kStudentBoneRows;

            for (uint32_t r = 0; r < kStudentBoneRows; ++r) {
                outFrame.bones[dstOff + r] = glm::mix(c.keys[i0 + r], c.keys[i1 + r], frac);
            }
            if (a.speedFactor < 0.999f && m_idleClip && m_idleClip->count > 0) {
                const int rk = static_cast<int>(std::floor(a.restPhase * static_cast<float>(m_idleClip->count))) %
                               m_idleClip->count;
                const std::size_t ri = static_cast<std::size_t>(rk) * kStudentBoneRows;
                const float fac = std::sqrt(std::max(0.0f, a.speedFactor));
                for (uint32_t r = 0; r < kStudentBoneRows; ++r) {
                    outFrame.bones[dstOff + r] = glm::mix(m_idleClip->keys[ri + r], outFrame.bones[dstOff + r], fac);
                }
            }
            if (a.to >= 0) {
                const float blink = 1.0f - 0.96f * std::pow(std::max(0.0f, std::cos(kTwoPi * a.blinkPhase)), 142.0f);
                for (uint32_t r = 57; r < 60; ++r) {
                    outFrame.bones[dstOff + r].y *= blink;
                }
            }

            const float tick = a.phase * kTwoPi;
            const float amp = a.to >= 0 ? (a.run ? 0.041f : 0.024f) * a.speedFactor : 0.004f;
            const float mouth = (a.stage || a.act == "chat")
                ? 0.0036f * std::pow(std::fabs(std::sin(5.0f * tick + 0.61f * std::sin(3.0f * tick))), 2.0f)
                : 0.0f;

            StudentInstanceGpu inst{};
            inst.modelMat = mat;
            inst.gesture = glm::vec4(
                amp * std::sin(tick - 0.34f),
                amp * 0.71f * std::sin(2.0f * tick - 1.1f),
                mouth,
                static_cast<float>(dstOff));
            outFrame.instances.push_back(inst);

            if (a.to >= 0 || a.ball || a.stage || a.act == "idle") {
                outFrame.contactShadows.emplace_back(pos.x, pos.y, pos.z, 0.38f * a.scale);
            }
            slot++;
        }
        outFrame.batches.push_back({modelId, batchStart, slot - batchStart});
    }
}

bool StudentSystem::isSeatTaken(const glm::vec3& seatPos) const {
    for (const auto& a : m_actors) {
        if (!a.seated) continue;
        if (std::fabs(seatPos.y - a.y) > 0.25f) continue;
        const float dx = seatPos.x - a.x;
        const float dz = seatPos.z - a.z;
        if (dx * dx + dz * dz < 0.09f) return true;
    }
    return false;
}

bool StudentSystem::findNearestTalkable(const glm::vec3& playerPos, float maxDist,
                                        int& outId, glm::vec3& outPos, std::string& outAct) const {
    float bestSq = maxDist * maxDist;
    int bestIdx = -1;
    for (std::size_t i = 0; i < m_actors.size(); ++i) {
        const auto& a = m_actors[i];
        if (!a.seated && a.act != "walk") continue;
        if (std::fabs(a.y - playerPos.y) > 1.4f) continue;
        const float px = a.x - a.side * std::cos(a.face);
        const float pz = a.z + a.side * std::sin(a.face);
        const float dx = px - playerPos.x;
        const float dz = pz - playerPos.z;
        const float d2 = dx * dx + dz * dz;
        if (d2 < bestSq) {
            bestSq = d2;
            bestIdx = static_cast<int>(i);
            outPos = glm::vec3(px, a.y, pz);
            outAct = a.act;
        }
    }
    outId = bestIdx;
    return bestIdx >= 0;
}

void StudentSystem::greetActor(int id, const glm::vec3& playerPos) {
    if (id < 0 || static_cast<std::size_t>(id) >= m_actors.size()) return;
    auto& a = m_actors[id];
    a.greeting = 3.2f;
    if (!a.seated) {
        a.a = std::atan2(playerPos.x - a.x, playerPos.z - a.z);
    }
}

bool StudentSystem::isWalkerNear(const glm::vec3& pos, float radius) const {
    const float r2 = radius * radius;
    for (const auto& a : m_actors) {
        if (a.act != "walk") continue;
        if (std::fabs(pos.y - a.y) > 1.9f) continue;
        if (std::fabs(pos.x - a.x) > radius + 0.35f || std::fabs(pos.z - a.z) > radius + 0.35f) continue;
        const float px = a.x - a.side * std::cos(a.face);
        const float pz = a.z + a.side * std::sin(a.face);
        const float dx = pos.x - px;
        const float dz = pos.z - pz;
        if (dx * dx + dz * dz < r2) return true;
    }
    return false;
}

} // namespace shipai
