using System;
using UnityEngine;
using static UnityEngine.Mathf;

// Navigation coordinates follow the surveyed plan: +x east and +z south.
// At the scene boundary we change the sign of Z, so Unity forward is north.
[Serializable]
public sealed class CampusData {
 [Serializable] public class Spot {
  public string name;
  public float x,y,z,yaw,pitch,lens,u,v;
  public int fl,weather,flag;
  public Vector3 Position=>new Vector3(x,y,z);
 }
 [Serializable] public class Room {
  public float x,z,cx,cz,ux,uz,yaw,start,end,baseV;
  public int s,i,q;
  public string[] classes;
  public bool Inside(Vector3 p){
   float dx=p.x-cx,dz=p.z-cz;
   return Abs(dx*ux+dz*uz)<4.77f && Abs(dx*uz-dz*ux)<3.967f;
  }
 }
 [Serializable] public class Door {
  public string name;
  public float x,y,z,a;
  public int s,i,left,right;
  [NonSerialized] public float phase,goal;
  [NonSerialized] public Transform pivot;
  public void Init(Transform parent){
   pivot=parent.Find(name);phase=goal=1f;
   if(!pivot||pivot.childCount!=2)throw new Exception(name);
  }
  public bool Near(Vector3 p,float radius){
   return Abs(p.y-y)<.25f&&(p.x-x)*(p.x-x)+(p.z-z)*(p.z-z)<radius*radius;
  }
  public bool Outside(Vector3 p)=>Near(p,.76f)&&((p.x-x)*Sin(a)+(p.z-z)*Cos(a)<-.012f);
  public void Tick(float dt,Vector3 p,CampusMotion.Block[] blocks){
   if(phase==goal)return;
   float old=phase;
   phase=MoveTowards(phase,goal,dt*1.5f);
   if(Pose(p,blocks)){
    phase=old;goal=1-goal;Pose(p,blocks);
   }
  }
  bool Pose(Vector3 p,CampusMotion.Block[] blocks){
   float angle=1.933f*phase*phase*(3-2*phase);
   bool hit=false;
   for(int j=0;j<2;j++){
    float sign=j==0?-1:1;
    pivot.GetChild(j).localRotation=Quaternion.Euler(0,-(j*180+sign*angle*Rad2Deg),0);
    float u=sign*(.767f-.3795f*Cos(angle)),v=.043f+.3795f*Sin(angle);
    var b=blocks[j==0?left:right];
    b.x=x+.95f*(u*Cos(a)+v*Sin(a));b.z=z+.95f*(v*Cos(a)-u*Sin(a));
    b.c=Cos(a+sign*angle);b.s=Sin(a+sign*angle);
    float dx=p.x-b.x,dz=p.z-b.z;
    if(Abs(p.y-y)<1.7f&&Abs(dx*b.c-dz*b.s)<b.w+.277f&&Abs(dx*b.s+dz*b.c)<b.d+.277f)hit=true;
   }
   return hit;
  }
 }
 [Serializable] public class Lift {
  public int s,inner,roof;
  public string name,cab;
  public int[] blocks;
  [NonSerialized] public int level;
  [NonSerialized] public float open;
  Transform cabin,cables,lamp,display;
  Transform[] doors;
  Mesh digits;Color32[] colors;
  int previous=-1;
  static readonly string[] segments={"bc","abdeg","abcdg","bcfg","acdfg","acdefg"};
  static readonly float[] cuts={-90,-71,-24,24,71,90};
  public static float Height(int floor)=>floor>0?floor*4.05f:.069f;
  public bool Inside(Vector3 p){
   float x=s*p.x,z=p.z-32.8f;
   if(x>30.22f||x<26.14f||Abs(z)>2.03f)return false;
   for(int i=1;i<cuts.Length;i++){
    float m=(cuts[i-1]+cuts[i])*.5f*Deg2Rad;
    if((28.17f-x)*Cos(m)+z*Sin(m)>2.03f*Cos(cuts[i]*Deg2Rad-m))return false;
   }
   return true;
  }
  public void Init(Transform root){
   cabin=root.Find(cab);cables=root.Find(cab+" · 曳引绳");
   lamp=root.Find(cab+" · 选层灯");display=root.Find(cab+" · 数码屏");
   digits=display.GetComponentInChildren<MeshFilter>().mesh;colors=digits.colors32;
   doors=new Transform[14];
   for(int j=0;j<14;j++)doors[j]=root.Find((j<12?name+"电梯 · "+(j/2+1)+"层门 ":cab+" · 内门 ")+(j%2==0?"-1":"1"));
  }
  public void Drive(float h,int selected,CampusMotion.Block[] data){
   float y=h-.069f;
   cabin.localPosition=display.localPosition=Vector3.up*y;
   lamp.localPosition=new Vector3(0,y+(selected/2)*.139f,-s*(selected%2)*.168f);
   float ratio=y/25.074f;
   cables.localScale=new Vector3(1,1-ratio,1);cables.localPosition=Vector3.up*(28.57f*ratio);
   var ceil=data[roof];ceil.lo=y+3.067f;ceil.hi=y+3.385f;
   var door=data[inner];door.lo=y;door.hi=y+3.12f;door.disabled=open>.993f;
   for(int j=0;j<7;j++){
    float offset=j==level||j==6?open*1.048f:0;
    if(j<6)data[blocks[j]].disabled=j==level&&open>.993f;
    doors[j*2].localPosition=new Vector3(0,j==6?y:0,offset);
    doors[j*2+1].localPosition=new Vector3(0,j==6?y:0,-offset);
   }
   int shown=Clamp(RoundToInt(h/4.05f),0,5);
   if(shown==previous)return;
   previous=shown;
   for(int j=0;j<colors.Length;j++)colors[j]=segments[shown].IndexOf("abcdefg"[7*j/colors.Length])>=0?new Color32(255,222,176,255):new Color32(15,12,13,255);
   digits.colors32=colors;
  }
  public void Dispose(){if(digits)UnityEngine.Object.Destroy(digits);}
 }
 public Spot[] views,sites;
 public Room[] rooms;
 public Lift[] lifts;
 public CampusMotion.Footprint wingFloor;
 public Door[] balconies;
 public SchoolDoor[] schoolDoors;
 [Serializable] public class Seat {
  public float x,y,z,yaw;
  public string kind;
  public Vector3 Point=>new Vector3(x,y,z);
 }
 public Seat[] seats;
 public CampusMotion.Block[] blocks;
 public int chessStart,chessEnd;
 public Door Nearby(Vector3 p){foreach(var d in balconies)if(d.Near(p,2.23f))return d;return null;}
 public void Chess(bool enabled,ref Vector3 p){
  for(int i=chessStart;i<chessEnd;i++){
   var b=blocks[i];b.disabled=!enabled;
   float dx=p.x-b.x,dz=p.z-b.z;
   if(enabled&&p.y<2.5f&&Abs(dx*b.c-dz*b.s)<b.w+.283f&&Abs(dx*b.s+dz*b.c)<b.d+.283f)p.x=-39.665f;
  }
 }
}
