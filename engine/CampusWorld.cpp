#include "CampusWorld.hpp"

#include "Log.hpp"

#include <glm/gtc/matrix_transform.hpp>
#include <nlohmann/json.hpp>

#include <algorithm>
#include <cmath>
#include <unordered_set>

namespace shipai {

namespace {

constexpr float kPi = 3.14159265358979323846f;
constexpr float kBalconyOpenAngle = 1.933f;

float smoothSwing(float t) {
    return t * t * (3.0f - 2.0f * t) * kPi * 0.5f;
}

float moveTowards(float cur, float target, float maxDelta) {
    if (std::fabs(target - cur) <= maxDelta) return target;
    return cur + (target > cur ? maxDelta : -maxDelta);
}

std::vector<int32_t> collectUniqueSubtrees(const CampusRenderer& renderer,
                                           const std::vector<int32_t>& roots) {
    std::vector<int32_t> out;
    std::unordered_set<int32_t> seen;
    for (int32_t r : roots) {
        const auto sub = renderer.getNodeSubtree(r);
        for (int32_t idx : sub) {
            if (seen.insert(idx).second) {
                out.push_back(idx);
            }
        }
    }
    return out;
}

bool isSchoolDoorObstructed(const SchoolDoorState& d, const glm::vec3& p, float targetGoal) {
    if (std::fabs(p.y - d.y) > 1.7f) return false;
    const float dx = p.x - d.x;
    const float dz = p.z - d.z;
    const float c = std::cos(d.a);
    const float s = std::sin(d.a);
    float u = d.half - static_cast<float>(d.side) * (dx * c - dz * s);
    float v = -dx * s - dz * c;
    const float nearest = std::atan2(std::max(v, 0.0f), std::max(u, 0.0f));
    const float turn = smoothSwing(d.phase);
    const float angle = (targetGoal > 0.5f) ? std::max(turn, nearest) : std::min(turn, nearest);
    const float C = std::cos(angle);
    const float S = std::sin(angle);
    const float at = std::clamp(u * C + v * S, 0.0f, 2.0f * d.half);
    u -= at * C;
    v -= at * S;
    return (u * u + v * v) < (0.32199f * 0.32199f);
}

bool isBalconyTouching(const BalconyDoorState& d, const glm::vec3& p, const PhysicsWorld& physics) {
    if (std::fabs(d.y - p.y) > 1.7f) return false;
    const auto& blocks = physics.blocks();
    for (int bi : {d.leftBlock, d.rightBlock}) {
        if (bi < 0 || static_cast<std::size_t>(bi) >= blocks.size()) continue;
        const auto& b = blocks[bi];
        const float dx = p.x - b.x;
        const float dz = p.z - b.z;
        if (std::fabs(dx * b.c - dz * b.s) < b.w + 0.277f &&
            std::fabs(dx * b.s + dz * b.c) < b.d + 0.277f) {
            return true;
        }
    }
    return false;
}

const char* kCampusLines[] = {
    "「刚下课，聚清园今天风挺舒服的，要去荷塘边走走吗？」",
    "「东 503 那套数学周练卷最后一道压轴题太狠了，你写出来没？」",
    "「午饭准备冲食堂二楼还是小卖部买个菠萝包？」",
    "「听说体育馆四楼礼堂晚上有合唱排练，等会儿一起去看看！」",
    "「校运会快到了，下午田径场那边应该很多人练接力。」",
    "「致知楼南端的观光电梯可以看到整个石牌校区，视野超棒。」",
};

} // namespace

float LiftState::floorElevation(int floorIdx) {
    return floorIdx > 0 ? static_cast<float>(floorIdx) * 4.05f : 0.069f;
}

bool LiftState::containsHorizontal(const glm::vec3& p) const {
    const float x = static_cast<float>(side) * p.x;
    const float z = p.z - 32.8f;
    if (x > 30.22f || x < 26.14f || std::fabs(z) > 2.03f) return false;
    static const float cuts[] = {-90.0f, -71.0f, -24.0f, 24.0f, 71.0f, 90.0f};
    for (int i = 1; i < 6; ++i) {
        const float m = (cuts[i - 1] + cuts[i]) * 0.5f * (kPi / 180.0f);
        if ((28.17f - x) * std::cos(m) + z * std::sin(m) > 2.03f * std::cos(cuts[i] * (kPi / 180.0f) - m)) {
            return false;
        }
    }
    return true;
}

bool LiftState::contains(const glm::vec3& p) const {
    return containsHorizontal(p) && std::fabs(p.y - height) < 1.2f;
}

bool CampusWorld::loadFromCampusJson(const std::string& jsonText) {
    try {
        const auto doc = nlohmann::json::parse(jsonText);

        // Collision blocks
        std::vector<CollisionBlock> blocks;
        if (doc.contains("blocks") && doc["blocks"].is_array()) {
            blocks.reserve(doc["blocks"].size());
            for (const auto& jb : doc["blocks"]) {
                CollisionBlock b{};
                b.x = jb.value("x", 0.0f);
                b.z = jb.value("z", 0.0f);
                b.w = jb.value("w", 0.0f);
                b.d = jb.value("d", 0.0f);
                b.lo = jb.value("lo", 0.0f);
                b.hi = jb.value("hi", 0.0f);
                b.c = jb.value("c", 1.0f);
                b.s = jb.value("s", 0.0f);
                b.movable = jb.value("movable", false);
                b.disabled = jb.value("disabled", false);
                b.cam = jb.value("cam", true);
                blocks.push_back(b);
            }
        }

        WingFootprint fp = WingFootprint::defaultShipaiFootprint();
        if (doc.contains("wingFloor") && doc["wingFloor"].is_object()) {
            const auto& jfp = doc["wingFloor"];
            fp.edge = jfp.value("edge", fp.edge);
            fp.landing = jfp.value("landing", fp.landing);
            fp.radius = jfp.value("radius", fp.radius);
            if (jfp.contains("polygons") && jfp["polygons"].is_array()) {
                fp.polygons.clear();
                for (const auto& jp : jfp["polygons"]) {
                    WingFootprint::Slab slab;
                    for (const auto& pt : jp["points"]) {
                        slab.points.emplace_back(pt.value("x", 0.0f), pt.value("y", 0.0f));
                    }
                    fp.polygons.push_back(std::move(slab));
                }
            }
            if (jfp.contains("balconies") && jfp["balconies"].is_array()) {
                fp.balconies.clear();
                for (const auto& ja : jfp["balconies"]) {
                    fp.balconies.push_back({
                        ja.value("x", 0.0f), ja.value("z", 0.0f),
                        ja.value("c", 1.0f), ja.value("sn", 0.0f)
                    });
                }
            }
        }
        m_physics.init(blocks, fp);

        // School doors
        m_schoolDoors.clear();
        if (doc.contains("schoolDoors") && doc["schoolDoors"].is_array()) {
            for (const auto& jd : doc["schoolDoors"]) {
                SchoolDoorState d{};
                d.name = jd.value("name", "");
                d.x = jd.value("x", 0.0f);
                d.y = jd.value("y", 0.0f);
                d.z = jd.value("z", 0.0f);
                d.a = jd.value("a", 0.0f);
                d.side = jd.value("side", 1);
                d.front = jd.value("front", true);
                d.blockIdx = jd.value("block", -1);
                d.phase = d.goal = 1.0f;
                m_schoolDoors.push_back(std::move(d));
            }
        }

        // Balcony doors
        m_balconies.clear();
        if (doc.contains("balconies") && doc["balconies"].is_array()) {
            for (const auto& jd : doc["balconies"]) {
                BalconyDoorState d{};
                d.name = jd.value("name", "");
                d.x = jd.value("x", 0.0f);
                d.y = jd.value("y", 0.0f);
                d.z = jd.value("z", 0.0f);
                d.a = jd.value("a", 0.0f);
                d.leftBlock = jd.value("left", -1);
                d.rightBlock = jd.value("right", -1);
                d.phase = d.goal = 1.0f;
                m_balconies.push_back(std::move(d));
            }
        }

        // Scenic elevators
        m_lifts.clear();
        if (doc.contains("lifts") && doc["lifts"].is_array()) {
            for (const auto& jl : doc["lifts"]) {
                LiftState l{};
                l.side = jl.value("s", 1);
                l.name = jl.value("name", "");
                l.cab = jl.value("cab", "");
                l.innerBlock = jl.value("inner", -1);
                l.roofBlock = jl.value("roof", -1);
                if (jl.contains("blocks") && jl["blocks"].is_array()) {
                    for (const auto& b : jl["blocks"]) l.floorBlocks.push_back(b.get<int>());
                }
                m_lifts.push_back(std::move(l));
            }
        }

        // Seats
        m_seats.clear();
        if (doc.contains("seats") && doc["seats"].is_array()) {
            m_seats.reserve(doc["seats"].size());
            for (const auto& js : doc["seats"]) {
                SeatInfo s{};
                s.pos = glm::vec3(js.value("x", 0.0f), js.value("y", 0.0f), js.value("z", 0.0f));
                s.yaw = js.value("yaw", 0.0f);
                s.kind = js.value("kind", "chair");
                m_seats.push_back(std::move(s));
            }
        }

        m_chessStart = doc.value("chessStart", 0);
        m_chessEnd = doc.value("chessEnd", 0);
        if (doc.contains("sites") && doc["sites"].is_array() && doc["sites"].size() > 12) {
            const auto& g12 = doc["sites"][12];
            m_gymHallEntry = glm::vec2(g12.value("x", m_gymHallEntry.x), g12.value("z", m_gymHallEntry.y));
        }
        // Disable chess club obstacles initially (matching exportCpp.js setChess(false))
        for (int bi = m_chessStart; bi < m_chessEnd; ++bi) {
            if (auto* b = m_physics.mutableBlock(bi)) b->disabled = true;
        }

        shipaiLogInfo("CampusWorld loaded: %zu schoolDoors, %zu balconies, %zu lifts, %zu seats",
                      m_schoolDoors.size(), m_balconies.size(), m_lifts.size(), m_seats.size());
        return true;
    } catch (const std::exception& e) {
        shipaiLogError("CampusWorld JSON parse error: %s", e.what());
        return false;
    }
}

void CampusWorld::bindSceneNodes(CampusRenderer& renderer, LoadedSceneBounds& bounds) {
    int boundDoors = 0;
    for (auto& d : m_schoolDoors) {
        d.nodeIdx = renderer.findNodeByName(d.name);
        if (d.nodeIdx >= 0) {
            d.baseMat = renderer.getNodeWorldMatrix(d.nodeIdx);
            d.hingePos = glm::vec3(d.baseMat[3]);
            d.hx = d.hingePos.x;
            d.hz = d.hingePos.z;
            d.half = std::hypot(d.x - d.hx, d.z - d.hz);
            d.baseYaw = d.a + (d.side > 0 ? kPi : 0.0f) - static_cast<float>(d.side) * (kPi * 0.5f);
            d.subtreeNodes = renderer.getNodeSubtree(d.nodeIdx);
            d.subtreeBaseMats.clear();
            d.subtreeBaseMats.reserve(d.subtreeNodes.size());
            for (int32_t idx : d.subtreeNodes) {
                d.subtreeBaseMats.push_back(renderer.getNodeWorldMatrix(idx));
            }
            boundDoors++;
        }
    }

    int boundBalconies = 0;
    for (auto& d : m_balconies) {
        const int32_t root = renderer.findNodeByName(d.name);
        if (root >= 0) {
            const auto sub = renderer.getNodeSubtree(root);
            std::vector<int32_t> leaves;
            for (int32_t idx : sub) {
                if (idx != root && renderer.getNodeParent(idx) == root) {
                    const std::string leafName = renderer.getNodeName(idx);
                    if (leafName.find("左扇") != std::string::npos) {
                        d.leftNode = idx;
                    } else if (leafName.find("右扇") != std::string::npos) {
                        d.rightNode = idx;
                    }
                    leaves.push_back(idx);
                }
            }
            if (d.leftNode < 0 && leaves.size() >= 2) d.leftNode = leaves[0];
            if (d.rightNode < 0 && leaves.size() >= 2) d.rightNode = leaves[1];
            if (d.leftNode >= 0 && d.rightNode >= 0) {
                d.leftHinge = glm::vec3(renderer.getNodeWorldMatrix(d.leftNode)[3]);
                d.rightHinge = glm::vec3(renderer.getNodeWorldMatrix(d.rightNode)[3]);
                d.leftSubtree = renderer.getNodeSubtree(d.leftNode);
                d.rightSubtree = renderer.getNodeSubtree(d.rightNode);
                d.leftBaseMats.clear();
                d.rightBaseMats.clear();
                d.leftBaseMats.reserve(d.leftSubtree.size());
                d.rightBaseMats.reserve(d.rightSubtree.size());
                for (int32_t idx : d.leftSubtree) d.leftBaseMats.push_back(renderer.getNodeWorldMatrix(idx));
                for (int32_t idx : d.rightSubtree) d.rightBaseMats.push_back(renderer.getNodeWorldMatrix(idx));
                boundBalconies++;
            }
        }
    }

    int boundLifts = 0;
    for (auto& l : m_lifts) {
        std::vector<int32_t> cabRoots;
        const int32_t cabNode = renderer.findNodeByName(l.cab);
        if (cabNode >= 0) cabRoots.push_back(cabNode);
        const int32_t lampNode = renderer.findNodeByName(l.cab + " · 选层灯");
        if (lampNode >= 0) cabRoots.push_back(lampNode);
        const int32_t digitNode = renderer.findNodeByName(l.cab + " · 数码屏");
        if (digitNode >= 0) cabRoots.push_back(digitNode);

        if (!cabRoots.empty()) {
            l.cabinNodes = collectUniqueSubtrees(renderer, cabRoots);
            l.cabinBaseMats.clear();
            l.cabinBaseMats.reserve(l.cabinNodes.size());
            for (int32_t idx : l.cabinNodes) {
                l.cabinBaseMats.push_back(renderer.getNodeWorldMatrix(idx));
            }
            boundLifts++;
        }

        const char* kDoorSigns[2] = {"-1", "1"};
        for (int k = 0; k < 2; ++k) {
            const int32_t inRoot = renderer.findNodeByName(l.cab + " · 内门 " + kDoorSigns[k]);
            if (inRoot >= 0) {
                l.innerDoorNodes[k] = renderer.getNodeSubtree(inRoot);
                l.innerDoorBaseMats[k].clear();
                l.innerDoorBaseMats[k].reserve(l.innerDoorNodes[k].size());
                for (int32_t idx : l.innerDoorNodes[k]) {
                    l.innerDoorBaseMats[k].push_back(renderer.getNodeWorldMatrix(idx));
                }
            }
        }
        for (int f = 0; f < 6; ++f) {
            for (int k = 0; k < 2; ++k) {
                const std::string doorName = l.name + "电梯 · " + std::to_string(f + 1) + "层门 " + kDoorSigns[k];
                const int32_t outRoot = renderer.findNodeByName(doorName);
                if (outRoot >= 0) {
                    l.outerDoorNodes[f][k] = renderer.getNodeSubtree(outRoot);
                    l.outerDoorBaseMats[f][k].clear();
                    l.outerDoorBaseMats[f][k].reserve(l.outerDoorNodes[f][k].size());
                    for (int32_t idx : l.outerDoorNodes[f][k]) {
                        l.outerDoorBaseMats[f][k].push_back(renderer.getNodeWorldMatrix(idx));
                    }
                }
            }
        }
        l.open = 0.0f;
        l.lastDy = 0.0f;
        l.lastOpen = 0.0f;
        l.lastOpenFloor = 0;
        l.riding = false;
    }

    // Bind explorer avatar subtree
    m_avatarRootNode = renderer.findNodeByName("拾叶 · Explorer");
    if (m_avatarRootNode >= 0) {
        m_avatarSubtree = renderer.getNodeSubtree(m_avatarRootNode);
        const glm::mat4 invRoot = glm::inverse(renderer.getNodeWorldMatrix(m_avatarRootNode));
        m_avatarLocalRelMats.clear();
        m_avatarLocalRelMats.reserve(m_avatarSubtree.size());
        for (int32_t idx : m_avatarSubtree) {
            m_avatarLocalRelMats.push_back(invRoot * renderer.getNodeWorldMatrix(idx));
        }
        renderer.setAvatarNodes(m_avatarSubtree);
        shipaiLogInfo("Bound explorer avatar subtree: %zu nodes", m_avatarSubtree.size());
    }

    // Bind toggleable event groups (recursively include all child mesh nodes)
    m_bannerNodes = collectUniqueSubtrees(renderer, renderer.findNodesByPrefix("毕业季"));
    auto showRoots = renderer.findNodesByPrefix("礼堂 · 光束");
    auto extraShowRoots = renderer.findNodesByPrefix("礼堂 · 演出");
    showRoots.insert(showRoots.end(), extraShowRoots.begin(), extraShowRoots.end());
    m_showNodes = collectUniqueSubtrees(renderer, showRoots);
    m_chessNodes = collectUniqueSubtrees(renderer, renderer.findNodesByPrefix("社团日 · 棋艺社"));
    m_canteenDividerNodes = collectUniqueSubtrees(renderer, renderer.findNodesByPrefix("食堂 · 隔板与座号"));
    setChessClub(false, renderer, bounds);
    setCanteenDividers(false, renderer, bounds);

    shipaiLogInfo("Bound dynamic nodes: %d/%zu doors, %d/%zu balconies, %d/%zu lifts, %zu banners, %zu show, %zu chess, %zu dividers",
                  boundDoors, m_schoolDoors.size(),
                  boundBalconies, m_balconies.size(),
                  boundLifts, m_lifts.size(),
                  m_bannerNodes.size(), m_showNodes.size(), m_chessNodes.size(), m_canteenDividerNodes.size());
}

void CampusWorld::updateAvatarTransform(const AvatarState& avatar, CampusRenderer& renderer,
                                        LoadedSceneBounds& bounds) {
    if (m_avatarRootNode < 0 || m_avatarSubtree.empty()) return;
    // Explorer faces +Z locally; yaw=0 faces -Z, so rotate by PI - yaw
    const float bob = avatar.seated ? 0.0f : (std::fabs(std::sin(avatar.walkPhase)) * 0.032f * std::min(1.0f, avatar.moveSpeed / 3.0f));
    const glm::vec3 pos = avatar.pos + glm::vec3(0.0f, bob, 0.0f);
    glm::mat4 rootMat = glm::translate(glm::mat4(1.0f), pos);
    // Matches main.js avatar.root.rotation.y = -yaw (backpack faces chase camera, eyes face forward)
    rootMat = glm::rotate(rootMat, -avatar.yaw, glm::vec3(0.0f, 1.0f, 0.0f));
    for (std::size_t i = 0; i < m_avatarSubtree.size(); ++i) {
        renderer.setNodeWorldMatrix(m_avatarSubtree[i], rootMat * m_avatarLocalRelMats[i], &bounds);
    }
}

void CampusWorld::applySchoolDoorPose(SchoolDoorState& d, CampusRenderer& renderer, LoadedSceneBounds& bounds) {
    const float turn = smoothSwing(d.phase);
    const float yaw = d.a + (d.side > 0 ? kPi : 0.0f) - static_cast<float>(d.side) * turn;
    if (auto* b = m_physics.mutableBlock(d.blockIdx)) {
        b->c = std::cos(yaw);
        b->s = std::sin(yaw);
        b->x = d.hx + b->w * b->c;
        b->z = d.hz - b->w * b->s;
    }
    const glm::mat4 delta = glm::translate(glm::mat4(1.0f), d.hingePos) *
                            glm::rotate(glm::mat4(1.0f), yaw - d.baseYaw, glm::vec3(0.0f, 1.0f, 0.0f)) *
                            glm::translate(glm::mat4(1.0f), -d.hingePos);
    for (std::size_t k = 0; k < d.subtreeNodes.size(); ++k) {
        renderer.setNodeWorldMatrix(d.subtreeNodes[k], delta * d.subtreeBaseMats[k], &bounds);
    }
}

void CampusWorld::applyBalconyPose(BalconyDoorState& d, CampusRenderer& renderer, LoadedSceneBounds& bounds) {
    const float angle = kBalconyOpenAngle * d.phase * d.phase * (3.0f - 2.0f * d.phase);
    for (int j = 0; j < 2; ++j) {
        const float sign = (j == 0) ? -1.0f : 1.0f;
        const float u = sign * (0.767f - 0.3795f * std::cos(angle));
        const float v = 0.043f + 0.3795f * std::sin(angle);
        if (auto* b = m_physics.mutableBlock(j == 0 ? d.leftBlock : d.rightBlock)) {
            b->x = d.x + 0.95f * (u * std::cos(d.a) + v * std::sin(d.a));
            b->z = d.z + 0.95f * (v * std::cos(d.a) - u * std::sin(d.a));
            b->c = std::cos(d.a + sign * angle);
            b->s = std::sin(d.a + sign * angle);
        }
        const auto& subtree = (j == 0) ? d.leftSubtree : d.rightSubtree;
        const auto& baseMats = (j == 0) ? d.leftBaseMats : d.rightBaseMats;
        const glm::vec3& hinge = (j == 0) ? d.leftHinge : d.rightHinge;
        const float deltaAngle = sign * (angle - kBalconyOpenAngle);
        const glm::mat4 delta = glm::translate(glm::mat4(1.0f), hinge) *
                                glm::rotate(glm::mat4(1.0f), deltaAngle, glm::vec3(0.0f, 1.0f, 0.0f)) *
                                glm::translate(glm::mat4(1.0f), -hinge);
        for (std::size_t k = 0; k < subtree.size(); ++k) {
            renderer.setNodeWorldMatrix(subtree[k], delta * baseMats[k], &bounds);
        }
    }
}

bool CampusWorld::openNearbyBalconyDoor(const glm::vec3& pos, CampusRenderer& renderer,
                                        LoadedSceneBounds& bounds) {
    for (auto& d : m_balconies) {
        if (std::fabs(pos.y - d.y) < 0.35f && std::hypot(pos.x - d.x, pos.z - d.z) < 2.23f) {
            if (d.goal < 0.5f || d.phase < 0.999f) {
                d.phase = d.goal = 1.0f;
                applyBalconyPose(d, renderer, bounds);
            }
            return true;
        }
    }
    return false;
}

void CampusWorld::tick(float dt, AvatarState& avatar, StudentSystem& students,
                       CampusRenderer& renderer, LoadedSceneBounds& bounds) {
    // 1. Update classroom doors (auto-open for walking students, respect player obstruction)
    for (auto& d : m_schoolDoors) {
        if (d.goal <= 0.0f && (d.checkTimer -= dt) <= 0.0f) {
            d.checkTimer = 0.15f;
            if (students.isWalkerNear(glm::vec3(d.x, d.y, d.z), 1.65f)) {
                d.goal = 1.0f;
            }
        }
        if (d.phase != d.goal && !isSchoolDoorObstructed(d, avatar.pos, d.goal)) {
            d.phase = moveTowards(d.phase, d.goal, dt * 1.5f);
            applySchoolDoorPose(d, renderer, bounds);
        }
    }

    // 2. Update balcony doors (with collision bounce-back)
    for (auto& d : m_balconies) {
        if (d.phase != d.goal) {
            const float prevPhase = d.phase;
            d.phase = moveTowards(d.phase, d.goal, dt * 1.5f);
            applyBalconyPose(d, renderer, bounds);
            if (isBalconyTouching(d, avatar.pos, m_physics)) {
                d.phase = prevPhase;
                applyBalconyPose(d, renderer, bounds);
                d.goal = 1.0f - d.goal;
            }
        }
    }

    // 3. Update scenic elevators (auto-summon on 2F-6F hall approach, sliding outer & inner doors)
    avatar.ridingLift = false;
    avatar.activeLiftIndex = -1;
    const float ax = std::fabs(avatar.pos.x);
    const int playerFloor = std::clamp(static_cast<int>(std::round(avatar.pos.y / 4.05f)), 0, 5);
    for (std::size_t li = 0; li < m_lifts.size(); ++li) {
        auto& l = m_lifts[li];
        const bool insideHoriz = (l.side * avatar.pos.x > 0.0f) && l.containsHorizontal(avatar.pos);
        const bool close = insideHoriz ||
            (l.side * avatar.pos.x > 0.0f && ax >= 30.19f && ax < 36.4f && std::fabs(avatar.pos.z - 32.8f) < 2.35f);
        const float targetY = LiftState::floorElevation(l.targetFloor);
        bool moving = std::fabs(l.height - targetY) > 0.005f;

        if (!l.riding && !moving && close && l.currentFloor != playerFloor && (insideHoriz || l.open <= 0.01f)) {
            l.currentFloor = l.targetFloor = playerFloor;
            l.height = LiftState::floorElevation(playerFloor);
            moving = false;
        }

        if (l.riding && moving) {
            l.open = moveTowards(l.open, 0.0f, dt * 2.35f);
            if (l.open <= 0.01f) {
                const float prevY = l.height;
                l.height = moveTowards(l.height, targetY, dt * 3.2f);
                if (l.wasInside) {
                    avatar.pos.y += (l.height - prevY);
                    avatar.ridingLift = true;
                }
                if (std::fabs(l.height - targetY) <= 0.005f) {
                    l.height = targetY;
                    l.currentFloor = l.targetFloor;
                    l.riding = false;
                    moving = false;
                    m_liftDingPending = true;
                }
            }
        } else {
            const bool shouldOpen = close && !l.riding && (l.currentFloor == playerFloor);
            l.open = moveTowards(l.open, shouldOpen ? 1.0f : 0.0f, dt * 2.35f);
        }

        const float dy = l.height - 0.069f;
        if (auto* roof = m_physics.mutableBlock(l.roofBlock)) {
            roof->lo = dy + 3.067f;
            roof->hi = dy + 3.385f;
        }
        if (auto* inner = m_physics.mutableBlock(l.innerBlock)) {
            inner->lo = dy;
            inner->hi = dy + 3.12f;
            inner->disabled = l.open > 0.96f;
        }
        for (std::size_t f = 0; f < l.floorBlocks.size(); ++f) {
            if (auto* fb = m_physics.mutableBlock(l.floorBlocks[f])) {
                fb->disabled = (static_cast<int>(f) == l.currentFloor && !l.riding && !moving && l.open > 0.96f);
            }
        }

        const bool cabDirty = std::fabs(dy - l.lastDy) > 1e-4f;
        const bool doorDirty = std::fabs(l.open - l.lastOpen) > 1e-4f;
        const bool floorChanged = l.currentFloor != l.lastOpenFloor;

        if (cabDirty) {
            for (std::size_t k = 0; k < l.cabinNodes.size(); ++k) {
                glm::mat4 m = l.cabinBaseMats[k];
                m[3][1] += dy;
                renderer.setNodeWorldMatrix(l.cabinNodes[k], m, &bounds);
            }
        }
        if (cabDirty || doorDirty) {
            for (int k = 0; k < 2; ++k) {
                const float slideZ = (k == 0 ? -1.0f : 1.0f) * l.open * 1.048f;
                for (std::size_t ni = 0; ni < l.innerDoorNodes[k].size(); ++ni) {
                    glm::mat4 m = l.innerDoorBaseMats[k][ni];
                    m[3][1] += dy;
                    m[3][2] += slideZ;
                    renderer.setNodeWorldMatrix(l.innerDoorNodes[k][ni], m, &bounds);
                }
            }
        }
        if (doorDirty || floorChanged) {
            for (int f = 0; f < 6; ++f) {
                const float amt = (f == l.currentFloor) ? l.open : 0.0f;
                for (int k = 0; k < 2; ++k) {
                    const float slideZ = (k == 0 ? -1.0f : 1.0f) * amt * 1.048f;
                    for (std::size_t ni = 0; ni < l.outerDoorNodes[f][k].size(); ++ni) {
                        glm::mat4 m = l.outerDoorBaseMats[f][k][ni];
                        m[3][2] += slideZ;
                        renderer.setNodeWorldMatrix(l.outerDoorNodes[f][k][ni], m, &bounds);
                    }
                }
            }
        }
        l.lastDy = dy;
        l.lastOpen = l.open;
        l.lastOpenFloor = l.currentFloor;

        const bool inside = l.contains(avatar.pos);
        l.wasInside = inside;
        if (inside) {
            avatar.activeLiftIndex = static_cast<int>(li);
            if (l.riding || moving) avatar.ridingLift = true;
        }
    }

    updateAvatarTransform(avatar, renderer, bounds);
}

InteractPrompt CampusWorld::evaluatePrompt(const AvatarState& avatar, const StudentSystem& students) const {
    if (avatar.seated) {
        return {"[E / F] 站起", InteractPrompt::Kind::Seat, avatar.seatIndex};
    }
    if (avatar.activeLiftIndex >= 0) {
        return {"[1-6] 选择电梯楼层", InteractPrompt::Kind::Lift, avatar.activeLiftIndex};
    }

    // Check classroom doors
    float best = 2.25f * 2.25f;
    int bestIdx = -1;
    for (std::size_t i = 0; i < m_schoolDoors.size(); ++i) {
        const auto& d = m_schoolDoors[i];
        if (std::fabs(avatar.pos.y - d.y) > 0.55f) continue;
        const float dx = avatar.pos.x - d.x, dz = avatar.pos.z - d.z;
        const float r2 = dx * dx + dz * dz;
        if (r2 < best) { best = r2; bestIdx = static_cast<int>(i); }
    }
    if (bestIdx >= 0) {
        const auto& d = m_schoolDoors[bestIdx];
        const bool isOpen = d.goal > 0.5f;
        const char* doorKind = d.front ? "前门" : "后门";
        return {std::string(isOpen ? "[E] 关上" : "[E] 打开") + doorKind,
                InteractPrompt::Kind::SchoolDoor, bestIdx};
    }

    // Balcony doors
    for (std::size_t i = 0; i < m_balconies.size(); ++i) {
        const auto& d = m_balconies[i];
        if (std::fabs(avatar.pos.y - d.y) > 0.55f) continue;
        const float dx = avatar.pos.x - d.x, dz = avatar.pos.z - d.z;
        if (dx * dx + dz * dz < 2.23f * 2.23f) {
            const bool isOpen = d.goal > 0.5f;
            return {isOpen ? "[E] 关上阳台门" : "[E] 打开阳台门", InteractPrompt::Kind::BalconyDoor, static_cast<int>(i)};
        }
    }

    // Gymnasium <-> 4F Auditorium portal (matches main.js::gym())
    if (avatar.pos.y < 1.0f) {
        const float gx = avatar.pos.x + 84.0f;
        const float gz = avatar.pos.z + 42.0f;
        const float gX = 0.942755f * gx + 0.333487f * gz;
        const float gZ = -0.333487f * gx + 0.942755f * gz;
        if (gX > 21.0f && gX < 26.24f && std::fabs(gZ) < 9.56f) {
            return {"[E] 前往体育馆四楼礼堂", InteractPrompt::Kind::GymPortal, 1};
        }
    } else if (avatar.pos.y > 10.0f &&
               std::hypot(avatar.pos.x - m_gymHallEntry.x, avatar.pos.z - m_gymHallEntry.y) < 3.55f) {
        return {"[E] 返回体育馆入口广场", InteractPrompt::Kind::GymPortal, 2};
    }

    // Proximity iconic 2.1 campus hotspots (exact world coords matching JS sources)
    if ((std::fabs(avatar.pos.y - 16.2f) < 0.45f &&
         (std::hypot(avatar.pos.x - 39.58f, avatar.pos.z - 38.94f) < 2.5f ||
          std::hypot(avatar.pos.x - 41.34f, avatar.pos.z - 37.17f) < 2.5f ||
          std::hypot(avatar.pos.x - 33.01f, avatar.pos.z - 38.52f) < 3.2f)) ||
        glm::distance(avatar.pos, glm::vec3(-37.47f, 8.1f, 38.84f)) < 3.5f) {
        return {"[E] 小办公室 · 周练卷与广播台", InteractPrompt::Kind::Office, 0};
    }
    if (std::fabs(avatar.pos.y - 16.34f) < 0.45f &&
        std::hypot(avatar.pos.x - 44.886f, avatar.pos.z - 11.819f) < 2.85f) {
        return {"[E] 高三7班一体机", InteractPrompt::Kind::Screen503, 0};
    }
    for (int floor = 1; floor <= 5; ++floor) {
        const float wy = static_cast<float>(floor) * 4.05f + 0.14f;
        if (std::fabs(avatar.pos.y - wy) < 0.45f &&
            std::fabs(std::fabs(avatar.pos.x) - 36.04f) < 1.95f &&
            avatar.pos.z > 26.8f && avatar.pos.z < 31.8f) {
            return {"[E] 饮水机接水", InteractPrompt::Kind::Water, 0};
        }
    }
    if (glm::distance(avatar.pos, glm::vec3(34.13f, 12.15f, -0.02f)) < 2.8f) {
        return {"[E] 饮水机接水", InteractPrompt::Kind::Water, 0};
    }
    if (avatar.pos.y < 0.55f &&
        avatar.pos.x > 87.2f && avatar.pos.x < 98.2f &&
        std::fabs(avatar.pos.z + 81.5f) < 4.6f) {
        return {"[E] 校园小卖部刷卡", InteractPrompt::Kind::Shop, 0};
    }

    // Talk to nearby student
    int stuId = -1;
    glm::vec3 stuPos;
    std::string stuAct;
    if (students.findNearestTalkable(avatar.pos, 2.6f, stuId, stuPos, stuAct)) {
        return {"[E] 与同学打招呼", InteractPrompt::Kind::Student, stuId};
    }

    // Seat check (seat.pos.y is seat surface ~0.48 m above floor)
    for (std::size_t i = 0; i < m_seats.size(); ++i) {
        const auto& s = m_seats[i];
        if (std::fabs((s.pos.y - 0.48f) - avatar.pos.y) > 0.42f) continue;
        const float dx = avatar.pos.x - s.pos.x, dz = avatar.pos.z - s.pos.z;
        if (dx * dx + dz * dz < 1.65f * 1.65f && !students.isSeatTaken(s.pos)) {
            return {"[E / F] 坐下 · " + s.kind, InteractPrompt::Kind::Seat, static_cast<int>(i)};
        }
    }

    return {};
}

bool CampusWorld::triggerInteract(AvatarState& avatar, StudentSystem& students,
                                  const InteractPrompt& prompt, std::string& outFeedback) {
    switch (prompt.kind) {
    case InteractPrompt::Kind::SchoolDoor:
        if (prompt.targetIndex >= 0 && static_cast<std::size_t>(prompt.targetIndex) < m_schoolDoors.size()) {
            auto& d = m_schoolDoors[prompt.targetIndex];
            const float nextGoal = 1.0f - d.goal;
            if (isSchoolDoorObstructed(d, avatar.pos, nextGoal)) {
                outFeedback = "门扇被挡住了";
                return true;
            }
            d.goal = nextGoal;
            m_doorSfxPending = true;
            outFeedback = d.goal > 0.5f ? "教室门已打开" : "教室门已关上";
            return true;
        }
        break;
    case InteractPrompt::Kind::BalconyDoor:
        if (prompt.targetIndex >= 0 && static_cast<std::size_t>(prompt.targetIndex) < m_balconies.size()) {
            auto& d = m_balconies[prompt.targetIndex];
            d.goal = 1.0f - d.goal;
            m_doorSfxPending = true;
            outFeedback = d.goal > 0.5f ? "阳台门已打开" : "阳台门已关上";
            return true;
        }
        break;
    case InteractPrompt::Kind::Seat:
        return toggleSeat(avatar, students, outFeedback);
    case InteractPrompt::Kind::GymPortal:
        if (prompt.targetIndex == 1) {
            avatar.pos = glm::vec3(m_gymHallEntry.x, 12.15f, m_gymHallEntry.y);
            avatar.yaw = 0.34f;
            avatar.pitch = 0.097f;
            avatar.firstPerson = true;
            outFeedback = "体育馆 · 四楼礼堂";
            return true;
        } else if (prompt.targetIndex == 2) {
            avatar.pos = glm::vec3(-62.788f, 0.069f, -34.496f);
            avatar.yaw = 1.911f;
            avatar.pitch = -0.026f;
            avatar.firstPerson = true;
            outFeedback = "体育馆 · 入口广场";
            return true;
        }
        break;
    case InteractPrompt::Kind::Student:
        students.greetActor(prompt.targetIndex, avatar.pos);
        m_dialogueSpeaker = "华附同学";
        m_dialogueLine = kCampusLines[m_talkCursor++ % 6];
        m_activeModal = ActiveModal::StudentTalk;
        return true;
    case InteractPrompt::Kind::Office:
        m_activeModal = ActiveModal::OfficeQuiz;
        return true;
    case InteractPrompt::Kind::Screen503:
        m_activeModal = ActiveModal::Screen503;
        return true;
    case InteractPrompt::Kind::Water:
        m_activeModal = ActiveModal::WaterDispenser;
        return true;
    case InteractPrompt::Kind::Shop:
        m_activeModal = ActiveModal::TuckShop;
        return true;
    default:
        break;
    }
    return false;
}

bool CampusWorld::toggleSeat(AvatarState& avatar, const StudentSystem& students, std::string& outFeedback) {
    if (avatar.seated) {
        avatar.seated = false;
        avatar.seatIndex = -1;
        avatar.pos = avatar.preSeatPos;
        avatar.pos.y = m_physics.sampleHeight(avatar.pos.x, avatar.pos.z, avatar.pos.y);
        outFeedback = "已起身";
        return true;
    }
    float best = 1.65f * 1.65f;
    int bestIdx = -1;
    for (std::size_t i = 0; i < m_seats.size(); ++i) {
        const auto& s = m_seats[i];
        if (std::fabs((s.pos.y - 0.48f) - avatar.pos.y) > 0.42f) continue;
        const float dx = avatar.pos.x - s.pos.x, dz = avatar.pos.z - s.pos.z;
        const float r2 = dx * dx + dz * dz;
        if (r2 < best && !students.isSeatTaken(s.pos)) {
            best = r2;
            bestIdx = static_cast<int>(i);
        }
    }
    if (bestIdx >= 0) {
        const auto& s = m_seats[bestIdx];
        avatar.preSeatPos = avatar.pos;
        avatar.seated = true;
        avatar.seatIndex = bestIdx;
        avatar.pos = glm::vec3(s.pos.x, s.pos.y - 0.47f, s.pos.z);
        avatar.yaw = s.yaw;
        outFeedback = "已入座 · " + s.kind;
        return true;
    }
    return false;
}

void CampusWorld::commandLift(int floor1To6, AvatarState& avatar) {
    if (avatar.activeLiftIndex < 0 || static_cast<std::size_t>(avatar.activeLiftIndex) >= m_lifts.size()) return;
    auto& l = m_lifts[avatar.activeLiftIndex];
    const int idx = std::clamp(floor1To6 - 1, 0, 5);
    if (!l.riding && idx != l.currentFloor) {
        l.targetFloor = idx;
        l.riding = true;
    }
}

void CampusWorld::setGraduationBanners(bool on, CampusRenderer& renderer, LoadedSceneBounds& bounds) {
    m_gradBanners = on;
    for (int32_t idx : m_bannerNodes) renderer.setNodeVisible(idx, on, &bounds);
}

void CampusWorld::setAuditoriumShow(bool on, CampusRenderer& renderer, LoadedSceneBounds& bounds) {
    m_audShow = on;
    for (int32_t idx : m_showNodes) renderer.setNodeVisible(idx, on, &bounds);
}

void CampusWorld::setChessClub(bool on, CampusRenderer& renderer, LoadedSceneBounds& bounds) {
    m_chessOn = on;
    for (int32_t idx : m_chessNodes) renderer.setNodeVisible(idx, on, &bounds);
    for (int bi = m_chessStart; bi < m_chessEnd; ++bi) {
        if (auto* b = m_physics.mutableBlock(bi)) b->disabled = !on;
    }
}

void CampusWorld::setCanteenDividers(bool on, CampusRenderer& renderer, LoadedSceneBounds& bounds) {
    m_canteenDividers = on;
    for (int32_t idx : m_canteenDividerNodes) renderer.setNodeVisible(idx, on, &bounds);
}

bool CampusWorld::buyItem(float price, const std::string& name, std::string& outMsg) {
    if (m_cardBalance < price) {
        outMsg = "校园卡余额不足！";
        return false;
    }
    m_cardBalance -= price;
    outMsg = "刷卡成功：" + name;
    return true;
}

} // namespace shipai
