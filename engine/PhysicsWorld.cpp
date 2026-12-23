#include "PhysicsWorld.hpp"

#include "Log.hpp"

#include <algorithm>
#include <cmath>
#include <optional>

namespace shipai {

namespace {

constexpr float kPi = 3.14159265358979323846f;
constexpr float kGround = 0.069f;
constexpr float kStorey = 4.05f;
constexpr float kRise = 0.14f;
constexpr float kSouthStep = 30.52f;
constexpr float kRadius = 0.277f;
constexpr float kCellSize = 8.0f;
constexpr float kWestPlaza = 2.229f;
constexpr float kLibraryFloor = 2.469f;
constexpr float kWestStorey = 3.8f;

float stairCos() { static const float v = std::cos(34.0f * kPi / 180.0f); return v; }
float stairSin() { static const float v = std::sin(34.0f * kPi / 180.0f); return v; }
float gymCos()   { static const float v = std::cos(0.34f); return v; }
float gymSin()   { static const float v = std::sin(0.34f); return v; }

int roundLevel(float n) { return static_cast<int>(std::floor(n + 0.500001f)); }
int nearest(float n, int last, int first = 0) {
    return std::max(first, std::min(last, roundLevel(n)));
}
float levelHeight(int j, bool north = false) {
    return j == 0 ? kGround : static_cast<float>(j) * kStorey + (north ? kRise : 0.0f);
}
float clamp01(float v) { return std::max(0.0f, std::min(1.0f, v)); }
float nonzero(float v) { return v == 0.0f ? 0.000001f : v; }

bool inWell(float x, float z) {
    const float t = z - 3.0f;
    const float v = 38.0f - std::fabs(x);
    for (int i = 0; i < 5; ++i) {
        const float u = (i == 4) ? (10.04f + 10.49f - t) : (t + 20.24f - 11.57f * static_cast<float>(i));
        const float h = (i == 4) ? (7.78f - v) : v;
        if (u < 2.85f || u > 8.48f || h > 2.26f) continue;
        if (h > -0.311f - (u - 2.85f) * 1.799f / 3.10f &&
            h > -2.11f + (u - 5.95f) * 4.37f / 2.53f) {
            return true;
        }
    }
    return false;
}

std::optional<float> wingStairs(float x, float z, float prev) {
    constexpr float kRun = 3.85f, kWidth = 5.2f, kHalf = kWidth * 0.5f;
    const bool north = z <= 0.0f;
    const float start = north ? 37.1f : 37.8f;
    const float end = north ? 43.0f : 43.5f;
    const float u = north ? (-22.03f - z) : (z - 31.43f);
    const float v = std::fabs(x) - start;
    const float landing = (kGround + levelHeight(1, north)) * 0.5f;
    if (north && prev < landing + 0.29f) {
        const float dv = v - kRun, du = u - 1.37f;
        const float along = stairCos() * dv + stairSin() * du;
        const float across = stairCos() * du - stairSin() * dv;
        if (std::fabs(across) < 1.165f && along >= -4.4f && along <= 0.0f) {
            return landing + (landing - kGround) * along / 4.4f;
        }
        if (u < kHalf && u >= 0.0f && std::fabs(x) <= end && dv >= -0.76f && along >= 0.0f) {
            return landing;
        }
        if (u < kHalf || v < 0.0f) return std::nullopt;
    }
    if (std::fabs(x) < 36.6f || std::fabs(x) > end || u < 0.0f || u > kWidth) return std::nullopt;
    if (v <= 0.0f) return levelHeight(nearest(prev / kStorey, 5), north);
    float progress = v >= kRun ? 0.5f : v / (2.0f * kRun);
    if (u >= kHalf) progress = 1.0f - progress;
    const int j = nearest(prev / kStorey - progress, 4);
    const float fl = levelHeight(j, north);
    return fl + (levelHeight(j + 1, north) - fl) * progress;
}

std::optional<float> scienceHeight(float x, float z, float prev) {
    const float a = std::fabs(x), v = z + 51.0f;
    if (prev > 3.75f && prev < 4.55f) {
        if (a >= 25.28f && a <= 49.35f && z >= -41.01f && z <= -38.9f) return kStorey;
        if (a >= 25.28f && a <= 27.62f && z >= -42.4f && z < -41.0f) return kStorey;
        if (a >= 33.23f && a <= 35.77f && z >= -38.9f && z <= -34.0f) {
            return kStorey + kRise * (z + 38.9f) / 4.9f;
        }
    }
    const float depth = 39.0f - a, side = std::fabs(v);
    if (std::fabs(depth) <= 10.5f && side <= 10.0f) {
        if (depth < -8.48f) return 2.409f + 2.7f * clamp01((side - 4.05f) / 4.28f);
        if (prev > 3.75f && depth < -3.0f) {
            return 5.109f + (side >= 8.26f ? 0.0f
                : 0.18f * static_cast<float>(std::max(0, std::min(3, static_cast<int>(std::floor((-4.65f - depth) / 0.885f + 0.000005f))))));
        }
        if (side <= 7.15f && depth >= 6.5f) {
            return 0.589f + (depth >= 6.94f && side <= 6.71f ? 0.16f : 0.0f);
        }
        return 0.429f + 0.18f * static_cast<float>(std::max(0, std::min(11, static_cast<int>(std::floor((4.0f - depth) / 1.025f + 0.000005f)))));
    }
    if (side > 10.0f && side <= 11.6f && std::fabs(depth - 5.5f) <= 1.8f) {
        return kGround + 0.36f * clamp01((11.6f - side) / 1.2f);
    }
    if (prev < 1.0f && v > 5.48f && v < 8.96f && a < 5.82f && (v >= 6.03f || a <= 1.31f)) {
        return kGround + 0.303f * std::min(1.0f, std::min((v - 5.48f) / 0.92f, (8.96f - v) / 1.02f));
    }
    if (prev > 3.6f && v > 6.0f && v < 8.955f && a < 28.1f) {
        return levelHeight(nearest(prev / kStorey, 4, 1));
    }
    if (v < -7.64f || v > 6.09f || a > 28.12f) return std::nullopt;
    float progress = 0.0f;
    if (a >= 1.65f && a <= 9.4f && v <= -4.2f) {
        progress = 0.5f * std::min(1.0f, (a - 1.65f) / (6.36f - 1.65f));
    } else if (a >= 6.36f && a <= 9.4f && v <= 0.82f) {
        progress = 0.5f + 0.5f * (v + 4.2f) / (0.82f + 4.2f);
    } else {
        return levelHeight(nearest(prev / kStorey, 4));
    }
    const int j = nearest(prev / kStorey - progress, 3);
    return levelHeight(j) + (levelHeight(j + 1) - levelHeight(j)) * progress;
}

std::optional<float> sportsHeight(float x, float z, float prev) {
    x += 84.0f;
    z += 42.0f;
    if (std::fabs(x) > 32.0f || std::fabs(z) > 41.0f) return std::nullopt;
    float u = gymCos() * x + gymSin() * z;
    float v = gymCos() * z - gymSin() * x;
    if (u >= 14.83f && u <= 18.25f && v <= 4.0f && v >= -19.52f) {
        const float d = 4.0f - v;
        const int i = std::min(2, static_cast<int>(std::floor(d / 8.44f)));
        const float y = kGround + (12.15f - kGround) * (static_cast<float>(i) + std::min(1.0f, (d - static_cast<float>(i) * 8.44f) / 6.64f)) / 3.0f;
        if (std::fabs(prev - y) < 0.54f) return y;
    }
    if (prev < 1.0f && std::fabs(v) < 11.2f && u >= 16.37f && u < 21.785f) {
        if (u > 21.155f) return 0.465f - (u - 21.155f) * (0.465f - kGround) / 0.63f;
        if (u > 18.35f) return 0.465f;
        if (std::fabs(std::fabs(v) - 6.86f) <= 2.02f) return kGround + 0.396f * (u - 16.37f) / 1.98f;
    }
    if (prev < 10.0f || std::fabs(u) > 18.7f || std::fabs(v) > 34.8f) return std::nullopt;
    constexpr float kHall = 12.15f, kDeck = 13.345f, kGallery = 18.25f;
    u = std::fabs((u + 1.4f) / 0.79f);
    v /= 0.79f;
    if (u > 18.0f || std::fabs(v) > 34.0f || v >= -18.74f) return kHall;
    if (v > -20.95f) return u < 2.75f ? kHall + (-18.74f - v) * (kDeck - kHall) / 2.21f : kHall;
    if (u >= 14.65f && v >= -32.15f && v < -25.75f) return kDeck + (kGallery - kDeck) * (v + 32.15f) / 6.4f;
    if (u >= 11.42f && v >= -25.75f && v <= -22.36f && prev > 17.0f) return kGallery;
    return kDeck;
}

std::optional<float> internationalHeight(float x, float z, float prev) {
    const float u = x - 119.0f, v = z - 30.0f;
    if (x < 101.0f && x >= 94.55f && std::fabs(v) < 3.5f) {
        return kGround + 0.12f * static_cast<float>(std::min(3, static_cast<int>(std::floor((x - 94.55f) / 0.38f))));
    }
    if (u < -18.0f || u > 57.3f || v < -7.3f || v > 7.15f) return std::nullopt;
    auto story = [](int i) { return i > 0 ? static_cast<float>(i) * kStorey : 0.429f; };
    if (u < 0.5f && u >= -6.45f && v < -2.0f && v > -6.85f) {
        float q = std::min(0.5f, (0.5f - u) / 9.8f);
        if (v < -4.425f) q = 1.0f - q;
        const int j = nearest(prev / kStorey - q, 1);
        if (prev > 7.95f && v >= -4.425f && u > -0.2f) return 8.1f;
        return story(j) + (story(j + 1) - story(j)) * q;
    }
    return story(nearest(prev / kStorey, 2));
}

std::optional<float> dormitoryHeight(float x, float z, float prev) {
    if (x < 97.96f || x > 182.04f) return std::nullopt;
    constexpr float kPitch = 3.3f, kStart = 1.86f, kRun = 3.96f;
    const bool north = z < -17.5f;
    const float u = north ? (x - 140.0f) : (140.0f - x);
    const float v = north ? (z + 33.0f) : (-2.0f - z);
    if (v < -5.87f || v > 6.84f) return std::nullopt;
    const float j = (prev - kGround) / kPitch;
    if (std::fabs(u) < 2.2f && v < kStart) {
        const float q = std::min(0.5f, (kStart - v) / (2.0f * kRun));
        const float progress = u < 0.0f ? q : (1.0f - q);
        return kGround + kPitch * (static_cast<float>(nearest(j - progress, 5)) + progress);
    }
    return kGround + kPitch * static_cast<float>(nearest(j, 6));
}

std::optional<float> westHeight(float x, float z, float prev) {
    if (x > -67.45f || x < -124.1f || z < 1.85f || z > 83.0f) return std::nullopt;
    if (z < 28.8f && x <= -74.9f && x >= -113.1f) {
        return kWestPlaza + (kLibraryFloor - kWestPlaza) * clamp01((28.8f - z) / 0.8f);
    }
    if (x >= -74.0f && z >= 28.8f && z <= 37.8f) {
        return kGround + 2.16f * clamp01((-67.5f - x) / 6.5f);
    }
    if (x <= -74.0f && x >= -113.1f && z >= 27.9f && z < 39.0f) return kWestPlaza;

    constexpr float kDiag = 0.7071067812f;
    const float v = (x + z + 14.0f) * kDiag;
    const float u = (x - z + 151.0f) * kDiag;
    if (v >= 0.0f && v <= 8.9f && std::fabs(u) < 6.2f) {
        return kWestPlaza - 2.16f * clamp01((v - 3.3f) / 5.4f);
    }
    if (x > -74.0f || z < 39.0f || z > 77.1f || v > 0.12f || (x < -113.1f && z < 49.0f)) {
        return std::nullopt;
    }
    if (z < 55.5f || x > -101.9f) return kWestPlaza;

    const float level = (prev - kWestPlaza) / kWestStorey;
    if (x >= -115.9f && x <= -111.6f && z >= 57.0f && z <= 62.45f) {
        const float flight = z <= 58.95f ? 1.0f
            : (x >= -113.75f ? clamp01((62.45f - z) / 3.5f) : (1.0f + clamp01((z - 58.95f) / 3.5f)));
        const int lower = nearest(level - 0.5f * flight, 4);
        return kWestPlaza + kWestStorey * static_cast<float>(lower) + 1.9f * flight;
    }
    return kWestPlaza + kWestStorey * static_cast<float>(nearest(level, 5));
}

} // namespace

bool WingFootprint::contains(float x, float z) const {
    const float t = z - 3.0f;
    const float v = 38.0f - std::fabs(x);
    if (v >= edge || (t >= landing && v >= 1.4f)) return true;
    for (const auto& slab : polygons) {
        const auto& p = slab.points;
        bool inside = false;
        for (std::size_t j = 0, k = p.size() - 1; j < p.size(); k = j++) {
            const auto& a = p[k];
            const auto& b = p[j];
            if ((a.y > v) != (b.y > v) && t < a.x + (v - a.y) * (b.x - a.x) / (b.y - a.y)) {
                inside = !inside;
            }
        }
        if (inside) return true;
    }
    for (const auto& arc : balconies) {
        const float dx = x - arc.x;
        const float dz = z - arc.z;
        if (dx * dx + dz * dz <= radius * radius && dx * arc.sn + dz * arc.c <= 0.015f) {
            return true;
        }
    }
    return false;
}

WingFootprint WingFootprint::defaultShipaiFootprint() {
    WingFootprint fp;
    fp.edge = 2.28f;
    fp.landing = 24.22f;
    fp.radius = 0.74955f;
    fp.polygons = {
        {{{-25.0f, 2.28f}, {-20.24f, 2.28f}, {-20.24f, 1.04f}, {-23.57925f, -4.74375f}, {-25.0f, -5.0f}}},
        {{{-20.24f, 2.28f}, {-20.24f, 1.04f}, {-12.01276f, -3.71f}, {-8.67f, 1.04f}, {-8.67f, 2.28f}}},
        {{{-23.57925f, -4.74375f}, {-23.14807f, -6.35293f}, {-15.89987f, -10.53768f}, {-11.97162f, -3.73375f}, {-20.24f, 1.04f}}},
        {{{-8.67f, 2.28f}, {-8.67f, 1.04f}, {-0.44276f, -3.71f}, {2.9f, 1.04f}, {2.9f, 2.28f}}},
        {{{-12.00925f, -4.74375f}, {-11.57807f, -6.35293f}, {-4.32987f, -10.53768f}, {-0.40162f, -3.73375f}, {-8.67f, 1.04f}}},
        {{{2.9f, 2.28f}, {2.9f, 1.04f}, {11.12724f, -3.71f}, {14.47f, 1.04f}, {14.47f, 2.28f}}},
        {{{-0.43925f, -4.74375f}, {-0.00807f, -6.35293f}, {7.24013f, -10.53768f}, {11.16838f, -3.73375f}, {2.9f, 1.04f}}},
        {{{14.47f, 2.28f}, {14.47f, 1.04f}, {22.69724f, -3.71f}, {24.22f, -3.71f}, {24.22f, 2.28f}}},
        {{{11.13075f, -4.74375f}, {11.56193f, -6.35293f}, {18.81013f, -10.53768f}, {22.73838f, -3.73375f}, {14.47f, 1.04f}}},
    };
    fp.balconies = {
        {-43.54834f, -20.36366f, 0.9659258f,  0.2588190f},
        {-43.54834f,  -8.79366f, 0.9659258f,  0.2588190f},
        {-43.54834f,   2.77634f, 0.9659258f,  0.2588190f},
        {-43.54834f,  14.34634f, 0.9659258f,  0.2588190f},
        {-20.25200f,  20.20638f, 0.1908090f, -0.9816272f},
        { 43.54834f, -20.36366f, 0.9659258f, -0.2588190f},
        { 43.54834f,  -8.79366f, 0.9659258f, -0.2588190f},
        { 43.54834f,   2.77634f, 0.9659258f, -0.2588190f},
        { 43.54834f,  14.34634f, 0.9659258f, -0.2588190f},
        { 20.25200f,  20.20638f, 0.1908090f,  0.9816272f},
    };
    return fp;
}

int PhysicsWorld::cellCoord(float v) {
    return static_cast<int>(std::floor(v / kCellSize));
}

int PhysicsWorld::cellKey(int i, int j) {
    return i * 1000 + j;
}

bool PhysicsWorld::init(const std::vector<CollisionBlock>& blocks, const WingFootprint& footprint) {
    m_blocks = blocks;
    m_footprint = footprint.polygons.empty() ? WingFootprint::defaultShipaiFootprint() : footprint;
    m_grid.clear();

    for (std::size_t idx = 0; idx < m_blocks.size(); ++idx) {
        const auto& b = m_blocks[idx];
        const float u = b.movable ? 1.84f : (std::fabs(b.w * b.c) + std::fabs(b.d * b.s) + 0.45f);
        const float v = b.movable ? 1.84f : (std::fabs(b.d * b.c) + std::fabs(b.w * b.s) + 0.45f);
        const int lastX = cellCoord(b.x + u);
        const int lastZ = cellCoord(b.z + v);
        for (int i = cellCoord(b.x - u); i <= lastX; ++i) {
            for (int j = cellCoord(b.z - v); j <= lastZ; ++j) {
                m_grid[cellKey(i, j)].push_back(static_cast<int>(idx));
            }
        }
    }

    shipaiLogInfo("PhysicsWorld initialized: %zu OBB blocks, %zu spatial cells",
                  m_blocks.size(), m_grid.size());
    return true;
}

float PhysicsWorld::sampleHeight(float x, float z, float prevY) const {
    if (auto w = westHeight(x, z, prevY)) return *w;
    const float a = std::fabs(x);
    if (a < 1.67f && std::fabs(z) < 11.92f) {
        const float t = z / 10.9f;
        return 0.06f + std::max(0.0f, 1.0f - t * t) * 0.99f + std::min(0.42f, (11.92f - std::fabs(z)) * 0.42f);
    }
    if (auto s = dormitoryHeight(x, z, prevY)) return *s;
    if (auto s = internationalHeight(x, z, prevY)) return *s;
    if (auto s = sportsHeight(x, z, prevY)) return *s;
    if (auto s = scienceHeight(x, z, prevY)) return *s;
    if (auto s = wingStairs(x, z, prevY)) return *s;
    if (prevY > 3.6f) {
        const float lvl = kStorey * static_cast<float>(roundLevel(prevY / kStorey));
        if (a < 32.0f && z >= 37.32f && z <= 48.6f) return lvl;
        if (a >= 25.5f && a <= 36.66f && z >= -34.03f && z <= -21.92f) return lvl + kRise;
        if (z > -22.12f && z < kSouthStep && (a >= 32.39f || (a > 18.6f && z > 7.34f)) &&
            m_footprint.contains(x, z)) {
            return lvl + kRise;
        }
        if ((a >= 26.37f && a <= 36.68f && z >= kSouthStep && z < 41.14f) ||
            (a >= 36.52f && a <= 42.35f && z >= 36.56f && z < 42.63f) ||
            (z >= 37.32f && z <= 39.84f && a < 26.59f)) {
            return lvl;
        }
    }
    return kGround;
}

void PhysicsWorld::movePlayer(glm::vec3& pos, float dx, float dz) const {
    const float dist = std::hypot(dx, dz);
    const int steps = std::max(1, static_cast<int>(std::ceil(dist / 0.09f)));
    const float sx = dx / static_cast<float>(steps);
    const float sz = dz / static_cast<float>(steps);
    for (int i = 0; i < steps; ++i) {
        stepMove(pos, sx, sz);
    }
}

void PhysicsWorld::stepMove(glm::vec3& p, float dx, float dz) const {
    float x = p.x + dx;
    float z = p.z + dz;
    float y = sampleHeight(x, z, p.y);
    for (int pass = 0; pass < 2; ++pass) {
        auto it = m_grid.find(cellKey(cellCoord(x), cellCoord(z)));
        if (it == m_grid.end()) break;
        for (int idx : it->second) {
            const auto& b = m_blocks[idx];
            if (b.disabled || y + 0.18f >= b.hi || y + 1.73f <= b.lo) continue;
            const float u = (x - b.x) * b.c - (z - b.z) * b.s;
            const float v = (x - b.x) * b.s + (z - b.z) * b.c;
            float du = b.w + kRadius - std::fabs(u);
            float dv = b.d + kRadius - std::fabs(v);
            if (du <= 0.0f || dv <= 0.0f) continue;
            if (du < dv) {
                if (u < 0.0f) du = -du;
                x += du * b.c;
                z -= du * b.s;
            } else {
                if (v < 0.0f) dv = -dv;
                x += dv * b.s;
                z += dv * b.c;
            }
        }
    }
    y = sampleHeight(x, z, p.y);
    if (y > 3.3f && inWell(x, z)) return;
    if (std::fabs(p.y - y) < 0.36f) {
        p = glm::vec3(x, y, z);
    }
}

bool PhysicsWorld::clearSight(const glm::vec3& p, const glm::vec3& end) const {
    const glm::vec3 dir = end - p;
    const int ix = cellCoord(p.x), iz = cellCoord(p.z);
    for (int i = ix - 1; i <= ix + 1; ++i) {
        for (int j = iz - 1; j <= iz + 1; ++j) {
            auto it = m_grid.find(cellKey(i, j));
            if (it == m_grid.end()) continue;
            for (int idx : it->second) {
                const auto& b = m_blocks[idx];
                if (b.disabled || b.hi < std::min(p.y, end.y) || b.lo > std::max(p.y, end.y)) continue;
                const float u = (p.x - b.x) * b.c - (p.z - b.z) * b.s;
                const float v = (p.x - b.x) * b.s + (p.z - b.z) * b.c;
                const float du = nonzero(dir.x * b.c - dir.z * b.s);
                const float dv = nonzero(dir.x * b.s + dir.z * b.c);
                const float dy = nonzero(dir.y);
                const float x1 = (-b.w - u) / du, x2 = (b.w - u) / du;
                const float z1 = (-b.d - v) / dv, z2 = (b.d - v) / dv;
                const float y1 = (b.lo - p.y) / dy, y2 = (b.hi - p.y) / dy;
                const float start = std::max(std::max(std::min(x1, x2), std::min(z1, z2)), std::max(0.002f, std::min(y1, y2)));
                const float finish = std::min(std::min(std::max(x1, x2), std::max(z1, z2)), std::min(0.998f, std::max(y1, y2)));
                if (start < finish) return false;
            }
        }
    }
    return true;
}

float PhysicsWorld::cameraLimit(const glm::vec3& p, const glm::vec3& dir, float dist, bool seated) const {
    const int ix = cellCoord(p.x), iz = cellCoord(p.z);
    const float uy = nonzero(dir.y);
    for (int i = ix - 1; i <= ix + 1; ++i) {
        for (int j = iz - 1; j <= iz + 1; ++j) {
            auto it = m_grid.find(cellKey(i, j));
            if (it == m_grid.end()) continue;
            for (int idx : it->second) {
                const auto& b = m_blocks[idx];
                if (seated && b.hi <= p.y + 0.19f && b.lo < p.y - 0.3f) continue;
                if (b.disabled || !b.cam || b.hi < p.y - 4.0f || b.lo > p.y + 5.0f) continue;
                const float u = (p.x - b.x) * b.c - (p.z - b.z) * b.s;
                const float v = (p.x - b.x) * b.s + (p.z - b.z) * b.c;
                const float ux = nonzero(dir.x * b.c - dir.z * b.s);
                const float uz = nonzero(dir.x * b.s + dir.z * b.c);
                const float x1 = (-b.w - 0.137f - u) / ux, x2 = (b.w + 0.137f - u) / ux;
                const float z1 = (-b.d - 0.137f - v) / uz, z2 = (b.d + 0.137f - v) / uz;
                const float y1 = (b.lo - 0.15f - p.y) / uy, y2 = (b.hi + 0.15f - p.y) / uy;
                const float entry = std::max(std::max(std::min(x1, x2), std::min(z1, z2)), std::min(y1, y2));
                const float exit = std::min(std::min(std::max(x1, x2), std::max(z1, z2)), std::max(y1, y2));
                if (exit > 0.0f && entry < exit && entry < dist) {
                    dist = std::max(0.0f, entry - 0.05f);
                }
            }
        }
    }
    return dir.y < 0.0f ? std::min(dist, 1.35f / -dir.y) : dist;
}

CollisionBlock* PhysicsWorld::mutableBlock(int index) {
    if (index < 0 || static_cast<std::size_t>(index) >= m_blocks.size()) return nullptr;
    return &m_blocks[index];
}

} // namespace shipai
