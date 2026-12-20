using UnityEngine;
using static UnityEngine.Mathf;

public sealed partial class CampusHud {
 Rect officeCarryRect,officeNoticeRect;
 GUIStyle broadcastStyle,radioInput;
 float sheetOffset;
 bool focusRadio,largePage,dragPage;
 public void StartOffice(){
  focusRadio=true;
  sheetOffset=0;largePage=false;dragPage=false;
 }
 public void EndOffice(){clearFocus=true;dragPage=false;}

 void DrawOfficeOverlay(){
  officeCarryRect=officeNoticeRect=default;
  if(game.Flying||game.InConversationUI||IsOpen)return;
  bool phone=game.TouchMode;
  if(phone&&!Paint)return;
  float right=width-(phone?19:Gutter),y=84;
  if(game.HasWeekly){
   var carry=officeCarryRect=new Rect(right-162,y,162,phone?50:42);
   if(phone)PhoneKey(carry,"数学周练卷","I");
   else{
    Pill(carry,Over(carry));
    Key(new Rect(carry.x+17,carry.y+9,24,24),"I",Over(carry));
    Text(new Rect(carry.x+53,y,103,42),"数学周练卷",16,Amber,true);
    if(Tap(carry)){game.ActionKey("I");return;}
   }
   y=carry.yMax+8;
  }
  if(!string.IsNullOrEmpty(game.Broadcast)){
   if(broadcastStyle==null){
    broadcastStyle=new GUIStyle(Style(phone?18:17,false,TextAnchor.UpperLeft)){
     wordWrap=true,richText=false
    };
    broadcastStyle.normal.textColor=White;
   }
   float span=phone?410:375;
   var content=new GUIContent(game.Broadcast.Replace('\r',' ').Replace('\n',' '));
   float textH=Ceil(broadcastStyle.CalcHeight(content,span-36));
   var box=officeNoticeRect=new Rect(right-span,y,span,textH+62);
   Fill(box,Glass,16);
   Text(new Rect(box.x+18,y+5,220,34),"年级广播",18,Amber,true);
   if(Paint)GUI.Label(new Rect(box.x+18,y+43,span-36,textH+3),content,broadcastStyle);
   Rect close=new Rect(right-66,y,66,42);
   Center(close,"收起",16,White);
   if(phone)AddTouch(close,"O");
   else if(Tap(close))game.DismissBroadcast();
  }
  if(!Paint||!game.WeeklyRemark(out Vector3 px))return;
  Rect area=phone?Screen.safeArea:new Rect(0,0,Screen.width,Screen.height);
  float x=(px.x-area.xMin)/scale,top=(area.yMax-px.y)/scale-57;
  var bubble=new Rect(x-92,top,184,46);
  bool anchored=px.z>.1f&&x>108&&x<width-108&&top>82&&top<height-182&&
    !bubble.Overlaps(officeNoticeRect)&&!bubble.Overlaps(officeCarryRect);
  if(!anchored)bubble=new Rect(width*.5f-92,height*.61f,184,46);
  Fill(new Rect(bubble.x,bubble.y+3,184,46),Shade,19);
  if(anchored)Fill(Square(x,top+45,15),Paper,8);
  Fill(bubble,Paper,19);
  Text(new Rect(bubble.x+16,bubble.y,46,46),"同学",16,Jade,true);
  Text(new Rect(bubble.x+61,bubble.y,119,46),"又在卷了！",21,Ink,true);
 }
 bool OfficeButton(Rect r,string label,bool accent=false){
  Fill(r,accent?Jade:Mint,17);
  Center(r,label,18,accent?White:Ink,true);
  return Tap(r);
 }
 void DrawOfficePanel(){
  if(Paint)buttons.Clear();
  Fill(new Rect(0,0,width,height),new Color32(5,20,27,194));
  if(game.ReadingWeekly){DrawPaperReader();return;}
  var box=new Rect((width-614)/2,(height-329)/2,614,329);
  Fill(box,Paper,23);
  Fill(new Rect(box.x,box.y,box.width,74),Glass,23);
  Fill(new Rect(box.x,box.y+49,box.width,25),new Color32(49,74,79,255));
  Text(new Rect(box.x+24,box.y+10,181,51),"年级广播",25,White,true);
  Text(new Rect(box.xMax-264,box.y+10,237,51),"东楼五层 · 小办公室",17,Amber,true,TextAnchor.MiddleRight);
  var field=new Rect(box.x+23,box.y+96,568,110);
  Fill(field,Jade,11);Fill(Pad(field,1),White,10);
  var ev=Event.current;
  bool submit=ev.type==EventType.KeyDown&&!ev.shift&&
    (ev.keyCode==KeyCode.Return||ev.keyCode==KeyCode.KeypadEnter)&&string.IsNullOrEmpty(Input.compositionString);
  if(submit)ev.Use();
  if(radioInput==null){
   radioInput=new GUIStyle(Style(20,false,TextAnchor.UpperLeft)){wordWrap=true,richText=false};
   radioInput.normal.textColor=radioInput.focused.textColor=radioInput.hover.textColor=radioInput.active.textColor=Ink;
  }
  GUI.SetNextControlName("YearAnnouncement");
  game.Draft=GUI.TextArea(Pad(field,11),game.Draft,80,radioInput);
  if(focusRadio&&!Application.isMobilePlatform){GUI.FocusControl("YearAnnouncement");focusRadio=false;}
  if(game.Draft.Length==0)
   Text(new Rect(field.x+14,field.y+5,420,35),game.TouchMode?"点此输入广播内容":"同学们请注意……",19,Muted);
  Text(new Rect(field.x,field.yMax+5,470,40),game.BroadcastPending?
    "更新后将替换尚未播出的广播。":"下次进入四至六楼教室时播出。",17,Muted);
  Text(new Rect(field.xMax-98,field.yMax+5,98,40),game.Draft.Length+" / 80",16,Muted,false,TextAnchor.MiddleRight);
  if(OfficeButton(new Rect(field.x,box.yMax-67,114,48),"取消")){game.CloseOffice();return;}
  var send=new Rect(field.xMax-146,box.yMax-67,146,48);
  if(string.IsNullOrWhiteSpace(game.Draft)){
   Fill(send,Line,17);Center(send,"发送广播",18,Muted,true);
  }else if(OfficeButton(send,game.BroadcastPending?"更新广播":"发送广播",true)||submit)game.SendBroadcast();
 }
 void DrawPaperReader(){
  float span=Min(width-34,826);
  var header=new Rect((width-span)/2,11,span,60);
  Fill(header,Glass,12);
  Text(new Rect(header.x+19,header.y,240,60),"数学周练卷",22,Amber,true);
  if(OfficeButton(new Rect(header.xMax-115,header.y+6,105,48),"收起")){game.CloseOffice();return;}
  if(OfficeButton(new Rect(header.xMax-243,header.y+6,117,48),largePage?"整页":"放大")){
   largePage=!largePage;sheetOffset=0;
  }
  float available=height-87;
  var page=game.WeeklyScan;
  float wide=largePage?span:Min(span,available*page.width/page.height),tall=wide*page.height/page.width;
  var rect=new Rect((width-wide)/2,header.yMax+4,wide,Min(tall,available));
  if(largePage){
   Text(new Rect(header.x+205,header.y,292,60),game.TouchMode?"上下拖动查看试题":"滚轮或上下拖动查看试题",16,White);
   var ev=Event.current;
   if(ev.type==EventType.ScrollWheel){sheetOffset+=ev.delta.y*21;ev.Use();}
   if(ev.type==EventType.MouseDown&&Over(rect)){dragPage=true;ev.Use();}
   if(ev.type==EventType.MouseDrag&&dragPage){sheetOffset-=ev.delta.y;ev.Use();}
   if(ev.rawType==EventType.MouseUp)dragPage=false;
   sheetOffset=Clamp(sheetOffset,0,Max(0,tall-available));
  }
  if(Paint){
   var uv=new Rect(0,1-(sheetOffset+rect.height)/tall,1,rect.height/tall);
   GUI.DrawTextureWithTexCoords(rect,page,uv,false);
  }
 }
}
