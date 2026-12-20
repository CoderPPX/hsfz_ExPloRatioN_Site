using UnityEditor;
using UnityEngine;

// Some editor fonts lack CJK fallback. Draw only the affected labels in this scene.
[InitializeOnLoad]
[Unity.Scripting.LifecycleManagement.NoAutoStaticsCleanup]
internal static class ShipaiHierarchy
{
    const string Menu = "Shipai/Chinese hierarchy labels";
    static bool enabled = true;
    static GUIStyle label;
    static Font font;

    static ShipaiHierarchy()
    {
        EditorApplication.hierarchyWindowItemByEntityIdOnGUI += DrawLabel;
        AssemblyReloadEvents.beforeAssemblyReload += () => {
            if (font) Object.DestroyImmediate(font);
        };
    }

    [MenuItem(Menu)]
    static void Toggle()
    {
        enabled = !enabled;
        EditorApplication.RepaintHierarchyWindow();
    }

    [MenuItem(Menu, true)]
    static bool Validate()
    {
        UnityEditor.Menu.SetChecked(Menu, enabled);
        return true;
    }

    static void DrawLabel(EntityId id, Rect row)
    {
        if (!enabled || Event.current.type != EventType.Repaint) return;
        var item = EditorUtility.EntityIdToObject(id) as GameObject;
        if (!item || item.scene.path != "Assets/Scenes/Shipai.unity") return;
        string name = item.name;
        bool chinese = false;
        foreach (char c in name) if (c >= 0x3400 && c <= 0x9fff) { chinese = true; break; }
        if (!chinese) return;
        bool selected = Selection.Contains(item);
        if (selected && EditorGUIUtility.editingTextField) return;
        if (label == null)
        {
            font = Font.CreateDynamicFontFromOSFont(
                new[] {"Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC"}, 12);
            if (!font || !font.HasCharacter('聚')) { enabled = false; return; }
            font.hideFlags = HideFlags.HideAndDontSave;
            label = new GUIStyle(EditorStyles.label) {
                font = font, fontSize = 12, alignment = TextAnchor.MiddleLeft,
                padding = new RectOffset(1, 0, 0, 0), clipping = TextClipping.Clip
            };
        }
        bool dark = EditorGUIUtility.isProSkin;
        float shade = dark ? .22f : .78f;
        row.xMin += 16;
        if (row.width <= 0) return;
        EditorGUI.DrawRect(row, selected ? new Color(.17f, .36f, .56f) : new Color(shade,shade,shade));
        var ink = selected ? Color.white : dark ? new Color(.86f, .86f, .86f) : Color.black;
        if (!item.activeInHierarchy) ink.a = .52f;
        label.normal.textColor = ink;
        GUI.Label(row, name, label);
    }
}
