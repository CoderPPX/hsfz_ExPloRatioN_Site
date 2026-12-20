using System;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;
using Lift = CampusData.Lift;
using Door = CampusData.Door;

[DisallowMultipleComponent]
public sealed partial class CampusGame : MonoBehaviour {
 [Header("石牌校园")]
 public Transform campus;
 public Camera eye;
 public Light sun;
 public Material skyMaterial;
 public TextAsset navigation;
 public Texture stagePicture;
 [Range(0,188),Tooltip("0 从聚清园出发，其余为实景机位编号")] public int startView;
 [NonSerialized] public Vector3 pos;
 [NonSerialized] public float yaw;
 [NonSerialized] public bool first;
 [NonSerialized] public string place, prompt, skyName, message;
 [NonSerialized] public string[] viewNames,placeNames;
 [NonSerialized] public bool[] visited;
 [NonSerialized] public Vector3[] locations;
 [NonSerialized] public Font font;
 [NonSerialized] public CampusHud hud;
 CampusData data; CampusMotion motion; CampusSky sky; CampusWalker walk; CampusStudents students; CampusPhoto photo;
 Transform avatar;
 GameObject flags,ribbon,divider,club,beams;
 readonly List<Material> screens=new List<Material>(),water=new List<Material>(),boards=new List<Material>();
 Texture stageArt; Material news; int lastPage=-1;
 Lift car,ride;float rideElapsed;int target,climate;
 float pitch,lens=1,zoom=4.45f,dist=4.45f,playerYaw,toastEnd,areaTime,stepTime,chirp;
 float radius,angle,elevation;Vector3 focus,velocity,lastPointer;
 bool air,hidden,drag,sound,show=true,shadows=true,ready;
 AudioSource speaker;AudioClip step,bird;
 readonly string[] weathers={"晴朗  09:40","落日  17:42","阵雨  16:20","雨夜  20:13"};
 static readonly string[] actions={"","前往四楼礼堂","返回入口广场"};
 const string Footprints="JuQing.Progress.v2";
 public static Vector3 World(Vector3 p)=>new Vector3(p.x,p.y,-p.z);
 GameObject Find(string key){
  var o=campus.Find(key);
  if(!o)throw new InvalidOperationException("Missing "+key);
  return o.gameObject;
 }
 void Awake(){
  Application.targetFrameRate=90;
  QualitySettings.antiAliasing=2;QualitySettings.pixelLightCount=2;
  QualitySettings.shadows=ShadowQuality.All;QualitySettings.shadowDistance=105;
  QualitySettings.shadowCascades=2;QualitySettings.shadowCascade2Split=.24f;
  QualitySettings.shadowResolution=ShadowResolution.VeryHigh;
  ConfigureControls();
  data=JsonUtility.FromJson<CampusData>(navigation.text);
  motion=new CampusMotion(data);
  hud=new CampusHud();
  if(TouchMode)font=Resources.Load<Font>("ShipaiSans");
  if(!font){
   font=Font.CreateDynamicFontFromOSFont(new[]{"Microsoft YaHei UI","Microsoft YaHei","SimHei","PingFang SC","Noto Sans CJK SC","Arial"},20);
   ownsFont=true;
  }
  viewNames=Array.ConvertAll(data.views,v=>v.name);placeNames=Array.ConvertAll(data.sites,v=>v.name);
  locations=Array.ConvertAll(data.sites,v=>new Vector3(v.u,0,v.v));
  int saved=PlayerPrefs.GetInt(Footprints, PlayerPrefs.GetInt("JuQing.Progress.v1") & ~(1<<18));
  if(!PlayerPrefs.HasKey(Footprints)) PlayerPrefs.SetInt(Footprints,saved);
  visited=new bool[data.sites.Length];
  for(int i=0;i<visited.Length;i++)visited[i]=(saved&(1<<i))!=0;
  Setup503();IndexSeats();SchoolDoor.InitAll(data.schoolDoors,campus);
  foreach(var b in data.balconies)b.Init(campus);
  foreach(var l in data.lifts)l.Init(campus);
  avatar=Find("拾叶 · Explorer").transform;walk=new CampusWalker(avatar);
  flags=Find("毕业季 · 彩旗");ribbon=Find("毕业季 · 长联");
  divider=Find("食堂 · 隔板与座号");club=Find("社团日 · 棋艺社");
  beams=Find("体育馆 · 四楼礼堂/礼堂 · 光束");
  foreach(var r in campus.GetComponentsInChildren<MeshRenderer>(true)){
   var m=r.sharedMaterial;
   if(!m)throw new Exception("Missing material on "+r.name);
   if(m.name.EndsWith("_舞台映像")||m.name=="舞台映像"){stageArt=m.mainTexture;screens.Add(r.material);}
   if(m.name.EndsWith("_舞台木纹")||m.name=="舞台木纹")boards.Add(r.material);
   if(m.name.EndsWith("校园视窗"))news=r.material;
   if(m.name.EndsWith("_water")||m.name=="water")water.Add(r.material);
  }
  sky=new CampusSky(eye,sun,skyMaterial);Weather(0);
  sun.shadows=LightShadows.None;shadows=true;
  photo=eye.gameObject.AddComponent<CampusPhoto>();
  photo.Setup(campus,sun,TouchMode,avatar);
  students=new CampusStudents(campus,TouchMode,data.rooms);
  SetupOffice();
  speaker=gameObject.AddComponent<AudioSource>();speaker.playOnAwake=false;
  step=Tone(143,49,.134f);bird=Tone(1860,2730,.197f);
  checking=Array.IndexOf(Environment.GetCommandLineArgs(),"-shipaiCheck")>=0;
  ready=true;
  if(startView>0)Visit(startView-1);else Travel(0);
  Debug.Log($"Shipai ready | {data.views.Length} cameras, {data.blocks.Length} blocks, {data.balconies.Length} balconies, {screens.Count} stage screens");
  if(checking)StartCoroutine(Review());
 }
 static AudioClip Tone(float a,float b,float seconds){
  var n=RoundToInt(22050*seconds);var samples=new float[n];float phase=0;
  for(int i=0;i<n;i++){
    float q=(float)i/n;phase+=2*PI*a*Pow(b/a,q)/22050;
    samples[i]=Sin(phase)*Min(1,i/286f)*Exp(-7*q);
  }
  var c=AudioClip.Create("校园 · "+a,n,1,22050,false);c.SetData(samples,0);return c;
 }
 void Toast(string s){message=s;toastEnd=Time.unscaledTime+2.25f;}
 void Weather(int c){climate=c;skyName=weathers[c];sky.Set(c);}
 void Show(bool on){
  show=on;beams.SetActive(on);
  foreach(var m in screens)m.mainTexture=on?stageArt:stagePicture;
  foreach(var m in boards)m.color=on?Color.white:new Color32(250,230,200,255);
 }
 void Banners(bool on){ribbon.SetActive(on);flags.SetActive(on);}
 void Chess(bool on){club.SetActive(on);data.Chess(on,ref pos);}
 void Warp(Vector3 p,float ang,float tilt,bool pov,float mag=1){
  ClearInteraction();Fingers.Clear();
  if(air)QualitySettings.shadowDistance=TouchMode?44:105;
  air=false;car=null;velocity=Vector3.zero;pos=p;first=pov;
  pitch=tilt;yaw=playerYaw=ang;lens=mag;dist=zoom;drag=false;
  if(hud.IsOpen)hud.Panel("");
  LiftTick(0);yaw=ang;pitch=tilt;first=pov;lens=mag;
  ShopTick(0);Area();CameraPose(.01f);
 }
 public void Travel(int i){
  if(ride!=null||i<0||i>=data.sites.Length)return;
  if(i==13)divider.SetActive(false);
  var s=data.sites[i];
  var p=s.Position;
  if(i==6)p.y=CampusMotion.LibraryFloor;
  else if(i==24||i==25)p.y=CampusMotion.WestPlaza;
  else p.y=(i==18||i==20||i==23)?.429f:s.fl>1?(s.fl-1)*4.05f:s.fl==1?4.19f:.069f;
  Warp(p,s.yaw,i==12?-.097f:i==14?.22f:s.fl>0?.06f:.012f,s.fl>0||i==5||i==6||i==9||i==10||i==13||i==17||i>=18);
 }
 public void Visit(int i){
  if(ride!=null||i<0||i>=data.views.Length)return;
  var v=data.views[i];
  if(v.name.Contains("食堂"))divider.SetActive(i==35);
  Chess(v.name.Contains("棋艺社"));
  Weather(v.weather);
  if(i==10||i==16||v.name.StartsWith("舞台")||v.name.StartsWith("体育馆 · ")||v.name.StartsWith("礼堂 · "))Show(i!=10&&i!=16);
  if(v.flag>=0)Banners(v.flag==1);
  Warp(v.Position,v.yaw,v.pitch,true,Max(.05f,v.lens));
  var d=data.Nearby(pos);if(d!=null&&i>=104)d.goal=1;
  Toast((i+1).ToString("D2")+"  ·  "+v.name);
 }
 public void Room(int side,int i,int floor){
  if(ride!=null||floor<2||floor>6||i<0||i>4)return;
  var r=data.rooms[(side>0?5:0)+i];
  Warp(new Vector3(r.x,(floor-1)*4.05f+.14f,r.z),r.yaw,.065f,true);
 }
 void Next(int floor){
  if(car==null||ride!=null||air||floor-1==car.level)return;
  ride=car;target=floor-1;rideElapsed=0;first=true;lens=1;velocity=Vector3.zero;
  pos.x=car.s*28.35f;pos.z=32.8f;
  Toast(car.name+"电梯 · 前往 "+floor+"F");
 }
 void LiftTick(float dt){
  foreach(var l in data.lifts){
   bool inside=l.Inside(pos);
   float a=pos.x*l.s;
   bool close=inside||(a>=30.19f&&a<36.4f&&Abs(pos.z-32.8f)<2.35f);
   int current=Clamp(RoundToInt(pos.y/4.05f),0,5);
   if(ride==null&&close&&(inside||l.open==0))l.level=current;
   if(ride==null&&inside&&car!=l){
    car=l;pos.x=l.s*28.35f;pos.z=32.8f;velocity=Vector3.zero;first=true;
    yaw=-.78f*l.s;pitch=.18f;lens=1;Toast(l.name+(TouchMode?"电梯 · 请选择楼层":"电梯 · 按 1 至 6 选层"));
   }
   if(ride==null&&car==l&&!inside&&(a>30.82f||!close))car=null;
   l.open=MoveTowards(l.open,close&&ride==null&&l.level==current?1:0,2.35f*dt);
   float h=Lift.Height(l.level);
   if(ride==l&&l.open==0){
    rideElapsed+=dt;
    float t=Clamp01(rideElapsed/(.63f+.49f*Abs(l.level-target)));
    pos.y=h=Lerp(h,Lift.Height(target),.5f-.5f*Cos(PI*t));
    if(t>=1){l.level=target;ride=null;Toast(l.name+"电梯 · 已到达 "+(target+1)+"F");}
   }
   l.Drive(h,ride==l?target:l.level,data.blocks);
  }
 }
 int Portal(){
  if(air||ride!=null)return 0;
  float x=pos.x+84,z=pos.z+42;
  float a=.942755f*x+.333487f*z;
  if(pos.y<1&&a>21&&a<26.24f&&Abs(-.333487f*x+.942755f*z)<9.56f)return 1;
  if(pos.y>10&&new Vector2(pos.x-data.sites[12].x,pos.z-data.sites[12].z).magnitude<3.55f)return 2;
  return 0;
 }
 void Interact(){
  if(air)return;
  if(car!=null){first=true;velocity=Vector3.zero;lens=1;yaw=car.s*PI/2;pitch=.015f;return;}
  if(ride!=null||InConversationUI)return;
  if(targets.Count==0)FindTargets();
  if(selected<targets.Count)UseTarget(targets[selected]);
 }
 void Area(){
  if(air){place="校园鸟瞰";prompt="";return;}
  CheckClassroom();
  place=CampusLocation.Get(data,pos,out int id);
  if(id>=0&&id<visited.Length&&!visited[id]){
   visited[id]=true;
   if(!checking)PlayerPrefs.SetInt(Footprints,PlayerPrefs.GetInt(Footprints)|(1<<id));
  }
  FindTargets();
 }

 void ToggleAir(){
  ClearInteraction();air=!air;velocity=Vector3.zero;lens=1;
  if(air){focus=new Vector3(Clamp(pos.x,-95,95),0,Clamp(pos.z,-125,60));radius=155;angle=.47f;elevation=.755f;
   Toast(TouchMode?"拖动环绕 · 双指缩放 · 左杆平移":"拖动环绕 · 滚轮缩放 · WASD 平移 · G 返回");}
  QualitySettings.shadowDistance=ShadowRange;Area();
 }
 public void ActionKey(string k){
  if(!ready)return;
  if(OfficeOpen){if(k=="I"&&ReadingWeekly)CloseOffice();return;}
  if(Computing){if(k=="1"||k=="2"||k=="3")Switch503(k[0]-48);return;}
  if(Talking){if(k=="1"||k=="2")Reply(k[0]-'1');else if(k=="3"||k=="E")EndTalk(true);return;}
  if(Choosing){if(k.Length==1&&k[0]>='1'&&k[0]<='6')Choose(k[0]-'1');else Choose(-1);return;}
  if(k.Length==1&&k[0]>='1'&&k[0]<='6'){Next(k[0]-'0');return;}
  switch(k){
   case "I":if(HasWeekly)OpenOffice(true);break;
   case "O":DismissBroadcast();break;
   case "G":if(ride==null)ToggleAir();break;
   case "V":if(air)ToggleAir();else{first=!first;lens=1;}break;
   case "X":CycleTarget();break;
   case "+":OpenChoices();break;
   case "E":Interact();break;
   case "T":Weather((climate+1)%4);break;
   case "C":Banners(!ribbon.activeSelf);Toast(ribbon.activeSelf?"展示毕业长联":"日常外观");break;
   case "N":Chess(!club.activeSelf);Toast(club.activeSelf?"修业楼 · 棋艺社开放日":"修业楼 · 日常架空层");break;
   case "J":Show(!show);Toast(show?"礼堂 · 演出":"礼堂 · 校景");break;
   case "K":divider.SetActive(!divider.activeSelf);Toast(divider.activeSelf?"食堂 · 隔板与座号":"食堂 · 开敞长桌");break;
   case "Q":shadows=!shadows;photo.SetQuality(shadows);Toast(shadows?"阴影开启":"阴影关闭");break;
   case "B":sound=!sound;if(sound)speaker.PlayOneShot(bird,.065f);Toast(sound?"环境音开启":"环境音关闭");break;
   case "H":hidden=!hidden;break;
   case "F":Screen.fullScreen=!Screen.fullScreen;break;
   case "R":Travel(0);break;
  }
 }
 static readonly KeyCode[] controls={KeyCode.I,KeyCode.V,KeyCode.G,KeyCode.X,KeyCode.T,KeyCode.C,KeyCode.N,KeyCode.J,KeyCode.K,KeyCode.Q,KeyCode.B,KeyCode.H,KeyCode.F,KeyCode.R};
 void Unlock(){Cursor.lockState=CursorLockMode.None;Cursor.visible=true;drag=false;}
 void Keys(){
  if(OfficeOpen){
   if(string.IsNullOrEmpty(Input.compositionString)&&(Input.GetKeyDown(KeyCode.Escape)||ReadingWeekly&&Input.GetKeyDown(KeyCode.I)))CloseOffice();
   return;
  }
  if(Computing){BoardKeys();return;}
  if(Input.GetKeyDown(KeyCode.Escape)){if(Talking)EndTalk(true);if(Choosing)Choose(-1);keyHeld=false;Unlock();hidden=false;hud.Panel("");return;}
  if(hud.IsOpen){keyHeld=false;return;}
  if(InConversationUI){
   for(int i=1;i<=6;i++)if(Input.GetKeyDown(KeyCode.Alpha0+i)||Input.GetKeyDown(KeyCode.Keypad0+i)){ActionKey(i.ToString());return;}
   if(Input.GetKeyDown(KeyCode.E))ActionKey("E");
   return;
  }
  if(Input.GetKeyDown(KeyCode.E)){keyHeld=true;pressTime=Time.unscaledTime;}
  if(keyHeld&&Input.GetKey(KeyCode.E)&&Time.unscaledTime-pressTime>.44f&&targets.Count>1){keyHeld=false;OpenChoices();return;}
  if(keyHeld&&Input.GetKeyUp(KeyCode.E)){keyHeld=false;Interact();return;}
  if(ride==null){
   string tab=Input.GetKeyDown(KeyCode.M)?"map":Input.GetKeyDown(KeyCode.L)?"floor":Input.GetKeyDown(KeyCode.P)?"views":Input.GetKeyDown(KeyCode.Slash)||Input.GetKeyDown(KeyCode.F1)?"help":"";
   if(tab!=""){Unlock();hidden=false;hud.Panel(tab);velocity=Vector3.zero;return;}
  }
  if(Input.GetKeyDown(KeyCode.Tab)){
   if(Cursor.lockState==CursorLockMode.Locked)Unlock();
   else {Cursor.lockState=CursorLockMode.Locked;Cursor.visible=false;}
  }
  foreach(var k in controls)if(Input.GetKeyDown(k))ActionKey(k.ToString());
  for(int i=1;i<=6;i++)if(Input.GetKeyDown(KeyCode.Alpha0+i)||Input.GetKeyDown(KeyCode.Keypad0+i))Next(i);
 }
 bool keyHeld,tapCandidate;float pressTime,tapStart;Vector2 downAt;
 void OnApplicationFocus(bool focused){if(!focused){keyHeld=tapCandidate=false;Unlock();velocity=Vector3.zero;Fingers.Clear();}}
 static int Key(KeyCode k)=>Input.GetKey(k)?1:0;
 void Move(float dt){
  float dx=(Key(KeyCode.RightArrow)-Key(KeyCode.LeftArrow))*dt*(air?1.35f:2.02f);
  float dy=(Key(KeyCode.DownArrow)-Key(KeyCode.UpArrow))*dt*(air?1:1.52f);
  var pointer=Input.mousePosition;
  if(!TouchMode&&(Input.GetMouseButtonDown(0)||Input.GetMouseButtonDown(1))){
   drag=hidden||!hud.Hit(pointer);lastPointer=pointer;
  }
  if(!TouchMode&&Input.GetMouseButtonDown(0)){
   tapCandidate=drag&&Cursor.lockState!=CursorLockMode.Locked;downAt=pointer;tapStart=Time.unscaledTime;
  }
  if(tapCandidate&&((downAt-(Vector2)pointer).sqrMagnitude>49||Time.unscaledTime-tapStart>.3f))tapCandidate=false;
  if(!Input.GetMouseButton(0)&&!Input.GetMouseButton(1))drag=false;
  if(tapCandidate&&Input.GetMouseButtonUp(0)){tapCandidate=false;TapWorld(pointer);if(Talking||Sitting)return;}
  if(Cursor.lockState==CursorLockMode.Locked){
   dx+=Input.GetAxisRaw("Mouse X")*.025f;dy-=Input.GetAxisRaw("Mouse Y")*.025f;
  }else if(drag){
   dx+=(pointer.x-lastPointer.x)*.005f;dy-=(pointer.y-lastPointer.y)*.004f;
  }
  lastPointer=pointer;
  float wheel=Input.mouseScrollDelta.y;
  float x=Key(KeyCode.D)-Key(KeyCode.A),z=Key(KeyCode.W)-Key(KeyCode.S);
  if(TouchMode){
   x+=Fingers.Movement.x;z+=Fingers.Movement.y;
   dx+=Fingers.Look.x;dy+=Fingers.Look.y;wheel+=Fingers.Wheel;
  }
  if(air){
   angle+=dx;elevation=Clamp(elevation+dy,.25f,1.54f);
   radius=Clamp(radius*Exp(-wheel*.12f),54,350);
   focus.x=Clamp(focus.x+dt*radius*.38f*(x*Cos(angle)+z*Sin(angle)),-139,160);
   focus.z=Clamp(focus.z+dt*radius*.38f*(x*Sin(angle)-z*Cos(angle)),-185,116);
   return;
  }
  yaw+=dx;pitch=Clamp(pitch+dy,-1.17f,1.24f);
  if(first)lens=Clamp(lens*Exp(wheel*.12f),1,4);else zoom=Clamp(zoom-wheel*.4f,1.7f,6.4f);
  if(Sitting){
   if(x*x+z*z<.025f)moveReady=true;
   if(moveReady&&Time.unscaledTime-satAt>.28f&&x*x+z*z>.13f){Stand();Area();}
   else{walk.Tick(dt,0,Time.time);return;}
  }
  float speed=(Fingers.Running||Key(KeyCode.LeftShift)+Key(KeyCode.RightShift)>0?7.8f:3.3f)/Max(1,Sqrt(x*x+z*z));
  var v=new Vector3(Sin(yaw)*z+Cos(yaw)*x,0,Sin(yaw)*x-Cos(yaw)*z)*speed;
  velocity=Vector3.Lerp(velocity,v,1-Exp(-21*dt));
  var old=pos;
  if(velocity.sqrMagnitude>.000049f)motion.Step(ref pos,velocity.x*dt,velocity.z*dt);
  speed=(pos-old).magnitude/dt;
  if(speed>.01f){
   lens=Max(1,lens-dt*5.4f);
   playerYaw=LerpAngle(playerYaw*Rad2Deg,Atan2(velocity.x,-velocity.z)*Rad2Deg,1-Exp(-19*dt))*Deg2Rad;
   stepTime+=speed*dt;
   if(stepTime>(speed>4?1.92f:1.21f)){stepTime=0;if(sound)speaker.PlayOneShot(step,.135f);}
  }
  walk.Tick(dt,speed,Time.time);
 }
 void CameraPose(float dt){
  avatar.position=World(pos);avatar.rotation=Quaternion.Euler(0,playerYaw*Rad2Deg,0);
  eye.fieldOfView=2*Atan(Tan(32*Deg2Rad)/(first&&!air?lens:1))*Rad2Deg;
  eye.nearClipPlane=air?1.16f:.1f;
  if(air){
   avatar.gameObject.SetActive(true);
   eye.transform.position=World(focus+new Vector3(-radius*Sin(angle)*Cos(elevation),Max(29,radius*Sin(elevation)),radius*Cos(angle)*Cos(elevation)));
   eye.transform.LookAt(World(focus));return;
  }
  var head=pos+Vector3.up*(Sitting?.755f:first?1.573f:1.57f);
  if(first&&!air&&pos.y<.15f)head.y-=.942f*Clamp01((.94f-new Vector2(pos.x-92.35f,pos.z-25.18f).magnitude)/.8f)*Clamp01((lens-1)/.85f);
  if(first&&!Sitting&&pos.y>3.96f&&pitch>.24f&&Abs(pos.x)>32&&Abs(pos.x)<35.3f){
   foreach(var r in data.rooms){
    if(r.s*pos.x<0)continue;
    float t=pos.z-3-r.start;
    if(r.q<0)t=r.end-t;
    float edge=(38-Abs(pos.x)-r.baseV)*r.q;
    float lean=Clamp01((pitch-.24f)*1.8f)*Clamp01((3.99f-edge)*1.44f)*Clamp01((r.s*r.q*Sin(yaw)-.57f)*3.4f)*Clamp01(Min(t-3.2f,8.1f-t)*1.76f);
    if(edge>=2.9f){head.x+=r.s*r.q*1.022f*lean;head.y+=.183f*lean;}
   }
  }
  if(!first){
   if(Talking&&students.TryGet(partnerId,out var person)){
    // Keep the two faces apart in screen space. Use the free shoulder in
    // a narrow aisle, and an eye-level shot when both sides meet a wall.
    var back=new Vector3(-Sin(yaw),0,Cos(yaw));
    var lateral=new Vector3(Cos(yaw),0,Sin(yaw));
    var right=(back*1.23f+lateral*.87f+Vector3.up*.26f).normalized;
    var left=(back*1.23f-lateral*.87f+Vector3.up*.26f).normalized;
    float dr=motion.Limit(head,right,1.53f,Sitting),dl=motion.Limit(head,left,1.53f,Sitting);
    dist=Max(dr,dl);
    if(dist>.9f){
     var cameraPoint=head+(dr>=dl?right:left)*dist;
     var aim=Vector3.Lerp(head,person.head,.72f)-Vector3.up*.30f;
     avatar.gameObject.SetActive(true);
     eye.transform.SetPositionAndRotation(World(cameraPoint),Quaternion.LookRotation(World(aim-cameraPoint)));
     return;
    }
    dist=0;
   }else{
    var dir=new Vector3(-Sin(yaw)*Cos(pitch),Sin(pitch)+.184f,Cos(yaw)*Cos(pitch)).normalized;
    float chase=Sitting?Clamp(zoom*.44f,1.25f,3.3f):zoom;
    dist=Min(dist+dt*8,motion.Limit(head,dir,chase,Sitting));if(dist>.69f)head+=dir*dist;
   }
  }
  avatar.gameObject.SetActive(!first&&dist>.69f);
  eye.transform.SetPositionAndRotation(World(head),Quaternion.Euler(pitch*Rad2Deg,yaw*Rad2Deg,0));
 }
 void Update(){
  if(!ready||checking)return;
  float dt=Clamp(Time.deltaTime,.0001f,.08f);
  Keys();if(Time.unscaledTime>toastEnd)message="";
  if(TouchMode)PollTouch();
  if(!hud.IsOpen){
   LiftTick(dt);
   foreach(var b in data.balconies)b.Tick(dt,pos,data.blocks);
   SchoolDoor.TickAll(data.schoolDoors,dt,pos,data.blocks,students);
   if(InConversationUI){if(Talking)LookAtPartner(dt);walk.Tick(dt,0,Time.time);}
   else if(ride==null)Move(dt);
   if(Time.time>areaTime){areaTime=Time.time+.09f;Area();}
  }
  CameraPose(dt);TickWater(dt);ShopTick(dt);sky.Tick(dt);
  students.SetGatherPlayer(pos);students.Tick(dt,eye,show,climate==3);TickOffice(dt);photo.Refresh(students,climate);
  if(sound&&Time.time>chirp){chirp=Time.time+4.1f;speaker.PlayOneShot(bird,.032f);}
  int page=FloorToInt(Time.time/5)%4;
  if(news && page!=lastPage){lastPage=page;news.mainTextureOffset=new Vector2((page%2)*.5f,(page/2)*.5f);}
  foreach(var m in water)m.mainTextureOffset=new Vector2(Time.time*.014f,.022f*Sin(Time.time*.7f));
 }
 void OnGUI(){if(ready&&!hidden)hud.Draw(this);}
 void OnDestroy(){
  ready=false;Unlock();ClearWater();DisposeWater();DisposeSnack();DisposeReader();if(cardNote)Destroy(cardNote);Drop503();DisposeOffice();students?.Dispose();if(photo)Destroy(photo);sky?.Dispose();hud?.Dispose();
  if(data?.lifts!=null)foreach(var l in data.lifts)l.Dispose();
  foreach(var list in new[]{water,boards,screens})foreach(var m in list)Destroy(m);
  if(step)Destroy(step);if(bird)Destroy(bird);if(ownsFont&&font)Destroy(font);
 }
}
