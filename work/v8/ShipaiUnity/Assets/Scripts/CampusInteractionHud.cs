using UnityEngine;

public sealed partial class CampusHud {
    void DrawMarker(){
        if(!Paint||!game.Marker(out var p))return;
        var area=game.TouchMode?Screen.safeArea:new Rect(0,0,Screen.width,Screen.height);
        float x=(p.x-area.xMin)/scale,y=(area.yMax-p.y)/scale;
        if(x<14||x>width-14||y<78||y>height-20)return;
        float size=game.TouchMode?19:15;
        Fill(Square(x,y,size+4),Glass,size);
        Fill(Square(x,y,size),Amber,size);
        Fill(Square(x,y,size-5),Glass,size);
        Fill(Square(x,y,size-10),Amber,size);
    }
    bool ReplyButton(Rect r,int index,string title,bool end=false){
        bool hot=!game.TouchMode&&Over(r);
        var bg=end?(hot?LightGlass:Glass):(hot?Amber:Paper);
        Fill(r,bg,15);
        if(!game.TouchMode){
            Fill(Square(r.x+24,r.center.y,27),end?Rim:Mint,9);
            Center(Square(r.x+24,r.center.y,27),index.ToString(),15,end?Amber:Jade,true);
            r.xMin+=29;
        }
        Center(r,title,game.TouchMode?19:17,end?White:Ink,true);
        if(!game.TouchMode)r.xMin-=29;
        return Tap(r);
    }
    void DrawConversation(){
        if(Paint)buttons.Clear();
        float w=game.TouchMode?700:670;
        if(game.Choosing){
            int count=Mathf.Min(game.Choices,6),rows=(count+1)/2;
            float h=84+rows*65;
            var list=new Rect((width-w)/2,height-h-27,w,h);
            Fill(list,Glass,24);
            Text(new Rect(list.x+25,list.y+6,260,52),"附近可以做什么",20,Amber,true);
            var cancel=new Rect(list.xMax-132,list.y+7,114,46);
            Fill(cancel,Rim,23);Center(cancel,"取消",18,White,true);
            if(Tap(cancel)){game.Choose(-1);return;}
            for(int i=0;i<count;i++){
                var r=new Rect(list.x+18+(i%2)*(w/2-12),list.y+63+i/2*65,w/2-24,55);
                if(Over(r)&&!game.TouchMode)game.PreviewChoice(i);
                if(ReplyButton(r,i+1,game.ChoiceLabel(i),game.Selected==i)){game.Choose(i);return;}
            }
            DrawMarker();
            return;
        }
        var box=new Rect((width-w)*.5f,height-205,w,181);
        Fill(new Rect(box.x,box.y+5,w,box.height),Shade,23);
        Fill(box,new Color32(14,49,54,245),23);
        Fill(new Rect(box.x+24,box.y+21,6,21),Amber,3);
        Text(new Rect(box.x+42,box.y+9,133,42),game.Speaker,22,Amber,true);
        var tag=new Rect(box.xMax-138,box.y+14,114,34);
        Fill(tag,Rim,17);Center(tag,game.Activity,16,White,true);
        var line=new Rect(box.x+25,box.y+48,w-50,51);
        string words=game.Line;
        int size=game.TouchMode?21:20;
        while(size>16&&Style(size,false,TextAnchor.MiddleLeft).CalcSize(new GUIContent(words)).x>line.width)size--;
        Text(line,words,size,White);
        float step=(w-190)*.5f;
        for(int i=0;i<2;i++){
            if(ReplyButton(new Rect(box.x+18+i*step,box.y+107,step-10,55),i+1,game.Ask(i))){
                game.Reply(i);return;
            }
        }
        if(ReplyButton(new Rect(box.xMax-171,box.y+107,153,55),3,"回头见",true))game.EndTalk(true);
    }
}
