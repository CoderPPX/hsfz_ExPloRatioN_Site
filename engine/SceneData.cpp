#include "SceneData.hpp"

#include "Log.hpp"

#include <nlohmann/json.hpp>

#include <cmath>
#include <cstdio>

namespace shipai {

namespace {

constexpr float kPi = 3.14159265358979323846f;
constexpr float kPlanScale = 0.95f;
constexpr float kPlanPitch = 11.57f;
constexpr float kStepZ = 30.52f;
constexpr float kOuterAngle = 30.0f * kPi / 180.0f;
constexpr float kInnerAngle = 34.0f * kPi / 180.0f;
constexpr float kBalconyJamb = 0.112f;
constexpr float kBalconyJambIn = 2.81f;
constexpr float kBalconyJambOut = 4.50f;
constexpr float kBalconyHalfDoor = (kBalconyJambOut - kBalconyJambIn - kBalconyJamb) * 0.5f;
constexpr float kBalconyCut = 1.24f;
constexpr float kWestPlazaY = 2.229f;
constexpr float kDiningX = 130.0f;
constexpr float kDiningZ = -70.0f;

struct BayGeom {
    int q;
    float start;
    float base;
    float cosA;
    float sinA;
    float angle;
    float end;
};

BayGeom getBayGeom(int i) {
    const int q = (i == 4) ? -1 : 1;
    const float start = (i == 4) ? 10.49f : (-20.24f + kPlanPitch * static_cast<float>(i));
    const float base = (i == 4) ? 7.78f : 0.0f;
    const float a = (i == 4) ? kInnerAngle : kOuterAngle;
    const float end = (i == 4) ? 10.04f : (i == 3 ? (24.22f - start) : kPlanPitch);
    return BayGeom{q, start, base, std::cos(a), std::sin(a), a, end};
}

glm::vec2 bayRoomPoint(int s, int i, float u, float v) {
    const BayGeom b = getBayGeom(i);
    const float l = (5.0f + static_cast<float>(s) * u) * kPlanScale;
    const float h = (v - 2.27f) * kPlanScale;
    const float alongVal = b.start + (b.q > 0 ? (b.cosA * l + b.sinA * h) : (b.end - (b.cosA * l + b.sinA * h)));
    const float vVal = b.base + static_cast<float>(b.q) * (1.04f - b.sinA * l + b.cosA * h);
    return glm::vec2(static_cast<float>(s) * (38.0f - vVal), alongVal + 3.0f);
}

int findBalconyAt(float x, float z) {
    const float radSq = (kBalconyHalfDoor * kPlanScale) * (kBalconyHalfDoor * kPlanScale);
    for (int s : {-1, 1}) {
        for (int i = 0; i < 5; ++i) {
            const BayGeom b = getBayGeom(i);
            const int front = s * b.q;
            const glm::vec2 corner = bayRoomPoint(s, i,
                -static_cast<float>(front) * (5.0f - kBalconyCut * 0.5f),
                -6.0f + kBalconyCut * 0.5f);
            const float yawDelta = -static_cast<float>(s) * b.angle - (i == 4 ? kPi : 0.0f);
            const float ang = -static_cast<float>(s) * kPi * 0.5f - yawDelta + static_cast<float>(front) * kPi * 0.25f;
            const float c = std::cos(ang);
            const float sn = std::sin(ang);
            const float dx = x - corner.x;
            const float dz = z - corner.y;
            if (dx * dx + dz * dz < radSq && dx * sn + dz * c < -0.012f) {
                return i;
            }
        }
    }
    return -1;
}

bool describeWestPlace(float x, float z, float y, PlaceInfo& out) {
    if (x > -60.0f || z < 1.0f || z > 85.0f) return false;
    if (x >= -113.15f && x <= -74.88f && z >= 1.85f && z <= 28.06f) {
        out = { (x > -89.4f && z > 18.0f) ? "图书馆 · 入馆大厅" : "图书馆 · 阅览室", 6 };
        return true;
    }
    if (x >= -74.0f && x <= -67.5f && z >= 28.8f && z <= 37.8f) {
        out = { "图书馆 · 大台阶", -1 };
        return true;
    }
    if (x >= -113.15f && x <= -74.0f && z > 28.0f && z < 39.0f) {
        out = { "图书馆 · 门前平台", -1 };
        return true;
    }
    if (x < -104.0f && x >= -111.3f && z > 40.0f && z < 48.3f) {
        out = { "聚菁园 · 咖啡屋", 25 };
        return true;
    }
    if (x >= -104.0f && x <= -84.0f && z >= 39.0f && z <= 62.0f && x + z <= -27.0f) {
        out = { "聚菁园", 25 };
        return true;
    }
    if (y > 1.98f && x <= -74.0f && x >= -124.0f && z >= 39.0f && z <= 79.0f) {
        const int level = static_cast<int>(std::round((y - kWestPlazaY) / 3.8f)) + 1;
        const bool room = (x >= -120.8f && x <= -102.8f && z >= 65.75f && level >= 4);
        if (room) {
            if (level == 4) out = { "德政楼 · 408 会面室", 24 };
            else if (level == 5) out = { "德政楼 · 513 会议室", 24 };
            else out = { "德政楼 · 605 会议室", 24 };
        } else if (z < 55.0f) {
            out = { "德政楼 · 北门厅", 24 };
        } else if (x < -101.0f) {
            out = { "德政楼 · " + std::to_string(level) + "F 西翼", 24 };
        } else {
            out = { "德政楼 · 大厅", 24 };
        }
        return true;
    }
    if (x < -60.0f && z < 39.0f) {
        out = { "图书馆旁", -1 };
        return true;
    }
    return false;
}

const char* describeDiningArea(float x, float z) {
    const float u = z - kDiningZ;
    const float v = kDiningX - x;
    if (u >= -31.1f && u <= 21.1f && v >= -13.5f && v < 13.5f) {
        if (u > 5.5f && v < 8.5f) return "右侧餐室";
        if (u > 5.5f) return "露天餐区出口";
        if (u < -4.0f) return "售餐区";
        return "一楼过厅";
    }
    if (u >= 21.0f && u < 31.0f && v > -12.0f && v < 14.0f) {
        return "宿舍旁露天餐区";
    }
    if (v >= 13.5f && v <= 41.5f && u >= -31.1f && u <= 4.5f) {
        if (v >= 32.0f) {
            if (u < -23.0f) return "小餐厅";
            if (u < -6.9f && u >= -16.1f) return "小卖部";
            return "露天餐区";
        }
        if (u < -26.35f) return "回收走廊";
        if (u < -6.3f) return "大餐厅";
        if (u < -2.0f && v > 19.0f) return "洗手台";
        return "门前";
    }
    if (v > 41.5f && v < 49.0f && std::fabs(u + 11.5f) < 5.0f) {
        return "小卖部门前";
    }
    return nullptr;
}

} // namespace

int SceneData::findTeachingRoomAt(float wx, float wz) {
    const float vWorld = 38.0f - std::fabs(wx);
    const float t = wz - 3.0f;
    for (int i = 0; i < 5; ++i) {
        const BayGeom b = getBayGeom(i);
        const float dt = (b.q > 0) ? (t - b.start) : (b.end + b.start - t);
        const float dv = (vWorld - b.base) * static_cast<float>(b.q) - 1.04f;
        const float u = (b.cosA * dt - b.sinA * dv) / kPlanScale - 5.0f;
        const float v = (b.sinA * dt + b.cosA * dv) / kPlanScale + 2.27f;
        if (std::fabs(u) < 5.02f && v >= -6.04f && v <= 2.3f) {
            return i;
        }
    }
    return -1;
}

const CampusRoom* SceneData::findRoom(int side, int bayIndex) const {
    for (const auto& r : m_rooms) {
        if (r.side == side && r.bayIndex == bayIndex) {
            return &r;
        }
    }
    return nullptr;
}

PlaceInfo SceneData::describePlace(const glm::vec3& pos) const {
    const float x = pos.x;
    const float y = pos.y;
    const float z = pos.z;
    const float a = std::fabs(x);

    PlaceInfo west{};
    if (describeWestPlace(x, z, y, west)) {
        return west;
    }

    if (y > 3.9f) {
        const int balcBay = findBalconyAt(x, z);
        if (balcBay >= 0) {
            const int fl = 1 + static_cast<int>(std::round(y / 4.05f));
            return { std::string(x > 0.0f ? "东 " : "西 ") + std::to_string(fl * 100 + balcBay + 1) + " · 小阳台",
                     x > 0.0f ? 4 : 3 };
        }
    }

    const int level = static_cast<int>(std::round(y / 4.05f)) + 1;
    if (z >= 39.75f && z < 48.4f && a < 32.0f && (level == 5 || (level == 2 && x > 16.0f))) {
        return { "进德楼 · " + std::to_string(level) + "F " + (x > 0.0f ? "东 " : "西 ") +
                 (a < 16.0f ? "物理实验室" : "教师办公室"),
                 a < 16.0f ? 21 : 22 };
    }
    if (x >= 94.55f && x < 101.0f && std::fabs(z - 30.0f) < 7.0f) {
        return { "奥翔楼 · 西门", 23 };
    }
    if (x >= 61.0f && x < 94.55f && z >= 17.0f && z < 49.0f) {
        return { (x > 90.0f && std::fabs(z - 25.0f) < 2.0f) ? "奥翔楼 · 花坛边" : "奥翔楼 · 校友园", -1 };
    }
    if (x >= 101.0f && x <= 176.0f && z >= 23.0f && z <= 37.4f) {
        const char* label = "大堂";
        if (level == 1 && x < 105.7f) label = "门厅";
        else if (z < 33.0f && x > 125.25f) label = (level == 3 ? "讲学厅" : (level == 1 ? "iStudy" : "国际部课室"));
        else if (z < 33.0f && x < 112.55f) label = (level == 2 ? "国际部课室" : "国际部办公室");
        else if (z < 28.0f) label = "楼梯";
        return { "奥翔楼 · " + std::to_string(level) + "F " + label, 23 };
    }

    const float uGym = 0.942755f * (x + 84.0f) + 0.333487f * (z + 42.0f);
    const float vGym = -0.333487f * (x + 84.0f) + 0.942755f * (z + 42.0f);
    if (uGym >= 14.8f && uGym <= 18.3f && vGym >= -19.52f && vGym <= 4.0f && y > 0.08f && y < 12.15f) {
        return { "体育馆 · 大楼梯", -1 };
    }
    if (y < 1.0f && uGym >= -16.0f && uGym <= 18.65f && std::fabs(vGym) < 21.0f) {
        return { uGym > 13.0f ? "体育馆 · 一楼门厅" : "体育馆 · 首层球场", 17 };
    }
    if (y > 3.91f && y < 4.35f && z < -34.0f && z > -42.4f && a >= 25.28f && a < 49.55f) {
        return { "格物楼 · 二层连廊", 5 };
    }
    if (a >= 28.5f && a <= 49.5f && z >= -61.0f && z <= -41.0f) {
        return { x > 0.0f ? "格物楼 · 东阶梯教室" : "格物楼 · 西阶梯教室", x > 0.0f ? 20 : 18 };
    }
    if (y > 3.7f && z >= -44.97f && z <= -42.1f && a < 28.1f) {
        return { "格物楼 · " + std::to_string(level) + "F 外廊", 5 };
    }
    if (y > 10.0f && std::fabs(x + 84.0f) < 31.0f && std::fabs(z + 42.0f) < 40.0f) {
        return { "体育馆 · 四楼礼堂", 12 };
    }
    if (z <= -22.0f && z >= -34.0f && a > 25.4f && a < 43.03f && !(y < 0.15f && a < 32.4f && z < -31.0f)) {
        const char* part = a > 36.58f ? "楼梯" : (a < 32.4f ? "卫生间" : "走廊");
        return { std::string(x > 0.0f ? "东北" : "西北") + part + " · " + std::to_string(level) + "F", -1 };
    }
    if (z >= kStepZ && z <= 42.57f && a >= 26.41f && a <= 43.54f) {
        if (a > 36.58f && a < 42.23f && z > 36.61f && y > 3.6f) {
            return { std::string(x > 0.0f ? "东南" : "西南") + "小办公室 · " + std::to_string(level) + "F", x > 0.0f ? 14 : 15 };
        }
        const char* part = (a > 36.58f && z >= 31.43f && z < 36.64f) ? "楼梯"
            : ((a < 30.56f && std::fabs(z - 32.8f) < 2.27f) ? "电梯" : "连接厅");
        return { std::string(x > 0.0f ? "东南" : "西南") + part + " · " + std::to_string(level) + "F", x > 0.0f ? 9 : 10 };
    }
    if (y > 3.8f && z >= 23.53f && z < kStepZ && a >= 24.62f && a < 36.7f && findTeachingRoomAt(x, z) < 0) {
        return { std::string(x > 0.0f ? "东南" : "西南") + "花坛前厅 · " + std::to_string(level) + "F", -1 };
    }
    if (y > 3.95f && z >= 37.3f && z < 40.0f && a < 26.42f) {
        return { "进德楼 · " + std::to_string(level) + "F 连廊", 2 };
    }
    if (y > 3.9f && a >= 18.5f && a < 49.8f && z > -22.06f && z < 28.06f) {
        const int roomBay = findTeachingRoomAt(x, z);
        if (roomBay >= 0 || a > 26.0f || z > 7.34f) {
            std::string prefix = x > 0.0f ? "致知楼 · " : "修业楼 · ";
            if (roomBay >= 0) {
                std::string label;
                if (level >= 2 && level <= 6) {
                    if (const CampusRoom* r = findRoom(x > 0.0f ? 1 : -1, roomBay)) {
                        label = r->classLabels[static_cast<std::size_t>(level - 2)];
                    }
                }
                return { prefix + (x > 0.0f ? "东 " : "西 ") + std::to_string(100 * level + roomBay + 1) +
                         (label.empty() ? "" : (" " + label)),
                         x > 0.0f ? 4 : 3 };
            }
            return { prefix + std::to_string(level) + "F " + ((a > 35.72f || a < 32.54f) ? "教室短廊" : "公共走廊"), -1 };
        }
    }
    if (y < 1.0f && a >= 6.78f && a < 32.0f && z > 37.25f && z < 40.73f) {
        return { "进德楼 · 首层北走廊", 2 };
    }
    if (y < 3.91f && a > 36.6f && a < 43.0f && z > -22.0f && z < -19.87f) {
        return { std::string(x > 0.0f ? "东北" : "西北") + " · 首层斜梯", -1 };
    }
    if (a >= 31.0f && a < 45.0f && z > -22.0f && z < 28.0f) {
        return { std::string(x > 0.0f ? "致知楼" : "修业楼") + " · 架空层", -1 };
    }
    if (x >= 62.85f && x <= 81.1f && z >= -97.1f && z <= -71.9f) {
        return { "气排球场", -1 };
    }
    if (z < -60.0f && x < 82.0f) {
        return { "田径运动场", 7 };
    }
    if (z > 92.0f && x < -32.0f && z < 115.0f) {
        return { "室外球场", 8 };
    }
    if (x < -49.0f && x > -74.0f && z < -17.0f && z > -48.0f) {
        return { "体育馆 · 入口广场", -1 };
    }
    if (x < -55.0f && z < 0.0f) {
        return { "体育馆旁", -1 };
    }
    if (x < -67.0f && z >= 35.0f) {
        return { "德政楼旁", -1 };
    }
    if (const char* hall = describeDiningArea(x, z)) {
        return { std::string("师生食堂 · ") + hall, 13 };
    }
    if (x > 90.0f && z < -47.0f) {
        return { z < -99.0f ? "北区" : "师生食堂", -1 };
    }
    if (x >= 98.0f && x <= 182.0f) {
        const bool north = z < -17.5f;
        const float v = north ? (z + 33.0f) : (-2.0f - z);
        const float u = std::fabs(x - 140.0f);
        if (v > -5.87f && v < 6.84f) {
            const int j = static_cast<int>(std::round((y - 0.069f) / 3.3f)) + 1;
            const bool room = (u > 2.245f && u < 38.165f && v < 4.55f);
            const char* area = room
                ? (v < -3.16f ? "阳台" : ((j == 1 && north && std::fabs(x - 108.57f) < 2.22f) ? "宿舍样间" : "宿舍"))
                : ((u < 2.245f && v < 4.55f) ? "楼梯" : "走廊");
            return { std::string("自华园 · ") + (north ? "北楼" : "南楼") + std::to_string(j) + "F · " + area,
                     room ? 19 : 11 };
        }
    }
    if (x > 90.0f && z < 40.0f) {
        return { "自华园", 11 };
    }
    if (x > 82.0f && z >= 40.0f) {
        return { "游泳馆旁", -1 };
    }
    if (a < 28.1f && z < -44.91f && z > -58.65f) {
        const bool lab = a > 10.54f;
        const bool stairs = (z < -55.2f && a > 1.65f) || (z < -50.18f && a > 6.36f && a < 9.4f);
        if (lab) {
            return { "格物楼 · " + std::to_string(level) + "F " + (x > 0.0f ? "东" : "西") +
                     (a < 19.24f ? "一" : "二") + (level == 5 ? "生物实验室" : "化学实验室"),
                     level != 5 ? 16 : 5 };
        }
        return { "格物楼 · " + std::to_string(level) + "F " + (stairs ? "折梯" : "中厅"), 5 };
    }
    if (z < -31.0f && a < 53.0f) {
        return { "格物楼前", -1 };
    }
    if (a < 32.0f && z > 37.25f && z < 51.0f) {
        return { "进德楼 · 首层穿堂", 2 };
    }
    if (a < 25.0f && z > 91.0f) {
        return { "石牌校区正门", 1 };
    }
    if (a < 42.0f && z > 51.0f) {
        return { "进德广场", -1 };
    }
    if (a < 26.0f && z > -32.0f && z <= 37.25f) {
        return { (a < 2.0f && std::fabs(z) < 12.0f) ? "状元桥" : "聚清园", 0 };
    }
    return { x > 0.0f ? "东校道" : "西校道", -1 };
}

bool SceneData::loadFromJson(const std::string& jsonText) {
    try {
        const auto doc = nlohmann::json::parse(jsonText);
        m_views.clear();
        if (doc.contains("views") && doc["views"].is_array()) {
            for (const auto& jv : doc["views"]) {
                Viewpoint vp{};
                vp.name = jv.value("name", "");
                vp.ref = jv.value("ref", "");
                vp.pos = glm::vec3(
                    jv.value("x", 0.0f),
                    jv.value("y", 1.7f),
                    jv.value("z", 0.0f));
                vp.yaw = jv.value("yaw", 0.0f);
                vp.pitch = jv.value("pitch", 0.012f);
                vp.lens = jv.value("lens", 1.0f);
                vp.weather = jv.value("weather", 0);
                vp.flag = jv.value("flag", -1);
                m_views.push_back(std::move(vp));
            }
        }
        m_sites.clear();
        if (doc.contains("sites") && doc["sites"].is_array()) {
            for (const auto& js : doc["sites"]) {
                CampusSite s{};
                s.name = js.value("name", "");
                s.ref = js.value("ref", "");
                const float x = js.value("x", 0.0f);
                const float z = js.value("z", 0.0f);
                s.xz = glm::vec2(x, z);
                s.mapXz = glm::vec2(js.value("u", x), js.value("v", z));
                s.yaw = js.value("yaw", 0.0f);
                s.floor = js.value("fl", 1);
                m_sites.push_back(std::move(s));
            }
        }
        m_rooms.clear();
        if (doc.contains("rooms") && doc["rooms"].is_array()) {
            for (const auto& jr : doc["rooms"]) {
                CampusRoom r{};
                r.entryXz = glm::vec2(jr.value("x", 0.0f), jr.value("z", 0.0f));
                r.centerXz = glm::vec2(jr.value("cx", 0.0f), jr.value("cz", 0.0f));
                r.yaw = jr.value("yaw", 0.0f);
                r.side = jr.value("s", 1);
                r.bayIndex = jr.value("i", 0);
                if (jr.contains("classes") && jr["classes"].is_array()) {
                    const auto& cls = jr["classes"];
                    for (std::size_t k = 0; k < r.classLabels.size() && k < cls.size(); ++k) {
                        if (cls[k].is_string()) {
                            r.classLabels[k] = cls[k].get<std::string>();
                        }
                    }
                }
                m_rooms.push_back(std::move(r));
            }
        }
        shipaiLogInfo("Loaded CampusData.json: %zu viewpoints, %zu sites, %zu rooms",
                      m_views.size(), m_sites.size(), m_rooms.size());
        return true;
    } catch (const std::exception& e) {
        shipaiLogError("Failed to parse CampusData.json: %s", e.what());
        return false;
    }
}

} // namespace shipai
