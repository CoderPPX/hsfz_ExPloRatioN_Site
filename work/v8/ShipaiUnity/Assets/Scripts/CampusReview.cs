using System;
using UnityEngine;
using System.Collections;
using System.IO;

public sealed partial class CampusGame {
 bool checking;
 // Run the Windows player with -shipaiCheck to exercise the actual scene.
 IEnumerator Review(){
  checking=true;
  Application.runInBackground=true;
  string save=Path.Combine(Directory.GetCurrentDirectory(),"ShipaiChecks");
  Directory.CreateDirectory(save);
  Debug.Log("Review output "+save);
  yield return null;yield return null;
  bool ok=true;
  if(TouchMode){
   var f=Fingers;
   f.SetScreen(new Rect(56,22,1920,1080));
   f.BeginFrame();
   f.Feed(2,new Vector2(300,246),TouchPhase.Began,hud);
   f.Feed(8,new Vector2(1440,320),TouchPhase.Began,hud);
   f.Feed(2,new Vector2(300,408),TouchPhase.Moved,hud);
   f.Feed(8,new Vector2(1540,370),TouchPhase.Moved,hud);
   f.FinishFrame();
   bool multi=f.Movement.y>.99f && f.Running && f.Look.x>.1f && f.Look.y<0;
   f.BeginFrame();
   f.Feed(11,new Vector2(1010,370),TouchPhase.Began,hud);
   f.Feed(11,new Vector2(900,370),TouchPhase.Moved,hud);
   f.FinishFrame();
   bool pinch=f.Wheel>0 && f.Look.sqrMagnitude==0;
   f.Feed(2,new Vector2(300,400),TouchPhase.Canceled,hud);
   bool release=f.Movement.sqrMagnitude==0 && !f.Running;
   f.Clear();
   bool chinese=font && font.HasCharacter('聚') && font.HasCharacter('袍');
   ok&=multi&&pinch&&release&&chinese;
   Debug.Log($"Touch review multi={multi}, pinch={pinch}, cancel={release}, Chinese={chinese}");
  }
  // Check every destination against the actual built navigation and correction pass.
  for(int i=0;i<data.sites.Length;++i){
    Travel(i);
    var sample=pos;
    string area=CampusLocation.Get(data,sample,out int actual);
    motion.Step(ref sample,0,0);
    if(actual!=i || Vector3.Distance(sample,pos)>.055f){
       Debug.LogError($"Site {i+1} / {area} matched {actual+1} {pos} -> {sample}");ok=false;
    }
  }
  void Route(string title, params Vector3[] points){
    var sample=points[0];
    for(int i=1;i<points.Length;i++){
      var next=points[i];
      motion.Step(ref sample,next.x-sample.x,next.z-sample.z);
      if(Vector3.Distance(next,sample)>.065f){
        Debug.LogError($"Route {title}: {next} / {sample}");ok=false;break;
      }
    }
  }
  for(int floor=1;floor<=5;floor++){
    float y=4.05f*floor;
    Route("east office "+floor,new Vector3(37.84f,y,38.84f),new Vector3(38.33f,y,38.84f),new Vector3(38.33f,y,37.96f),new Vector3(41.25f,y,37.96f));
    foreach(int side in new[]{-1,1}){
      var edge=new Vector3(side*34.42f,y+.14f,-21.5f);
      for(int k=0;k<205;k++)motion.Step(ref edge,side*.079f,0);
      if(side*edge.x<=41.5f||side*edge.x>43||Mathf.Abs(edge.y-y-.14f)>.01f||motion.Height(side*46.5f,-21.6f,y+.14f)>1){
        Debug.LogError($"North edge {floor} / {side}: {edge}");ok=false;
      }
    }
  }
  Vector3 gym(float u,float v,float y=.069f)=>new Vector3(-84+.94275467f*u-.3334871f*v,y,-42+.3334871f*u+.94275467f*v);
  Route("gym stairs",gym(16.54f,5.61f),gym(16.54f,-21.5f,12.15f),gym(16.54f,5.61f));
  Route("gym field",gym(8.08f,-8),gym(8.08f,-64),gym(8.08f,-8));
  Vector3 lawn(float x,float z)=>new Vector3(x,.069f,z);
  Route("HFI",lawn(45,31.55f),lawn(56,31.76f),lawn(72,29.66f),lawn(84,30),lawn(94.45f,30),new Vector3(103.4f,.429f,30),new Vector3(103.4f,.429f,35.62f),new Vector3(119,.429f,35.62f),new Vector3(103.4f,.429f,35.62f),new Vector3(103.4f,.429f,30),lawn(91.5f,30),lawn(92.35f,25.18f));
  Vector3 dine(float x,float z)=>new Vector3(130-z,.069f,-70+x);
  Route("wall",dine(0f,29f),dine(0f,11.7f),dine(0f,-3.42f),dine(0f,3f));
  Route("indoor",dine(0f,10.3f),dine(0f,3f),dine(7.2f,3f),dine(19.88f,3f),dine(0f,3f));
  Route("left",dine(0f,12.2f),dine(0f,9.53f),dine(-28.58f,9.53f),dine(-28.58f,35.85f),dine(-19.67f,35.85f),dine(-19.67f,43.8f),dine(-11.5f,43.8f),dine(-3.43f,43.8f),dine(-3.43f,27.5f),dine(0f,27.5f));
  Route("shop",dine(-11.5f,46f),dine(-11.5f,39.35f),dine(-13.99f,39.35f),dine(-13.99f,33.4f),dine(-9.01f,33.4f),dine(-9.01f,39.35f),dine(-11.5f,39.35f),dine(-11.5f,33.4f),dine(-11.5f,46f),dine(-11.5f,51.45f),dine(-20.5f,51.45f));
  Route("double court",dine(-11.5f,46f),dine(-11.5f,51.45f),dine(-25.55f,51.45f),dine(-25.55f,65.4f),dine(-14.5f,65.4f),dine(-14.5f,51f),dine(-3.8f,51f),dine(-3.8f,65.4f));
  foreach(float z in new[]{15.08f,18.98f,26.86f,30.67f}){
   Route("side door",dine(-28.58f,z),dine(-9.8f,z),dine(-28.58f,z));
  }
  Route("dorm court",dine(0,11.7f),dine(24.55f,11.7f),dine(24.55f,-11.37f),dine(27.75f,-11.37f),dine(27.75f,11.7f),dine(0,11.7f));
  Route("plaza",lawn(-51,-36.8f),lawn(51,-36.8f));
  Route("track east",lawn(33.5f,-66),lawn(24,-67.5f),lawn(12.8f,-72),lawn(4.2f,-82),lawn(-2,-91),lawn(-16.9f,-92));
  Route("track west",lawn(-33.5f,-66),lawn(-33.5f,-82),lawn(-26,-92),lawn(-16.9f,-92));
  foreach(int s in new[]{-1,1}){
    Vector3 hall(float u,float v,float y=.429f)=>new Vector3((39-v)*s,y,-51+u*s);
    Vector3 link(float x,float z,float y=4.05f)=>new Vector3(x*s,y,z);
    var passage=new[]{lawn(33.5f*s,-36.8f),hall(8*s,5.5f),hall(-8*s,5.5f),lawn(33.5f*s,-66)};
    Route("south to north",passage);Array.Reverse(passage);Route("north to south",passage);
    var arcade=new[]{link(34.5f,-33,4.19f),link(34.5f,-39.95f),link(26.45f,-39.95f),link(26.45f,-43.6f)};
    Route("arcade",arcade);Array.Reverse(arcade);Route("arcade return",arcade);
    foreach(int d in new[]{-1,1}){
      var gallery=new[]{hall(d*3.72f,5.5f),hall(d*3.72f,-7.85f,2.409f),hall(d*3.72f,-9.35f,2.409f),hall(d*9,-9.35f,5.109f),hall(d*9,-3.8f,5.109f),hall(d*3.72f,-3.8f,5.109f),hall(d*3.72f,-7.85f,5.649f)};
      Route("gallery up",gallery);Array.Reverse(gallery);Route("gallery down",gallery);
    }
  }
  foreach(float cx in new[]{-8f,8f}){
    Vector3 lab(float x,float z)=>new Vector3(cx+x,16.2f,44+z);
    Route("physics",lab(-5.6f,-4.7f),lab(-5.6f,0),lab(5.6f,0),lab(5.6f,-4.7f));
    foreach(float rowGap in new[]{-4.55f,-1.22f,1.98f,5.2f})
      Route("bench ends",lab(rowGap,0),lab(rowGap,-3.61f),lab(rowGap,3.61f),lab(rowGap,0));
  }
  foreach(var (cx,level) in new[]{(-24f,16.2f),(24f,4.05f),(24f,16.2f)}){
    Vector3 work(float x,float z)=>new Vector3(cx+x,level,44+z);
    Route("workstations",work(-5.6f,-4.7f),work(-5.6f,-2.42f),work(-2.275f,-2.42f),work(-2.275f,2.58f),work(2.275f,2.58f),work(2.275f,-2.42f),work(5.6f,-2.42f),work(5.6f,-4.7f));
    Route("south windows",work(-6.45f,3.19f),work(6.45f,3.19f));
    foreach(float side in new[]{-6.64f,6.64f})Route("desk ends",work(side,-2.15f),work(side,2.28f));
  }
  // Walk over both thresholds, through the turnstiles and back at phone speed.
  Vector3 west(float x,float z,float y=2.229f)=>new Vector3(x,y,z);
  Route("west library",lawn(-56,33.3f),west(-84.2f,33.3f),west(-84.2f,15,2.469f),west(-105,15,2.469f),west(-84.2f,15,2.469f),west(-84.2f,33.3f),lawn(-56,33.3f));
  Route("garden and cafe",west(-79,33.3f),west(-79,50),west(-94,50),west(-103.31f,50),west(-103.31f,44.12f),west(-107.24f,44.12f));
  Route("Dezheng",west(-79,33.3f),west(-79,54),west(-82,60),west(-81,65),west(-82.5f,68.5f),lawn(-75.42f,75.58f));
  Route("Dezheng corridor",west(-82,60),west(-84.8f,62.15f),west(-87,63.52f),west(-93,64),west(-112.7f,64));
  for(int i=0;i<5;i++){
    float y=2.229f+i*3.8f;
    var steps=new[]{west(-112.7f,64,y),west(-112.7f,58.03f,y+1.9f),west(-114.8f,58.03f,y+1.9f),west(-114.8f,64,y+3.8f)};
    Route("Dezheng up",steps);
    Array.Reverse(steps);Route("Dezheng down",steps);
    if(i>=2)Route("meeting room",west(-114.8f,64,y+3.8f),west(-105.5f,64,y+3.8f),west(-105.5f,67.566f,y+3.8f),west(-104.128f,67.566f,y+3.8f),west(-104.128f,71.35f,y+3.8f));
  }
  Debug.Log("Destination and route tests "+(ok?"PASS":"FAIL"));
  Travel(0);


  foreach(var b in data.balconies){
   var v=new Vector3(Mathf.Sin(b.a),0,Mathf.Cos(b.a));
   var p=new Vector3(b.x,b.y,b.z)+v*.82f;
   motion.Step(ref p,-v.x*1.12f,-v.z*1.12f);
   if(!b.Outside(p)){Debug.LogError("Blocked balcony "+b.name);ok=false;}
  }
  foreach(var i in new[]{-1,0,104,105,107,103,110,10,17,20,21,36,48,52,63,112,113,114,115,116,117,118,119,120,121,122,123,124,35,54,55,56,57,125,126,127,128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143,144,145,146,147,148,149,150,151,8,44,45,46,47,49,50,152,153,154,155,156,157,158,159,63,160,161,162,163,164,165,166,167,168,169,170,171,172,173,174,175,176,177,178,179,180,181,182,183,184,185,186,187,193,194,195,196,197,198,200,201,202,203,204,205,206,207,208,209,210,211,212,213,214,215,216,217}){
   message="";
   if(i>=0&&i<data.views.Length)Visit(i);
   if(i==193)hud.Panel("map");
   if(i==194){hud.Panel("");hud.Panel("floor");}
   if(i==195){hud.Panel("");hud.Panel("views");}
   if(i==196){hud.Panel("");ActionKey("G");}
   if(i==197){ActionKey("G");Visit(12);}
   if(i==198){Visit(12);Weather(3);}
   if(i>=200)Visit(151);
   for(int j=0;j<30;j++){LiftTick(.04f);foreach(var d in data.balconies)d.Tick(.04f,pos,data.blocks);}
   CameraPose(.2f);Area();sky.Tick(.1f);students.Tick(.035f,eye,show,climate==3);
   if(i>=200)students.LookTest(i-200,eye);
   photo.Refresh(students,climate);
   if(i>=139&&i<152)Debug.Log($"Campus life P{i+1} visible {students.Active}");
   ok&=students.Population>1600&&students.RoomGroups==56;
   yield return null;yield return new WaitForEndOfFrame();
   if(TouchMode && (i<0 || i==125 || i==56 || i==103 || i==104 || i==193 || i==194 || i==195)){
    var withUI=ScreenCapture.CaptureScreenshotAsTexture();
    if(withUI){File.WriteAllBytes(Path.Combine(save,"UI"+(i+1)+".jpg"),withUI.EncodeToJPG(95));Destroy(withUI);}
   }
   var shot=new Texture2D(Screen.width,Screen.height,TextureFormat.RGB24,false);
   {
    // Render the scene directly; hidden windows may have no swap chain.
    var rt=RenderTexture.GetTemporary(shot.width,shot.height,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.sRGB,2);
    var prev=RenderTexture.active;eye.targetTexture=rt;eye.Render();RenderTexture.active=rt;
    shot.ReadPixels(new Rect(0,0,rt.width,rt.height),0,0);shot.Apply();
    eye.targetTexture=null;RenderTexture.active=prev;RenderTexture.ReleaseTemporary(rt);
   }
   File.WriteAllBytes(Path.Combine(save,"P"+(i+1)+".jpg"),shot.EncodeToJPG(95));Destroy(shot);
  }
  Visit(104);var door=data.Nearby(pos);
  Interact();for(int i=0;i<20;i++)door.Tick(.05f,pos,data.blocks);
  ok&=door.phase==0;Interact();for(int i=0;i<20;i++)door.Tick(.05f,pos,data.blocks);
  ok&=door.phase==1;
  Visit(103);for(int i=0;i<20;i++)LiftTick(.05f);Next(3);
  for(int i=0;i<100;i++)LiftTick(.05f);
  ok&=car!=null&&ride==null&&Mathf.Abs(pos.y-8.1f)<.01f;
  motion.Step(ref pos,4,0);
  ok&=pos.x>31.8f;
  for(int i=0;i<data.views.Length;i++){Visit(i);if(float.IsNaN(eye.transform.position.x)||eye.fieldOfView<1)ok=false;}
  yield return CheckInteractions(save);ok&=interactionPass;
  ok&=students.CheckMotion();
  Debug.Log("SHIPAI REVIEW "+(ok?"PASS":"FAIL")+" / 50 balconies, lift, "+data.views.Length+" cameras");
  Application.Quit(ok?0:1);
 }
}


