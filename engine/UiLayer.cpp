#include "UiLayer.hpp"

#include "Log.hpp"

#include <imgui.h>
#include <imgui_impl_opengl3.h>
#include <imgui_impl_sdl3.h>
#include <SDL3/SDL.h>

#include <algorithm>
#include <cctype>
#include <cfloat>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <vector>

namespace shipai {

namespace fs = std::filesystem;

namespace {

constexpr float kPi = 3.14159265358979323846f;

// World coordinate calibration matching work/v8/exportCpp.js & map.js / diagram.js
constexpr float kCampusCenterX = 0.0f;
constexpr float kCampusCenterZ = -35.0f;
constexpr float kCampusBaseSpan = 520.0f;   // drawMapBase(c, 520, 0, -35)
constexpr float kCampusAtlasSpan = 464.0f;  // default zoom=1.0 view matches Web atlas
constexpr float kMiniMapSpan = 128.0f;      // 128m diameter radar view

constexpr float kPlanWorldW = 142.0f;
constexpr float kPlanWorldH = 98.0f;
constexpr float kPlanOriginU = 0.5f;
constexpr float kPlanOriginV = 0.393f;

// Web glass palette (work/v8/src/base.html)
constexpr ImU32 kGlassBg = IM_COL32(19, 46, 55, 206);          // #132e37cc
constexpr ImU32 kGlassBgHover = IM_COL32(28, 66, 78, 228);
constexpr ImU32 kGlassBorder = IM_COL32(255, 255, 255, 58);    // #ffffff3a
constexpr ImU32 kAmberCol = IM_COL32(255, 225, 154, 255);      // #ffe19a
constexpr ImU32 kAmberHoverBg = IM_COL32(252, 223, 158, 255);  // #fcdf9e
constexpr ImU32 kDarkInk = IM_COL32(23, 60, 66, 255);          // #173c42
constexpr ImU32 kWhiteCol = IM_COL32(255, 255, 255, 250);
constexpr ImU32 kSoftShadow = IM_COL32(8, 49, 73, 156);        // #0831499c

int countCollectedSites(const UiFrameState& state) {
    if (!state.collectedSites) return 0;
    int count = 0;
    for (uint8_t c : *state.collectedSites) {
        if (c != 0) ++count;
    }
    return count;
}

bool isSiteCollected(const UiFrameState& state, std::size_t idx) {
    return state.collectedSites && idx < state.collectedSites->size() && (*state.collectedSites)[idx] != 0;
}

ImVec2 campusWorldToUv(float wx, float wz) {
    return ImVec2(0.5f + (wx - kCampusCenterX) / kCampusBaseSpan,
                  0.5f + (wz - kCampusCenterZ) / kCampusBaseSpan);
}

ImVec2 planWorldToUv(float wx, float wz) {
    return ImVec2(kPlanOriginU + wx / kPlanWorldW,
                  kPlanOriginV + wz / kPlanWorldH);
}

glm::vec2 planUvToWorld(float u, float v) {
    return glm::vec2((u - kPlanOriginU) * kPlanWorldW,
                     (v - kPlanOriginV) * kPlanWorldH);
}

void drawOutlinedText(ImDrawList* dl, ImFont* font, float fontSize, const ImVec2& center,
                      const char* text, ImU32 textCol, ImU32 strokeCol) {
    const ImVec2 sz = font->CalcTextSizeA(fontSize, FLT_MAX, 0.0f, text);
    const ImVec2 pos(center.x - sz.x * 0.5f, center.y - sz.y * 0.5f);
    for (int oy = -1; oy <= 1; ++oy) {
        for (int ox = -1; ox <= 1; ++ox) {
            if (ox == 0 && oy == 0) continue;
            dl->AddText(font, fontSize, ImVec2(pos.x + ox * 1.1f, pos.y + oy * 1.1f), strokeCol, text);
        }
    }
    dl->AddText(font, fontSize, pos, textCol, text);
}

void drawCenteredText(ImDrawList* dl, ImFont* font, float fontSize, const ImVec2& center,
                      const char* text, ImU32 col) {
    const ImVec2 sz = font->CalcTextSizeA(fontSize, FLT_MAX, 0.0f, text);
    dl->AddText(font, fontSize, ImVec2(center.x - sz.x * 0.5f, center.y - sz.y * 0.5f), col, text);
}

void drawShadowText(ImDrawList* dl, ImFont* font, float fontSize, const ImVec2& pos,
                    const char* text, ImU32 col) {
    dl->AddText(font, fontSize, ImVec2(pos.x + 1.0f, pos.y + 2.0f), kSoftShadow, text);
    dl->AddText(font, fontSize, pos, col, text);
}

// Player arrow calibrated to C++ forward=(sin(yaw), -cos(yaw)); screen +X=East, +Y=South
void drawPlayerArrow(ImDrawList* dl, const ImVec2& center, float yaw, float scale,
                     bool drawCone, ImU32 fillCol, ImU32 coneCol = IM_COL32(22, 88, 114, 48)) {
    const ImVec2 fwd(std::sin(yaw), -std::cos(yaw));
    const ImVec2 rgt(std::cos(yaw), std::sin(yaw));

    if (drawCone) {
        const float screenAng = yaw - kPi * 0.5f;
        dl->PathClear();
        dl->PathLineTo(center);
        dl->PathArcTo(center, 25.0f * scale, screenAng - 0.58f, screenAng + 0.58f, 16);
        dl->PathFillConvex(coneCol);
    }

    const ImVec2 tip(center.x + fwd.x * 8.6f * scale, center.y + fwd.y * 8.6f * scale);
    const ImVec2 wingR(center.x - fwd.x * 6.0f * scale + rgt.x * 5.4f * scale,
                       center.y - fwd.y * 6.0f * scale + rgt.y * 5.4f * scale);
    const ImVec2 notch(center.x - fwd.x * 3.4f * scale, center.y - fwd.y * 3.4f * scale);
    const ImVec2 wingL(center.x - fwd.x * 6.0f * scale - rgt.x * 5.4f * scale,
                       center.y - fwd.y * 6.0f * scale - rgt.y * 5.4f * scale);

    dl->AddTriangleFilled(tip, wingR, notch, fillCol);
    dl->AddTriangleFilled(tip, notch, wingL, fillCol);
    const ImVec2 outline[4] = {tip, wingR, notch, wingL};
    dl->AddPolyline(outline, 4, IM_COL32(255, 255, 255, 255), ImDrawFlags_Closed, std::max(1.2f, 1.4f * scale));
}

// Vector icons replicating base.html SVGs
void drawCrestIcon(ImDrawList* dl, const ImVec2& center, float size, ImU32 col) {
    const float s = size / 40.0f;
    auto pt = [&](float x, float y) {
        return ImVec2(center.x + (x - 20.0f) * s, center.y + (y - 20.0f) * s);
    };
    const float w = std::max(1.2f, 1.65f * s);
    dl->AddCircleFilled(pt(20.0f, 12.0f), 5.0f * s, col, 20);
    dl->AddBezierQuadratic(pt(4.0f, 24.0f), pt(20.0f, 9.0f), pt(36.0f, 24.0f), col, w);
    dl->AddBezierQuadratic(pt(4.0f, 27.0f), pt(20.0f, 13.0f), pt(36.0f, 27.0f), col, w);
    dl->AddLine(pt(7.0f, 22.0f), pt(7.0f, 18.0f), col, w);
    dl->AddLine(pt(33.0f, 22.0f), pt(33.0f, 18.0f), col, w);
    dl->AddLine(pt(12.0f, 19.0f), pt(12.0f, 15.0f), col, w);
    dl->AddLine(pt(28.0f, 19.0f), pt(28.0f, 15.0f), col, w);
    dl->AddLine(pt(3.0f, 30.0f), pt(12.0f, 30.0f), col, w);
    dl->AddLine(pt(16.0f, 30.0f), pt(33.0f, 30.0f), col, w);
    dl->AddLine(pt(10.0f, 34.0f), pt(23.0f, 34.0f), col, w);
    dl->AddLine(pt(27.0f, 34.0f), pt(30.0f, 34.0f), col, w);
}

void drawWeatherIcon(ImDrawList* dl, const ImVec2& center, float size, int weatherMode, ImU32 col) {
    const float r = size * 0.5f;
    if (weatherMode == 0) {
        // Clear sun
        dl->AddCircle(center, r * 0.42f, col, 16, 1.7f);
        for (int i = 0; i < 8; ++i) {
            const float a = static_cast<float>(i) * (kPi * 0.25f);
            dl->AddLine(ImVec2(center.x + std::cos(a) * r * 0.64f, center.y + std::sin(a) * r * 0.64f),
                        ImVec2(center.x + std::cos(a) * r * 0.90f, center.y + std::sin(a) * r * 0.90f),
                        col, 1.6f);
        }
    } else if (weatherMode == 1) {
        // Sunset horizon
        dl->AddLine(ImVec2(center.x - r * 0.85f, center.y + r * 0.35f),
                    ImVec2(center.x + r * 0.85f, center.y + r * 0.35f), col, 1.7f);
        dl->AddLine(ImVec2(center.x - r * 0.55f, center.y + r * 0.65f),
                    ImVec2(center.x + r * 0.55f, center.y + r * 0.65f), col, 1.6f);
        dl->PathClear();
        dl->PathArcTo(ImVec2(center.x, center.y + r * 0.35f), r * 0.52f, kPi, kPi * 2.0f, 16);
        dl->PathStroke(col, ImDrawFlags_None, 1.7f);
        dl->AddLine(ImVec2(center.x, center.y - r * 0.80f), ImVec2(center.x, center.y - r * 0.45f), col, 1.6f);
    } else if (weatherMode == 2) {
        // Rain cloud
        dl->AddCircleFilled(ImVec2(center.x - r * 0.32f, center.y - r * 0.05f), r * 0.36f, col, 14);
        dl->AddCircleFilled(ImVec2(center.x + r * 0.05f, center.y - r * 0.25f), r * 0.40f, col, 14);
        dl->AddCircleFilled(ImVec2(center.x + r * 0.38f, center.y - r * 0.02f), r * 0.30f, col, 14);
        dl->AddRectFilled(ImVec2(center.x - r * 0.58f, center.y - r * 0.05f),
                          ImVec2(center.x + r * 0.58f, center.y + r * 0.26f), col, 3.0f);
        for (int i = -1; i <= 1; ++i) {
            const float rx = center.x + static_cast<float>(i) * r * 0.36f;
            dl->AddLine(ImVec2(rx, center.y + r * 0.42f), ImVec2(rx - 2.0f, center.y + r * 0.78f), col, 1.5f);
        }
    } else {
        // Rain night crescent moon
        dl->AddCircleFilled(center, r * 0.62f, col, 20);
        dl->AddCircleFilled(ImVec2(center.x + r * 0.32f, center.y - r * 0.22f), r * 0.54f, kGlassBg, 20);
        dl->AddCircleFilled(ImVec2(center.x + r * 0.58f, center.y + r * 0.35f), 1.4f, col, 8);
    }
}

void drawLayersIcon(ImDrawList* dl, const ImVec2& c, float s, ImU32 col) {
    const float h = s * 0.5f;
    const ImVec2 top[4] = {
        {c.x, c.y - h * 0.78f}, {c.x + h * 0.85f, c.y - h * 0.32f},
        {c.x, c.y + h * 0.14f}, {c.x - h * 0.85f, c.y - h * 0.32f}
    };
    dl->AddPolyline(top, 4, col, ImDrawFlags_Closed, 1.65f);
    dl->AddLine(ImVec2(c.x - h * 0.85f, c.y + h * 0.12f), ImVec2(c.x, c.y + h * 0.55f), col, 1.6f);
    dl->AddLine(ImVec2(c.x, c.y + h * 0.55f), ImVec2(c.x + h * 0.85f, c.y + h * 0.12f), col, 1.6f);
    dl->AddLine(ImVec2(c.x - h * 0.85f, c.y + h * 0.52f), ImVec2(c.x, c.y + h * 0.92f), col, 1.6f);
    dl->AddLine(ImVec2(c.x, c.y + h * 0.92f), ImVec2(c.x + h * 0.85f, c.y + h * 0.52f), col, 1.6f);
}

void drawSpeakerIcon(ImDrawList* dl, const ImVec2& c, float s, bool muted, ImU32 col) {
    const float h = s * 0.5f;
    const ImVec2 body[6] = {
        {c.x - h * 0.75f, c.y - h * 0.30f}, {c.x - h * 0.32f, c.y - h * 0.30f},
        {c.x + h * 0.18f, c.y - h * 0.68f}, {c.x + h * 0.18f, c.y + h * 0.68f},
        {c.x - h * 0.32f, c.y + h * 0.30f}, {c.x - h * 0.75f, c.y + h * 0.30f}
    };
    dl->AddPolyline(body, 6, col, ImDrawFlags_Closed, 1.6f);
    if (muted) {
        dl->AddLine(ImVec2(c.x + h * 0.42f, c.y - h * 0.30f), ImVec2(c.x + h * 0.90f, c.y + h * 0.30f), col, 1.7f);
        dl->AddLine(ImVec2(c.x + h * 0.90f, c.y - h * 0.30f), ImVec2(c.x + h * 0.42f, c.y + h * 0.30f), col, 1.7f);
    } else {
        dl->PathClear();
        dl->PathArcTo(ImVec2(c.x + h * 0.25f, c.y), h * 0.36f, -0.75f, 0.75f, 8);
        dl->PathStroke(col, ImDrawFlags_None, 1.55f);
        dl->PathClear();
        dl->PathArcTo(ImVec2(c.x + h * 0.25f, c.y), h * 0.66f, -0.75f, 0.75f, 10);
        dl->PathStroke(col, ImDrawFlags_None, 1.55f);
    }
}

void drawFullscreenIcon(ImDrawList* dl, const ImVec2& c, float s, bool active, ImU32 col) {
    const float h = s * 0.42f;
    const float k = s * 0.18f;
    if (!active) {
        dl->AddLine(ImVec2(c.x - h, c.y - h), ImVec2(c.x - h + k, c.y - h), col, 1.7f);
        dl->AddLine(ImVec2(c.x - h, c.y - h), ImVec2(c.x - h, c.y - h + k), col, 1.7f);
        dl->AddLine(ImVec2(c.x + h, c.y - h), ImVec2(c.x + h - k, c.y - h), col, 1.7f);
        dl->AddLine(ImVec2(c.x + h, c.y - h), ImVec2(c.x + h, c.y - h + k), col, 1.7f);
        dl->AddLine(ImVec2(c.x - h, c.y + h), ImVec2(c.x - h + k, c.y + h), col, 1.7f);
        dl->AddLine(ImVec2(c.x - h, c.y + h), ImVec2(c.x - h, c.y + h - k), col, 1.7f);
        dl->AddLine(ImVec2(c.x + h, c.y + h), ImVec2(c.x + h - k, c.y + h), col, 1.7f);
        dl->AddLine(ImVec2(c.x + h, c.y + h), ImVec2(c.x + h, c.y + h - k), col, 1.7f);
    } else {
        const float d = s * 0.18f;
        dl->AddLine(ImVec2(c.x - d, c.y - d), ImVec2(c.x - h, c.y - d), col, 1.7f);
        dl->AddLine(ImVec2(c.x - d, c.y - d), ImVec2(c.x - d, c.y - h), col, 1.7f);
        dl->AddLine(ImVec2(c.x + d, c.y - d), ImVec2(c.x + h, c.y - d), col, 1.7f);
        dl->AddLine(ImVec2(c.x + d, c.y - d), ImVec2(c.x + d, c.y - h), col, 1.7f);
        dl->AddLine(ImVec2(c.x - d, c.y + d), ImVec2(c.x - h, c.y + d), col, 1.7f);
        dl->AddLine(ImVec2(c.x - d, c.y + d), ImVec2(c.x - d, c.y + h), col, 1.7f);
        dl->AddLine(ImVec2(c.x + d, c.y + d), ImVec2(c.x + h, c.y + d), col, 1.7f);
        dl->AddLine(ImVec2(c.x + d, c.y + d), ImVec2(c.x + d, c.y + h), col, 1.7f);
    }
}

void drawDebugIcon(ImDrawList* dl, const ImVec2& c, float s, ImU32 col) {
    const float h = s * 0.42f;
    dl->AddRect(ImVec2(c.x - h, c.y - h * 0.85f), ImVec2(c.x + h, c.y + h * 0.85f), col, 2.5f, 0, 1.6f);
    dl->AddLine(ImVec2(c.x - h * 0.55f, c.y - h * 0.30f), ImVec2(c.x - h * 0.15f, c.y), col, 1.6f);
    dl->AddLine(ImVec2(c.x - h * 0.15f, c.y), ImVec2(c.x - h * 0.55f, c.y + h * 0.30f), col, 1.6f);
    dl->AddLine(ImVec2(c.x + h * 0.05f, c.y + h * 0.30f), ImVec2(c.x + h * 0.52f, c.y + h * 0.30f), col, 1.6f);
}

void drawPinIcon(ImDrawList* dl, const ImVec2& c, float s, ImU32 col) {
    const float r = s * 0.32f;
    const ImVec2 head(c.x, c.y - s * 0.16f);
    dl->AddCircle(head, r, col, 16, 1.6f);
    dl->AddCircleFilled(head, r * 0.38f, col, 10);
    dl->AddLine(ImVec2(head.x - r * 0.72f, head.y + r * 0.68f), ImVec2(c.x, c.y + s * 0.46f), col, 1.55f);
    dl->AddLine(ImVec2(head.x + r * 0.72f, head.y + r * 0.68f), ImVec2(c.x, c.y + s * 0.46f), col, 1.55f);
}

bool containsCaseInsensitive(const std::string& haystack, const char* needle) {
    if (!needle || needle[0] == '\0') return true;
    const std::size_t nLen = std::strlen(needle);
    if (nLen > haystack.size()) return false;
    auto lowerAscii = [](unsigned char c) -> unsigned char {
        return (c >= 'A' && c <= 'Z') ? static_cast<unsigned char>(c + 32) : c;
    };
    for (std::size_t i = 0; i + nLen <= haystack.size(); ++i) {
        bool ok = true;
        for (std::size_t j = 0; j < nLen; ++j) {
            if (lowerAscii(static_cast<unsigned char>(haystack[i + j])) !=
                lowerAscii(static_cast<unsigned char>(needle[j]))) {
                ok = false;
                break;
            }
        }
        if (ok) return true;
    }
    return false;
}

bool isPureDigits(const char* str) {
    if (!str || str[0] == '\0') return false;
    for (const char* p = str; *p != '\0'; ++p) {
        if (!std::isdigit(static_cast<unsigned char>(*p))) return false;
    }
    return true;
}

void pushPaperSheetTheme() {
    ImGui::PushStyleVar(ImGuiStyleVar_WindowRounding, 14.0f);
    ImGui::PushStyleVar(ImGuiStyleVar_ChildRounding, 10.0f);
    ImGui::PushStyleVar(ImGuiStyleVar_FrameRounding, 8.0f);
    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, ImVec2(18.0f, 14.0f));
    ImGui::PushStyleVar(ImGuiStyleVar_WindowBorderSize, 1.5f);

    ImGui::PushStyleColor(ImGuiCol_WindowBg, ImVec4(0.973f, 0.969f, 0.941f, 0.985f));      // #f8f7f0
    ImGui::PushStyleColor(ImGuiCol_ChildBg, ImVec4(0.945f, 0.945f, 0.910f, 0.85f));
    ImGui::PushStyleColor(ImGuiCol_Text, ImVec4(0.098f, 0.239f, 0.259f, 1.0f));           // #193d42
    ImGui::PushStyleColor(ImGuiCol_TextDisabled, ImVec4(0.345f, 0.486f, 0.486f, 1.0f));   // #587c7c
    ImGui::PushStyleColor(ImGuiCol_Border, ImVec4(0.750f, 0.815f, 0.785f, 1.0f));
    ImGui::PushStyleColor(ImGuiCol_TitleBg, ImVec4(0.086f, 0.267f, 0.294f, 1.0f));        // #16444b
    ImGui::PushStyleColor(ImGuiCol_TitleBgActive, ImVec4(0.075f, 0.240f, 0.267f, 1.0f));
    ImGui::PushStyleColor(ImGuiCol_FrameBg, ImVec4(1.0f, 1.0f, 1.0f, 1.0f));
    ImGui::PushStyleColor(ImGuiCol_FrameBgHovered, ImVec4(0.92f, 0.96f, 0.94f, 1.0f));
    ImGui::PushStyleColor(ImGuiCol_Button, ImVec4(0.890f, 0.922f, 0.898f, 1.0f));         // #e3ebe5
    ImGui::PushStyleColor(ImGuiCol_ButtonHovered, ImVec4(0.800f, 0.886f, 0.847f, 1.0f));
    ImGui::PushStyleColor(ImGuiCol_ButtonActive, ImVec4(0.078f, 0.361f, 0.333f, 1.0f));
    ImGui::PushStyleColor(ImGuiCol_Separator, ImVec4(0.820f, 0.865f, 0.840f, 1.0f));
    ImGui::PushStyleColor(ImGuiCol_PlotHistogram, ImVec4(0.098f, 0.459f, 0.400f, 1.0f));  // #197566
    ImGui::PushStyleColor(ImGuiCol_ScrollbarBg, ImVec4(0.93f, 0.94f, 0.91f, 0.6f));
    ImGui::PushStyleColor(ImGuiCol_ScrollbarGrab, ImVec4(0.60f, 0.72f, 0.70f, 0.85f));
    ImGui::PushStyleColor(ImGuiCol_ScrollbarGrabHovered, ImVec4(0.42f, 0.58f, 0.56f, 0.95f));
}

void popPaperSheetTheme() {
    ImGui::PopStyleColor(17);
    ImGui::PopStyleVar(5);
}

bool drawToolButton(ImDrawList* dl, ImFont* font, const char* id, const char* kbd, const char* label) {
    const float kbdPadX = 6.0f;
    const ImVec2 kbdSz = font->CalcTextSizeA(12.5f, FLT_MAX, 0.0f, kbd);
    const float kbdW = std::max(22.0f, kbdSz.x + kbdPadX * 2.0f);
    const ImVec2 lblSz = font->CalcTextSizeA(13.5f, FLT_MAX, 0.0f, label);
    const float btnW = kbdW + 7.0f + lblSz.x + 14.0f;
    const float btnH = 38.0f;

    const ImVec2 p0 = ImGui::GetCursorScreenPos();
    const ImVec2 p1(p0.x + btnW, p0.y + btnH);
    const bool clicked = ImGui::InvisibleButton(id, ImVec2(btnW, btnH));
    const bool hovered = ImGui::IsItemHovered();

    if (hovered) {
        dl->AddRectFilled(p0, p1, IM_COL32(255, 255, 255, 26), 14.0f);
    }

    const ImVec2 kp0(p0.x + 7.0f, p0.y + (btnH - 22.0f) * 0.5f);
    const ImVec2 kp1(kp0.x + kbdW, kp0.y + 22.0f);
    if (hovered) {
        dl->AddRectFilled(kp0, kp1, kAmberHoverBg, 5.0f);
        drawCenteredText(dl, font, 12.5f, ImVec2((kp0.x + kp1.x) * 0.5f, (kp0.y + kp1.y) * 0.5f), kbd, kDarkInk);
    } else {
        dl->AddRect(kp0, kp1, IM_COL32(255, 255, 255, 130), 5.0f, 0, 1.1f);
        drawCenteredText(dl, font, 12.5f, ImVec2((kp0.x + kp1.x) * 0.5f, (kp0.y + kp1.y) * 0.5f), kbd, kWhiteCol);
    }

    dl->AddText(font, 13.5f, ImVec2(kp1.x + 7.0f, p0.y + (btnH - lblSz.y) * 0.5f),
                hovered ? kAmberCol : kWhiteCol, label);
    return clicked;
}

} // namespace

UiLayer::~UiLayer() {
    shutdown();
}

bool UiLayer::init(SDL_Window* window, void* glContext) {
    IMGUI_CHECKVERSION();
    ImGui::CreateContext();

    ImGuiIO& io = ImGui::GetIO();
    io.ConfigFlags |= ImGuiConfigFlags_NavEnableKeyboard;
    io.IniFilename = nullptr;

    ImGui::StyleColorsDark();
    ImGuiStyle& style = ImGui::GetStyle();
    style.WindowRounding = 10.0f;
    style.FrameRounding = 6.0f;
    style.WindowBorderSize = 1.0f;
    style.Colors[ImGuiCol_WindowBg] = ImVec4(0.06f, 0.12f, 0.15f, 0.80f);
    style.Colors[ImGuiCol_TitleBg] = ImVec4(0.06f, 0.16f, 0.20f, 0.90f);
    style.Colors[ImGuiCol_TitleBgActive] = ImVec4(0.075f, 0.22f, 0.26f, 0.95f);
    style.Colors[ImGuiCol_Border] = ImVec4(0.32f, 0.48f, 0.54f, 0.45f);
    style.Colors[ImGuiCol_Header] = ImVec4(0.14f, 0.34f, 0.42f, 0.72f);
    style.Colors[ImGuiCol_Button] = ImVec4(0.14f, 0.33f, 0.40f, 0.82f);
    style.Colors[ImGuiCol_ButtonHovered] = ImVec4(0.20f, 0.44f, 0.52f, 0.92f);

    loadSystemChineseFont();

    if (!ImGui_ImplSDL3_InitForOpenGL(window, glContext)) {
        shipaiLogError("ImGui_ImplSDL3_InitForOpenGL failed");
        return false;
    }
    if (!ImGui_ImplOpenGL3_Init("#version 450 core")) {
        shipaiLogError("ImGui_ImplOpenGL3_Init failed");
        ImGui_ImplSDL3_Shutdown();
        return false;
    }

    m_initialized = true;
    return true;
}

bool UiLayer::loadSystemChineseFont() {
    ImGuiIO& io = ImGui::GetIO();
    std::vector<fs::path> candidates;

#ifdef _WIN32
    const char* winDirEnv = std::getenv("WINDIR");
    const fs::path fontsDir = fs::path(winDirEnv && winDirEnv[0] != '\0' ? winDirEnv : "C:/Windows") / "Fonts";
    candidates.push_back(fontsDir / "msyh.ttc");
    candidates.push_back(fontsDir / "msyh.ttf");
    candidates.push_back(fontsDir / "simhei.ttf");
    candidates.push_back(fontsDir / "simsun.ttc");
#else
    if (const char* home = std::getenv("HOME")) {
        candidates.push_back(fs::path(home) / ".local/share/fonts/chinese.msyh.ttf");
    }
    candidates.push_back("/usr/share/fonts/wqy-zenhei-fonts/wqy-zenhei.ttc");
    candidates.push_back("/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc");
    candidates.push_back("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc");
    candidates.push_back("/usr/share/fonts/noto-cjk/NotoSansCJK-Regular.ttc");
    candidates.push_back("/usr/share/fonts/truetype/droid/DroidSansFallbackFull.ttf");
    candidates.push_back("/usr/share/fonts/google-droid-sans-fonts/DroidSansFallbackFull.ttf");
#endif

    std::error_code ec;
    for (const auto& p : candidates) {
        if (!fs::is_regular_file(p, ec)) {
            continue;
        }
        ImFont* font = io.Fonts->AddFontFromFileTTF(
            p.string().c_str(), 18.0f, nullptr, io.Fonts->GetGlyphRangesChineseFull());
        if (font) {
            m_loadedFontPath = p.string();
            shipaiLogInfo("Loaded system Chinese font (full CJK): %s", m_loadedFontPath.c_str());
            return true;
        }
    }

    shipaiLogWarn("No system Chinese font found; falling back to default ImGui font");
    io.Fonts->AddFontDefault();
    return false;
}

void UiLayer::shutdown() {
    if (!m_initialized) return;
    ImGui_ImplOpenGL3_Shutdown();
    ImGui_ImplSDL3_Shutdown();
    ImGui::DestroyContext();
    m_initialized = false;
}

void UiLayer::processEvent(const SDL_Event& event) {
    if (!m_initialized) return;
    if (m_mouseCaptured) {
        switch (event.type) {
        case SDL_EVENT_MOUSE_MOTION:
        case SDL_EVENT_MOUSE_BUTTON_DOWN:
        case SDL_EVENT_MOUSE_WHEEL:
            return;
        // Let SDL_EVENT_MOUSE_BUTTON_UP pass through so imgui_impl_sdl3 never leaves MouseButtonsDown stuck
        default:
            break;
        }
    }
    ImGui_ImplSDL3_ProcessEvent(&event);
}

void UiLayer::setMouseCaptured(bool captured) {
    m_mouseCaptured = captured;
    if (!m_initialized) return;
    ImGuiIO& io = ImGui::GetIO();
    if (captured) {
        io.ConfigFlags |= (ImGuiConfigFlags_NoMouse | ImGuiConfigFlags_NoMouseCursorChange);
        io.ConfigFlags &= ~ImGuiConfigFlags_NavEnableKeyboard;
        io.ClearInputMouse();
        io.AddMousePosEvent(-FLT_MAX, -FLT_MAX);
        ImGui::SetWindowFocus(nullptr);
    } else {
        io.ConfigFlags &= ~(ImGuiConfigFlags_NoMouse | ImGuiConfigFlags_NoMouseCursorChange);
        io.ConfigFlags |= ImGuiConfigFlags_NavEnableKeyboard;
        io.ClearInputMouse();
    }
}

void UiLayer::syncMousePos(float x, float y) {
    if (!m_initialized) return;
    ImGui::GetIO().AddMousePosEvent(x, y);
}

void UiLayer::recordCurrentWindowRect() {
    const ImVec2 pos = ImGui::GetWindowPos();
    const ImVec2 sz = ImGui::GetWindowSize();
    m_uiRects.push_back(UiRect{pos.x, pos.y, pos.x + sz.x, pos.y + sz.y});
}

bool UiLayer::isPointerOverUi() const {
    if (!m_initialized) return false;
    return ImGui::GetIO().WantCaptureMouse ||
           ImGui::IsWindowHovered(ImGuiHoveredFlags_AnyWindow | ImGuiHoveredFlags_AllowWhenBlockedByPopup) ||
           ImGui::IsAnyItemHovered() ||
           ImGui::IsAnyItemActive();
}

bool UiLayer::isPointOverUi(float x, float y) const {
    if (!m_initialized) return false;
    for (const auto& r : m_uiRects) {
        if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) {
            return true;
        }
    }
    if (ImGui::IsPopupOpen(nullptr, ImGuiPopupFlags_AnyPopupId | ImGuiPopupFlags_AnyPopupLevel)) {
        return true;
    }
    return isPointerOverUi();
}

void UiLayer::beginFrame() {
    if (!m_initialized) return;
    ImGui_ImplOpenGL3_NewFrame();
    ImGui_ImplSDL3_NewFrame();
    ImGui::NewFrame();
}

void UiLayer::buildHud(UiFrameState& state) {
    if (!m_initialized) return;
    m_uiRects.clear();
    if (!state.showHud) return;

    const bool hasWorldModal = state.world && state.world->activeModal() != ActiveModal::None;
    const bool anyModal = state.showMap || state.showFloorPlan || state.showViews || state.showHelp || hasWorldModal;

    if (!anyModal) {
        drawHudBackdrop();
        drawPlaceBadge(state);
        if (state.activeLiftFloor >= 0) {
            drawLiftBar(state);
        }
        drawTopRightBar(state);
        drawMiniMap(state);
        drawBottomToolbar(state);
        if (state.showDebug) {
            drawDebugWindow(state);
        }
        // Subtle center crosshair dot when pointer-locked in 1st-person mode
        if (state.mouseCaptured && state.avatar && state.avatar->firstPerson) {
            const ImGuiViewport* vp = ImGui::GetMainViewport();
            ImDrawList* fg = ImGui::GetForegroundDrawList();
            const ImVec2 center(vp->WorkPos.x + vp->WorkSize.x * 0.5f,
                                vp->WorkPos.y + vp->WorkSize.y * 0.5f);
            fg->AddCircleFilled(center, 3.0f, IM_COL32(0, 0, 0, 120));
            fg->AddCircleFilled(center, 2.0f, IM_COL32(255, 255, 255, 225));
        }
    }

    drawPromptsAndToast(state, anyModal);

    if (state.showMap) {
        drawCampusMap(state);
    } else if (state.showFloorPlan) {
        drawFloorPlan(state);
    } else if (state.showViews) {
        drawViewsModal(state);
    } else if (state.showHelp) {
        drawHelpModal(state);
    }
    drawModals(state);
}

void UiLayer::drawHudBackdrop() {
    const ImGuiViewport* vp = ImGui::GetMainViewport();
    ImDrawList* bg = ImGui::GetBackgroundDrawList();
    const float x0 = vp->WorkPos.x;
    const float y0 = vp->WorkPos.y;
    const float x1 = x0 + vp->WorkSize.x;
    const float y1 = y0 + vp->WorkSize.y;
    const float h = vp->WorkSize.y;

    bg->AddRectFilledMultiColor(ImVec2(x0, y0), ImVec2(x1, y0 + h * 0.21f),
                                IM_COL32(16, 45, 67, 82), IM_COL32(16, 45, 67, 82),
                                IM_COL32(16, 45, 67, 0), IM_COL32(16, 45, 67, 0));
    bg->AddRectFilledMultiColor(ImVec2(x0, y0 + h * 0.74f), ImVec2(x1, y1),
                                IM_COL32(19, 42, 63, 0), IM_COL32(19, 42, 63, 0),
                                IM_COL32(19, 42, 63, 78), IM_COL32(19, 42, 63, 78));
}

void UiLayer::drawPlaceBadge(const UiFrameState& state) {
    const ImGuiViewport* vp = ImGui::GetMainViewport();
    ImDrawList* bg = ImGui::GetBackgroundDrawList();
    ImFont* font = ImGui::GetFont();

    const float padX = vp->WorkPos.x + 26.0f;
    const float padY = vp->WorkPos.y + 22.0f;
    constexpr float kCrestRad = 28.0f;
    const ImVec2 crestCtr(padX + kCrestRad, padY + kCrestRad);

    bg->AddCircleFilled(ImVec2(crestCtr.x, crestCtr.y + 2.0f), kCrestRad, IM_COL32(0, 43, 57, 68), 48);
    bg->AddCircleFilled(crestCtr, kCrestRad, IM_COL32(17, 68, 82, 214), 48);
    bg->AddCircle(crestCtr, kCrestRad, IM_COL32(255, 255, 255, 108), 48, 1.3f);
    drawCrestIcon(bg, crestCtr, 39.0f, IM_COL32(255, 228, 151, 255));

    const float textX = padX + kCrestRad * 2.0f + 15.0f;
    drawShadowText(bg, font, 13.0f, ImVec2(textX, padY + 5.0f), "华师附中 · 石牌校区",
                   IM_COL32(246, 250, 252, 235));
    const char* name = state.placeName.empty() ? "聚清园" : state.placeName.c_str();
    drawShadowText(bg, font, 27.0f, ImVec2(textX, padY + 23.0f), name, kWhiteCol);
}

void UiLayer::drawLiftBar(UiFrameState& state) {
    const ImGuiViewport* vp = ImGui::GetMainViewport();
    ImGui::SetNextWindowPos(ImVec2(vp->WorkPos.x + 26.0f, vp->WorkPos.y + 92.0f), ImGuiCond_Always);
    ImGui::PushStyleVar(ImGuiStyleVar_WindowRounding, 22.0f);
    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, ImVec2(7.0f, 6.0f));
    ImGui::PushStyleVar(ImGuiStyleVar_WindowBorderSize, 1.0f);
    ImGui::PushStyleColor(ImGuiCol_WindowBg, ImVec4(0.075f, 0.180f, 0.216f, 0.84f));
    ImGui::PushStyleColor(ImGuiCol_Border, ImVec4(1.0f, 1.0f, 1.0f, 0.22f));

    constexpr ImGuiWindowFlags kFlags =
        ImGuiWindowFlags_NoDecoration | ImGuiWindowFlags_AlwaysAutoResize |
        ImGuiWindowFlags_NoMove | ImGuiWindowFlags_NoSavedSettings |
        ImGuiWindowFlags_NoFocusOnAppearing;

    if (ImGui::Begin("##LiftFloorBar", nullptr, kFlags)) {
        ImGui::PushStyleVar(ImGuiStyleVar_FrameRounding, 15.0f);
        ImGui::PushStyleVar(ImGuiStyleVar_ItemSpacing, ImVec2(5.0f, 0.0f));
        for (int f = 1; f <= 6; ++f) {
            const bool active = (state.activeLiftFloor == f - 1);
            ImGui::PushStyleColor(ImGuiCol_Button, active
                ? ImVec4(0.765f, 0.475f, 0.204f, 0.96f)
                : ImVec4(1.0f, 1.0f, 1.0f, 0.08f));
            ImGui::PushStyleColor(ImGuiCol_ButtonHovered, active
                ? ImVec4(0.84f, 0.54f, 0.26f, 1.0f)
                : ImVec4(1.0f, 1.0f, 1.0f, 0.20f));
            char label[8];
            std::snprintf(label, sizeof(label), "%dF", f);
            if (ImGui::Button(label, ImVec2(34.0f, 30.0f))) {
                state.requestLiftFloor = f;
                state.requestUiClick = true;
            }
            ImGui::PopStyleColor(2);
            ImGui::SameLine();
        }
        ImGui::PushStyleColor(ImGuiCol_Button, ImVec4(0.106f, 0.361f, 0.349f, 0.95f));
        ImGui::PushStyleColor(ImGuiCol_ButtonHovered, ImVec4(0.145f, 0.460f, 0.440f, 1.0f));
        if (ImGui::Button("转向厅门", ImVec2(76.0f, 30.0f))) {
            state.requestFaceLiftDoor = true;
            state.requestUiClick = true;
        }
        ImGui::PopStyleColor(2);
        ImGui::PopStyleVar(2);
    }
    recordCurrentWindowRect();
    ImGui::End();
    ImGui::PopStyleColor(2);
    ImGui::PopStyleVar(3);
}

void UiLayer::drawTopRightBar(UiFrameState& state) {
    const ImGuiViewport* vp = ImGui::GetMainViewport();
    ImGui::SetNextWindowPos(ImVec2(vp->WorkPos.x + vp->WorkSize.x - 24.0f, vp->WorkPos.y + 22.0f),
                            ImGuiCond_Always, ImVec2(1.0f, 0.0f));
    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, ImVec2(0.0f, 0.0f));
    ImGui::PushStyleVar(ImGuiStyleVar_WindowBorderSize, 0.0f);
    ImGui::PushStyleVar(ImGuiStyleVar_ItemSpacing, ImVec2(8.0f, 0.0f));
    ImGui::PushStyleColor(ImGuiCol_WindowBg, ImVec4(0.0f, 0.0f, 0.0f, 0.0f));

    constexpr ImGuiWindowFlags kFlags =
        ImGuiWindowFlags_NoDecoration | ImGuiWindowFlags_AlwaysAutoResize |
        ImGuiWindowFlags_NoMove | ImGuiWindowFlags_NoSavedSettings |
        ImGuiWindowFlags_NoFocusOnAppearing | ImGuiWindowFlags_NoNav;

    if (ImGui::Begin("##TopRightBar", nullptr, kFlags)) {
        ImDrawList* dl = ImGui::GetWindowDrawList();
        ImFont* font = ImGui::GetFont();

        // Weather & time pill
        static const char* kWeatherLabels[] = {"晴朗  09:40", "落日  17:42", "阵雨  15:10", "雨夜  20:15"};
        const int wIdx = std::clamp(state.weatherMode, 0, 3);
        const char* wLabel = kWeatherLabels[wIdx];
        const ImVec2 lblSz = font->CalcTextSizeA(14.0f, FLT_MAX, 0.0f, wLabel);
        constexpr float kBtnH = 40.0f;
        const float wPillW = 42.0f + lblSz.x + 14.0f;
        const ImVec2 wp0 = ImGui::GetCursorScreenPos();
        const ImVec2 wp1(wp0.x + wPillW, wp0.y + kBtnH);
        if (ImGui::InvisibleButton("##WeatherPill", ImVec2(wPillW, kBtnH))) {
            state.requestCycleWeather = true;
            state.requestUiClick = true;
        }
        const bool wHover = ImGui::IsItemHovered();
        dl->AddRectFilled(wp0, wp1, wHover ? kGlassBgHover : kGlassBg, 20.0f);
        dl->AddRect(wp0, wp1, wHover ? IM_COL32(255, 225, 154, 150) : kGlassBorder, 20.0f, 0, 1.1f);
        drawWeatherIcon(dl, ImVec2(wp0.x + 22.0f, wp0.y + kBtnH * 0.5f), 20.0f, wIdx, kAmberCol);
        dl->AddText(font, 14.0f, ImVec2(wp0.x + 38.0f, wp0.y + (kBtnH - lblSz.y) * 0.5f), kWhiteCol, wLabel);
        if (wHover) ImGui::SetTooltip("切换天气 (T / 1-4)");

        // 4 circular glass icon buttons
        auto iconBtn = [&](const char* id, bool active, const char* tip, auto&& drawFn) -> bool {
            ImGui::SameLine();
            const ImVec2 ip0 = ImGui::GetCursorScreenPos();
            const ImVec2 ip1(ip0.x + kBtnH, ip0.y + kBtnH);
            const ImVec2 ctr(ip0.x + kBtnH * 0.5f, ip0.y + kBtnH * 0.5f);
            const bool clicked = ImGui::InvisibleButton(id, ImVec2(kBtnH, kBtnH));
            const bool hov = ImGui::IsItemHovered();
            dl->AddCircleFilled(ctr, kBtnH * 0.5f, hov ? kGlassBgHover : kGlassBg, 28);
            dl->AddCircle(ctr, kBtnH * 0.5f,
                          active ? IM_COL32(255, 225, 154, 190) : (hov ? IM_COL32(255, 255, 255, 120) : kGlassBorder),
                          28, active ? 1.5f : 1.1f);
            drawFn(ctr, active ? kAmberCol : kWhiteCol);
            if (hov) ImGui::SetTooltip("%s", tip);
            return clicked;
        };

        const bool flyOn = state.avatar && state.avatar->flyMode;
        if (iconBtn("##BtnAerial", flyOn, flyOn ? "退出俯瞰飞行 (V)" : "俯瞰飞行 (V)",
                    [&](const ImVec2& c, ImU32 col) { drawLayersIcon(dl, c, 20.0f, col); })) {
            state.requestToggleFly = true;
            state.requestUiClick = true;
        }
        if (iconBtn("##BtnSound", !state.audioMuted, state.audioMuted ? "开启环境音 (B)" : "静音环境音 (B)",
                    [&](const ImVec2& c, ImU32 col) { drawSpeakerIcon(dl, c, 20.0f, state.audioMuted, col); })) {
            state.requestToggleMute = true;
        }
        if (iconBtn("##BtnFull", state.isFullscreen, state.isFullscreen ? "退出全屏 (F11)" : "全屏显示 (F11)",
                    [&](const ImVec2& c, ImU32 col) { drawFullscreenIcon(dl, c, 20.0f, state.isFullscreen, col); })) {
            state.requestToggleFullscreen = true;
            state.requestUiClick = true;
        }
        if (iconBtn("##BtnDebug", state.showDebug, state.showDebug ? "隐藏调试信息 (F3)" : "显示调试信息 (F3)",
                    [&](const ImVec2& c, ImU32 col) { drawDebugIcon(dl, c, 20.0f, col); })) {
            state.requestToggleDebug = true;
            state.requestUiClick = true;
        }
    }
    recordCurrentWindowRect();
    ImGui::End();
    ImGui::PopStyleColor();
    ImGui::PopStyleVar(3);
}

void UiLayer::drawBottomToolbar(UiFrameState& state) {
    const ImGuiViewport* vp = ImGui::GetMainViewport();
    ImGui::SetNextWindowPos(ImVec2(vp->WorkPos.x + vp->WorkSize.x - 24.0f, vp->WorkPos.y + vp->WorkSize.y - 24.0f),
                            ImGuiCond_Always, ImVec2(1.0f, 1.0f));
    ImGui::PushStyleVar(ImGuiStyleVar_WindowRounding, 23.0f);
    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, ImVec2(8.0f, 4.0f));
    ImGui::PushStyleVar(ImGuiStyleVar_WindowBorderSize, 1.1f);
    ImGui::PushStyleVar(ImGuiStyleVar_ItemSpacing, ImVec2(2.0f, 0.0f));
    ImGui::PushStyleColor(ImGuiCol_WindowBg, ImVec4(0.075f, 0.180f, 0.216f, 0.82f));
    ImGui::PushStyleColor(ImGuiCol_Border, ImVec4(1.0f, 1.0f, 1.0f, 0.22f));

    constexpr ImGuiWindowFlags kFlags =
        ImGuiWindowFlags_NoDecoration | ImGuiWindowFlags_AlwaysAutoResize |
        ImGuiWindowFlags_NoMove | ImGuiWindowFlags_NoSavedSettings |
        ImGuiWindowFlags_NoFocusOnAppearing | ImGuiWindowFlags_NoNav;

    if (ImGui::Begin("##BottomToolbar", nullptr, kFlags)) {
        ImDrawList* dl = ImGui::GetWindowDrawList();
        ImFont* font = ImGui::GetFont();
        const bool fp = state.avatar && state.avatar->firstPerson;

        if (drawToolButton(dl, font, "##ToolCam", "C", fp ? "第一人称" : "第三人称")) {
            state.requestToggleFirstPerson = true;
            state.requestUiClick = true;
        }
        ImGui::SameLine();
        if (drawToolButton(dl, font, "##ToolViews", "P", "实景机位")) {
            state.requestToggleViews = true;
            state.requestUiClick = true;
        }
        ImGui::SameLine();
        if (drawToolButton(dl, font, "##ToolMap", "M", "校园地图")) {
            state.requestToggleMap = true;
            state.requestUiClick = true;
        }
        ImGui::SameLine();
        if (drawToolButton(dl, font, "##ToolPlan", "L", "楼层图")) {
            state.requestToggleFloorPlan = true;
            state.requestUiClick = true;
        }
        ImGui::SameLine();
        if (drawToolButton(dl, font, "##ToolHelp", "?", "操作")) {
            state.requestToggleHelp = true;
            state.requestUiClick = true;
        }
    }
    recordCurrentWindowRect();
    ImGui::End();
    ImGui::PopStyleColor(2);
    ImGui::PopStyleVar(4);
}

void UiLayer::drawPromptsAndToast(UiFrameState& state, bool anyModal) {
    const ImGuiViewport* vp = ImGui::GetMainViewport();
    ImDrawList* fg = ImGui::GetForegroundDrawList();
    ImFont* font = ImGui::GetFont();

    // Top-center floating toast pill (never blocks clicks)
    if (!state.toastText.empty() && !anyModal) {
        const ImVec2 sz = font->CalcTextSizeA(14.5f, FLT_MAX, 0.0f, state.toastText.c_str());
        const ImVec2 ctr(vp->WorkPos.x + vp->WorkSize.x * 0.5f, vp->WorkPos.y + vp->WorkSize.y * 0.13f);
        const ImVec2 p0(ctr.x - sz.x * 0.5f - 18.0f, ctr.y - sz.y * 0.5f - 9.0f);
        const ImVec2 p1(ctr.x + sz.x * 0.5f + 18.0f, ctr.y + sz.y * 0.5f + 9.0f);
        fg->AddRectFilled(p0, p1, IM_COL32(19, 46, 55, 224), 20.0f);
        fg->AddRect(p0, p1, kGlassBorder, 20.0f, 0, 1.1f);
        fg->AddText(font, 14.5f, ImVec2(ctr.x - sz.x * 0.5f, ctr.y - sz.y * 0.5f), kWhiteCol,
                    state.toastText.c_str());
    }

    if (anyModal) return;

    // Interactive prompt pill (bottom-center elevated above tip)
    if (!state.prompt.text.empty()) {
        ImGui::SetNextWindowPos(ImVec2(vp->WorkPos.x + vp->WorkSize.x * 0.5f,
                                       vp->WorkPos.y + vp->WorkSize.y - 82.0f),
                                ImGuiCond_Always, ImVec2(0.5f, 0.5f));
        ImGui::PushStyleVar(ImGuiStyleVar_WindowRounding, 22.0f);
        ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, ImVec2(14.0f, 8.0f));
        ImGui::PushStyleVar(ImGuiStyleVar_WindowBorderSize, 1.1f);
        ImGui::PushStyleColor(ImGuiCol_WindowBg, ImVec4(0.075f, 0.180f, 0.216f, 0.88f));
        ImGui::PushStyleColor(ImGuiCol_Border, ImVec4(1.0f, 0.882f, 0.604f, 0.55f));
        if (ImGui::Begin("##Prompt", nullptr,
                         ImGuiWindowFlags_NoDecoration | ImGuiWindowFlags_AlwaysAutoResize |
                         ImGuiWindowFlags_NoMove | ImGuiWindowFlags_NoSavedSettings |
                         ImGuiWindowFlags_NoFocusOnAppearing)) {
            if (state.prompt.kind == InteractPrompt::Kind::Lift) {
                ImGui::TextColored(ImVec4(1.0f, 0.882f, 0.604f, 1.0f), "%s", state.prompt.text.c_str());
                ImGui::SameLine();
                for (int f = 1; f <= 6; ++f) {
                    char buf[8];
                    std::snprintf(buf, sizeof(buf), "%dF", f);
                    if (ImGui::SmallButton(buf)) state.requestLiftFloor = f;
                    if (f < 6) ImGui::SameLine();
                }
            } else {
                ImGui::PushStyleColor(ImGuiCol_Button, ImVec4(0.0f, 0.0f, 0.0f, 0.0f));
                ImGui::PushStyleColor(ImGuiCol_ButtonHovered, ImVec4(1.0f, 1.0f, 1.0f, 0.10f));
                ImGui::PushStyleColor(ImGuiCol_Text, ImVec4(1.0f, 0.882f, 0.604f, 1.0f));
                if (ImGui::Button(state.prompt.text.c_str())) {
                    state.requestInteract = true;
                    state.requestUiClick = true;
                }
                ImGui::PopStyleColor(3);
            }
        }
        recordCurrentWindowRect();
        ImGui::End();
        ImGui::PopStyleColor(2);
        ImGui::PopStyleVar(3);
    } else {
        // Subtle non-blocking hint pill matching Web #tip
        const char* hint = state.mouseCaptured
            ? "WASD 移动  ·  Shift 奔跑  ·  按 ESC 释放鼠标"
            : "WASD 移动  ·  单击锁定鼠标  ·  ESC 释放";
        const ImVec2 sz = font->CalcTextSizeA(13.0f, FLT_MAX, 0.0f, hint);
        const ImVec2 ctr(vp->WorkPos.x + vp->WorkSize.x * 0.5f, vp->WorkPos.y + vp->WorkSize.y - 38.0f);
        const ImVec2 p0(ctr.x - sz.x * 0.5f - 16.0f, ctr.y - sz.y * 0.5f - 8.0f);
        const ImVec2 p1(ctr.x + sz.x * 0.5f + 16.0f, ctr.y + sz.y * 0.5f + 8.0f);
        fg->AddRectFilled(p0, p1, IM_COL32(19, 46, 55, 192), 18.0f);
        fg->AddRect(p0, p1, IM_COL32(255, 255, 255, 44), 18.0f, 0, 1.0f);
        fg->AddText(font, 13.0f, ImVec2(ctr.x - sz.x * 0.5f, ctr.y - sz.y * 0.5f),
                    IM_COL32(246, 248, 250, 232), hint);
    }
}

void UiLayer::drawDebugWindow(UiFrameState& state) {
    const ImGuiViewport* vp = ImGui::GetMainViewport();
    ImGui::SetNextWindowPos(ImVec2(vp->WorkPos.x + vp->WorkSize.x - 24.0f, vp->WorkPos.y + 72.0f),
                            ImGuiCond_FirstUseEver, ImVec2(1.0f, 0.0f));
    ImGui::SetNextWindowBgAlpha(0.76f);
    constexpr ImGuiWindowFlags kDebugFlags =
        ImGuiWindowFlags_AlwaysAutoResize | ImGuiWindowFlags_NoSavedSettings |
        ImGuiWindowFlags_NoFocusOnAppearing;

    if (ImGui::Begin("调试信息 (F3 关闭)", &state.showDebug, kDebugFlags)) {
        ImGui::Text("FPS: %.1f (%.2f ms) | 资源: %s",
                    state.fps, state.frameMs, state.assetSourceLabel);
        if (state.renderStats) {
            const auto& rs = *state.renderStats;
            ImGui::Text("Lv.2: %u 实例 -> %.2fM 顶点 (%.2f ms)",
                        rs.lv2Instances, static_cast<double>(rs.lv2ExpandedVerts) / 1e6, rs.lv2ExpandMs);
            ImGui::Text("节点: 绘制 %u / 剔除 %u | 阴影: %u | GL错: %u",
                        rs.drawnNodes, rs.culledNodes, rs.shadowDrawCalls, rs.glErrorCount);
            ImGui::Text("学生: %u/%u | %dxMSAA %s %s | 反射:%s",
                        rs.activeStudents, rs.totalStudents, rs.msaaSamples,
                        rs.gtaoActive ? "GTAO" : "无AO",
                        rs.bloomActive ? "Bloom" : "无Bloom",
                        rs.mirrorReflectActive ? "镜面4x" : (rs.waterReflectActive ? "荷塘" : "探针"));
        }
        if (state.avatar) {
            ImGui::Text("坐标: (%.1f, %.2f, %.1f) | %s",
                        state.avatar->pos.x, state.avatar->pos.y, state.avatar->pos.z,
                        state.avatar->flyMode ? "飞行" : "步行");
        }

        ImGui::Separator();

        if (state.views && !state.views->empty()) {
            const int cur = (state.currentViewIndex >= 0 &&
                             state.currentViewIndex < static_cast<int>(state.views->size()))
                ? state.currentViewIndex : 0;
            const auto& curVp = (*state.views)[cur];
            ImGui::Text("机位 [%d/%zu]: %s", cur + 1, state.views->size(), curVp.name.c_str());
            if (ImGui::SmallButton("上一机位 [")) {
                state.requestSelectView = true;
                state.requestedViewIndex = (cur - 1 + static_cast<int>(state.views->size())) %
                                           static_cast<int>(state.views->size());
                state.requestUiClick = true;
            }
            ImGui::SameLine();
            if (ImGui::SmallButton("下一机位 ]")) {
                state.requestSelectView = true;
                state.requestedViewIndex = (cur + 1) % static_cast<int>(state.views->size());
                state.requestUiClick = true;
            }
            ImGui::SameLine();
            if (ImGui::SmallButton("回聚清园 (R)")) {
                state.requestReturnHome = true;
                state.requestUiClick = true;
            }
        }

        if (ImGui::SmallButton("重载着色器 (F5)")) {
            state.requestReloadShaders = true;
            state.requestUiClick = true;
        }
        ImGui::SameLine();
        bool gtao = state.gtaoEnabled;
        if (ImGui::Checkbox("GTAO", &gtao)) state.requestToggleGtao = true;
        ImGui::SameLine();
        bool bloom = state.bloomEnabled;
        if (ImGui::Checkbox("Bloom", &bloom)) state.requestToggleBloom = true;

        if (ImGui::SmallButton("场景事件")) {
            if (state.world) state.world->setActiveModal(ActiveModal::Events);
            state.requestUiClick = true;
        }
        ImGui::SameLine();
        if (ImGui::SmallButton("隐藏界面 (H)")) {
            state.showHud = false;
        }
        if (!state.mouseCaptured) {
            ImGui::SameLine();
            if (ImGui::SmallButton("退出程序")) {
                state.requestQuit = true;
            }
        }
    }
    recordCurrentWindowRect();
    ImGui::End();
}

void UiLayer::drawMiniMap(UiFrameState& state) {
    if (!state.sites || !state.avatar) return;
    const ImGuiViewport* vp = ImGui::GetMainViewport();

    constexpr float kDiam = 164.0f;
    constexpr float kRad = kDiam * 0.5f;
    constexpr float kPad = 8.0f;

    ImGui::SetNextWindowPos(ImVec2(vp->WorkPos.x + 22.0f, vp->WorkPos.y + vp->WorkSize.y - 20.0f),
                            ImGuiCond_Always, ImVec2(0.0f, 1.0f));
    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, ImVec2(kPad, kPad));
    ImGui::PushStyleVar(ImGuiStyleVar_WindowBorderSize, 0.0f);
    ImGui::PushStyleColor(ImGuiCol_WindowBg, ImVec4(0.0f, 0.0f, 0.0f, 0.0f));

    constexpr ImGuiWindowFlags kMiniFlags =
        ImGuiWindowFlags_NoDecoration | ImGuiWindowFlags_AlwaysAutoResize |
        ImGuiWindowFlags_NoMove | ImGuiWindowFlags_NoSavedSettings |
        ImGuiWindowFlags_NoFocusOnAppearing | ImGuiWindowFlags_NoBringToFrontOnFocus |
        ImGuiWindowFlags_NoNav;

    if (ImGui::Begin("##MiniMapOverlay", nullptr, kMiniFlags)) {
        ImDrawList* dl = ImGui::GetWindowDrawList();
        ImFont* font = ImGui::GetFont();
        const ImVec2 p0 = ImGui::GetCursorScreenPos();
        const ImVec2 p1(p0.x + kDiam, p0.y + kDiam);
        const ImVec2 center(p0.x + kRad, p0.y + kRad);

        ImGui::InvisibleButton("##MiniMapBtn", ImVec2(kDiam, kDiam));
        const bool hovered = ImGui::IsItemHovered();
        if (ImGui::IsItemClicked(ImGuiMouseButton_Left)) {
            state.requestToggleMap = true;
            state.requestUiClick = true;
        }

        // Soft outer shadow ring matching Web radar look
        dl->AddCircleFilled(center, kRad + 5.0f, IM_COL32(20, 62, 68, 118), 64);

        const float px = state.avatar->pos.x;
        const float pz = state.avatar->pos.z;
        const float halfUv = (kMiniMapSpan * 0.5f) / kCampusBaseSpan;
        const ImVec2 centerUv = campusWorldToUv(px, pz);
        const ImVec2 uv0(centerUv.x - halfUv, centerUv.y - halfUv);
        const ImVec2 uv1(centerUv.x + halfUv, centerUv.y + halfUv);

        if (state.mapCampusTex.handle != 0) {
            dl->AddImageRounded(static_cast<ImTextureID>(state.mapCampusTex.handle),
                                p0, p1, uv0, uv1, IM_COL32_WHITE, kRad);
        } else {
            dl->AddCircleFilled(center, kRad, IM_COL32(197, 218, 188, 240), 64);
        }

        // Nearby site markers & landmark names
        const float pxPerMeter = kDiam / kMiniMapSpan;
        for (std::size_t i = 0; i < state.sites->size(); ++i) {
            const auto& s = (*state.sites)[i];
            const float dx = s.mapXz.x - px;
            const float dz = s.mapXz.y - pz;
            const ImVec2 pt(center.x + dx * pxPerMeter, center.y + dz * pxPerMeter);
            const float distPx = std::hypot(pt.x - center.x, pt.y - center.y);
            if (distPx > kRad - 9.0f) continue;

            const bool done = isSiteCollected(state, i);
            dl->AddCircleFilled(pt, 5.2f, IM_COL32(255, 255, 255, 248), 16);
            dl->AddCircleFilled(pt, 4.0f, done ? IM_COL32(25, 117, 102, 255) : IM_COL32(197, 116, 54, 255), 16);
            if (done) {
                drawCenteredText(dl, font, 9.0f, pt, "✓", IM_COL32(255, 255, 255, 255));
            } else {
                dl->AddCircleFilled(pt, 1.3f, IM_COL32(255, 255, 255, 255), 10);
            }

            if ((i < 7 || i >= 24) && std::hypot(dx, dz) < 55.0f && distPx < kRad - 20.0f) {
                drawOutlinedText(dl, font, 12.0f, ImVec2(pt.x, pt.y + 11.5f),
                                 s.name.c_str(), IM_COL32(49, 86, 87, 255), IM_COL32(249, 246, 232, 245));
            }
        }

        // Player vision cone & arrow centered on radar
        drawPlayerArrow(dl, center, state.avatar->yaw, 1.15f, true,
                        IM_COL32(11, 76, 116, 255), IM_COL32(22, 88, 114, 56));

        // Crisp white bezel ring + hover highlight
        dl->AddCircle(center, kRad, IM_COL32(255, 255, 255, 250), 64, 3.0f);
        if (hovered) {
            dl->AddCircle(center, kRad + 2.5f, IM_COL32(255, 225, 154, 235), 64, 2.0f);
        }

        // North compass pill at top of ring
        const ImVec2 northCtr(center.x, p0.y + 11.5f);
        dl->AddCircleFilled(northCtr, 9.5f, IM_COL32(49, 86, 87, 245), 24);
        dl->AddCircle(northCtr, 9.5f, IM_COL32(255, 255, 255, 200), 24, 1.2f);
        drawCenteredText(dl, font, 12.0f, northCtr, "N", IM_COL32(255, 255, 255, 255));

        // Single centered Web-style footprint capsule below radar
        ImGui::Dummy(ImVec2(kDiam, 6.0f));
        const int collected = countCollectedSites(state);
        const int total = static_cast<int>(state.sites->size());
        char scoreBuf[24];
        std::snprintf(scoreBuf, sizeof(scoreBuf), "%d / %d", collected, total);
        const ImVec2 lblSz = font->CalcTextSizeA(12.5f, FLT_MAX, 0.0f, "足迹 ");
        const ImVec2 numSz = font->CalcTextSizeA(13.5f, FLT_MAX, 0.0f, scoreBuf);
        const float pillW = 24.0f + lblSz.x + numSz.x + 18.0f;
        const float pillH = 26.0f;
        ImGui::SetCursorPosX(ImGui::GetCursorPosX() + (kDiam - pillW) * 0.5f);
        const ImVec2 fp0 = ImGui::GetCursorScreenPos();
        const ImVec2 fp1(fp0.x + pillW, fp0.y + pillH);
        const bool pillClick = ImGui::InvisibleButton("##FootprintPill", ImVec2(pillW, pillH));
        const bool pillHover = ImGui::IsItemHovered();
        if (pillClick) {
            state.requestToggleMap = true;
            state.requestUiClick = true;
        }
        dl->AddRectFilled(fp0, fp1, (pillHover || hovered) ? kGlassBgHover : kGlassBg, 13.0f);
        dl->AddRect(fp0, fp1, (pillHover || hovered) ? IM_COL32(255, 225, 154, 170) : kGlassBorder, 13.0f, 0, 1.0f);
        drawPinIcon(dl, ImVec2(fp0.x + 15.0f, fp0.y + pillH * 0.5f), 14.0f, kAmberCol);
        dl->AddText(font, 12.5f, ImVec2(fp0.x + 26.0f, fp0.y + (pillH - lblSz.y) * 0.5f), kWhiteCol, "足迹 ");
        dl->AddText(font, 13.5f, ImVec2(fp0.x + 26.0f + lblSz.x, fp0.y + (pillH - numSz.y) * 0.5f), kAmberCol, scoreBuf);

        if (hovered || pillHover) {
            ImGui::SetTooltip("点击打开校园地图 (M)");
        }
    }
    recordCurrentWindowRect();
    ImGui::End();

    ImGui::PopStyleColor();
    ImGui::PopStyleVar(2);
}

void UiLayer::drawCampusMap(UiFrameState& state) {
    if (!state.sites || !state.avatar) return;
    const ImGuiViewport* vp = ImGui::GetMainViewport();

    const float winW = std::min(980.0f, vp->WorkSize.x * 0.92f);
    const float winH = std::min(680.0f, vp->WorkSize.y * 0.88f);
    ImGui::SetNextWindowPos(ImVec2(vp->WorkPos.x + vp->WorkSize.x * 0.5f,
                                   vp->WorkPos.y + vp->WorkSize.y * 0.5f),
                            ImGuiCond_Always, ImVec2(0.5f, 0.5f));
    ImGui::SetNextWindowSize(ImVec2(winW, winH), ImGuiCond_Always);

    pushPaperSheetTheme();
    constexpr ImGuiWindowFlags kMapFlags =
        ImGuiWindowFlags_NoResize | ImGuiWindowFlags_NoMove |
        ImGuiWindowFlags_NoCollapse | ImGuiWindowFlags_NoSavedSettings;

    ImGui::PushStyleColor(ImGuiCol_Text, ImVec4(0.98f, 0.97f, 0.92f, 1.0f));
    const bool open = ImGui::Begin("校园导览地图 · 华师附中石牌校区", &state.showMap, kMapFlags);
    ImGui::PopStyleColor();

    if (open) {
        const int collected = countCollectedSites(state);
        const int total = static_cast<int>(state.sites->size());

        // Header action bar
        ImGui::Text("点击编号或地点前往  ·  已收集 %d / %d 枚足迹  ·  滚轮缩放 / 拖拽平移", collected, total);
        ImGui::SameLine(ImGui::GetWindowContentRegionMax().x - 248.0f);
        if (ImGui::Button("重置缩放")) {
            m_mapZoom = 1.0f;
            m_mapPan = glm::vec2(0.0f, 0.0f);
        }
        ImGui::SameLine();
        if (ImGui::Button("楼层图 (L)")) {
            state.requestToggleFloorPlan = true;
            state.requestUiClick = true;
        }
        ImGui::SameLine();
        if (ImGui::Button("关闭")) {
            state.showMap = false;
            state.requestUiClick = true;
        }
        ImGui::Separator();

        const ImVec2 avail = ImGui::GetContentRegionAvail();
        const float listW = std::clamp(avail.x * 0.34f, 250.0f, 325.0f);
        const float canvasW = std::max(260.0f, avail.x - listW - 14.0f);
        const float canvasH = std::max(260.0f, avail.y - 4.0f);

        // Left interactive canvas
        ImGui::BeginGroup();
        ImDrawList* dl = ImGui::GetWindowDrawList();
        ImFont* font = ImGui::GetFont();
        const ImVec2 p0 = ImGui::GetCursorScreenPos();
        const ImVec2 p1(p0.x + canvasW, p0.y + canvasH);
        const ImVec2 canvasCenter((p0.x + p1.x) * 0.5f, (p0.y + p1.y) * 0.5f);

        ImGui::InvisibleButton("##CampusAtlasCanvas", ImVec2(canvasW, canvasH),
                               ImGuiButtonFlags_MouseButtonLeft | ImGuiButtonFlags_MouseButtonRight |
                                   ImGuiButtonFlags_MouseButtonMiddle);
        const bool canvasHovered = ImGui::IsItemHovered();
        const bool canvasActive = ImGui::IsItemActive();
        ImGuiIO& io = ImGui::GetIO();

        const float viewSidePx = std::min(canvasW, canvasH);
        auto computePxPerMeter = [&]() { return (viewSidePx / kCampusAtlasSpan) * m_mapZoom; };

        auto clampPan = [&]() {
            const float ppm = computePxPerMeter();
            const float halfViewWorldW = (canvasW * 0.5f) / ppm;
            const float halfViewWorldH = (canvasH * 0.5f) / ppm;
            const float baseHalf = kCampusBaseSpan * 0.5f;
            const float maxPanX = std::max(0.0f, baseHalf - halfViewWorldW);
            const float maxPanZ = std::max(0.0f, baseHalf - halfViewWorldH);
            m_mapPan.x = std::clamp(m_mapPan.x, -maxPanX, maxPanX);
            m_mapPan.y = std::clamp(m_mapPan.y, -maxPanZ, maxPanZ);
        };

        auto screenToWorld = [&](const ImVec2& sp) -> glm::vec2 {
            const float ppm = computePxPerMeter();
            return glm::vec2(kCampusCenterX + m_mapPan.x + (sp.x - canvasCenter.x) / ppm,
                             kCampusCenterZ + m_mapPan.y + (sp.y - canvasCenter.y) / ppm);
        };

        auto worldToScreen = [&](float wx, float wz) -> ImVec2 {
            const float ppm = computePxPerMeter();
            return ImVec2(canvasCenter.x + (wx - (kCampusCenterX + m_mapPan.x)) * ppm,
                          canvasCenter.y + (wz - (kCampusCenterZ + m_mapPan.y)) * ppm);
        };

        if (canvasHovered && std::fabs(io.MouseWheel) > 0.01f) {
            const glm::vec2 anchorWorld = screenToWorld(io.MousePos);
            m_mapZoom = std::clamp(m_mapZoom * std::pow(1.18f, io.MouseWheel), 1.0f, 4.0f);
            const float ppmAfter = computePxPerMeter();
            m_mapPan.x = anchorWorld.x - kCampusCenterX - (io.MousePos.x - canvasCenter.x) / ppmAfter;
            m_mapPan.y = anchorWorld.y - kCampusCenterZ - (io.MousePos.y - canvasCenter.y) / ppmAfter;
            clampPan();
        }

        if (ImGui::IsItemActivated()) {
            m_mapDragging = true;
            m_mapPressPos = glm::vec2(io.MousePos.x, io.MousePos.y);
        }
        bool isClickRelease = false;
        if (m_mapDragging) {
            const bool anyDown = ImGui::IsMouseDown(ImGuiMouseButton_Left) ||
                                 ImGui::IsMouseDown(ImGuiMouseButton_Right) ||
                                 ImGui::IsMouseDown(ImGuiMouseButton_Middle);
            if (anyDown && canvasActive) {
                const float ppm = computePxPerMeter();
                m_mapPan.x -= io.MouseDelta.x / ppm;
                m_mapPan.y -= io.MouseDelta.y / ppm;
                clampPan();
            } else {
                const float moved = std::hypot(io.MousePos.x - m_mapPressPos.x, io.MousePos.y - m_mapPressPos.y);
                if (ImGui::IsMouseReleased(ImGuiMouseButton_Left) && moved < 5.0f) {
                    isClickRelease = true;
                }
                m_mapDragging = false;
            }
        }
        clampPan();

        dl->PushClipRect(p0, p1, true);
        dl->AddRectFilled(p0, p1, IM_COL32(227, 228, 212, 255), 10.0f);

        const glm::vec2 tlWorld = screenToWorld(p0);
        const glm::vec2 brWorld = screenToWorld(p1);
        const ImVec2 uv0 = campusWorldToUv(tlWorld.x, tlWorld.y);
        const ImVec2 uv1 = campusWorldToUv(brWorld.x, brWorld.y);
        if (state.mapCampusTex.handle != 0) {
            dl->AddImageRounded(static_cast<ImTextureID>(state.mapCampusTex.handle),
                                p0, p1, uv0, uv1, IM_COL32_WHITE, 10.0f);
        }

        int canvasHoverPin = -1;
        if (canvasHovered) {
            float bestDist = 16.0f;
            for (std::size_t i = 0; i < state.sites->size(); ++i) {
                const ImVec2 pt = worldToScreen((*state.sites)[i].mapXz.x, (*state.sites)[i].mapXz.y);
                const float d = std::hypot(io.MousePos.x - pt.x, io.MousePos.y - pt.y);
                if (d < bestDist) {
                    bestDist = d;
                    canvasHoverPin = static_cast<int>(i);
                }
            }
        }
        const int activeHighlight = (canvasHoverPin >= 0) ? canvasHoverPin : m_hoveredSiteIdx;

        const float pinBaseR = std::clamp(10.0f + (m_mapZoom - 1.0f) * 2.2f, 10.0f, 14.5f);
        for (std::size_t i = 0; i < state.sites->size(); ++i) {
            const auto& s = (*state.sites)[i];
            const ImVec2 pt = worldToScreen(s.mapXz.x, s.mapXz.y);
            const bool done = isSiteCollected(state, i);
            const bool hl = (static_cast<int>(i) == activeHighlight);
            const float r = hl ? (pinBaseR + 3.0f) : pinBaseR;

            if (hl) {
                dl->AddCircleFilled(pt, r + 4.5f, IM_COL32(255, 214, 92, 140), 24);
            }
            dl->AddCircleFilled(pt, r + 1.6f, IM_COL32(255, 255, 255, 252), 24);
            dl->AddCircleFilled(pt, r, done ? IM_COL32(25, 117, 102, 255) : IM_COL32(197, 116, 54, 255), 24);

            char numBuf[24];
            std::snprintf(numBuf, sizeof(numBuf), "%zu", i + 1);
            drawCenteredText(dl, font, hl ? 14.5f : 12.5f, pt, numBuf, IM_COL32(255, 255, 255, 255));
        }

        if (canvasHoverPin >= 0) {
            const auto& s = (*state.sites)[static_cast<std::size_t>(canvasHoverPin)];
            ImGui::SetTooltip("%d. %s · %s%s",
                              canvasHoverPin + 1, s.name.c_str(), s.ref.c_str(),
                              isSiteCollected(state, static_cast<std::size_t>(canvasHoverPin)) ? "（已打卡）" : "");
            if (isClickRelease) {
                state.requestTeleportSite = true;
                state.requestedSiteIndex = canvasHoverPin;
                state.requestUiClick = true;
            }
        }

        const ImVec2 pp = worldToScreen(state.avatar->pos.x, state.avatar->pos.z);
        drawPlayerArrow(dl, pp, state.avatar->yaw, 1.15f, true,
                        IM_COL32(11, 76, 116, 255), IM_COL32(22, 88, 114, 52));

        const ImVec2 cmpCtr(p0.x + 28.0f, p0.y + 34.0f);
        dl->AddTriangleFilled(ImVec2(cmpCtr.x, cmpCtr.y - 20.0f),
                              ImVec2(cmpCtr.x - 6.0f, cmpCtr.y - 7.0f),
                              ImVec2(cmpCtr.x + 6.0f, cmpCtr.y - 7.0f),
                              IM_COL32(49, 86, 87, 255));
        drawCenteredText(dl, font, 14.0f, ImVec2(cmpCtr.x, cmpCtr.y + 3.0f), "N", IM_COL32(49, 86, 87, 255));

        char zoomBuf[24];
        std::snprintf(zoomBuf, sizeof(zoomBuf), "%.1fx", m_mapZoom);
        const ImVec2 zp0(p1.x - 56.0f, p1.y - 30.0f);
        const ImVec2 zp1(p1.x - 10.0f, p1.y - 8.0f);
        dl->AddRectFilled(zp0, zp1, IM_COL32(19, 46, 55, 195), 8.0f);
        drawCenteredText(dl, font, 12.5f, ImVec2((zp0.x + zp1.x) * 0.5f, (zp0.y + zp1.y) * 0.5f),
                         zoomBuf, kAmberCol);

        dl->PopClipRect();
        dl->AddRect(p0, p1, IM_COL32(182, 202, 194, 255), 10.0f, 0, 1.5f);
        ImGui::EndGroup();

        // Right panel: search + progress bar + clickable site cards
        ImGui::SameLine(0.0f, 14.0f);
        ImGui::BeginGroup();
        ImGui::SetNextItemWidth(listW);
        ImGui::InputTextWithHint("##MapSearch", "搜索地点或副标题…", m_mapSearch.data(), m_mapSearch.size());

        const float ratio = total > 0 ? (static_cast<float>(collected) / static_cast<float>(total)) : 0.0f;
        char countBuf[24];
        std::snprintf(countBuf, sizeof(countBuf), "%d / %d", collected, total);
        const float labelW = ImGui::CalcTextSize("足迹进度").x;
        const float countW = ImGui::CalcTextSize(countBuf).x;
        ImGui::TextUnformatted("足迹进度");
        ImGui::SameLine(0.0f, std::max(8.0f, listW - labelW - countW));
        ImGui::TextColored(ImVec4(0.098f, 0.459f, 0.400f, 1.0f), "%s", countBuf);
        const ImVec2 barP0 = ImGui::GetCursorScreenPos();
        const ImVec2 barP1(barP0.x + listW, barP0.y + 7.0f);
        dl->AddRectFilled(barP0, barP1, IM_COL32(214, 227, 220, 255), 3.5f);
        if (ratio > 0.001f) {
            dl->AddRectFilled(barP0, ImVec2(barP0.x + std::max(7.0f, listW * ratio), barP1.y),
                              IM_COL32(25, 117, 102, 255), 3.5f);
        }
        ImGui::Dummy(ImVec2(listW, 9.0f));

        m_hoveredSiteIdx = -1;
        if (ImGui::BeginChild("##SiteList", ImVec2(listW, std::max(120.0f, canvasH - 68.0f)), true)) {
            ImDrawList* ldl = ImGui::GetWindowDrawList();
            for (std::size_t i = 0; i < state.sites->size(); ++i) {
                const auto& s = (*state.sites)[i];
                if (!containsCaseInsensitive(s.name, m_mapSearch.data()) &&
                    !containsCaseInsensitive(s.ref, m_mapSearch.data())) {
                    continue;
                }
                const bool done = isSiteCollected(state, i);
                ImGui::PushID(static_cast<int>(i));

                const float cardW = ImGui::GetContentRegionAvail().x;
                const float cardH = 42.0f;
                const ImVec2 c0 = ImGui::GetCursorScreenPos();
                const ImVec2 c1(c0.x + cardW, c0.y + cardH);

                if (ImGui::InvisibleButton("##SiteCard", ImVec2(cardW, cardH))) {
                    state.requestTeleportSite = true;
                    state.requestedSiteIndex = static_cast<int>(i);
                    state.requestUiClick = true;
                }
                const bool cardHover = ImGui::IsItemHovered();
                if (cardHover) {
                    m_hoveredSiteIdx = static_cast<int>(i);
                }

                const bool cardHl = cardHover || (canvasHoverPin == static_cast<int>(i));
                const ImU32 bgCol = cardHl ? IM_COL32(212, 233, 221, 255) : IM_COL32(255, 255, 255, 255);
                const ImU32 borderCol = cardHl ? IM_COL32(25, 117, 102, 220) : IM_COL32(214, 227, 220, 255);
                ldl->AddRectFilled(c0, c1, bgCol, 9.0f);
                ldl->AddRect(c0, c1, borderCol, 9.0f, 0, cardHl ? 1.5f : 1.0f);

                const ImVec2 badgeCtr(c0.x + 21.0f, c0.y + cardH * 0.5f);
                ldl->AddCircleFilled(badgeCtr, 11.0f,
                                     done ? IM_COL32(19, 121, 102, 255) : IM_COL32(231, 238, 233, 255), 20);
                char numBuf[24];
                std::snprintf(numBuf, sizeof(numBuf), "%zu", i + 1);
                drawCenteredText(ldl, font, 12.5f, badgeCtr, numBuf,
                                 done ? IM_COL32(255, 255, 255, 255) : IM_COL32(25, 61, 66, 255));

                ldl->AddText(font, 15.5f, ImVec2(c0.x + 39.0f, c0.y + 4.5f),
                             IM_COL32(25, 61, 66, 255), s.name.c_str());
                ldl->AddText(font, 12.0f, ImVec2(c0.x + 39.0f, c0.y + 23.0f),
                             IM_COL32(105, 133, 130, 255), s.ref.c_str());
                ldl->AddText(font, 16.0f, ImVec2(c1.x - 18.0f, c0.y + 11.0f),
                             IM_COL32(105, 133, 130, 200), "›");

                ImGui::PopID();
            }
        }
        ImGui::EndChild();
        ImGui::EndGroup();
    }
    recordCurrentWindowRect();
    ImGui::End();
    popPaperSheetTheme();
}

void UiLayer::drawFloorPlan(UiFrameState& state) {
    if (!state.avatar) return;
    const ImGuiViewport* vp = ImGui::GetMainViewport();

    const int fl = std::clamp(state.selectedPlanFloor, 1, 6);
    const bool upper = (fl > 1);

    const float winW = std::min(1000.0f, vp->WorkSize.x * 0.92f);
    const float winH = std::min(720.0f, vp->WorkSize.y * 0.90f);
    ImGui::SetNextWindowPos(ImVec2(vp->WorkPos.x + vp->WorkSize.x * 0.5f,
                                   vp->WorkPos.y + vp->WorkSize.y * 0.5f),
                            ImGuiCond_Always, ImVec2(0.5f, 0.5f));
    ImGui::SetNextWindowSize(ImVec2(winW, winH), ImGuiCond_Always);

    pushPaperSheetTheme();
    constexpr ImGuiWindowFlags kPlanFlags =
        ImGuiWindowFlags_NoResize | ImGuiWindowFlags_NoMove |
        ImGuiWindowFlags_NoCollapse | ImGuiWindowFlags_NoSavedSettings;

    ImGui::PushStyleColor(ImGuiCol_Text, ImVec4(0.98f, 0.97f, 0.92f, 1.0f));
    const bool open = ImGui::Begin("教学区楼层图 · 修业楼 / 致知楼", &state.showFloorPlan, kPlanFlags);
    ImGui::PopStyleColor();

    if (open) {
        for (int f = 1; f <= 6; ++f) {
            const bool active = (f == fl);
            if (active) {
                ImGui::PushStyleColor(ImGuiCol_Button, ImVec4(0.078f, 0.361f, 0.333f, 1.0f));
                ImGui::PushStyleColor(ImGuiCol_ButtonHovered, ImVec4(0.098f, 0.425f, 0.392f, 1.0f));
                ImGui::PushStyleColor(ImGuiCol_Text, ImVec4(1.0f, 0.969f, 0.867f, 1.0f));
            }
            char btnBuf[8];
            std::snprintf(btnBuf, sizeof(btnBuf), "%dF", f);
            if (ImGui::Button(btnBuf, ImVec2(54.0f, 30.0f))) {
                state.requestSelectPlanFloor = f;
                state.requestUiClick = true;
            }
            if (active) {
                ImGui::PopStyleColor(3);
            }
            ImGui::SameLine();
        }

        ImGui::SameLine(ImGui::GetWindowContentRegionMax().x - 168.0f);
        if (ImGui::Button("全校地图 (M)")) {
            state.requestToggleMap = true;
            state.requestUiClick = true;
        }
        ImGui::SameLine();
        if (ImGui::Button("关闭")) {
            state.showFloorPlan = false;
            state.requestUiClick = true;
        }

        ImGui::TextDisabled(upper
            ? "点击任意教室编号进入 · 北侧斜切角的粉色半圆是小阳台，05 靠聚清园"
            : "一层 · 北端斜梯与南端电梯厅 · 切换 2F 至 6F 查看并点击进入教室");
        ImGui::Separator();

        const ImVec2 avail = ImGui::GetContentRegionAvail();
        const float aspect = kPlanWorldW / kPlanWorldH;
        float drawW = avail.x;
        float drawH = drawW / aspect;
        if (drawH > avail.y) {
            drawH = avail.y;
            drawW = drawH * aspect;
        }
        const float offX = (avail.x - drawW) * 0.5f;
        const float offY = (avail.y - drawH) * 0.5f;
        ImGui::SetCursorPosX(ImGui::GetCursorPosX() + offX);
        ImGui::SetCursorPosY(ImGui::GetCursorPosY() + offY);

        ImDrawList* dl = ImGui::GetWindowDrawList();
        ImFont* font = ImGui::GetFont();
        const ImVec2 p0 = ImGui::GetCursorScreenPos();
        const ImVec2 p1(p0.x + drawW, p0.y + drawH);

        ImGui::InvisibleButton("##PlanCanvas", ImVec2(drawW, drawH));
        const bool hovered = ImGui::IsItemHovered();
        const bool clicked = ImGui::IsItemClicked(ImGuiMouseButton_Left);
        ImGuiIO& io = ImGui::GetIO();

        const auto& tex = state.planFloorTex[static_cast<std::size_t>(fl - 1)];
        if (tex.handle != 0) {
            dl->AddImageRounded(static_cast<ImTextureID>(tex.handle), p0, p1,
                                ImVec2(0.0f, 0.0f), ImVec2(1.0f, 1.0f), IM_COL32_WHITE, 10.0f);
        } else {
            dl->AddRectFilled(p0, p1, IM_COL32(251, 248, 238, 255), 10.0f);
        }
        dl->AddRect(p0, p1, IM_COL32(190, 206, 198, 255), 10.0f, 0, 1.2f);

        auto worldToScreen = [&](float wx, float wz) -> ImVec2 {
            const ImVec2 uv = planWorldToUv(wx, wz);
            return ImVec2(p0.x + uv.x * drawW, p0.y + uv.y * drawH);
        };
        const float unitScale = drawW / kPlanWorldW;

        if (upper && hovered && state.rooms && !state.rooms->empty()) {
            const float u = (io.MousePos.x - p0.x) / drawW;
            const float v = (io.MousePos.y - p0.y) / drawH;
            const glm::vec2 wpt = planUvToWorld(u, v);
            const int bay = SceneData::findTeachingRoomAt(wpt.x, wpt.y);
            if (bay >= 0) {
                const int side = (wpt.x >= 0.0f) ? 1 : -1;
                const CampusRoom* found = nullptr;
                for (const auto& r : *state.rooms) {
                    if (r.side == side && r.bayIndex == bay) {
                        found = &r;
                        break;
                    }
                }
                if (found) {
                    const ImVec2 rc = worldToScreen(found->centerXz.x, found->centerXz.y);
                    dl->AddCircleFilled(rc, 5.2f * unitScale, IM_COL32(255, 196, 82, 92), 28);
                    dl->AddCircle(rc, 5.2f * unitScale, IM_COL32(255, 178, 56, 245), 28, 2.5f);

                    const char* wing = side > 0 ? "东" : "西";
                    const int roomNum = fl * 100 + bay + 1;
                    const std::string& clsLabel = found->classLabels[static_cast<std::size_t>(fl - 2)];
                    if (!clsLabel.empty()) {
                        ImGui::SetTooltip("点击进入 %s %d · %s", wing, roomNum, clsLabel.c_str());
                    } else {
                        ImGui::SetTooltip("点击进入 %s %d", wing, roomNum);
                    }
                    if (clicked) {
                        state.requestTeleportRoom = true;
                        state.requestedRoomSide = side;
                        state.requestedRoomBay = bay;
                        state.requestedRoomFloor = fl;
                        state.requestUiClick = true;
                    }
                }
            }
        }

        const float px = state.avatar->pos.x;
        const float py = state.avatar->pos.y;
        const float pz = state.avatar->pos.z;
        const bool inBounds = (std::fabs(px) < 67.0f && pz > -34.5f && pz < 51.5f);
        const int curFloor = std::clamp(1 + static_cast<int>(std::round(py / 4.05f)), 1, 6);

        const ImVec2 dotPos = worldToScreen(36.0f, 56.15f);
        dl->AddCircleFilled(dotPos, 1.05f * unitScale, IM_COL32(216, 84, 50, 255), 16);
        dl->AddCircle(dotPos, 1.05f * unitScale, IM_COL32(255, 253, 246, 255), 16, 1.0f);

        char statusBuf[48];
        if (inBounds) {
            std::snprintf(statusBuf, sizeof(statusBuf), "你的位置 · %dF", curFloor);
        } else {
            std::snprintf(statusBuf, sizeof(statusBuf), "你在图外");
        }
        const float legendFontSz = std::max(11.0f, 1.92f * unitScale);
        drawCenteredText(dl, font, legendFontSz, worldToScreen(44.53f, 56.15f),
                         statusBuf, IM_COL32(23, 63, 64, 255));

        if (inBounds) {
            const ImVec2 pp = worldToScreen(px, pz);
            const bool sameFloor = (curFloor == fl);
            const int alpha = sameFloor ? 255 : 130;
            dl->AddCircleFilled(pp, 2.2f * unitScale, IM_COL32(220, 85, 52, sameFloor ? 55 : 30), 20);
            drawPlayerArrow(dl, pp, state.avatar->yaw, std::max(0.75f, 0.145f * unitScale), false,
                            IM_COL32(216, 84, 50, alpha));
            if (!sameFloor) {
                char flTag[16];
                std::snprintf(flTag, sizeof(flTag), "%dF", curFloor);
                drawOutlinedText(dl, font, std::max(12.0f, 1.85f * unitScale),
                                 ImVec2(pp.x, pp.y - 22.0f),
                                 flTag, IM_COL32(198, 66, 38, 255), IM_COL32(255, 255, 255, 250));
            }
        }
    }
    recordCurrentWindowRect();
    ImGui::End();
    popPaperSheetTheme();
}

void UiLayer::drawViewsModal(UiFrameState& state) {
    if (!state.views) return;
    const auto& views = *state.views;

    // Cache Web's exact curated sort order: 180+ -> 160+ -> 104+ -> 0..103
    if (m_sortedViewIndices.size() != views.size()) {
        m_sortedViewIndices.resize(views.size());
        for (std::size_t i = 0; i < views.size(); ++i) {
            m_sortedViewIndices[i] = static_cast<int>(i);
        }
        auto rank = [](int a) {
            return (a < 180 ? 1 : 0) + (a < 160 ? 1 : 0) + (a < 104 ? 1 : 0);
        };
        std::stable_sort(m_sortedViewIndices.begin(), m_sortedViewIndices.end(),
                         [&](int a, int b) { return rank(a) < rank(b); });
    }

    const ImGuiViewport* vp = ImGui::GetMainViewport();
    const float winW = std::min(960.0f, vp->WorkSize.x * 0.92f);
    const float winH = std::min(680.0f, vp->WorkSize.y * 0.88f);
    ImGui::SetNextWindowPos(ImVec2(vp->WorkPos.x + vp->WorkSize.x * 0.5f,
                                   vp->WorkPos.y + vp->WorkSize.y * 0.5f),
                            ImGuiCond_Always, ImVec2(0.5f, 0.5f));
    ImGui::SetNextWindowSize(ImVec2(winW, winH), ImGuiCond_Always);

    pushPaperSheetTheme();
    constexpr ImGuiWindowFlags kFlags =
        ImGuiWindowFlags_NoResize | ImGuiWindowFlags_NoMove |
        ImGuiWindowFlags_NoCollapse | ImGuiWindowFlags_NoSavedSettings;

    ImGui::PushStyleColor(ImGuiCol_Text, ImVec4(0.98f, 0.97f, 0.92f, 1.0f));
    const bool open = ImGui::Begin("实景机位 · 华师附中石牌校区", &state.showViews, kFlags);
    ImGui::PopStyleColor();

    if (open) {
        ImGui::TextDisabled("输入 105 从东 505 走向小阳台，106 看晚霞。靠近门时按 E 开关。");
        ImGui::SameLine(ImGui::GetWindowContentRegionMax().x - 64.0f);
        if (ImGui::Button("关闭")) {
            state.showViews = false;
            state.requestUiClick = true;
        }

        const float availW = ImGui::GetContentRegionAvail().x;
        ImGui::SetNextItemWidth(availW - 110.0f);
        ImGui::InputTextWithHint("##FindView", "搜索楼名、房号或机位编号", m_viewSearch.data(), m_viewSearch.size());

        const bool numericSearch = isPureDigits(m_viewSearch.data());
        const int targetNum = numericSearch ? std::atoi(m_viewSearch.data()) : -1;

        std::vector<int> filtered;
        filtered.reserve(m_sortedViewIndices.size());
        for (int idx : m_sortedViewIndices) {
            const auto& v = views[static_cast<std::size_t>(idx)];
            if (m_viewSearch[0] == '\0') {
                filtered.push_back(idx);
            } else if (numericSearch && targetNum >= 1 && targetNum <= static_cast<int>(views.size())) {
                if (idx + 1 == targetNum) filtered.push_back(idx);
            } else if (containsCaseInsensitive(v.name, m_viewSearch.data()) ||
                       containsCaseInsensitive(v.ref, m_viewSearch.data())) {
                filtered.push_back(idx);
            }
        }

        ImGui::SameLine();
        char foundBuf[48];
        if (!filtered.empty()) {
            std::snprintf(foundBuf, sizeof(foundBuf), "%zu / %zu", filtered.size(), views.size());
        } else {
            std::snprintf(foundBuf, sizeof(foundBuf), "没有匹配机位");
        }
        ImGui::TextColored(ImVec4(0.22f, 0.41f, 0.34f, 1.0f), "%s", foundBuf);
        ImGui::Separator();

        const float childH = std::max(160.0f, ImGui::GetContentRegionAvail().y);
        if (ImGui::BeginChild("##ViewsGrid", ImVec2(0.0f, childH), false)) {
            ImDrawList* dl = ImGui::GetWindowDrawList();
            ImFont* font = ImGui::GetFont();
            const float gridW = ImGui::GetContentRegionAvail().x;
            const int cols = gridW >= 780.0f ? 3 : (gridW >= 500.0f ? 2 : 1);
            constexpr float kGap = 10.0f;
            const float cardW = (gridW - kGap * static_cast<float>(cols - 1)) / static_cast<float>(cols);
            constexpr float kCardH = 62.0f;

            for (std::size_t n = 0; n < filtered.size(); ++n) {
                const int idx = filtered[n];
                const auto& v = views[static_cast<std::size_t>(idx)];
                if (n % static_cast<std::size_t>(cols) != 0) {
                    ImGui::SameLine(0.0f, kGap);
                }

                ImGui::PushID(idx);
                const ImVec2 c0 = ImGui::GetCursorScreenPos();
                const ImVec2 c1(c0.x + cardW, c0.y + kCardH);
                if (ImGui::InvisibleButton("##ViewCard", ImVec2(cardW, kCardH))) {
                    state.requestSelectView = true;
                    state.requestedViewIndex = idx;
                    state.showViews = false;
                    state.requestUiClick = true;
                }
                const bool hov = ImGui::IsItemHovered();
                const bool isCur = (idx == state.currentViewIndex);
                const ImU32 bgCol = hov ? IM_COL32(230, 239, 232, 255) : IM_COL32(255, 255, 255, 255);
                const ImU32 bdCol = (hov || isCur) ? IM_COL32(114, 166, 152, 255) : IM_COL32(214, 227, 220, 255);
                dl->AddRectFilled(c0, c1, bgCol, 11.0f);
                dl->AddRect(c0, c1, bdCol, 11.0f, 0, (hov || isCur) ? 1.6f : 1.0f);

                char numBuf[16];
                std::snprintf(numBuf, sizeof(numBuf), "%02d", idx + 1);
                dl->AddText(font, 15.0f, ImVec2(c0.x + 13.0f, c0.y + 13.0f),
                            IM_COL32(189, 105, 45, 255), numBuf);

                dl->PushClipRect(ImVec2(c0.x + 48.0f, c0.y + 6.0f), ImVec2(c1.x - 10.0f, c1.y - 6.0f), true);
                dl->AddText(font, 15.5f, ImVec2(c0.x + 50.0f, c0.y + 12.0f),
                            IM_COL32(25, 61, 66, 255), v.name.c_str());
                dl->AddText(font, 12.5f, ImVec2(c0.x + 50.0f, c0.y + 34.0f),
                            IM_COL32(99, 126, 120, 255), v.ref.c_str());
                dl->PopClipRect();

                ImGui::PopID();
            }
        }
        ImGui::EndChild();
    }
    recordCurrentWindowRect();
    ImGui::End();
    popPaperSheetTheme();
}

void UiLayer::drawHelpModal(UiFrameState& state) {
    const ImGuiViewport* vp = ImGui::GetMainViewport();
    const float winW = std::min(880.0f, vp->WorkSize.x * 0.90f);
    const float winH = std::min(660.0f, vp->WorkSize.y * 0.88f);
    ImGui::SetNextWindowPos(ImVec2(vp->WorkPos.x + vp->WorkSize.x * 0.5f,
                                   vp->WorkPos.y + vp->WorkSize.y * 0.5f),
                            ImGuiCond_Always, ImVec2(0.5f, 0.5f));
    ImGui::SetNextWindowSize(ImVec2(winW, winH), ImGuiCond_Always);

    pushPaperSheetTheme();
    constexpr ImGuiWindowFlags kFlags =
        ImGuiWindowFlags_NoResize | ImGuiWindowFlags_NoMove |
        ImGuiWindowFlags_NoCollapse | ImGuiWindowFlags_NoSavedSettings;

    ImGui::PushStyleColor(ImGuiCol_Text, ImVec4(0.98f, 0.97f, 0.92f, 1.0f));
    const bool open = ImGui::Begin("漫游操作 · 聚清漫游", &state.showHelp, kFlags);
    ImGui::PopStyleColor();

    if (open) {
        ImGui::TextDisabled("聚清漫游  /  华师附中 · 石牌校区");
        ImGui::SameLine(ImGui::GetWindowContentRegionMax().x - 64.0f);
        if (ImGui::Button("关闭")) {
            state.showHelp = false;
            state.requestUiClick = true;
        }
        ImGui::Separator();

        struct KeyRow { const char* keys; const char* desc; };
        static const KeyRow kRows[] = {
            {"W A S D / 方向键", "行走或转动视角"},
            {"Shift", "按住奔跑（飞行模式下加速）"},
            {"单击画面 / ESC", "锁定或释放鼠标视角（ESC 优先关闭弹窗）"},
            {"C / 滚轮", "切换第一 / 第三人称，或缩放视野 / 视距"},
            {"V", "切换步行碰撞与自由俯瞰飞行模式"},
            {"M / L", "校园导览大地图 或 教学区 1F–6F 楼层图"},
            {"P / [ ]", "实景机位检索弹窗，或快速切换上下机位"},
            {"数字 1–6", "电梯内选择楼层；非电梯时 1–4 切换天气"},
            {"E / F", "与同学打招呼、开关门、交互设施 / 坐下起身"},
            {"T / B", "轮换晴朗 / 落日 / 阵雨 / 雨夜 或 静音环境音"},
            {"R / H / ?", "返回聚清园 / 隐藏界面 / 打开本帮助"},
            {"F3 / F5 / F11", "开关调试信息窗口 / 热重载着色器 / 全屏"},
        };

        if (ImGui::BeginChild("##HelpScroll", ImVec2(0.0f, 0.0f), false)) {
            ImGui::PushStyleVar(ImGuiStyleVar_CellPadding, ImVec2(10.0f, 7.0f));
            if (ImGui::BeginTable("##KeyTable", 2,
                                  ImGuiTableFlags_RowBg | ImGuiTableFlags_BordersInnerH | ImGuiTableFlags_PadOuterX)) {
                ImGui::TableSetupColumn("按键", ImGuiTableColumnFlags_WidthFixed, 220.0f);
                ImGui::TableSetupColumn("功能说明", ImGuiTableColumnFlags_WidthStretch);
                for (const auto& row : kRows) {
                    ImGui::TableNextRow();
                    ImGui::TableSetColumnIndex(0);
                    ImGui::TextColored(ImVec4(0.086f, 0.400f, 0.337f, 1.0f), "%s", row.keys);
                    ImGui::TableSetColumnIndex(1);
                    ImGui::TextWrapped("%s", row.desc);
                }
                ImGui::EndTable();
            }
            ImGui::PopStyleVar();

            ImGui::Spacing();
            ImGui::Separator();
            ImGui::Spacing();
            ImGui::TextWrapped("教学区：每层 01 至 04 从北到南斜排，05 在南端走廊另一侧，窗朝聚清园。蓝柜之间的两段短通道接前后门。");
            ImGui::Spacing();
            ImGui::TextWrapped("交通与电梯：四角楼梯向楼外侧起步，北端首层为斜梯，北端楼梯旁是卫生间。东南、西南连接处各有一部观光电梯，靠近自动开门，进入轿厢后按 1-6 或点击楼层条前往二至六层。");
            ImGui::Spacing();
            ImGui::TextWrapped("其他建筑：格物楼一至四层为化学实验室，五层为显微课堂，东西阶梯教室从南门进入。进德楼东二、东五、西五设有教师办公室，五楼中部是物理实验室。体育馆门厅大楼梯通往四楼礼堂，奥翔楼在自华园南侧。");
            ImGui::Spacing();
            ImGui::TextDisabled("依据实拍素材与公开图文制作的非官方艺术复原。通行路线、层高与室内布置均有推定。");
        }
        ImGui::EndChild();
    }
    recordCurrentWindowRect();
    ImGui::End();
    popPaperSheetTheme();
}

void UiLayer::drawModals(UiFrameState& state) {
    if (!state.world) return;
    const auto modal = state.world->activeModal();
    if (modal == ActiveModal::None) return;

    const ImGuiViewport* vp = ImGui::GetMainViewport();
    ImGui::SetNextWindowPos(ImVec2(vp->WorkPos.x + vp->WorkSize.x * 0.5f,
                                   vp->WorkPos.y + vp->WorkSize.y * 0.5f),
                            ImGuiCond_Appearing, ImVec2(0.5f, 0.5f));
    bool open = true;
    if (modal == ActiveModal::StudentTalk) {
        if (ImGui::Begin(state.world->dialogueSpeaker().c_str(), &open, ImGuiWindowFlags_AlwaysAutoResize)) {
            ImGui::TextWrapped("%s", state.world->dialogueLine().c_str());
            if (ImGui::Button("好的")) open = false;
        }
        recordCurrentWindowRect();
        ImGui::End();
    } else if (modal == ActiveModal::OfficeQuiz) {
        if (ImGui::Begin("小办公室 · 周练卷与广播台", &open, ImGuiWindowFlags_AlwaysAutoResize)) {
            ImGui::Text("高三数学周练卷 · 每日一题");
            ImGui::TextWrapped("若数列满足 a_{n+1} = 2 a_n + 1 且 a_1 = 1，则 a_5 = ?");
            if (ImGui::Button("31 (正确!)")) { m_shopFeedback = "回答正确，学霸认证！"; state.requestCardBeep = true; }
            ImGui::SameLine();
            if (ImGui::Button("15")) { m_shopFeedback = "差一点，再算一步~"; }
            if (!m_shopFeedback.empty()) ImGui::TextColored(ImVec4(0.95f, 0.85f, 0.45f, 1.0f), "%s", m_shopFeedback.c_str());
        }
        recordCurrentWindowRect();
        ImGui::End();
    } else if (modal == ActiveModal::Screen503) {
        if (ImGui::Begin("东 503 · 高三7班一体机", &open, ImGuiWindowFlags_AlwaysAutoResize)) {
            ImGui::Text("欢迎回到华师附中 · 石牌校区 高三(7)班");
            ImGui::TextDisabled("距离高考还剩：全力以赴！");
            if (ImGui::Button("关闭")) open = false;
        }
        recordCurrentWindowRect();
        ImGui::End();
    } else if (modal == ActiveModal::WaterDispenser) {
        if (ImGui::Begin("直饮水机", &open, ImGuiWindowFlags_AlwaysAutoResize)) {
            ImGui::ProgressBar(state.world->waterLevel(), ImVec2(220.0f, 0.0f));
            if (ImGui::Button("接温水")) {
                state.world->pourWater();
                state.requestWaterPour = true;
            }
            ImGui::SameLine();
            if (ImGui::Button("离开")) open = false;
        }
        recordCurrentWindowRect();
        ImGui::End();
    } else if (modal == ActiveModal::TuckShop) {
        if (ImGui::Begin("校园小卖部 · 刷卡结算", &open, ImGuiWindowFlags_AlwaysAutoResize)) {
            ImGui::Text("校园卡余额：¥%.2f", state.world->cardBalance());
            auto item = [&](const char* name, float price) {
                char label[64];
                std::snprintf(label, sizeof(label), "%s (¥%.1f)", name, price);
                if (ImGui::Button(label)) {
                    state.world->buyItem(price, name, m_shopFeedback);
                    state.requestCardBeep = true;
                }
            };
            item("菠萝包", 4.5f); ImGui::SameLine();
            item("柠檬茶", 4.0f); ImGui::SameLine();
            item("鱼蛋面", 8.5f);
            if (!m_shopFeedback.empty()) ImGui::Text("%s", m_shopFeedback.c_str());
        }
        recordCurrentWindowRect();
        ImGui::End();
    } else if (modal == ActiveModal::Events) {
        if (ImGui::Begin("校园场景开关", &open, ImGuiWindowFlags_AlwaysAutoResize)) {
            bool b = state.world->graduationBannersOn();
            if (ImGui::Checkbox("毕业季长联", &b)) state.requestToggleBanners = true;
            bool s = state.world->auditoriumShowOn();
            if (ImGui::Checkbox("礼堂演出灯光", &s)) state.requestToggleShow = true;
            bool c = state.world->chessClubOn();
            if (ImGui::Checkbox("棋艺社摆盘", &c)) state.requestToggleChess = true;
            bool d = state.world->canteenDividersOn();
            if (ImGui::Checkbox("食堂隔板与座号", &d)) state.requestToggleDividers = true;
        }
        recordCurrentWindowRect();
        ImGui::End();
    }

    if (!open) state.world->setActiveModal(ActiveModal::None);
}

void UiLayer::render() {
    if (!m_initialized) return;
    ImGui::Render();
    ImGui_ImplOpenGL3_RenderDrawData(ImGui::GetDrawData());
}

bool UiLayer::wantCaptureMouse() const {
    return m_initialized && ImGui::GetIO().WantCaptureMouse;
}

bool UiLayer::wantCaptureKeyboard() const {
    return m_initialized && ImGui::GetIO().WantCaptureKeyboard;
}

} // namespace shipai
