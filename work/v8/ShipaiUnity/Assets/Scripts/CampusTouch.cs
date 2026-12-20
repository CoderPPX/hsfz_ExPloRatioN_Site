using System;
using UnityEngine;
using static UnityEngine.Mathf;

// Fingers retain their role until release. A look gesture may cross a button
// or the other half of the screen without taking control of another gesture.
public sealed partial class CampusGame
{
    [Tooltip("在编辑器或 Windows 中预览手机横屏布局")]
    public bool previewLandscape;
    public bool TouchMode { get; private set; }
    public bool Flying => air;
    public bool Riding => ride != null;
    public bool OnLift => car != null;
    public bool ShowShadow => shadows;
    public bool PlaySound => sound;
    public bool ShowRibbon => ribbon.activeSelf;
    public bool ShowStage => show;
    public bool ShowDivider => divider.activeSelf;
    public bool ShowChess => club.activeSelf;
    public bool Clean => hidden;
    public readonly MobileControls Fingers = new MobileControls();
    bool ownsFont;
    float ShadowRange => TouchMode ? (air ? 85 : 44) : (air ? 255 : 105);

    void ConfigureControls()
    {
        TouchMode = Application.isMobilePlatform || previewLandscape ||
                    Array.IndexOf(Environment.GetCommandLineArgs(), "-shipaiTouch") >= 0;
        if (!TouchMode) return;
        Input.multiTouchEnabled = true;
        Input.simulateMouseWithTouches = true; // native IMGUI fields and sheets
        if (!Application.isMobilePlatform) return;
        Screen.autorotateToLandscapeLeft = Screen.autorotateToLandscapeRight = true;
        Screen.autorotateToPortrait = Screen.autorotateToPortraitUpsideDown = false;
        Screen.orientation = ScreenOrientation.AutoRotation;
        Screen.fullScreen = true;
        Application.targetFrameRate = 30;
        QualitySettings.vSyncCount = 0;
        QualitySettings.antiAliasing = 0;
        QualitySettings.shadowResolution = ShadowResolution.Medium;
        QualitySettings.shadowCascades = 0;
        QualitySettings.shadowDistance = ShadowRange;
        shadows = false;
        sun.shadows = LightShadows.None;
        int w = Max(Screen.width, Screen.height), h = Min(Screen.width, Screen.height);
        if (h > 900 && w > h)
            Screen.SetResolution(RoundToInt(w * 900f / h), 900, true);
    }

    void OnApplicationPause(bool paused)
    {
        if (!paused) return;
        Fingers.Clear();
        velocity = Vector3.zero;
    }

    void PollTouch()
    {
        var f = Fingers;
        f.BeginFrame();
        if (hud.IsOpen || InConversationUI || Screen.width < Screen.height) {
            f.Clear();
            velocity = Vector3.zero;
            return;
        }
        f.SetScreen(Screen.safeArea);
        int count = Input.touchCount;
        if (!Application.isMobilePlatform && count == 0) {
            if (Input.GetMouseButtonDown(0)) f.Feed(0, Input.mousePosition, TouchPhase.Began, hud);
            else if (Input.GetMouseButtonUp(0)) f.Feed(0, Input.mousePosition, TouchPhase.Ended, hud);
            else if (Input.GetMouseButton(0)) f.Feed(0, Input.mousePosition, TouchPhase.Moved, hud);
            else f.Clear();
        }
        else if (count == 0) f.Clear();
        else for (int i = 0; i < count; ++i) {
            Touch t = Input.GetTouch(i);
            f.Feed(t.fingerId, t.position, t.phase, hud);
        }
        f.FinishFrame();
        if (hidden) { if (f.Restore) hidden = false; f.Clear(); return; }
        if (f.Tapped) { TapWorld(f.TapPixel); return; }
        var cmd = f.Command;
        if(cmd=="+"&&Choices<2)cmd="E";
        if (string.IsNullOrEmpty(cmd)) return;
        if (cmd.Length == 1) ActionKey(cmd);
        else if (!Riding) { hud.Panel(cmd); velocity = Vector3.zero; }
        if (hud.IsOpen || hidden || Riding) f.Clear();
    }

    public sealed class MobileControls
    {
        int left = -1, right = -1, zoomFinger = -1, button = -1;
        string pressed;
        bool canTap;
        float began, buttonStart;
        public bool Tapped { get; private set; }
        public Vector2 TapPixel { get; private set; }
        Rect area;
        float scale = 1, width = 960, height = 540;
        Vector2 rightStart, rightPoint, zoomPoint;
        float previousGap;
        public Vector2 Movement { get; private set; }
        public Vector2 Look { get; private set; }
        public Vector2 RightKnob { get; private set; }
        public float Wheel { get; private set; }
        public string Command { get; private set; }
        public bool Restore { get; private set; }
        public bool Running { get; private set; }
        public bool Looking => right >= 0;
        public Vector2 LeftPad => new Vector2(122, height - 112);
        public Vector2 RightPad => new Vector2(width - 114, height - 112);

        public void Clear()
        {
            left = right = button = zoomFinger = -1;
            pressed = Command = null;
            Look = Movement = RightKnob = Vector2.zero;
            previousGap = Wheel = 0;
            canTap = Tapped = Running = Restore = false;
        }
        public void SetScreen(Rect safe)
        {
            if (safe.width <= 0 || safe.height <= 0) safe = new Rect(0,0,Screen.width,Screen.height);
            if (area == safe) return;
            Clear();
            area = safe;
            scale = Max(.1f, Min(safe.width/930f,safe.height/540f));
            width = safe.width / scale;
            height = safe.height / scale;
        }
        public void BeginFrame()
        {
            Look = Vector2.zero;
            Wheel = 0;
            Command = null;
            Restore = Tapped = false;
        }
        public void Feed(int id, Vector2 px, TouchPhase phase, CampusHud hud)
        {
            var p = new Vector2((px.x-area.xMin)/scale,(area.yMax-px.y)/scale);
            if (phase == TouchPhase.Began) {
                Restore = true;
                var key = hud.ButtonAt(p);
                if (key != null) {
                    if (button < 0) { button = id; pressed = key; buttonStart = Time.unscaledTime; }
                    return;
                }
                if (left < 0 && (p-LeftPad).magnitude < 108f) left = id;
                else if (right < 0) {
                    right = id; rightStart = rightPoint = p; began = Time.unscaledTime;
                    canTap = left < 0 && (p-RightPad).magnitude > 88;
                }
                else if (zoomFinger < 0) {
                    canTap = false;zoomFinger = id;
                    zoomPoint = p;
                    previousGap = Vector2.Distance(zoomPoint, rightPoint);
                }
            }
            if (phase == TouchPhase.Ended || phase == TouchPhase.Canceled) {
                if (id == button) {
                    if (phase == TouchPhase.Ended && pressed == hud.ButtonAt(p)) Command = pressed;
                    button = -1;
                }
                if (id == left) { left = -1; Movement = Vector2.zero; Running = false; }
                if (id == right) {
                    if (canTap && phase == TouchPhase.Ended && (p-rightStart).sqrMagnitude < 81 && Time.unscaledTime-began < .32f) {
                        Tapped=true; TapPixel=px;
                    }
                    canTap=false; right = zoomFinger;
                    rightPoint = rightStart = zoomPoint;
                    zoomFinger = -1;
                    RightKnob = Vector2.zero;
                }
                if (id == zoomFinger) { zoomFinger = -1; rightStart = rightPoint; }
                return;
            }
            if (id == left) {
                var v = p-LeftPad;
                v.y = -v.y;
                float distance = v.magnitude;
                Movement = v.normalized * Clamp01((distance-6) / 46f);
                Running = distance > (Running ? 58f : 70f);
            }
            if (id == right) {
                if ((p-rightStart).sqrMagnitude > 81) canTap = false;
                if (zoomFinger < 0) Look += (p-rightPoint)*.0045f;
                rightPoint = p;
                RightKnob = Vector2.ClampMagnitude(p-rightStart,46);
            }
            if (id == zoomFinger) zoomPoint = p;
        }
        public void FinishFrame()
        {
            if (button >= 0 && pressed == "E" && Time.unscaledTime-buttonStart >= .44f) {
                pressed = null; Command = "+";
            }
            if (zoomFinger >= 0 && right >= 0) {
                Look = RightKnob = Vector2.zero;
                float gap = Vector2.Distance(zoomPoint,rightPoint);
                if (previousGap > 15 && gap > 15) Wheel = Clamp(Log(gap/previousGap)/.12f,-3,3);
                previousGap = gap;
            }
            else if (right >= 0 && Vector2.Distance(rightStart,RightPad) < 77f) {
                // An anchored stick turns continuously. Swiping open space pans 1:1.
                var v = RightKnob;
                Look = v.normalized * Clamp01((v.magnitude-6)/40f) * 2.45f * Min(Time.deltaTime,.08f);
            }
        }
    }
}
