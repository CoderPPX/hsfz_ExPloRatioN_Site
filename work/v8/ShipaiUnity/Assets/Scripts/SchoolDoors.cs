using System;
using UnityEngine;
using static UnityEngine.Mathf;

// Coordinates are in the campus plan. Only scene transforms reflect Z.
[Serializable]
public sealed class SchoolDoor {
 public string name;
 public float x,y,z,a;
 public int side,block;
 public bool front;
 [NonSerialized] public float phase,goal;
 [NonSerialized] Transform leaf;
 [NonSerialized] float hx,hz,half,check;

 public static void InitAll(SchoolDoor[] doors,Transform campus){
  if(doors==null)return;
  foreach(var d in doors){
   d.leaf=campus.Find(d.name);
   if(!d.leaf)throw new Exception("找不到教室门 "+d.name);
   Vector3 hinge=d.leaf.localPosition;
   d.hx=hinge.x;d.hz=-hinge.z;
   d.half=Sqrt((d.x-d.hx)*(d.x-d.hx)+(d.z-d.hz)*(d.z-d.hz));
   d.phase=d.goal=1;d.check=0;
  }
 }
 public static SchoolDoor Nearby(SchoolDoor[] doors,Vector3 p){
  if(doors==null)return null;
  SchoolDoor closest=null;
  float best=2.23f*2.23f;
  foreach(var d in doors){
   if(Abs(p.y-d.y)>=.25f)continue;
   float dx=p.x-d.x,dz=p.z-d.z,r=dx*dx+dz*dz;
   if(r<best){closest=d;best=r;}
  }
  return closest;
 }

 static float Swing(float t)=>t*t*(3-2*t)*PI*.5f;
 // Keep the remaining swing clear, allowing the player to walk behind
 // an opening leaf without freezing it mid-swing.
 bool Obstructed(Vector3 p,float target){
  if(Abs(p.y-y)>1.7f)return false;
  float dx=p.x-x,dz=p.z-z,c=Cos(a),s=Sin(a);
  float u=half-side*(dx*c-dz*s),v=-dx*s-dz*c;
  float nearest=Atan2(Max(v,0),Max(u,0)),turn=Swing(phase);
  float angle=target==1?Max(turn,nearest):Min(turn,nearest);
  float C=Cos(angle),S=Sin(angle),at=Clamp(u*C+v*S,0,2*half);
  u-=at*C;v-=at*S;
  return u*u+v*v<.32199f*.32199f;
 }
 public bool Toggle(Vector3 p){
  if(Obstructed(p,1-goal))return false;
  goal=1-goal;check=0;
  return true;
 }
 internal static void TickAll(SchoolDoor[] doors,float dt,Vector3 p,CampusMotion.Block[] blocks,CampusStudents students=null){
  if(doors==null)return;
  foreach(var d in doors){
   if(d.goal==0&&students!=null&&(d.check-=dt)<=0){
    d.check=.1f;
    if(students.WalkerNear(new Vector3(d.x,d.y,d.z),1.65f))d.goal=1;
   }
   if(d.phase==d.goal||d.Obstructed(p,d.goal))continue;
   d.phase=MoveTowards(d.phase,d.goal,dt*1.5f);
   float turn=Swing(d.phase);
   float yaw=d.a+(d.side>0?PI:0)-d.side*turn;
   d.leaf.localRotation=Quaternion.Euler(0,-yaw*Rad2Deg,0);
   var b=blocks[d.block];
   b.c=Cos(yaw);b.s=Sin(yaw);
   b.x=d.hx+b.w*b.c;b.z=d.hz-b.w*b.s;
  }
 }
}
