using System;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

// Coordinates use the campus plan (south is +Z), as in the exported room kit.
// The fifth-floor props are independent of the repeated floors and the shop.
public sealed partial class CampusGame {
 static readonly Vector3 WeeklyPoint=new Vector3(39.58f,16.998f,38.94f);
 static readonly Vector3 RadioPoint=new Vector3(41.34f,17.15f,37.17f);
 public Texture2D WeeklyScan {get;private set;}
 public bool HasWeekly {get;private set;}
 public bool ReadingWeekly {get;private set;}
 public bool EditingRadio {get;private set;}
 public bool OfficeOpen=>ReadingWeekly||EditingRadio;
 public bool BroadcastPending=>pendingBroadcast.Length!=0;
 public string Broadcast {get;private set;}="";
 public string Draft {get;set;}="";
 string pendingBroadcast="";
 float broadcastTime,reactionTime;
 int classSpeaker=-1,reactingFloor;
 CampusData.Room reactingClass;
 GameObject weeklyStack,loosePage,handPage;
 Mesh weeklyGeometry,looseGeometry;
 Material weeklyMaterial;
 IMECompositionMode lastIme;

 // Four offset bundles, one loose copy with a curled corner. Both meshes use
 // the same scan and material. The blank paper edges sample the page margin.
 Mesh PaperMesh(bool stack){
  var points=new List<Vector3>();var uv=new List<Vector2>();var colors=new List<Color32>();
  var tris=new List<int>();
  var white=new Color32(255,255,255,255);
  const float width=.245f,height=width*896/628;
  void Vertex(Vector3 p,Vector2 t,Color32 tint){points.Add(p);uv.Add(t);colors.Add(tint);}
  void Quad(int a,int b,int c,int d){
   tris.Add(a);tris.Add(c);tris.Add(b);tris.Add(c);tris.Add(d);tris.Add(b);
  }
  void Pad(float x,float z,float turn,int row){
   var offset=new Vector3(x,-z,-.008f*row);
   var q=Quaternion.AngleAxis(turn*Rad2Deg,Vector3.forward);
   var corners=new Vector3[4];int first=points.Count;
   for(int i=0;i<4;i++){
    var t=new Vector2(i%2,i/2);
    var p=offset+q*new Vector3((t.x-.5f)*width,(t.y-.5f)*height,0);
    corners[i]=p;Vertex(p,t,white);
   }
   Quad(first,first+1,first+2,first+3);
   var edge=new Color32(224,221,208,255);
   int[] ids={0,1,3,2,0};
   for(int j=0;j<4;j++){
    int n=points.Count;
    for(int k=0;k<4;k++)
     Vertex(corners[ids[j+k%2]]+Vector3.forward*(k/2*.008f),new Vector2(.05f,.97f),edge);
    Quad(n,n+1,n+2,n+3);
   }
  }
  if(stack){
   Pad(.077f,-.031f,-.14f,1);Pad(.049f,-.018f,-.04f,2);
   Pad(-.014f,.014f,.038f,3);Pad(-.047f,.021f,.17f,4);
  }else{
   for(int j=0;j<=12;j++)for(int i=0;i<=8;i++){
    var t=new Vector2(i/8f,j/12f);
    float curl=Max(0,t.x-t.y-.62f);
    int n=points.Count;
    Vertex(new Vector3((t.x-.5f)*width,(t.y-.5f)*height,-.126f*curl*curl),t,white);
    if(i>0&&j>0)Quad(n-10,n-9,n-1,n);
   }
  }
  var mesh=new Mesh{name=stack?"周练卷 · 叠放":"周练卷 · 单页"};
  mesh.SetVertices(points);mesh.SetUVs(0,uv);mesh.SetColors(colors);mesh.SetTriangles(tris,0);
  mesh.RecalculateNormals();return mesh;
 }
 void SetupOffice(){
  var bytes=Resources.Load<TextAsset>("MathWeekly");
  WeeklyScan=new Texture2D(2,2,TextureFormat.RGB24,true);
  if(!bytes||!ImageConversion.LoadImage(WeeklyScan,bytes.bytes,true))
    throw new InvalidOperationException("Missing weekly paper scan");
  Resources.UnloadAsset(bytes);
  WeeklyScan.wrapMode=TextureWrapMode.Clamp;WeeklyScan.anisoLevel=4;
  weeklyMaterial=new Material(Shader.Find("Shipai/Campus")){mainTexture=WeeklyScan};
  weeklyMaterial.SetFloat("_Cull",0);weeklyMaterial.SetFloat("_Gloss",.075f);
  weeklyGeometry=PaperMesh(true);looseGeometry=PaperMesh(false);
  GameObject Prop(string title,Mesh mesh,Transform parent,Vector3 point,Quaternion rot){
   var go=new GameObject(title);
   go.transform.SetParent(parent,false);go.transform.localPosition=point;go.transform.localRotation=rot;
   go.AddComponent<MeshFilter>().sharedMesh=mesh;
   go.AddComponent<MeshRenderer>().sharedMaterial=weeklyMaterial;
   return go;
  }
  weeklyStack=Prop("东南小办公室 · 五楼数学周练",weeklyGeometry,campus,World(WeeklyPoint),Quaternion.LookRotation(Vector3.down,Vector3.right));
  loosePage=Prop("桌上周练卷",looseGeometry,weeklyStack.transform,new Vector3(-.118f,-.039f,-.034f),Quaternion.Euler(0,0,-4.24f));
  var wrist=Array.Find(avatar.GetComponentsInChildren<Transform>(true),j=>j.name=="Forearm.R");
  if(!wrist)throw new InvalidOperationException("Missing right wrist");
  handPage=Prop("随身数学周练卷",looseGeometry,wrist,new Vector3(-.022f,-.444f,.03f),Quaternion.Euler(-6.9f,55f,-6.6f));
  handPage.SetActive(false);
 }
 void DisposeOffice(){
  if(EditingRadio&&!Application.isMobilePlatform)Input.imeCompositionMode=lastIme;
  if(weeklyStack)Destroy(weeklyStack);
  if(handPage)Destroy(handPage);
  if(weeklyGeometry)Destroy(weeklyGeometry);
  if(looseGeometry)Destroy(looseGeometry);
  if(weeklyMaterial)Destroy(weeklyMaterial);
  if(WeeklyScan)Destroy(WeeklyScan);
 }
 void OfficeTargets(){
  if(Abs(pos.y-16.2f)>.21f||pos.x<36.92f||pos.z<36.91f)return;
  if(!HasWeekly)AddTarget(Verb.Weekly,0,WeeklyPoint+Vector3.up*.056f,-4.5f,1.87f);
  AddTarget(Verb.Radio,0,RadioPoint,-4.5f,1.62f);
 }
 void TakeWeekly(){
  HasWeekly=true;handPage.SetActive(true);loosePage.SetActive(false);
  Toast(TouchMode?"拿到一份数学周练卷":"拿到一份数学周练卷 · 按 I 查看");
 }
 void OpenOffice(bool reading){
  if(InConversationUI||hud.IsOpen||ride!=null)return;
  velocity=Vector3.zero;Fingers.Clear();keyHeld=tapCandidate=false;Unlock();hidden=false;
  ReadingWeekly=reading;EditingRadio=!reading;
  if(EditingRadio){
   Draft=pendingBroadcast;
   if(!Application.isMobilePlatform){
    lastIme=Input.imeCompositionMode;
    Input.imeCompositionMode=IMECompositionMode.On;
   }
  }
  hud.StartOffice();
 }
 public void CloseOffice(){
  if(EditingRadio&&!Application.isMobilePlatform)Input.imeCompositionMode=lastIme;
  Draft="";ReadingWeekly=EditingRadio=false;Fingers.Clear();hud.EndOffice();
  FindTargets();
 }
 public void SendBroadcast(){
  if(!EditingRadio||string.IsNullOrWhiteSpace(Draft)||Draft.Length>80)return;
  pendingBroadcast=Draft.Trim();CloseOffice();Toast("广播已发送 · 进教室时播出");
 }
 public void DismissBroadcast(){Broadcast="";broadcastTime=0;}
 void CheckClassroom(){
  if(car!=null||ride!=null||Sitting||(!BroadcastPending&&(!HasWeekly||classSpeaker>=0)))return;
  int level=RoundToInt(pos.y/4.05f);
  if(level<1||level>5||Abs(pos.y-level*4.05f-.14f)>.24f)return;
  if(data.Nearby(pos)?.Outside(pos)==true)return;
  foreach(var room in data.rooms){
   // Cross the actual threshold by about 18 cm. The two short bridges
   // and the pocket of the half-round balcony are not classroom entries.
   float dx=pos.x-room.cx,dz=pos.z-room.cz;
   if(Abs(dx*room.ux+dz*room.uz)>4.5885f||Abs(dx*room.uz-dz*room.ux)>3.786f)continue;
   if(HasWeekly&&classSpeaker<0){
    classSpeaker=students.Gather(room.s,room.i,level+1,pos);
    reactingClass=room;reactingFloor=level;reactionTime=0;
   }
   if(level>=3&&BroadcastPending){
    Broadcast=pendingBroadcast;broadcastTime=8+.14f*Broadcast.Length;pendingBroadcast="";
   }
   return;
  }
 }
 void TickOffice(float dt){
  if(broadcastTime>0&&!air&&!hud.IsOpen&&!InConversationUI&&(broadcastTime-=dt)<=0)DismissBroadcast();
  if(classSpeaker>=0){
   reactionTime+=dt;
   if(!students.IsGathering(classSpeaker)){
    classSpeaker=-1;reactingClass=null;HasWeekly=false;loosePage.SetActive(true);
   }
  }
  if(handPage.activeSelf!=(HasWeekly&&!Sitting))handPage.SetActive(HasWeekly&&!Sitting);
 }
 public bool WeeklyRemark(out Vector3 screen){
  screen=default;
  if(classSpeaker<0||reactionTime<.45f||reactionTime>5||!reactingClass.Inside(pos)||RoundToInt(pos.y/4.05f)!=reactingFloor)return false;
  if(students.TryGet(classSpeaker,out var person))screen=eye.WorldToScreenPoint(World(person.head+Vector3.up*.30f));
  return true;
 }
}
