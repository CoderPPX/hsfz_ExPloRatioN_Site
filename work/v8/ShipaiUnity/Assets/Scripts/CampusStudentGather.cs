using System;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

// Mirrors studentGather.js. The actors keep their original identities and
// seat reservations while their bodies leave the desks and return to them.
internal sealed partial class CampusStudents {
 sealed class GatherMove {
  public Vector3 home,sideStep,direction,bend;
  public float start,along,length,delay,stand,walk,stride,wave,watch;
  public bool duty,speaker,waves;
 }
 const float RoomUnit=.95f,RoomCentreV=-1.865f;
 readonly CampusData.Room[] classrooms;
 readonly List<Actor> group=new List<Actor>(12);
 Vector3 gatherPlayer;
 float gatherTime,gatherGround;
 public int GatherCount=>group.Count;
 public bool IsGathering(int id)=>(uint)id<(uint)day.actors.Length&&day.actors[id].gather!=null;
 public void SetGatherPlayer(Vector3 player)=>gatherPlayer=player;

 void ReleaseGather(){
  foreach(var a in group){
   var seat=a.gather.home;
   a.x=seat.x;a.y=seat.y;a.z=seat.z;a.a=a.face;a.gather=null;
  }
  group.Clear();
 }
 public int Gather(int s,int i,int fl,Vector3 player){
  if((s!=1&&s!=-1)||(uint)i>=5||fl<2||fl>6)return -1;
  ReleaseGather();
  gatherTime=0;gatherPlayer=player;
  bool duty=s==1&&i==3&&fl==4,tables=s==-1&&i==4&&fl>=5;
  gatherGround=(fl-1)*4.05f+.14f+(duty?.014f:0f);
  var room=classrooms[(s>0?5:0)+i];
  var center=new Vector3(room.cx,gatherGround,room.cz);
  var u=new Vector3(room.ux,0,room.uz);
  var v=new Vector3(-room.uz,0,room.ux);
  float U(Vector3 p)=>Vector3.Dot(p-center,u)/RoomUnit;
  float V(Vector3 p)=>Vector3.Dot(p-center,v)/RoomUnit+RoomCentreV;
  foreach(var a in day.actors){
   if(a==partner||Abs(a.y-gatherGround-(duty?0:.4985f))>=.025f)continue;
   if(duty?a.act!="idle":a.act!="read"&&a.act!="chat"&&a.act!="write")continue;
   if(room.Inside(Position(a)))group.Add(a);
  }
  if(group.Count==0)return -1;
  float Dist2(Actor a)=>(Position(a)-player).sqrMagnitude;
  group.Sort((a,b)=>Dist2(a).CompareTo(Dist2(b)));

  // Build queues in room coordinates. The normal seat banks have a central
  // and a door-side aisle. West 505/605 have four lanes between long tables.
  var lanes=new Dictionary<int,List<GatherMove>>();
  const int centreLane=1,doorLane=2;
  for(int n=0;n<group.Count;n++){
   var a=group[n];
   var seat=Position(a);
   float x=U(seat),z=V(seat),sx=x,sz=z;
   int lane=0;
   if(duty)lane=centreLane;
   else if(tables){
    bool inner=Abs(x)<1.71f;
    sx=Sign(x)*(inner?.35f:3.24f);
    lane=(x<0?-1:1)*(inner?3:4);
   }else if(z>.5f){
    sz=1.59f;lane=doorLane;
   }else if(z>-3&&z< -1&&(z< -2||!group.Exists(b=>
     Abs(x-U(Position(b)))<.1f&&Abs(V(Position(b))+2.85f)<.1f))){
    sz=-1.975f;lane=centreLane;
   }else sz+=.47f;
   var g=a.gather=new GatherMove{home=seat,sideStep=RoomUnit*((sx-x)*u+(sz-z)*v),
    start=tables?sz:sx,duty=duty,delay=.05f*n+.09f*a.phase,speaker=n==0,waves=n==0||n==3||n==6};
   if(lane==0)continue;
   if(!lanes.TryGetValue(lane,out var queue))lanes.Add(lane,queue=new List<GatherMove>());
   queue.Add(g);
  }
  float across=V(player),target=tables?across:U(player);
  foreach(var pair in lanes){
   var queue=pair.Value;
   queue.Sort((a,b)=>a.start.CompareTo(b.start));
   for(int sign=-1;sign<=1;sign+=2){
    float corner=sign*(sign==s*room.q?3.075f:3.61f);
    bool roundCorner=pair.Key==centreLane&&target*sign>2.84f&&across>-.8f;
    float stop=roundCorner?corner:target-sign*1.03f;
    for(int k=0;k<queue.Count;k++){
     var g=queue[sign>0?queue.Count-1-k:k];
     if((target-g.start)*sign<0)continue;
     g.along=Clamp(sign*(stop-g.start),0,roundCorner?2.94f:2.34f);
     float end=g.start+sign*g.along;
     // Only the aisle leader can round the end of the desk bank.
     g.length=g.along+(roundCorner&&Abs(end-corner)<.01f?Clamp(across+.78f,0,2.94f-g.along):0);
     g.direction=(tables?v:u)*(sign*RoomUnit);
     g.bend=v*RoomUnit;
     stop=end-sign*.9f;
    }
   }
  }
  return group[0].id;
 }

 static float Pass(float t){
  t=Clamp(t,0,2);
  return (t<.28f?t*t/.56f:t>1.72f?1.72f-(2-t)*(2-t)/.56f:t-.14f)/1.72f;
 }
 void UpdateGather(float dt){
  if(group.Count==0)return;
  gatherTime+=dt;
  if(gatherTime>=8.2f){ReleaseGather();return;}
  float go=Pass(gatherTime-1.47f)-Pass(gatherTime-4.74f);
  foreach(var a in group){
   var g=a.gather;
   float t=Min(gatherTime-g.delay,7.59f+g.delay-gatherTime);
   g.stand=g.duty?1:SmoothStep(0,1,(t-.04f)/.67f);
   float exit=SmoothStep(0,1,(t-.13f)/.71f),d=go*g.length,along=Min(g.along,d);
   var pos=g.home+g.sideStep*exit+g.direction*along+g.bend*(d-along);
   float dx=pos.x-a.x,dz=pos.z-a.z,distance=Sqrt(dx*dx+dz*dz);
   g.walk=go>0?Clamp01(distance/Max(.001f,dt)/1.1f):0;
   g.stride=Repeat(g.stride+distance/1.3674f,1);
   g.watch=SmoothStep(0,1,(t+.09f)/.39f)*(1-SmoothStep(0,1,(gatherTime-4.62f)/.45f));
   g.wave=g.waves?Clamp01((gatherTime-1.2f-g.delay)/2.73f):0;
   var eye=gatherPlayer-pos;
   float facing=g.walk>.25f?Atan2(dx,dz):Atan2(eye.x,eye.z);
   float turn=(t>.43f?facing:a.face)-a.a;
   a.a+=Atan2(Sin(turn),Cos(turn))*Min(1,dt*8);
   a.x=pos.x;a.z=pos.z;a.y=Lerp(g.home.y,gatherGround,g.stand);
  }
 }

 // Blend only this draw's palette. All other classes share the source clips.
 void Blend(Clip clip,float phase,float weight,int first=0,int end=Rows){
  if(weight<=0)return;
  float at=phase*clip.count;
  int frame=(int)at,from=frame*Rows,to=((frame+1)%clip.count)*Rows;
  for(int j=first;j<end;j++){
   var value=Vector4.LerpUnclamped(clip.keys[from+j],clip.keys[to+j],at-frame);
   palette[j]=Vector4.LerpUnclamped(palette[j],value,weight);
  }
 }
 void GatherPose(Actor a){
  var g=a.gather;
  Blend(idle,a.phase,g.stand);
  Blend(walkClip,g.stride,g.walk);
  if(g.wave>0&&g.wave<1){
   float weight=SmoothStep(0,1,Min(g.wave,1-g.wave)*12);
   Blend(hello,g.wave,weight,9,12); // Upper arm and forearm only.
   Blend(hello,g.wave,weight,15,18);
  }
  if(g.stand>0)Array.Clear(palette,13*3,6); // Put the notebook and pen down.
  if(g.watch<=.001f)return;
  var delta=gatherPlayer-Position(a);
  float yaw=Atan2(delta.x,delta.z)-a.a;
  yaw=Clamp(Atan2(Sin(yaw),Cos(yaw)),-1,1);
  var neck=Column(2,3);
  float pitch=Clamp(Atan2((neck.y+.1f)*a.scale-delta.y-1.57f,
                        Sqrt(delta.x*delta.x+delta.z*delta.z)),-.38f,.23f);
  var head=Quaternion.Slerp(Orientation(2),Quaternion.Euler(pitch*Rad2Deg,yaw*Rad2Deg,0),g.watch);
  Joint(2,neck,head);
  Joint(19,neck+head*(Vector3.up*.104f),head,Column(19,1).magnitude);
 }
}
