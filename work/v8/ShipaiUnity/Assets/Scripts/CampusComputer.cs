using System;
using UnityEngine;
using static UnityEngine.Mathf;

public sealed partial class CampusGame {
 Material monitor;
 Texture standby;
 Vector3 panelPoint;
 readonly Texture2D[] pages=new Texture2D[4];
 int page503=-1;
 public int Page503=>page503;
 public bool Computing=>page503>=0;
 public Texture Screen503=>monitor.mainTexture;
 void Setup503(){
  var screen=Find("东503 · 一体机屏幕");
  panelPoint=World(screen.transform.position);
  monitor=screen.GetComponent<Renderer>().material;
  standby=monitor.mainTexture;
 }
 void Drop503(){
  if(monitor){monitor.mainTexture=standby;Destroy(monitor);}
  foreach(var p in pages)if(p)Destroy(p);
 }
 bool InFront503(){
  if(Abs(pos.y-16.34f)>.32f||!data.rooms[7].Inside(pos))return false;
  float x=pos.x-panelPoint.x,z=pos.z-panelPoint.z;
  return x*x+z*z<=6.25f&&-.5f*x-.8660254f*z>0;
 }
 public void Switch503(int n){
  if(n<0){
   page503=-1;monitor.mainTexture=standby;Fingers.Clear();
   FindTargets();return;
  }
  if(n>3||!InFront503()||Sitting||Talking||air||car!=null||ride!=null)return;
  if(!pages[n]){
   var bytes=Resources.Load<TextAsset>("Board503/Page"+n);
   var tex=new Texture2D(2,2,TextureFormat.RGBA32,false);
   if(!bytes||!ImageConversion.LoadImage(tex,bytes.bytes,true)){
    Destroy(tex);Toast("未能读取屏幕画面");return;
   }
   Resources.UnloadAsset(bytes);
   tex.wrapMode=TextureWrapMode.Clamp;tex.filterMode=FilterMode.Bilinear;
   pages[n]=tex;
  }
  monitor.mainTexture=pages[n];page503=n;
  message="";velocity=Vector3.zero;Fingers.Clear();Unlock();hidden=false;
  tapCandidate=keyHeld=false;
 }
 void BoardKeys(){
  if(Input.GetKeyDown(KeyCode.Escape)||Input.GetKeyDown(KeyCode.Backspace)){
   Switch503(page503==0?-1:0);return;
  }
  for(int i=1;i<=3;i++)if(Input.GetKeyDown(KeyCode.Alpha0+i)||Input.GetKeyDown(KeyCode.Keypad0+i))Switch503(i);
 }
}

public sealed partial class CampusHud {
 static readonly string[] Apps={"bilibili","欢乐斗地主","植物大战僵尸"};
 bool ComputerButton(Rect r,string text,bool close=false){
  var tint=close?new Color32(49,39,43,235):new Color32(13,34,48,232);
  Fill(r,Rim,12);Fill(Pad(r,1),Over(r)&&!game.TouchMode?LightGlass:tint,11);
  Center(r,text,game.TouchMode?19:18,White,true);
  return Tap(r);
 }
 void DrawComputer(){
  if(Paint)buttons.Clear();
  Fill(new Rect(0,0,width,height),new Color32(5,13,22,255));
  float aspect=(float)game.Screen503.width/game.Screen503.height;
  float viewportH=game.Page503==0?height:height-76;
  float w=Mathf.Min(width,viewportH*aspect),h=w/aspect;
  Rect desktop=new Rect((width-w)*.5f,(viewportH-h)*.5f,w,h);
  if(Paint)GUI.DrawTexture(desktop,game.Screen503,ScaleMode.ScaleToFit,false);
  if(game.Page503==0){
   float step=game.TouchMode?204:226;
   for(int i=0;i<3;i++){
    Rect b=new Rect(width*.5f+(i-1.5f)*step+4,desktop.yMax-h*.076f-56,step-8,56);
    if(ComputerButton(b,(i+1)+"    "+Apps[i])){game.Switch503(i+1);return;}
   }
  }else if(ComputerButton(new Rect(17,height-70,151,55),"返回桌面")){game.Switch503(0);return;}
  if(ComputerButton(new Rect(width-118,game.Page503==0?16:height-69,102,53),"关机",true))game.Switch503(-1);
 }
}
