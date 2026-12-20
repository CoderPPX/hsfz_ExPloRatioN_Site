using System;
using System.IO;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

// Navigation coordinates match CampusData. Positive z is south. The bone
// rows stay in the authoring frame and the shader performs the Z reflection.
internal sealed partial class CampusStudents : IDisposable {
 const int Rows = 66;
 public struct Person {
  public int id,look;
  public Vector3 pos,head;
  public string act;
  public bool seated;
 }
 [Serializable] sealed class Day { public Node[] nodes; public Actor[] actors; }
 [Serializable] sealed class Node { public float x,y,z; public int[] links; public float[] offset; }
 [Serializable] sealed class Actor {
  public float x,y,z,a,scale,speed,phase,rate;
  public string act; public int look,from,to,home;
  [NonSerialized] public Clip clip;
  [NonSerialized] public Actor follow;
  [NonSerialized] public float pace,speedFactor,width,distance2,restPhase,blinkPhase;
  [NonSerialized] public float face,side,wait,rad,range2,priority;
  [NonSerialized] public bool run,stage,ball,hall,sleep,near;
  [NonSerialized] public int id;
  [NonSerialized] public bool seated;
  [NonSerialized] public GatherMove gather;
  [NonSerialized] public float attention,gaze,greeting;
 }
 sealed class Clip { public float duration; public int count; public Vector4[] keys; }
 sealed class Slot {
  public GameObject obj;
  public Transform pose;
  public MeshFilter filter;
  public MeshRenderer draw;
 }
 readonly int limit;
 readonly Day day;
 readonly GameObject root;
 readonly Material material;
 readonly Material contact;
 readonly Mesh shade;
 readonly Vector3[] pts;
 readonly int[] quads;
 int countShadow;
 readonly Mesh[] models;
 readonly Clip idle,walkClip,hello;
 readonly Slot[] pool;
 readonly Actor[] heads,walkers;
 readonly Actor[] occupied;
 Actor partner;
 Vector3 listener;
 float recheck;
 readonly List<Transform> rooms = new List<Transform>();
 readonly List<Actor> seen = new List<Actor>(512);
 readonly Plane[] planes = new Plane[6];
 readonly System.Random random = new System.Random(1559);
 readonly MaterialPropertyBlock block = new MaterialPropertyBlock();
 readonly Vector4[] palette = new Vector4[Rows];
 readonly int gesture = Shader.PropertyToID("_Gesture");
 readonly int bones = Shader.PropertyToID("_Bones");
 readonly int brightness = Shader.PropertyToID("_CampusBrightness");
 readonly Comparison<Actor> nearer = (a,b)=>a.priority.CompareTo(b.priority);
 readonly bool mobile;
 int active;
 public int Active=>active;
 public int RoomGroups=>rooms.Count;
 public int Population=>day.actors.Length;
 public CampusStudents(Transform campus,bool phone,CampusData.Room[] classrooms){
  this.classrooms=classrooms;
  mobile=phone;limit=phone?106:154;pool=new Slot[limit];
  var text=Resources.Load<TextAsset>("SchoolDay");
  day=JsonUtility.FromJson<Day>(text.text);
  Resources.UnloadAsset(text);
  var file=Resources.Load<TextAsset>("Students");
  var clips=new Dictionary<string,Clip>();
  using(var reader=new BinaryReader(new MemoryStream(file.bytes))){
   models=new Mesh[reader.ReadInt32()];
   for(int i=0;i<models.Length;i++)models[i]=ReadModel(reader,i);
   int n=reader.ReadInt32();
   for(int i=0;i<n;i++){
    string key=reader.ReadString();
    var c=new Clip{duration=reader.ReadSingle(),count=reader.ReadInt32()};
    c.keys=new Vector4[c.count*Rows];
    for(int j=0;j<c.keys.Length;j++)c.keys[j]=new Vector4(reader.ReadSingle(),reader.ReadSingle(),reader.ReadSingle(),reader.ReadSingle());
    clips.Add(key,c);
   }
   if(reader.BaseStream.Position!=reader.BaseStream.Length)throw new InvalidDataException("Student asset length");
  }
  Resources.UnloadAsset(file);
  idle=clips["idle"];walkClip=clips["walk"];hello=clips["hello"];
  heads=new Actor[day.nodes.Length];walkers=Array.FindAll(day.actors,a=>a.act=="walk");
  for(int i=0;i<day.actors.Length;i++){
   var a=day.actors[i];
   a.id=i;
   a.seated=a.act=="read"||a.act=="write"||a.act=="chat"||a.act=="watch"||a.act=="dine"||a.act=="eat";
   a.pace=a.speedFactor=1;a.restPhase=a.blinkPhase=a.phase;
   if(a.act=="walk")a.width=day.nodes[a.from].offset[Array.IndexOf(day.nodes[a.from].links,a.to)];
   a.clip=clips[a.act];a.face=a.a;
   a.run=a.act=="run";a.sleep=a.act=="sleep";
   a.stage=a.act=="lead"||a.act=="sing";
   a.hall=a.stage||a.act=="watch";
   a.ball=a.act=="shoot"||a.act=="guard"||a.act=="pass";
   a.rad=a.act=="shoot"?5.3f:a.sleep?1.5f:1.22f;
   float range=a.run?95:a.to>=0?72:a.hall||a.ball?57:a.sleep?20:25;
   a.range2=range*range;
  }
  occupied=Array.FindAll(day.actors,a=>a.seated);
  foreach(Transform r in campus)if(r.name.StartsWith("自华园 · ")&&r.name.EndsWith(" · 内饰"))rooms.Add(r);
  root=new GameObject("石牌 · 校园生活");
  material=new Material(Resources.Load<Shader>("StudentSkin"));
  var pad=new GameObject("脚下软影");
  pad.transform.SetParent(root.transform,false);
  shade=new Mesh{name="学生 · 接触阴影"};shade.MarkDynamic();
  pts=new Vector3[limit*4];quads=new int[limit*6];
  var coords=new Vector2[pts.Length];
  for(int i=0;i<limit;i++){
   int x=i*4,t=i*6;
   coords[x]=new Vector2(-1,-1);coords[x+1]=new Vector2(-1,1);
   coords[x+2]=new Vector2(1,1);coords[x+3]=new Vector2(1,-1);
   quads[t]=x;quads[t+1]=x+1;quads[t+2]=x+2;quads[t+3]=x;quads[t+4]=x+2;quads[t+5]=x+3;
  }
  shade.vertices=pts;shade.uv=coords;
  shade.bounds=new Bounds(Vector3.zero,new Vector3(480,90,530));
  pad.AddComponent<MeshFilter>().sharedMesh=shade;
  var draw=pad.AddComponent<MeshRenderer>();draw.shadowCastingMode=ShadowCastingMode.Off;
  contact=new Material(Resources.Load<Shader>("StudentContact"));draw.sharedMaterial=contact;
  Debug.Log($"Shipai students {Population}, {models.Length/2} models, two LODs, {clips.Count} clips, {day.nodes.Length} waypoints, {RoomGroups} dorm groups");
 }
 // Use the rendered lane offset, not the route centre. Slot numbers change
 // when the camera turns, so only the actor index may identify a partner.
 static Vector3 Position(Actor a)=>new Vector3(a.x-a.side*Cos(a.face),a.y,a.z+a.side*Sin(a.face));
 public bool TryVisible(int slot,out Person person){
  person=default;
  return (uint)slot<(uint)active&&slot<seen.Count&&seen[slot].gather==null&&TryGet(seen[slot].id,out person);
 }
 public bool TryGet(int id,out Person person){
  person=default;
  if((uint)id>=(uint)day.actors.Length)return false;
  var a=day.actors[id];
  if(!a.seated&&a.act!="walk"&&a.gather==null)return false;
  var pos=Position(a);
  float head=a.gather==null?(a.seated?.70f:1.55f):1.12f+.44f*a.gather.stand;
  person=new Person{id=id,look=a.look,act=a.act,seated=a.seated&&a.gather==null,pos=pos,
   head=pos+Vector3.up*(head*a.scale)};
  return true;
 }
 public void Talk(int id,Vector3 player,bool greet=false){
  partner=TryGet(id,out _)&&!IsGathering(id)?day.actors[id]:null;
  listener=player;
  if(greet&&partner!=null)partner.greeting=1.72f;
 }
 public bool SeatTaken(Vector3 seat){
  foreach(var a in occupied){
   var reserved=a.gather?.home??new Vector3(a.x,a.y,a.z);
   if(Abs(seat.y-reserved.y)>.25f)continue;
   float dx=seat.x-reserved.x,dz=seat.z-reserved.z;
   if(dx*dx+dz*dz<.09f)return true;
  }
  return false;
 }
 public bool WalkerNear(Vector3 point,float radius=.48f){
  foreach(var a in walkers){
   if(Abs(point.y-a.y)>1.9f||Abs(point.x-a.x)>radius+.28f||Abs(point.z-a.z)>radius+.28f)continue;
   var d=point-Position(a);
   if(d.x*d.x+d.z*d.z<radius*radius)return true;
  }
  return false;
 }
 static Vector3[] ReadVectors(BinaryReader r,int n){
  var v=new Vector3[n];
  for(int i=0;i<n;i++)v[i]=new Vector3(r.ReadSingle(),r.ReadSingle(),r.ReadSingle());
  return v;
 }
 static Mesh ReadModel(BinaryReader r,int id){
  int n=r.ReadInt32(),t=r.ReadInt32();
  var m=new Mesh{name="华附校服 "+id};
  m.vertices=ReadVectors(r,n);m.normals=ReadVectors(r,n);
  var color=new Color32[n];var uv=new Vector2[n];var index=new int[t];
  for(int i=0;i<n;i++)color[i]=new Color32(r.ReadByte(),r.ReadByte(),r.ReadByte(),255);
  for(int i=0;i<n;i++)uv[i].x=r.ReadByte();
  for(int i=0;i<n;i++)uv[i].y=r.ReadByte();
  var blend=new Vector2[n];var tangent=new Vector4[n];
  for(int i=0;i<n;i++)blend[i]=new Vector2(r.ReadByte(),r.ReadByte()/255f);
  for(int i=0;i<n;i++)tangent[i]=new Vector4((r.ReadByte()-128)/127f,(r.ReadByte()-128)/127f,(r.ReadByte()-128)/127f,1);
  m.uv2=blend;m.tangents=tangent;
  for(int i=0;i<t;i++)index[i]=r.ReadInt32();
  m.colors32=color;m.uv=uv;m.triangles=index;
  m.bounds=new Bounds(new Vector3(0,1.5f,0),new Vector3(3,6,9));
  m.UploadMeshData(true);
  return m;
 }
 Slot Allocate(){
  var item=new Slot{obj=new GameObject("学生")};
  item.pose=item.obj.transform;item.pose.SetParent(root.transform,false);
  item.filter=item.obj.AddComponent<MeshFilter>();item.draw=item.obj.AddComponent<MeshRenderer>();
  item.draw.sharedMaterial=material;
  item.draw.shadowCastingMode=ShadowCastingMode.On;item.draw.receiveShadows=false;
  item.draw.lightProbeUsage=LightProbeUsage.Off;item.draw.reflectionProbeUsage=ReflectionProbeUsage.Off;
  return item;
 }
 static float Dist(Actor a,Node n){
  float x=n.x-a.x,y=n.y-a.y,z=n.z-a.z;
  return Sqrt(x*x+y*y+z*z);
 }
 // Check the nearest person ahead in each directed lane eight times per second.
 void Traffic(float dt){
  recheck-=dt;if(recheck>0)return;
  recheck=.125f;Array.Clear(heads,0,heads.Length);
  foreach(var a in walkers){a.follow=heads[a.to];heads[a.to]=a;}
  foreach(var a in walkers){
   a.pace=1;var dst=day.nodes[a.to];
   for(var b=heads[a.to];b!=null;b=b.follow){
    if(b.from!=a.from||b==a)continue;
    float x=b.x-a.x,z=b.z-a.z,gap=x*x+z*z;
    if(gap<1.72f&&Dist(a,dst)>Dist(b,dst))a.pace=Min(a.pace,Max(0,(Sqrt(gap)-.65f)*1.64f));
   }
  }
 }
 void Step(Actor a,float dt){
  bool talking=a==partner;
  if(talking||a.attention>0||a.greeting>0){
   a.attention=MoveTowards(a.attention,talking?1:0,dt*3.6f);
   a.greeting=Max(0,a.greeting-dt);
   if(talking){
    var toPlayer=listener-Position(a);
    float turn=Atan2(toPlayer.x,toPlayer.z)-a.a;
    turn=Atan2(Sin(turn),Cos(turn));
    if(a.seated)a.gaze=Lerp(a.gaze,Clamp(turn,-1.05f,1.05f),1-Exp(-9*dt));
    else a.a+=turn*(1-Exp(-9*dt));
   }else a.gaze=Lerp(a.gaze,0,1-Exp(-9*dt));
  }
  a.speedFactor+=((a.wait>0||talking&&!a.seated?0:a.pace)-a.speedFactor)*Min(1,10*dt);
  if(a.to<0){a.phase+=dt*a.rate/a.clip.duration;a.phase-=Floor(a.phase);return;}
  a.restPhase=Repeat(a.restPhase+dt/4.2f,1);
  a.blinkPhase=Repeat(a.blinkPhase+dt/(3.04f+.185f*a.look),1);
  if(talking)return; // preserve the current leg, wait timer and lane offset
  float lastX=a.x,lastZ=a.z;
  a.wait=Max(0,a.wait-dt);
  var dst=day.nodes[a.to];
  float dx=dst.x-a.x,dy=dst.y-a.y,dz=dst.z-a.z,d=Sqrt(dx*dx+dy*dy+dz*dz);
  if(a.wait<=0){
   if(d<=a.speed*dt*a.speedFactor){
    a.x=dst.x;a.y=dst.y;a.z=dst.z;
    int prev=a.from,next=dst.links[0];
    if(a.home>=0)next=prev;
    else if(dst.links.Length>1){do next=dst.links[random.Next(dst.links.Length)];while(next==prev);}
    if(!a.run&&(next==prev||random.NextDouble()<.09))a.wait=.38f+1.94f*(float)random.NextDouble();
    a.from=a.to;a.to=next;a.pace=1;
    if(!a.run)a.width=dst.offset[Array.IndexOf(dst.links,next)];
    a.face=Atan2(day.nodes[next].x-a.x,day.nodes[next].z-a.z);
   }else{
    float f=dt*a.speed*a.speedFactor/d;
    a.x+=dx*f;a.y+=dy*f;a.z+=dz*f;
   }
  }
  float ds=Sqrt((a.x-lastX)*(a.x-lastX)+(a.z-lastZ)*(a.z-lastZ));
  a.phase=Repeat(a.phase+ds/(a.scale*(a.run?2.43f:1.3674f)*Max(.1f,Sqrt(a.speedFactor))),1);
  float r=a.face-a.a;
  if(Abs(r)>.001f)a.a+=Atan2(Sin(r),Cos(r))*Min(1,dt*(a.run?16:8));
  a.side=a.width*Min(1,1.4f*Min(Dist(a,day.nodes[a.from]),Dist(a,day.nodes[a.to])));
 }
 void Pose(Slot slot,Actor a){
  if(!slot.obj.activeSelf)slot.obj.SetActive(true);
  int mesh=a.look+(a.near?0:12);
  if(slot.filter.sharedMesh!=models[mesh])slot.filter.sharedMesh=models[mesh];
  var pos=Position(a);
  slot.pose.SetPositionAndRotation(new Vector3(pos.x,pos.y,-pos.z),Quaternion.Euler(0,-a.a*Rad2Deg,0));
  slot.pose.localScale=Vector3.one*a.scale;
  var c=a.clip;
  float t=a.phase*c.count;
  int k=(int)t,i0=k*Rows,i1=((k+1)%c.count)*Rows;
  for(int j=0;j<Rows;j++)palette[j]=Vector4.LerpUnclamped(c.keys[i0+j],c.keys[i1+j],t-k);
  if(a.speedFactor<.999f){
   int rest=(int)(a.restPhase*idle.count)*Rows;float factor=Sqrt(a.speedFactor);
   for(int j=0;j<Rows;j++)palette[j]=Vector4.LerpUnclamped(idle.keys[rest+j],palette[j],factor);
  }
  if(a.to>=0){
   float blink=1-.96f*Pow(Max(0,Cos(2*PI*a.blinkPhase)),142);
   for(int row=57;row<60;row++)palette[row].y*=blink;
  }
  if(a.gather!=null)GatherPose(a);
  if(a.to>=0||a.ball||a.stage||a.act=="idle"||a.gather?.stand>.96f){
   Vector3 c0=slot.pose.position+slot.pose.right*palette[0].w;
   float x=c0.x,y=c0.y+.016f,z=c0.z;
   int quad=countShadow++*4;
   pts[quad]=new Vector3(x-.435f,y,z-.365f);pts[quad+1]=new Vector3(x-.435f,y,z+.365f);
   pts[quad+2]=new Vector3(x+.435f,y,z+.365f);pts[quad+3]=new Vector3(x+.435f,y,z-.365f);
  }
  float tick=a.phase*(2*PI),amp=a.to>=0?(a.run?.041f:.024f)*a.speedFactor:.004f;
  float mouth=(a.stage||a.act=="chat")?.0036f*Pow(Abs(Sin(5*tick+.61f*Sin(3*tick))),2f):0;
  if(a.gather!=null)mouth=a.gather.speaker ? .0042f*Pow(Sin(21*a.phase),2) : 0;
  else if(a.attention>0||a.greeting>0)mouth=Respond(a);
  block.SetVector(gesture,new Vector4(amp*Sin(tick-.34f),amp*.71f*Sin(2*tick-1.1f),mouth,0));
  block.SetVectorArray(bones,palette);
  slot.draw.SetPropertyBlock(block);
 }
 // The baked palette contains independent, absolute 3x4 matrices. Rebuild
 // eyes from the animated head and the forearm from the raised elbow.
 Vector3 Column(int bone,int column){
  int r=bone*3;
  return new Vector3(palette[r][column],palette[r+1][column],palette[r+2][column]);
 }
 Quaternion Orientation(int bone)=>Quaternion.LookRotation(Column(bone,2),Column(bone,1));
 void Joint(int bone,Vector3 pos,Quaternion rot,float scaleY=1){
  var matrix=Matrix4x4.TRS(pos,rot,new Vector3(1,scaleY,1));
  for(int row=0;row<3;row++)palette[bone*3+row]=matrix.GetRow(row);
 }
 float Respond(Actor a){
  float time=Time.time+a.id*.1f;
  float attention=SmoothStep(0,1,a.attention);
  float nod=Sin(PI*Clamp01((1.5f-a.greeting)/.61f));
  float pitch=(a.seated?-10:1)+1.6f*Sin(4*time);
  var head=Quaternion.Slerp(Orientation(2),Quaternion.Euler(pitch,a.gaze*Rad2Deg,0),attention)
   *Quaternion.AngleAxis(14*nod*nod,Vector3.right);
  var neck=Column(2,3);
  Joint(2,neck,head);
  Joint(19,neck+head*(Vector3.up*.104f),head,Column(19,1).magnitude);
  if(!a.seated&&a.greeting>0){
   float weight=CampusWalker.Greeting(1.72f-a.greeting-.18f,out var raised,out var bent);
   var arm=Orientation(3);
   var forearm=Quaternion.Inverse(arm)*Orientation(5);
   var shoulder=Column(3,3);
   arm=Quaternion.Slerp(arm,raised,weight);
   Joint(3,shoulder,arm);
   Joint(5,shoulder+arm*(Vector3.down*.303f),arm*Quaternion.Slerp(forearm,bent,weight));
  }
  return attention*.0038f*Pow(Sin(time*12+.65f*Sin(time*5)),2)*Clamp01(.5f+Sin(time*2.43f));
 }
 internal void CastNearby(CommandBuffer cmd,Vector3 focus,float radius){
  float limit2=(radius+3)*(radius+3);
  for(int i=0;i<active;i++){
   var item=pool[i];
   if((item.pose.position-focus).sqrMagnitude<=limit2)cmd.DrawRenderer(item.draw,material,0,2);
  }
 }
 public void Tick(float dt,Camera cam,bool show,bool night){
  Vector3 p=cam.transform.position;
  foreach(var room in rooms){
   var diff=p-room.position;
   bool on=Abs(diff.y-1.5f)<(mobile?6.4f:9f)&&diff.x*diff.x+diff.z*diff.z<(mobile?841f:1600f);
   if(room.gameObject.activeSelf!=on)room.gameObject.SetActive(on);
  }
  material.SetFloat(brightness,night?.75f:1f);
  GeometryUtility.CalculateFrustumPlanes(cam,planes);
  Traffic(dt);UpdateGather(dt);seen.Clear();countShadow=0;
  foreach(var a in day.actors){
   Step(a,dt);
   if(a==partner){
    a.distance2=0;a.priority=-1;seen.Add(a);
    continue;
   }
   if(a.stage&&!show)continue;
   float dx=p.x-a.x,dy=p.y-a.y,dz=p.z+a.z;
   if(Abs(dy)>(a.to>=0?23:a.hall?12:a.ball?10:2.85f))continue;
   float h=dx*dx+dz*dz,d=h+dy*dy;
   if(d>a.range2||h<.38f&&dy>-.2f&&dy<2.1f)continue;
   bool standing=a.to>=0||a.ball||a.act=="idle"||a.gather!=null;
   var center=new Vector3(a.x,a.y+(standing ? .89f : .35f),-a.z);
   bool inside=true;
   for(int i=0;i<6;i++)if(planes[i].GetDistanceToPoint(center)<-a.rad){inside=false;break;}
   if(!inside)continue;
   a.distance2=d;a.priority=(a.gather!=null ? .1f : a.ball||a.stage ? .19f : 1)*d;
   seen.Add(a);
  }
  seen.Sort(nearer);int detail=0;
  int count=Min(limit,seen.Count);
  for(int i=0;i<count;i++){
   if(pool[i]==null)pool[i]=Allocate();
   var a=seen[i];
   a.near=a.distance2<(a.near?49:36)&&detail<(mobile?7:12);
   if(a.near)detail++;
   Pose(pool[i],a);
  }
  for(int i=count;i<active;i++)pool[i].obj.SetActive(false);
  shade.vertices=pts;
  shade.SetTriangles(quads,0,countShadow*6,0,false);
  active=count;
 }
 // Standalone camera test. Pose the production meshes under the campus sun
 // without mutating the live actors or their paths.
 public void LookTest(int frame,Camera camera){
  countShadow=0;int group=frame/3,shot=frame%3;
  int[] looks={0,7,3,8,5,11,1,6,2,10,4,9};
  int count=shot==2?4:2;
  float gap=shot==0?.465f:shot==1?.58f:.805f;
  float z=-31.84f;
  for(int i=0;i<count;i++){
   if(pool[i]==null)pool[i]=Allocate();
   float phase=.21f+(i%3)*.326f;
   int variant=looks[(group*2+i)%looks.Length];
   var a=new Actor{x=54.75f+(i-(count-1)*.5f)*gap,y=.069f,z=-z,scale=1,a=shot==1?(i==0?-.97f:1.39f):i%2==0?.194f:-.255f,
      look=variant,clip=shot==2?walkClip:idle,speedFactor=1,phase=phase,to=0,near=true,blinkPhase=.4f};
   Pose(pool[i],a);
  }
  for(int i=count;i<active;i++)pool[i].obj.SetActive(false);
  active=count;
  shade.vertices=pts;shade.SetTriangles(quads,0,countShadow*6,0,false);
  float y=shot==2?.98f:shot==0?1.56f:1.51f;
  camera.fieldOfView=shot==2?34:shot==0?18.2f:21.8f;
  camera.transform.SetPositionAndRotation(new Vector3(54.75f,y,z-(shot==2?3.44f:1.54f)),Quaternion.identity);
 }
 // Exercised only by the standalone player review, after rendering the gallery.
 public bool CheckMotion(){
  var distances=new float[day.actors.Length];
  int turns=0;
  for(int tick=0;tick<3600;tick++){
   Traffic(.05f);
   for(int i=0;i<day.actors.Length;i++){
    var a=day.actors[i];
    if(a.to<0)continue;
    float x=a.x,y=a.y,z=a.z;int prev=a.to;
    Step(a,.05f);
    float d=Sqrt((x-a.x)*(x-a.x)+(y-a.y)*(y-a.y)+(z-a.z)*(z-a.z));
    if(float.IsNaN(d)||d>.2f||a.side>.261f||a.phase>=1||a.phase<0)return false;
    if(prev!=a.to)turns++;
    distances[i]+=d;
   }
  }
  float shortest=1000;int mobileCount=0;
  for(int i=0;i<day.actors.Length;i++)if(day.actors[i].to>=0){
   shortest=Min(shortest,distances[i]);mobileCount++;
  }
  Debug.Log($"Movement test: 180s / {mobileCount} moving / shortest {shortest:0.0} m / {turns} arrivals");
  return shortest>6;
 }
 public void Dispose(){
  UnityEngine.Object.Destroy(contact);UnityEngine.Object.Destroy(shade);
  UnityEngine.Object.Destroy(root);UnityEngine.Object.Destroy(material);
  foreach(var m in models)UnityEngine.Object.Destroy(m);
 }
}
