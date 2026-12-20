using System.Collections.Generic;
using UnityEngine;

public sealed partial class CampusHud
{
    readonly List<(Rect bounds, string command)> buttons = new List<(Rect,string)>(20);
    int page;
    static readonly string[] OptionKeys = { "C","J","K","N","Q","B","G","R","H" };
    static readonly string[] OptionNames = {
        "毕业长联","礼堂演出","食堂隔板","棋艺社","实时阴影","环境音","校园鸟瞰","回到聚清园","隐藏界面"
    };

    public string ButtonAt(Vector2 point)
    {
        foreach (var item in buttons) if (item.bounds.Contains(point)) return item.command;
        return null;
    }

    void AddTouch(Rect bounds,string key) { if (Paint) buttons.Add((bounds,key)); }

    void PhoneKey(Rect box, string label, string command, bool gold=false)
    {
        if (gold) Fill(box,Amber,box.height*.5f); else Pill(box,false);
        Center(box,label,19,gold?Ink:White,true);
        AddTouch(box,command);
    }

    void Stick(Vector2 pivot, Vector2 offset, bool active, bool left)
    {
        var disk = Square(pivot.x,pivot.y,154);
        Fill(disk,new Color(1,1,1,.46f),77);
        Fill(Pad(disk,2),new Color(.04f,.15f,.18f,.43f),75);
        var accents = active ? Amber : new Color(1,1,1,.76f);
        for(int k=0;k<4;k++) {
            Vector2 dir = new Vector2(Mathf.Sin(k*Mathf.PI*.5f),-Mathf.Cos(k*Mathf.PI*.5f));
            var dot = pivot + dir * 63;
            Fill(Square(dot.x,dot.y,6),k==0&&left?Amber:accents,3);
        }
        Vector2 p = pivot + offset;
        var knob = Square(p.x,p.y,66);
        Fill(knob,accents,33);
        Fill(Pad(knob,2),active?Jade:Glass,31);
        Center(knob,left ? (game.Fingers.Running?"奔跑":"移动") : "转向",18,active?Amber:White,true);
    }

    void DrawPhone()
    {
        if (!Paint) return;
        buttons.Clear();
        DrawMarker();
        MiniMap();
        var place = game.place ?? "聚清园";
        float wide = Mathf.Clamp(Style(22,true,TextAnchor.MiddleLeft).CalcSize(new GUIContent(place)).x+78,176,width-604);
        var title = new Rect(142,17,wide,58);
        Fill(title,Glass,29);
        Icon("crest",new Rect(152,26,40,40),Amber);
        Text(new Rect(201,18,wide-68,55),place,22,White,true);

        float edge = width-19;
        PhoneKey(new Rect(edge-78,17,78,56),"更多",Help);
        PhoneKey(new Rect(edge-164,17,78,56),"楼层",Floor);
        PhoneKey(new Rect(edge-250,17,78,56),"机位",Views);
        string sky = game.skyName ?? "晴朗";
        var time = new Rect(edge-422,17,164,56);
        Pill(time,false);
        Icon(sky.Contains("雨")?"rain":sky.Contains("落")?"dusk":"sunny",Square(time.x+27,45,26),Amber);
        Center(new Rect(time.x+43,17,105,56),sky,18,White,true);
        AddTouch(time,"T");
        if (game.first && !game.Flying) {
            Fill(Square(width*.5f,height*.5f,8),Shade,4);
            Fill(Square(width*.5f,height*.5f,4),White,2);
        }
        var fingers = game.Fingers;
        var delta = fingers.Movement;
        Stick(fingers.LeftPad,new Vector2(delta.x,-delta.y)*(fingers.Running?55:42),delta.sqrMagnitude>0,true);
        Stick(fingers.RightPad,fingers.RightKnob,fingers.Looking,false);
        if (!game.Riding) {
            PhoneKey(new Rect(width-179,height-263,130,56),
                game.Flying?"返回地面":game.first?"第三人称":"第一人称","V");
            if (game.OnLift && !game.Flying) {
                Rect row = new Rect((width-424)/2,height-95,424,72);
                Pill(row,false);
                for (int f=1; f<=6; ++f) {
                    Rect b=Square(row.x+42+(f-1)*68,row.center.y,62);
                    bool here = PlayerFloor()==f;
                    if(here) Fill(b,Amber,31);
                    Center(b,f+"F",22,here?Ink:White,true);
                    AddTouch(b,f.ToString());
                }
                PhoneKey(new Rect(width/2-80,height-166,160,57),"转向门口","E",true);
            }
            else if(!string.IsNullOrEmpty(game.prompt))
            {
                float dx=game.Choices>1?52:0;
                PhoneKey(new Rect(width/2-111-dx,height-102,222,62),game.prompt,"E",true);
                if(dx>0)PhoneKey(new Rect(width/2+69,height-102,94,62),"切换","X");
            }
        }
        if (!string.IsNullOrEmpty(game.message)) {
            float span = Mathf.Clamp(Style(18,true,TextAnchor.MiddleCenter).CalcSize(new GUIContent(game.message)).x+50,142,width-326);
            var toast = new Rect((width-span)/2,94,span,46);
            Pill(toast,false);
            Center(toast,game.message,18,White,true);
        }
    }

    // Pagination keeps all cameras accessible without a desktop scrollbar.
    void PhoneViews(Rect view)
    {
        const int count = 15;
        int pages = Mathf.Max(1,(results.Count+count-1)/count);
        page = Mathf.Clamp(page,0,pages-1);
        float step = (view.width+10)/3, row = (view.height-67)/5;
        for(int i=0;i<count && i+page*count<results.Count;i++) {
            int index = results[page*count+i];
            Rect cell = new Rect(view.x+i%3*step,view.y+i/3*row,step-10,row-7);
            Fill(cell,Line,12);
            Fill(Pad(cell,1),White,11);
            Center(new Rect(cell.x+4,cell.y,52,cell.height),(index+1).ToString("00"),19,Copper,true);
            Text(new Rect(cell.x+58,cell.y,cell.width-62,cell.height),game.viewNames[index],18,Ink,true);
            if (Tap(cell)) {Panel("");game.Visit(index);return;}
        }
        var back=new Rect(view.x,view.yMax-58,210,58);
        var next=new Rect(view.xMax-210,back.y,210,58);
        Fill(back,page>0?Jade:Mint,16);
        Fill(next,page+1<pages?Jade:Mint,16);
        Center(back,"上一页",22,page>0?White:Muted,true);
        Center(next,"下一页",22,page+1<pages?White:Muted,true);
        Center(new Rect(view.center.x-100,back.y,200,58),(page+1)+" / "+pages,21,Ink,true);
        if (Tap(back)&&page>0)page--;
        if (Tap(next)&&page+1<pages)page++;
    }

    bool State(int i)
    {
        switch (i) {
            case 0: return game.ShowRibbon;
            case 1: return game.ShowStage;
            case 2: return game.ShowDivider;
            case 3: return game.ShowChess;
            case 4: return game.ShowShadow;
            case 5: return game.PlaySound;
            default: return false;
        }
    }
    void PhoneSettings(Rect body)
    {
        float step = (body.width+12)/3;
        for (int i=0;i<OptionKeys.Length;i++) {
            bool active = State(i);
            Rect cell = new Rect(body.x+i%3*step,body.y+i/3*103,step-12,91);
            Fill(cell,active?Jade:Mint,16);
            var label = i==6 && game.Flying?"返回地面":OptionNames[i];
            if(i<6) label += active?"  ·  开":"  ·  关";
            Center(cell,label,23,active?White:Ink,true);
            if(Tap(cell)){
                if(i>5)Panel("");
                game.ActionKey(OptionKeys[i]);
                return;
            }
        }
        var tip = new Rect(body.x,body.y+317,body.width,body.height-317);
        Fill(tip,White,16);
        Text(new Rect(tip.x+26,tip.y+12,tip.width-52,42),"东 503 · 机位 3 开一体机     东南办公室 · 取卷、广播",23,Jade,true);
        Text(new Rect(tip.x+26,tip.y+58,tip.width-52,36),"靠近同学轻点打招呼，双击空座坐下。点起身或推动左摇杆离开。",20,Ink);
        Text(new Rect(tip.x+26,tip.y+100,tip.width-52,36),"金色圆点标出当前目标。点切换或长按金色按钮，选择附近的人、门和座位。",20,Ink);
        Text(new Rect(tip.x+26,tip.y+142,tip.width-52,36),"点左上角小地图可跳转地点。隐藏界面后，轻触屏幕即可恢复。",19,Muted);
    }
}
