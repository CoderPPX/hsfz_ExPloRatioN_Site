using System;
using System.IO;
using System.Collections;
using UnityEngine;
using static UnityEngine.Mathf;

public sealed partial class CampusGame {
 bool interactionPass;
 IEnumerator CheckInteractions(string save){
  interactionPass=true;
  void Check(bool ok,string text){
   Debug.Log("Interaction test "+(ok?"PASS ":"FAIL ")+text);
   interactionPass&=ok;
  }
  IEnumerator Capture(string file){
   message="";CameraPose(.2f);sky.Tick(.06f);students.Tick(.02f,eye,show,climate==3);
   photo.Refresh(students,climate);Area();
   // A hidden window can have no backbuffer. Capture the camera without UI.
   var reviewFrame=RenderTexture.GetTemporary(Screen.width,Screen.height,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.sRGB);
   var last=RenderTexture.active;
   eye.targetTexture=reviewFrame;eye.Render();eye.targetTexture=null;RenderTexture.active=last;
   yield return null;yield return new WaitForEndOfFrame();
   last=RenderTexture.active;RenderTexture.active=reviewFrame;
   var img=new Texture2D(reviewFrame.width,reviewFrame.height,TextureFormat.RGB24,false);
   img.ReadPixels(new Rect(0,0,img.width,img.height),0,0);img.Apply();
   RenderTexture.active=last;RenderTexture.ReleaseTemporary(reviewFrame);
   File.WriteAllBytes(Path.Combine(save,"Interact"+file+".jpg"),img.EncodeToJPG(96));Destroy(img);
  }
  bool SelectVerb(Verb v){
   for(int i=0;i<targets.Count;i++){if(targets[selected].verb==v)return true;ActionKey("X");}
   return false;
  }
  int occupied=0;foreach(var seat in data.seats)if(students.SeatTaken(seat.Point))occupied++;
  Check(data.seats.Length>=4000&&occupied==780,"seats "+data.seats.Length+" taken "+occupied);
  int tested=0;
  foreach(var d in data.schoolDoors){
   Vector3 dir=new Vector3(Sin(d.a),0,Cos(d.a));
   var center=new Vector3(d.x,d.y,d.z);var p=center+dir*1.23f;
   Warp(p,Atan2(-dir.x,dir.z),.1f,true);
   if(!SelectVerb(Verb.Door))continue;
   Interact();
   for(int k=0;k<18;k++)SchoolDoor.TickAll(data.schoolDoors,.05f,pos,data.blocks);
   bool closed=d.phase==0&&!motion.ClearSight(p+Vector3.up*1.45f,center-dir*.65f+Vector3.up*1.45f);
   if(d.name=="东 503 · 前门"){
    yield return Capture("Door");pitch=-.80f;yield return Capture("Plate");pitch=.1f;
   }
   if(!SelectVerb(Verb.Door))continue;
   Interact();for(int k=0;k<18;k++)SchoolDoor.TickAll(data.schoolDoors,.05f,pos,data.blocks);
   if(closed&&d.phase==1)tested++;
  }
  Check(tested==100,"classroom doors "+tested);
  Visit(2);FindTargets();
  bool setup=!InConversationUI&&place.Contains("高三7班")&&prompt=="开启一体机";
  yield return Capture("Standby");
  Interact();setup&=Computing&&page503==0;
  if(Computing){
   yield return Capture("Desktop");
   for(int i=1;i<=3;i++){
    ActionKey(i.ToString());setup&=page503==i&&Screen503.width>=700&&Screen503==pages[i];
    yield return Capture("App"+i);Switch503(0);setup&=page503==0;
   }
   Switch503(-1);setup&=!Computing&&Screen503==standby;
  }
  Check(setup,"503 screen desktop, 3 offline pages, standby");
  Interact();Visit(140);Check(!Computing&&place.Contains("高三7班"),"room migration and screen reset");
  Visit(140);students.Tick(.016f,eye,show,false);FindTargets();
  Debug.Log("Interaction at 141 "+string.Join(" / ",targets.ConvertAll(t=>t.Label(this))));
  yield return Capture("Class");
  if(TouchMode){
   var safe=Screen.safeArea;if(safe.width<1||safe.height<1)safe=new Rect(0,0,Screen.width,Screen.height);
   float f=Min(safe.width/930f,safe.height/540f);
   var point=new Vector2(safe.center.x-52*f,safe.yMin+71*f);
   Fingers.SetScreen(safe);Fingers.BeginFrame();
   Fingers.Feed(5,point,TouchPhase.Began,hud);
   Fingers.Feed(5,point,TouchPhase.Ended,hud);Fingers.FinishFrame();
   Debug.Log("Phone interaction button "+(Fingers.Command??"hidden window skipped IMGUI"));
   Fingers.Clear();
  }
  bool multi=targets.Count>1;
  if(multi){
   ActionKey("+");multi=Choosing;yield return Capture("Options");Choose(-1);
  }
  Check(multi&&!Choosing,"choose target");
  bool talk=SelectVerb(Verb.Greet);
  if(talk){
   Interact();talk=Talking;
   for(int i=0;i<15;i++){LookAtPartner(.045f);walk.Tick(.045f,0,Time.time);CameraPose(.045f);students.Tick(.045f,eye,show,false);}
   yield return Capture("Hello");
   string hello=Line;ActionKey("1");var answer=Line;ActionKey("2");
   talk&=hello!=answer&&answer!=Line;
   yield return Capture("Reply");
   ActionKey("3");talk&=!Talking;
   if(SelectVerb(Verb.Greet)){Interact();talk&=Talking&&Line!=hello;EndTalk(false);}
  }
  Check(talk,"greeting, two replies, exit, recognition");
  Visit(140);students.Tick(.01f,eye,show,false);FindTargets();
  var origin=pos;
  bool chair=SelectVerb(Verb.Seat);
  if(chair){
   ActionKey("E");chair=Sitting&&pos.y>origin.y+.30f;
   yield return Capture("Seat");
   ActionKey("V");yield return Capture("SitThird");
   ActionKey("E");chair&=!Sitting&&Vector3.Distance(pos,origin)<.001f;
  }
  Check(chair,"sit, switch camera, stand");
  Visit(140);students.Tick(.01f,eye,show,false);FindTargets();
  if(SelectVerb(Verb.Seat)){
    var seat=targets[selected];pitch=.48f;
    yaw=Atan2(seat.mark.x-pos.x,pos.z-seat.mark.z);CameraPose(.1f);
    Vector2 pixel=eye.WorldToScreenPoint(World(seat.mark-Vector3.up*.06f));
    TapWorld(pixel);TapWorld(pixel);
    Check(Sitting,"double tap");Stand();
  }
  Visit(142);students.Tick(.02f,eye,show,false);FindTargets();
  bool dine=SelectVerb(Verb.Seat);
  if(dine){Interact();dine=Sitting;yield return Capture("Lunch");Travel(0);}
  Check(dine&&!Sitting,"dining and travel");
  int faucets=0;
  for(int id=0;id<90;id++){
   var tray=WaterTray(id);float s=Sign(tray.x);
   Warp(tray-new Vector3(1.04f*s,.901f,0),s*PI/2,.12f,true);
   if(!SelectVerb(Verb.Water)||targets[selected].id!=id)continue;
   Interact();TickWater(1.63f);
   if(!Filling||waterLevel.localScale.y<.035f||!waterJet.gameObject.activeSelf)continue;
   if(id==76)yield return Capture("Water");
   if(id%2==0)Interact();else TickWater(2.1f);
   if(!Filling&&!waterCup.gameObject.activeSelf)faucets++;
  }
  Check(faucets==90,"water taps "+faucets);
  bool Buy(int id){
   FindTargets();
   int idx=targets.FindIndex(t=>t.verb==Verb.Shop&&t.id==id);
   if(idx<0){Debug.Log("Missing shop option "+id+" at "+pos+" basket "+basket+" carrying "+carrying);return false;}
   selected=idx;Interact();ShopTick(.8f);return true;
  }
  Visit(182);bool shopping=Buy(1)&&basket==1;
  yield return Capture("Yogurt");
  shopping&=Buy(1)&&basket==0;
  Warp(new Vector3(92.44f,.069f,-79.12f),PI,.13f,true);
  shopping&=Buy(2)&&basket==2;
  Visit(140);shopping&=basket==0&&carrying==0;
  Visit(180);shopping&=Buy(3)&&basket==3&&displayedPrice==6;
  Visit(181);shopping&=Buy(0)&&basket==0&&carrying==3;
  yield return Capture("Pay");
  Visit(142);students.Tick(.02f,eye,show,false);FindTargets();
  shopping&=SelectVerb(Verb.Seat);Interact();
  shopping&=Sitting&&Buy(5)&&carrying==0;
  yield return Capture("Cake");
  shopping&=!Buy(5);
  Check(shopping,"snack selection, return, checkout and eat once");
  Travel(0);
  bool wave=false;
  for(int i=0;i<students.Population;i++){
   if(!students.TryGet(i,out var a)||a.seated||a.pos.y>1||Abs(a.pos.x)>27||Abs(a.pos.z)>27)continue;
   var start=a.pos+new Vector3(.3f,0,1.76f);
   Warp(start,-.17f,.01f,true);students.Tick(0,eye,show,false);FindTargets();
   int n=targets.FindIndex(t=>t.verb==Verb.Greet&&t.id==a.id);
   if(n<0)continue;
   selected=n;Interact();
   for(int k=0;k<14;k++){LookAtPartner(.05f);walk.Tick(.05f,0,Time.time);CameraPose(.05f);students.Tick(.05f,eye,show,false);}
   wave=Talking&&students.TryGet(i,out var b)&&Vector3.Distance(a.pos,b.pos)<.002f;
   yield return Capture("Wave");first=false;yield return Capture("Shoulder");EndTalk(false);
   for(int k=0;k<50;k++)students.Tick(.05f,eye,show,false);
   wave&=students.TryGet(i,out var c)&&Vector3.Distance(a.pos,c.pos)>.08f;
   break;
  }
  Check(wave,"walker pause and resume");
  Travel(14);
  bool paper=prompt=="拾取数学周练卷"&&loosePage.activeSelf;
  yield return Capture("Office");
  if(SelectVerb(Verb.Weekly))ActionKey("E");
  ActionKey("I");
  paper&=HasWeekly&&ReadingWeekly&&WeeklyScan.width==628&&handPage.activeSelf&&!loosePage.activeSelf;
  if(ReadingWeekly)ActionKey("I");
  Check(paper&&!OfficeOpen,"weekly pickup, read and carry");
  Warp(new Vector3(41.25f,16.2f,38.04f),0,.56f,true);
  if(SelectVerb(Verb.Radio))ActionKey("E");
  Draft="   ";SendBroadcast();
  bool radio=EditingRadio&&!BroadcastPending;
  const string announcement="请同学们到教室看数学周练卷";
  Draft=announcement;SendBroadcast();
  radio&=BroadcastPending&&!EditingRadio;
  Room(-1,4,3);
  radio&=BroadcastPending&&Broadcast=="";
  for(int k=0;k<35;k++){students.Tick(.05f,eye,show,false);TickOffice(.05f);}
  bool gather=students.GatherCount>0&&WeeklyRemark(out _);
  yield return Capture("Gather");
  students.Tick(6.55f,eye,show,false);TickOffice(6.55f);
  Room(1,2,5);
  Check(gather&&students.GatherCount==0&&!HasWeekly&&loosePage.activeSelf&&!handPage.activeSelf,"weekly classroom reaction once and return to seats");
  radio&=Broadcast==announcement&&!BroadcastPending;
  DismissBroadcast();Room(-1,2,6);
  Check(radio&&Broadcast=="","radio delivery on grades 4-6 only, once");
  Travel(0);message="";
 }
}
