using System;
using System.Collections.Generic;
using UnityEngine;

// Unity IMGUI controller. Overlay coordinates are north-up in the same X/Z
// coordinate system as the campus data, not Unity's flipped world Z axis.
public sealed partial class CampusHud
{
    const string Views = "views", Map = "map", Floor = "floor", Help = "help";
    const float Gutter = 28f, MiniSize = 154f, AtlasWidth = 464f;
    static readonly Color Ink = new Color32(24, 62, 65, 255);
    static readonly Color Muted = new Color32(77, 111, 107, 255);
    static readonly Color Paper = new Color32(248, 247, 240, 255);
    static readonly Color Mint = new Color32(228, 237, 231, 255);
    static readonly Color Line = new Color32(206, 220, 210, 255);
    static readonly Color Jade = new Color32(19, 102, 88, 255);
    static readonly Color Amber = new Color32(255, 224, 147, 255);
    static readonly Color Copper = new Color32(181, 96, 42, 255);
    static readonly Color Glass = new Color32(17, 47, 56, 221);
    static readonly Color LightGlass = new Color32(27, 92, 94, 244);
    static readonly Color White = Color.white;
    static readonly Color Shade = new Color32(4, 28, 39, 100);
    static readonly Color Rim = new Color32(255, 255, 255, 64);
    static readonly string[] SiteNotes = {
        "状元桥","进德广场","首层穿堂","二层教室","二层教室","一楼中厅","阅览室","足球场","篮球场","致知楼南端",
        "修业楼南端","林荫道","四楼礼堂","一楼餐厅","五楼南梯旁","五楼南梯旁","格物楼二层","体育馆首层","格物楼西侧","自华园","格物楼东侧","进德楼五楼","进德楼东二层","国际部大堂",
        "平台左侧","德政楼旁入口"
    };
    static readonly string[] DockKeys = { "V", "P", "M", "L", "?" };
    static readonly string[] DockLabels = { "第三人称", "实景机位", "校园地图", "楼层图", "操作" };
    static readonly string[] DockTabs = { "", Views, Map, Floor, Help };
    static readonly float[] DockWidths = { 107, 107, 107, 95, 80 };
    readonly Dictionary<string, Texture2D> textures = new Dictionary<string, Texture2D>();
    readonly Dictionary<int, GUIStyle> styles = new Dictionary<int, GUIStyle>();
    readonly List<int> results = new List<int>();
    CampusGame game;
    GUIStyle input;
    Font currentFont;
    string panel = "", query = "", lastQuery;
    int floor, openingFrame, total, collected;
    float width, height, scale;
    Vector2 scroll;
    bool focus, clearFocus;
    Rect actionRect, levelsRect, swapRect;
    string[] cachedViews;
    string[] viewKeys;
    public bool IsOpen => panel.Length > 0;

    public void Panel(string id)
    {
        if (id == "plan") id = Floor;
        panel = id == panel ? "" : (id ?? "");
        scroll = Vector2.zero;
        focus = panel == Views && !(game && game.TouchMode);
        page = 0;
        clearFocus = !focus;
        query = "";
        lastQuery = null;
        floor = 0;
        openingFrame = Time.frameCount;
        if (IsOpen) {
            Cursor.lockState = CursorLockMode.None;
            Cursor.visible = true;
        }
    }

    // The game may ask this before beginning a drag with Input.mousePosition.
    public bool Hit(Vector2 mousePosition)
    {
        if (IsOpen) return true;
        if (scale <= 0) return false;
        Vector2 p = new Vector2(mousePosition.x / scale, height - mousePosition.y / scale);
        return new Rect(width - 332, 20, 315, 58).Contains(p)
            || new Rect(18, height - 232, 176, 216).Contains(p)
            || new Rect(width - 549, height - 86, 530, 68).Contains(p)
            || officeCarryRect.Contains(p) || officeNoticeRect.Contains(p)
            || swapRect.Contains(p) || actionRect.Contains(p) || levelsRect.Contains(p);
    }

    public void Draw(CampusGame owner)
    {
        if (!owner || Screen.width < 2 || Screen.height < 2) return;
        game = owner;
        scale = Mathf.Max(.1f, Mathf.Min(Screen.width / 1050f, Screen.height / 720f));
        width = Screen.width / scale;
        height = Screen.height / scale;
        Vector3 offset=Vector3.zero;
        if(game.TouchMode) {
            Rect safe = Screen.safeArea;
            if(safe.width<=0 || safe.height<=0) safe=new Rect(0,0,Screen.width,Screen.height);
            game.Fingers.SetScreen(safe);
            scale = Mathf.Max(.1f, IsOpen ? Mathf.Min(safe.width/1004f,safe.height/692f) :
                                            Mathf.Min(safe.width/930f,safe.height/540f));
            width = safe.width/scale; height=safe.height/scale;
            offset = new Vector3(safe.xMin, Screen.height-safe.yMax,0);
        }
        var oldMatrix = GUI.matrix;
        var oldColor = GUI.color;
        var oldContent = GUI.contentColor;
        var oldBg = GUI.backgroundColor;
        try {
            GUI.matrix = Matrix4x4.TRS(offset, Quaternion.identity, new Vector3(scale, scale, 1));
            GUI.color = GUI.contentColor = GUI.backgroundColor = White;
            if (currentFont != game.font) {
                currentFont = game.font;
                styles.Clear();
                input = null;
            }
            if (clearFocus) { GUI.FocusControl(null); clearFocus = false; }
            total = Mathf.Min(SiteNotes.Length, Mathf.Min(game.locations?.Length ?? 0, game.placeNames?.Length ?? 0));
            collected = 0;
            for (int i = 0; i < total; ++i) if (Done(i)) collected++;
            if (game.TouchMode && Screen.height>Screen.width) {
                Fill(new Rect(0,0,width,height),Glass);
                Center(new Rect(0,height/2-45,width,90),"请将手机横过来",38,White,true);
            } else if (game.OfficeOpen) DrawOfficePanel();
            else if (game.Computing) DrawComputer();
            else if (game.InConversationUI) DrawConversation();
            else if (IsOpen) DrawPanel();
            else {
                if(game.TouchMode) DrawPhone(); else DrawOverlay();
                DrawOfficeOverlay();
            }
        }
        finally {
            GUI.matrix = oldMatrix;
            GUI.color = oldColor;
            GUI.contentColor = oldContent;
            GUI.backgroundColor = oldBg;
        }
    }

    static bool Paint => Event.current.type == EventType.Repaint;
    bool Done(int i) => game.visited != null && game.visited.Length > i && game.visited[i];
    Vector2 Site(int i) => new Vector2(game.locations[i].x, game.locations[i].z);
    static Rect Pad(Rect r, float p) => new Rect(r.x + p, r.y + p, r.width - p * 2, r.height - p * 2);
    static Rect Square(float x, float y, float size) => new Rect(x - size / 2, y - size / 2, size, size);
    static bool Over(Rect r) => r.Contains(Event.current.mousePosition);
    static bool Tap(Rect r) => GUI.Button(r, GUIContent.none, GUIStyle.none);

    static void Fill(Rect r, Color c, float round = 0)
    {
        if (!Paint) return;
        GUI.DrawTexture(r, Texture2D.whiteTexture, ScaleMode.StretchToFill, true, 0, c, 0f, round);
    }

    static void Pill(Rect r, bool hot)
    {
        Fill(r, Rim, r.height / 2);
        Fill(Pad(r, 1), hot ? LightGlass : Glass, r.height / 2 - 1);
    }

    Texture2D Art(string key)
    {
        Texture2D texture;
        if (!textures.TryGetValue(key, out texture)) {
            texture = Resources.Load<Texture2D>("Hud/" + key);
            textures.Add(key, texture);
        }
        return texture;
    }

    void Icon(string key, Rect r, Color tint)
    {
        if (!Paint) return;
        var tex = Art(key);
        if (tex) GUI.DrawTexture(r, tex, ScaleMode.StretchToFill, true, 0, tint, 0f, 0f);
    }

    GUIStyle Style(int size, bool bold, TextAnchor alignment)
    {
        int id = ((size << 1) + (bold ? 1 : 0)) * 10 + (int)alignment;
        GUIStyle s;
        if (!styles.TryGetValue(id, out s)) {
            s = new GUIStyle {
                font = currentFont ? currentFont : GUI.skin.font, fontSize = size,
                fontStyle = bold ? FontStyle.Bold : FontStyle.Normal,
                alignment = alignment, clipping = TextClipping.Clip,
                wordWrap = false, richText = false
            };
            styles[id] = s;
        }
        return s;
    }

    void Text(Rect r, string text, int size, Color color, bool bold = false, TextAnchor align = TextAnchor.MiddleLeft)
    {
        if (!Paint || string.IsNullOrEmpty(text)) return;
        var style = Style(size, bold, align);
        style.normal.textColor = color;
        GUI.Label(r, text, style);
    }

    void Center(Rect r, string text, int size, Color color, bool bold = false)
    {
        Text(r, text, size, color, bold, TextAnchor.MiddleCenter);
    }

    void Arrow(float x, float y, float angle, float size, bool plan = false)
    {
        if (!Paint) return;
        var old = GUI.matrix;
        GUIUtility.RotateAroundPivot(angle * Mathf.Rad2Deg, new Vector2(x, y));
        Icon(plan ? "marker" : "pointer", Square(x, y, size), White);
        GUI.matrix = old;
    }

    void Key(Rect r, string key, bool hover)
    {
        Fill(r, hover ? Amber : new Color(1,1,1,.56f), 5);
        if (!hover) Fill(Pad(r,1), Glass, 4);
        Center(r,key,13,hover ? Ink : White,true);
    }

    void DrawOverlay()
    {
        float x = Gutter, y = Gutter;
        string place = string.IsNullOrEmpty(game.place) ? "聚清园" : game.place;
        float titleWidth = Mathf.Clamp(Style(25,true,TextAnchor.MiddleLeft).CalcSize(new GUIContent(place)).x + 99, 238, 544);
        Rect title = new Rect(x, y, titleWidth, 66);
        Fill(title, new Color32(15, 49, 60, 193), 33);
        Fill(Square(x+33, y+33, 56), Rim, 28);
        Fill(Square(x+33, y+33, 54), Glass, 27);
        Icon("crest", Square(x+33, y+33, 43), White);
        Text(new Rect(x+73, y+7, titleWidth-88, 18), "华师附中  ·  石牌校区", 12, Amber, true);
        Text(new Rect(x+72, y+23, titleWidth-79, 36), place, 25, White, true);
        float right = width - Gutter;
        string sky = game.skyName ?? "晴朗";
        string weatherIcon = sky.Contains("雨") ? "rain" : sky.Contains("落") || sky.Contains("晚") ? "dusk" : "sunny";
        if (!sky.Contains(":") && !sky.Contains("："))
            sky += "   " + (weatherIcon == "sunny" ? "09:40" : weatherIcon == "dusk" ? "17:42" : sky.Contains("夜") ? "20:13" : "16:20");
        Rect time = new Rect(right-257, y, 155, 42);
        Pill(time, Over(time));
        Icon(weatherIcon, Square(time.x+25, y+21, 22), Amber);
        Center(new Rect(time.x+41, y, 99, 42), sky, 15, White, true);
        if (Tap(time)) game.ActionKey("T");
        for (int k = 0; k < 2; ++k) {
            var r = new Rect(right - 93 + k*51, y, 42, 42);
            Pill(r, Over(r));
            Icon(k == 0 ? "layer" : "full", Pad(r,10), White);
            if (Tap(r)) game.ActionKey(k == 0 ? "G" : "F");
        }
        if (game.first) {
            Fill(Square(width*.5f,height*.5f,7), Shade, 4);
            Fill(Square(width*.5f,height*.5f,4), White, 2);
        }
        MiniMap();
        y = height - Gutter - 46;
        x = right - 514;
        Pill(new Rect(x, y, 514, 46), false);
        x += 9;
        for (int i = 0; i < DockKeys.Length; i++) {
            var cmd = new Rect(x, y, DockWidths[i], 46);
            bool hot = Over(cmd);
            string label = i == 0 ? (place == "校园鸟瞰" ? "返回地面" : game.first ? "第一人称" : DockLabels[0]) : DockLabels[i];
            Key(new Rect(x+9,y+11,23,23), DockKeys[i],hot);
            Text(new Rect(x+39,y,cmd.width-40,46), label, 13, hot || i==1 || i==3 ? Amber : White, true);
            if (Tap(cmd)) {
                if (i == 0) game.ActionKey("V"); else Panel(DockTabs[i]);
            }
            x += cmd.width;
        }
        DrawMarker();
        swapRect = actionRect = levelsRect = default(Rect);
        string prompt = game.prompt;
        if (!string.IsNullOrEmpty(prompt)) {
            bool lift = prompt.Contains("选层");
            if (lift) {
                levelsRect = new Rect(Gutter, Gutter+76, 258, 44);
                Pill(levelsRect,false);
                for(int f=1;f<=6;f++) {
                    Rect b = new Rect(Gutter+5+(f-1)*42, Gutter+80, 37,36);
                    if(f == PlayerFloor() || Over(b)) Fill(b, Over(b) ? Jade : Copper, 18);
                    Center(b,f+"F",14,White,true);
                    if(Tap(b)) game.ActionKey(f.ToString());
                }
            }
            string button = lift ? prompt : "E    " + prompt;
            float span = Mathf.Clamp(Style(15,true,TextAnchor.MiddleCenter).CalcSize(new GUIContent(button)).x+48,138,480);
            actionRect = new Rect((width-span)/2-(game.Choices>1?52:0),height-145,span,43);
            Pill(actionRect,Over(actionRect));
            Center(actionRect,button,15,Amber,true);
            if (game.Choices>1){
                swapRect=new Rect(actionRect.xMax+8,actionRect.y,96,43);
                Pill(swapRect,Over(swapRect));Center(swapRect,"X   切换",15,White,true);
                if(Tap(swapRect))game.ActionKey("X");
            }
            if (Tap(actionRect)) game.ActionKey("E");
        }
        if (!string.IsNullOrEmpty(game.message)) {
            float span = Mathf.Clamp(Style(14,true,TextAnchor.MiddleCenter).CalcSize(new GUIContent(game.message)).x + 44,130,width-80);
            var toast = new Rect((width-span)/2,109,span,39);
            Pill(toast,false);
            Center(toast,game.message,14,White,true);
        }
    }

    const int Pixels = 256;
    Color32[] atlasPixels, buffer;
    Texture2D mini;
    int atlasW, atlasH;
    Vector2 lastCrop = new Vector2(-999,-999);

    // The static raster uses the exact same bounds as the full map. Upload
    // only a small moving window, and draw live markers separately.
    void UpdateCrop(Vector2 pos)
    {
        if (!Paint || (pos - lastCrop).sqrMagnitude < .26f) return;
        if (atlasPixels == null) {
            var bytes = Resources.Load<TextAsset>("Hud/mini");
            if (!bytes) return;
            var atlas = new Texture2D(2,2,TextureFormat.RGBA32,false);
            ImageConversion.LoadImage(atlas, bytes.bytes);
            atlasPixels = atlas.GetPixels32();
            atlasW = atlas.width;
            atlasH = atlas.height;
            UnityEngine.Object.Destroy(atlas);
            buffer = new Color32[Pixels*Pixels];
            mini = new Texture2D(Pixels,Pixels,TextureFormat.RGBA32,false) {
                wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear,
                name = "聚清漫游 · 局部地图", hideFlags = HideFlags.HideAndDontSave
            };
        }
        lastCrop = pos;
        float s = atlasW / AtlasWidth;
        float cx = atlasW/2f + pos.x*s;
        float cy = atlasH/2f - (pos.y+35)*s;
        for(int iy=0;iy<Pixels;iy++) {
            float dy = iy+.5f-Pixels/2f;
            int row = Mathf.Clamp((int)(cy+dy*s*.5f),0,atlasH-1)*atlasW;
            for(int ix=0;ix<Pixels;ix++) {
                float dx = ix+.5f-Pixels/2f;
                int col = Mathf.Clamp((int)(cx+dx*s*.5f),0,atlasW-1);
                var p = atlasPixels[row+col];
                p.a = (byte)Mathf.Clamp(16384f-dx*dx-dy*dy,0,255);
                buffer[iy*Pixels+ix] = p;
            }
        }
        mini.SetPixels32(buffer);
        mini.Apply(false);
    }

    public void Dispose()
    {
        if (mini) UnityEngine.Object.Destroy(mini);
        mini = null;
        atlasPixels = buffer = null;
    }

    void MiniMap()
    {
        float size=game.TouchMode ? 106 : MiniSize;
        var r = game.TouchMode ? new Rect(20,18,size,size) : new Rect(Gutter,height-Gutter-38-size,size,size);
        var pos = new Vector2(game.pos.x,game.pos.z);
        UpdateCrop(pos);
        Fill(Pad(r,-6), Shade, MiniSize);
        Fill(Pad(r,-3), White, MiniSize);
        if (mini && Paint) GUI.DrawTexture(r,mini);
        for (int i=0;i<total;i++) {
            Vector2 offset = Site(i)-pos;
            if(offset.sqrMagnitude>58*58) continue;
            Vector2 center = r.center+offset*(size/128f);
            Fill(Square(center.x,center.y,10),White,5);
            Fill(Square(center.x,center.y,8),Done(i)?Jade:Copper,4);
            Fill(Square(center.x,center.y,2),White,1);
            if (!game.TouchMode && i<7 && offset.sqrMagnitude < 46*46) {
                Rect label = new Rect(center.x-23, center.y+5, 46, 15);
                if((label.center-r.center).sqrMagnitude>54*54) continue;
                Fill(label,new Color(1,1,.96f,.83f),5);
                Center(label,game.placeNames[i],10,Ink,true);
            }
        }
        Arrow(r.center.x,r.center.y,game.yaw,24);
        var north=Square(r.center.x,r.y+12,19);
        Fill(north,Glass,10);
        Center(north,"N",11,White,true);
        var count = new Rect(r.center.x-59,r.yMax+8,118,30);
        Pill(count,Over(r)||Over(count));
        Icon("pin",new Rect(count.x+9,count.y+7,16,16),Amber);
        Text(new Rect(count.x+29,count.y,33,30),"足迹",12,White,true);
        Center(new Rect(count.x+57,count.y,52,30),collected+" / "+total,13,Amber,true);
        if (game.TouchMode) AddTouch(new Rect(r.x-6,r.y-6,r.width+12,size+46),Map);
        else if (Tap(new Rect(r.x,r.y,r.width,MiniSize+38))) Panel(Map);
    }

    int PlayerFloor() => Mathf.Clamp(1+Mathf.RoundToInt(game.pos.y/4.05f),1,6);

    void DrawPanel()
    {
        var e = Event.current;
        bool plan = panel == Floor, places = panel == Map, views = panel == Views;
        float w = plan ? 934 : 984;
        float h = plan ? 674 : 636;
        var sheet = new Rect((width-w)*.5f,(height-h)*.5f,w,h);
        if ((e.type == EventType.MouseDown && !Over(sheet)) ||
            (e.type == EventType.KeyDown && e.keyCode == KeyCode.Escape)) {
            e.Use(); Panel(""); return;
        }
        if (plan && floor == 0)
            floor = game.pos.y>3.65f ? Mathf.Max(2,PlayerFloor()) :
                Mathf.Abs(game.pos.x)>26 && game.pos.z>-33 && game.pos.z<40 ? 1 : 2;
        Fill(new Rect(-width,-height,width*3,height*3),new Color32(10,30,42,144));
        Fill(new Rect(sheet.x-4,sheet.y+7,w+8,h+4),Shade,24);
        Fill(sheet,Paper,22);
        float x=sheet.x+26, y=sheet.y+16;
        string title=places?"校园地图":plan?"教学区楼层图":views?"实景机位":"漫游操作";
        string sub=places?"点击编号或地点前往     ·     已收集 "+collected+" / "+total+" 枚足迹"
            :plan?(floor==1?"首层北端设斜梯，南端是观光梯。选择 2F 至 6F 查看教室。":"点击教室进入。粉色半圆是窗边小阳台，05 靠聚清园。")
            :views?"输入 1 查看毕业长联，105 到达东 505 后排，106 眺望晚霞。按回车进入。"
            :"Tab 锁定或释放鼠标，Esc 退出菜单，方向键也可以环视。";
        if(game.TouchMode && views) sub="点按机位前往。105 到东 505 后排，106 看晚霞。";
        if(game.TouchMode && panel==Help) {title="漫游设置";sub="左杆控制行走，推到底奔跑。右杆转向，双指缩放。";}
        Text(new Rect(x,y,550,33),title,game.TouchMode?27:24,Ink,true);
        Text(new Rect(x,y+34,w-120,25),sub,game.TouchMode?18:14,Muted);
        var close = Square(sheet.xMax-42,sheet.y+40,game.TouchMode?58:36);
        Fill(close, Over(close)?Line:Mint,18);
        Icon("cross",Pad(close,7),Ink);
        if(Tap(close)){ Panel(""); return; }
        Rect body = new Rect(x,sheet.y+84,w-52,h-106);
        if (places) DrawMap(body);
        else if (plan) DrawFloor(body);
        else if (views) DrawViews(body);
        else if(game.TouchMode) PhoneSettings(body);
        else DrawHelp(body);
    }

    void DrawMap(Rect body)
    {
        var rect = new Rect(body.x,body.y,558,558*1130f/1280);
        Icon("atlas",rect,White);
        Text(new Rect(body.x,rect.yMax+4,560,27),"示意布局    ·    © OpenStreetMap 贡献者    ·    仅供游戏探索",12,Muted);
        var origin=rect.center+Vector2.up*(35*rect.width/AtlasWidth);
        float s=rect.width/AtlasWidth;
        float left = rect.xMax+18, cardW=(body.xMax-left-6)*.5f;
        int rows = Mathf.Max(1,(total+1)/2);
        float step = body.height/rows;
        int selected=-1;
        for(int i=0;i<total;i++) {
            int col=i/rows, row=i%rows;
            var p=origin+Site(i)*s;
            var hit=Square(p.x,p.y,22);
            var card=new Rect(left+col*(cardW+6),body.y+row*step,cardW,step-5);
            bool hot=Over(card)||Over(hit);
            Color accent = Done(i)?Jade:Copper;
            Fill(card,hot ? Jade : Line,10);
            Fill(Pad(card,1),hot ? Mint : White,9);
            Fill(Square(card.x+20,card.center.y,24),accent,13);
            Center(Square(card.x+20,card.center.y,24),(i+1).ToString(),13,White,true);
            Text(new Rect(card.x+39,card.y+1,card.width-40,20),game.placeNames[i],game.TouchMode?15:14,Ink,true);
            Text(new Rect(card.x+39,card.y+19,card.width-40,16),SiteNotes[i],game.TouchMode?12:11,Muted);
            Fill(hit,hot?Amber:White,11);
            Fill(Pad(hit,1.6f),accent,9.5f);
            Center(hit,(i+1).ToString(),11,White,true);
            if(Tap(hit)) selected=i;
            if(Tap(card)) selected=i;
        }
        Vector2 player=origin+new Vector2(game.pos.x,game.pos.z)*s;
        if (rect.Contains(player)) Arrow(player.x,player.y,game.yaw,21);
        if (selected>=0) { Panel(""); game.Travel(selected); }
    }

    void DrawFloor(Rect body)
    {
        float mid=body.center.x;
        for(int f=1;f<=6;f++) {
            var key=game.TouchMode ? new Rect(mid+(f-3.5f)*100-45,body.y-4,90,50) : new Rect(mid+(f-3.5f)*68-30,body.y-4,60,32);
            Fill(key, f==floor ? Jade : Over(key) ? Line : Mint,16);
            Center(key,f+"F",game.TouchMode?22:15,f==floor ? White : Jade,true);
            if(Tap(key)) floor=f;
        }
        float top=game.TouchMode?55:43;
        float h=body.height-top, w=h*1300/890;
        Rect plan=new Rect(mid-w/2,body.y+top,w,h);
        Icon("floor"+floor,plan,White);
        float u=plan.height/98f;
        Vector2 origin=new Vector2(mid,plan.y+h*.393f);
        bool visible=Mathf.Abs(game.pos.x)<67 && game.pos.z>-34.5f && game.pos.z<51.5f;
        Vector2 mark=origin+new Vector2(36,56.15f)*u;
        Fill(Square(mark.x,mark.y,11),new Color32(216,84,50,255),6);
        Text(new Rect(mark.x+12,mark.y-12,144,24),visible?"你的位置 · "+PlayerFloor()+"F":"你在图外",12,Ink);
        if(visible) Arrow(origin.x+game.pos.x*u,origin.y+game.pos.z*u,game.yaw,23,true);
        if(floor==1) return;
        for(int side=-1;side<=1;side+=2) for(int i=0;i<5;i++) {
            float rx=i==4?25.34717f:42.73696f;
            float rz=i==4?21.78872f:-15.0905f+i*11.57f;
            Rect r=Square(origin.x+side*rx*u,origin.y+rz*u,u*8.7f);
            if (Over(r)) Fill(r,new Color(1,.87f,.47f,.32f),10);
            if (Tap(r)) {
                int target=floor;
                Panel(""); game.Room(side,i,target); return;
            }
        }
    }

    static string Compact(string s) => (s ?? "").ToLowerInvariant().Replace(" ","").Replace("　","").Replace("·","");

    void FilterViews()
    {
        var names = game.viewNames;
        if (cachedViews != names) {
            cachedViews=names;
            viewKeys = new string[names.Length];
            for(int i=0;i<names.Length;i++) viewKeys[i] = Compact(names[i]);
            lastQuery = null;
        }
        if(lastQuery == query) return;
        page=0;
        scroll = Vector2.zero;
        lastQuery = query;
        results.Clear();
        string q = Compact(query.Trim());
        int id;
        bool exact = int.TryParse(q,out id) && id>0 && id<=names.Length;
        // Keep camera numbers stable and surface the new locations first.
        int first = names.Length>112 ? 112 : 0;
        int[] highlights = {2,140,142,139,141,143,150,104,173,180,181,182,183,184,185,57,186,187,170,169,172,126,175,174,168,167,171,160,161,162,163,164,165,166,152,153,154,155,156,157,158,159,144,145,146,147,148,149,151,112,114,138,132,133,116,134,135,136,137,117,127,128,129,130,131,125,56,54,115,113,55,35,36,20,21,48,63};
        foreach(int i in highlights) if(i<names.Length && (exact?i+1==id:viewKeys[i].Contains(q)))results.Add(i);
        for(int j=0;j<names.Length;j++) {
            int i=(first+j)%names.Length;
            if(System.Array.IndexOf(highlights,i)>=0)continue;
            if(exact ? i+1==id : viewKeys[i].Contains(q)) results.Add(i);
        }
    }

    void DrawViews(Rect body)
    {
        if (game.viewNames == null) return;
        Event evt=Event.current;
        bool submit=evt.type==EventType.KeyDown &&
            (evt.keyCode==KeyCode.Return || evt.keyCode==KeyCode.KeypadEnter) &&
            string.IsNullOrEmpty(Input.compositionString);
        if (submit || (Time.frameCount==openingFrame && evt.type==EventType.KeyDown &&
                (evt.character=='p'||evt.character=='P'||evt.keyCode==KeyCode.P))) evt.Use();
        if (input==null) {
            input = new GUIStyle(Style(game.TouchMode?20:16,false,TextAnchor.MiddleLeft));
            input.normal.textColor = input.hover.textColor = input.focused.textColor = input.active.textColor = Ink;
        }
        var bar=new Rect(body.x,body.y,body.width-117,42);
        Fill(bar,Jade,10);
        Fill(Pad(bar,1),White,9);
        Icon("find",new Rect(bar.x+11,bar.y+10,22,22),Muted);
        Rect field=new Rect(bar.x+43,bar.y+3,bar.width-86,36);
        GUI.SetNextControlName("CampusViewSearch");
        query=GUI.TextField(field,query,60,input);
        if(focus) { GUI.FocusControl("CampusViewSearch"); focus=false; }
        if(string.IsNullOrEmpty(query)) {
            field.x+=3;
            Text(field,"搜索楼名、房号或机位编号",15,new Color32(126,151,148,255));
        } else {
            var clear=Square(bar.xMax-21,bar.center.y,25);
            if (Over(clear)) Fill(clear,Mint,13);
            Icon("cross",Pad(clear,3),Muted);
            if(Tap(clear)){query="";focus=true;}
        }
        FilterViews();
        Center(new Rect(bar.xMax+8,bar.y,109,bar.height),results.Count+" / "+game.viewNames.Length,15,Jade,true);
        if(submit && results.Count > 0) {
            int index = results[0];
            Panel(""); game.Visit(index); return;
        }
        var viewport = new Rect(body.x,body.y+55,body.width,body.height-55);
        if(results.Count == 0) {
            Center(viewport,"暂无匹配机位，试试“聚清园”或“505”",16,Muted);
            return;
        }
        if(game.TouchMode){ PhoneViews(viewport); return; }
        int selected=-1;
        const float rowH = 60;
        float gridWidth=viewport.width-21;
        float colW=(gridWidth+9)/3;
        float gridHeight = ((results.Count+2)/3)*rowH;
        scroll = GUI.BeginScrollView(viewport,scroll,new Rect(0,0,gridWidth,gridHeight));
        for (int n=0;n<results.Count;n++) {
            int i=results[n];
            var item = new Rect(n%3*colW,n/3*rowH,colW-9,rowH-8);
            bool hover=Over(item);
            Fill(item,hover?Jade:Line,10);
            Fill(Pad(item,1),hover?Mint:White,9);
            Center(new Rect(item.x+7,item.y,40,item.height),(i+1).ToString("00"),14,Copper,true);
            Text(new Rect(item.x+52,item.y,item.width-58,item.height),game.viewNames[i],15,Ink,true);
            if (Tap(item)) selected=i;
        }
        GUI.EndScrollView();
        if (selected>=0) { Panel(""); game.Visit(selected); }
    }

    static readonly string[] Shortcuts = {
        "W A S D","移动","Shift","按住奔跑","鼠标拖动","环视","V  /  滚轮","切换视角与调整距离",
        "M  /  L","打开校园地图与教学区楼层图","P","搜索实景机位","1 – 6","在电梯内选择楼层",
        "E  /  X","互动或长按选择、切换目标","C","毕业长联与彩旗","J","体育馆演出与校景",
        "K  /  N","食堂隔板与棋艺社摊位","G","俯瞰校园或返回地面","T  /  B","切换天气与声音",
        "Q","开关阴影","F  /  H","全屏与隐藏界面","R  /  ?","回到聚清园与查看操作"
    };

    void DrawHelp(Rect body)
    {
        float colW=(body.width+32)/2;
        for(int i=0;i<Shortcuts.Length/2;i++){
            float x=body.x+i/8*colW, y=body.y+i%8*49;
            Fill(new Rect(x,y+45,colW-32,1),Line);
            Text(new Rect(x+6,y,110,45), Shortcuts[i*2],15,Jade,true);
            Text(new Rect(x+122,y,colW-160,45),Shortcuts[i*2+1],15,Ink);
        }
        Rect card=new Rect(body.x,body.y+404,body.width,110);
        Fill(card,Mint,13);
        Text(new Rect(card.x+18,card.y+9,card.width-36,27),"东 503 · 机位 3 开一体机，141 课间互动     东南办公室 · E 取卷或广播，I 查看试卷",16,Jade,true);
        Text(new Rect(card.x+18,card.y+38,card.width-36,26),
            "靠近同学点一下打招呼，双击空座坐下。也可以按 E 操作金色圆点指向的目标，按 X 切换，长按 E 展开。",14,Ink);
        Text(new Rect(card.x+18,card.y+67,card.width-36,26),
            "聊天时按 1 或 2 选话题，Esc 告别。坐下后按 E 或移动起身。靠近教室门、阳台门或进入电梯后也可以按 E。",14,Muted);
    }
}
