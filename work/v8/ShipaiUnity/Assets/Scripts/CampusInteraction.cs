using System;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

public sealed partial class CampusGame {
 enum Verb { Seat, Greet, Door, Balcony, Passage, Stand, Computer, Water, Shop, Weekly, Radio }
 struct Target {
  public Verb verb;
  public int id;
  public Vector3 mark;
  public float cost;
  public string Label(CampusGame g) {
   switch(verb){
    case Verb.Seat:return "坐下 · "+g.data.seats[id].kind;
    case Verb.Greet:return "打招呼 · "+Classmate(id);
    case Verb.Door:
     var d=g.data.schoolDoors[id];return (d.goal==1?"关闭":"打开")+(d.front?"教室前门":"教室后门");
    case Verb.Balcony:return g.data.balconies[id].goal==1?"关阳台门":"开阳台门";
    case Verb.Stand:return "起身";
    case Verb.Water:return g.Filling?"收起水杯":id%3==0?"接水 · 热水":id%3==1?"接水 · 温水":"接水 · 常温";
    case Verb.Shop:return g.ShopLabel(id);
    case Verb.Weekly:return "拾取数学周练卷";
    case Verb.Radio:return g.BroadcastPending?"修改年级广播":"使用年级广播";
    case Verb.Computer:return "开启一体机";
    default:return actions[id];
   }
  }
 }
 // The actor index and the seat index are stable even when render slots change.
 readonly List<Target> targets=new List<Target>(24);
 readonly Dictionary<int,List<int>> seatGrid=new Dictionary<int,List<int>>();
 int selected,partnerId=-1,seatId=-1;
 float holdSelection,satAt;
 Vector3 standingPoint;
 bool moveReady;
 public bool Sitting=>seatId>=0;
 public bool Talking=>partnerId>=0;
 public bool Choosing {get;private set;}
 public bool InConversationUI=>Talking||Choosing||Computing||OfficeOpen;
 public int Choices=>targets.Count;
 public int Selected=>selected;
 public string ChoiceLabel(int index)=>targets[index].Label(this);
 public bool Marker(out Vector3 screen) {
  screen=default;
  if(air||car!=null||Talking||selected>=targets.Count)return false;
  var t=targets[selected];
  if(t.verb==Verb.Passage||t.verb==Verb.Stand||(t.verb==Verb.Shop&&t.id==5))return false;
  if(t.verb==Verb.Greet&&students.TryGet(t.id,out var a))t.mark=a.head+Vector3.up*.25f;
  screen=eye.WorldToScreenPoint(World(t.mark));
  return screen.z>.1f;
 }
 static int CellIndex(float x,float z)=>FloorToInt(x/4)*1000+FloorToInt(z/4);
 void IndexSeats(){
  for(int i=0;i<data.seats.Length;i++){
   var a=data.seats[i];int key=CellIndex(a.x,a.z);
   if(!seatGrid.TryGetValue(key,out var group))seatGrid[key]=group=new List<int>(16);
   group.Add(i);
  }
 }
 void AddTarget(Verb verb,int id,Vector3 point,float bias,float reach){
  Vector3 d=point-pos;float r=Sqrt(d.x*d.x+d.z*d.z);
  if(r>reach)return;
  float facing=(Sin(yaw)*d.x-Cos(yaw)*d.z)/Max(.01f,r);
  if(verb==Verb.Seat||verb==Verb.Greet){
   if(r>.85f&&facing<-.25f||verb==Verb.Greet&&r<.37f)return;
   Vector3 end=point;
   // A dining bench and its table share a 1.42 m movement volume.
   // Keep the interaction ray above that envelope on both ends.
   Vector3 origin=pos+Vector3.up*(Sitting?1.04f:1.54f);
   end.y=verb==Verb.Seat?point.y+.87f:Max(origin.y,point.y-.23f);
   if(!motion.ClearSight(origin,end))return;
  }
  float cost=bias+r*.57f+1.03f*(1-facing);
  if(verb==Verb.Seat&&pitch>.39f)cost-=.46f;
  var item=new Target{verb=verb,id=id,cost=cost,mark=point};
  int n=targets.Count;
  while(n>0&&targets[n-1].cost>cost)n--;
  targets.Insert(n,item);
 }
 void FindTargets(){
  if(InConversationUI)return;
  var keep=selected<targets.Count?targets[selected]:default;
  bool pinned=Time.unscaledTime<holdSelection&&selected<targets.Count;
  selected=0;targets.Clear();prompt="";
  if(air||ride!=null)return;
  if(car!=null){prompt="1–6 选层 · E 转身";return;}
  if(Sitting)targets.Add(new Target{verb=Verb.Stand,cost=-10});
  else{
   WaterTargets();OfficeTargets();
   if(InFront503())AddTarget(Verb.Computer,0,panelPoint,-4.5f,2.5f);
   var b=data.Nearby(pos);
   if(b!=null)AddTarget(Verb.Balcony,Array.IndexOf(data.balconies,b),new Vector3(b.x,b.y+1.13f,b.z),-1.2f,2.24f);
   var door=SchoolDoor.Nearby(data.schoolDoors,pos);
   if(door!=null)AddTarget(Verb.Door,Array.IndexOf(data.schoolDoors,door),new Vector3(door.x,door.y+1.16f,door.z),-.78f,2.6f);
   int passage=Portal();
   if(passage!=0)targets.Add(new Target{verb=Verb.Passage,id=passage,cost=1.52f});
   int key=CellIndex(pos.x,pos.z);
   for(int u=-1;u<=1;u++)for(int v=-1;v<=1;v++){
    if(!seatGrid.TryGetValue(key+1000*u+v,out var group))continue;
    foreach(int i in group){
     var s=data.seats[i];var diff=s.Point-pos;
     if(diff.y<.1f||diff.y>.88f||diff.x*diff.x+diff.z*diff.z>2.56f||students.SeatTaken(s.Point))continue;
     AddTarget(Verb.Seat,i,s.Point+Vector3.up*.17f,.24f,1.60f);
    }
   }
  }
  ShopTargets();
  for(int i=0;i<students.Active;i++){
   if(!students.TryVisible(i,out var a))continue;
   float h=a.pos.y-pos.y-(a.seated?.49f:0)+(Sitting?.49f:0);
   if(Abs(h)<.67f)AddTarget(Verb.Greet,a.id,a.head+Vector3.up*.25f,-.12f,2.85f);
  }
  if(pinned)for(int i=0;i<targets.Count;i++){
   if(targets[i].verb==keep.verb&&targets[i].id==keep.id){selected=i;break;}
  }
  if(targets.Count>0)prompt=ChoiceLabel(selected);
 }
 void CycleTarget(){
  if(InConversationUI||targets.Count<2)return;
  selected=(selected+1)%targets.Count;
  holdSelection=Time.unscaledTime+3.6f;
  prompt=ChoiceLabel(selected);
 }
 void OpenChoices(){
  if(InConversationUI||air||car!=null)return;
  if(targets.Count<2){Interact();return;}
  Choosing=true;Unlock();hidden=false;velocity=Vector3.zero;
 }
 public void PreviewChoice(int index){if(Choosing&&index>=0&&index<targets.Count)selected=index;}
 public void Choose(int index){
  if(!Choosing)return;
  Choosing=false;Fingers.Clear();
  if(index>=0&&index<targets.Count){selected=index;UseTarget(targets[index]);}
  else FindTargets();
 }
 void UseTarget(Target t){
  holdSelection=0;
  switch(t.verb){
   case Verb.Seat:
    var s=data.seats[t.id];
    if(Sitting||students.SeatTaken(s.Point)||students.WalkerNear(s.Point,.32f)){Toast("这里有人，换个座位吧");break;}
    seatId=t.id;standingPoint=pos;pos=s.Point;yaw=playerYaw=s.yaw;pitch=.10f;
    velocity=Vector3.zero;walk.Sit(true);lens=1;moveReady=false;satAt=Time.unscaledTime;
    break;
   case Verb.Water:if(Filling)ClearWater();else UseWater(t.id);break;
   case Verb.Shop:ShopUse(t.id);break;
   case Verb.Weekly:TakeWeekly();break;
   case Verb.Radio:OpenOffice(false);return;
   case Verb.Computer:Switch503(0);return;
   case Verb.Stand:Stand();break;
   case Verb.Greet:
    if(students.TryGet(t.id,out var person)&&(person.pos-pos).sqrMagnitude<10f)Greet(person);
    else Toast("同学走远了");
    break;
   case Verb.Door:
    if(!data.schoolDoors[t.id].Toggle(pos))Toast("往后退一步，给门留点空间");
    else holdSelection=Time.unscaledTime+1.2f;
    break;
   case Verb.Balcony:
    var b=data.balconies[t.id];b.goal=1-b.goal;holdSelection=Time.unscaledTime+1.2f;break;
   case Verb.Passage:
    if(t.id==1)Travel(12);else Warp(new Vector3(-62.788f,.069f,-34.496f),1.911f,.026f,true);
    return;
  }
  if(!Talking){Area();if(Sitting)CameraPose(.01f);}
 }
 void Stand(){
  if(!Sitting)return;
  seatId=-1;walk.Sit(false);pos=standingPoint;velocity=Vector3.zero;lens=1;playerYaw=yaw;
 }
 void ClearInteraction(){
  ClearWater();if(displayKind!=0)PresentSnack(0);
  Choosing=false;if(Talking)EndTalk(false);if(Computing)Switch503(-1);if(OfficeOpen)CloseOffice();
  Stand();targets.Clear();selected=0;holdSelection=0;lastSeat=-1;
 }
 int lastSeat=-1;
 float lastTap;
 // Tap a nearby student's body, or double tap the same chair. Swipes are ignored.
 void TapWorld(Vector2 pixel){
  if(InConversationUI||hud.IsOpen||hidden||air||car!=null||ride!=null)return;
  FindTargets();
  int index=-1;float best=1;
  for(int i=0;i<targets.Count;i++){
   var t=targets[i];
   if(t.verb!=Verb.Greet&&t.verb!=Verb.Seat)continue;
   bool person=t.verb==Verb.Greet;
   var top=eye.WorldToScreenPoint(World(t.mark-Vector3.up*(person?.15f:0)));
   var bottom=eye.WorldToScreenPoint(World(t.mark-Vector3.up*(person?.86f:.22f)));
   if(top.z<.1f||bottom.z<.1f)continue;
   float span=Abs(top.y-bottom.y);
   var d=new Vector2(pixel.x-(top.x+bottom.x)*.5f,pixel.y-Clamp(pixel.y,bottom.y,top.y));
   float radius=Clamp(span*(person?.29f:.96f),Screen.height*.038f,Screen.height*.13f);
   float rank=d.sqrMagnitude/(radius*radius);
   if(rank<best){index=i;best=rank;}
  }
  if(index<0)return;
  var hit=targets[index];selected=index;holdSelection=Time.unscaledTime+2.5f;prompt=hit.Label(this);
  if(hit.verb==Verb.Greet||hit.id==lastSeat&&Time.unscaledTime-lastTap<.44f){
   lastSeat=-1;UseTarget(hit);
  }else{lastSeat=hit.id;lastTap=Time.unscaledTime;}
 }
}
