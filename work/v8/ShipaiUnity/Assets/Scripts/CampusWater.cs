using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

public sealed partial class CampusGame {
 // Nine taps per landing. Keep the same local coordinates as dispensers()
 // in amenities.js and the rotated, raised plinth in southCourt.js.
 const float TapDrop=.225f, PourStart=.33f, PourEnd=2.87f;
 int activeTap=-1;
 float pourTime, pourPitch,pourYaw,pourLens,priorLens,priorPitch,priorYaw;
 bool priorFirst;
 public bool Filling=>activeTap>=0;
 Transform waterCup,waterLevel,waterJet,waterRipple;
 readonly List<Object> drinkingAssets=new List<Object>();
 AudioSource tapSound;

 static Vector3 WaterTray(int id){
  int s=id<45?-1:1,j=id%45/9+1,k=id%9/3-1,i=id%3-1;
  return new Vector3(s*(36.56f-.029f-.492f),j*4.05f+.14f+.041f+.86f,
                     29.325f+s*(k*1.365f+i*.365f));
 }
 bool AtTap(Vector3 tray){
  float x=tray.x-pos.x,z=tray.z-pos.z;
  return x*tray.x>0 && x*x+z*z<=2.2f*2.2f && Abs(pos.y-tray.y+.901f)<.23f;
 }
 void WaterTargets(){
  if(Abs(pos.z-29.325f)>4 || Abs(Abs(pos.x)-36.039f)>2.2f)return;
  int j=RoundToInt((pos.y-.14f)/4.05f);
  if(j<1||j>5)return;
  int start=(pos.x>0?45:0)+(j-1)*9,chosen=-1;
  float best=float.PositiveInfinity;
  // Offer only the tap nearest the crosshair, not nine identical prompts.
  for(int id=start;id<start+9;id++){
   var tray=WaterTray(id);
   if(!AtTap(tray)||Filling&&activeTap!=id)continue;
   var d=tray-pos;
   float distance=Sqrt(d.x*d.x+d.z*d.z);
   float score=distance-.92f*(d.x*Sin(yaw)-d.z*Cos(yaw))/Max(.01f,distance);
   if(score<best){chosen=id;best=score;}
  }
  if(chosen>=0)AddTarget(Verb.Water,chosen,WaterTray(chosen)+Vector3.up*TapDrop,-1.9f,2.2f);
 }
 void UseWater(int id){
  if(Filling||id<0||id>=90||Sitting||Talking||air||car!=null)return;
  var tray=WaterTray(id);
  if(!AtTap(tray))return;
  if(!waterCup)BuildCup();
  activeTap=id;pourTime=0;
  waterCup.position=World(tray);
  waterCup.gameObject.SetActive(true);
  priorFirst=first;priorLens=lens;priorPitch=pitch;priorYaw=yaw;
  var d=tray-pos;float range=Sqrt(d.x*d.x+d.z*d.z);
  first=true;velocity=Vector3.zero;
  yaw=playerYaw=pourYaw=Atan2(d.x,-d.z);
  pitch=pourPitch=Atan2(1.573f-d.y-.115f,range);
  lens=pourLens=Clamp(range*2.7f,1.85f,4f);
  TickWater(0);
  if(sound){
   if(!tapSound)BuildWaterSound();
   tapSound.Play();
  }
 }
 void TickWater(float dt){
  if(!Filling)return;
  var tray=WaterTray(activeTap);
  if(!AtTap(tray)||air||car!=null||Sitting||Talking){ClearWater();return;}
  if(!sound&&tapSound&&tapSound.isPlaying)tapSound.Stop();
  float t=pourTime+=dt;
  if(t>=3.55f){ClearWater();Toast("接好水了，杯子已收好");return;}
  float place=SmoothStep(1,0,t/.28f)+SmoothStep(0,1,(t-3.23f)/.32f);
  waterCup.position=World(tray)+new Vector3(-Sign(tray.x)*place*.215f,.018f*place,0);
  // A thin stream falls from the aerator, then recedes from the spout down.
  float fill=Clamp01((t-PourStart-.14f)/(PourEnd-PourStart));
  float h=.007f+fill*.129f;
  waterLevel.gameObject.SetActive(fill>0);
  waterLevel.localScale=new Vector3(1,h-.006f,1);
  float bottom=Max(h,TapDrop-.218f*Pow(Clamp01((t-PourStart)/.14f),2));
  float top=TapDrop-(TapDrop-h)*Pow(Clamp01((t-PourEnd)/.14f),2);
  bool flowing=top-bottom>.0002f;
  waterJet.gameObject.SetActive(flowing);
  float r=.0057f+.00055f*Sin(t*43)+.00028f*Cos(t*76);
  waterJet.localPosition=Vector3.up*bottom;
  waterJet.localScale=new Vector3(r,Max(.0001f,top-bottom),r);
  float wave=.006f+.032f*Repeat((t-PourStart-.14f)*4,1);
  waterRipple.gameObject.SetActive(flowing&&fill>0);
  waterRipple.localPosition=Vector3.up*(h+.0007f);
  waterRipple.localScale=new Vector3(wave,1,wave);
 }
 void ClearWater(){
  if(!Filling)return;
  activeTap=-1;
  waterCup.gameObject.SetActive(false);
  if(tapSound)tapSound.Stop();
  // Respect any deliberate camera movement during the pour.
  if(first&&Abs(pitch-pourPitch)<.01f&&Abs(yaw-pourYaw)<.01f&&Abs(lens-pourLens)<.01f){
   first=priorFirst;lens=priorLens;pitch=priorPitch;yaw=playerYaw=priorYaw;
  }
 }
 void DisposeWater(){
  ClearWater();
  if(waterCup)Destroy(waterCup.gameObject);
  foreach(var o in drinkingAssets)if(o)Destroy(o);
  drinkingAssets.Clear();
 }

 // Revolve radius / height pairs. The nested surfaces have distinct draw
 // orders so the waterline, stream and rolled glass rim stay legible on GLES.
 Transform CupPart(string label,Color32 tint,int order,params float[] profile){
  const int slices=36;
  int rings=profile.Length/2;
  var v=new Vector3[rings*slices];var colors=new Color32[v.Length];
  var ix=new int[(rings-1)*slices*6];
  for(int j=0;j<rings;j++)for(int k=0;k<slices;k++){
   int a=j*slices+k,b=j*slices+(k+1)%slices;
   float angle=k*PI*2/slices,r=profile[2*j];
   v[a]=new Vector3(r*Cos(angle),profile[2*j+1],r*Sin(angle));
   colors[a]=new Color32(255,255,255,255);
   if(j+1==rings)continue;
   int t=a*6;
   ix[t]=a;ix[t+1]=a+slices;ix[t+2]=b;
   ix[t+3]=b;ix[t+4]=a+slices;ix[t+5]=b+slices;
  }
  var mesh=new Mesh{name=label,vertices=v,colors32=colors,triangles=ix};
  mesh.RecalculateNormals();mesh.RecalculateBounds();
  var mat=new Material(monitor.shader){name=label,color=tint,renderQueue=3000+order};
  mat.SetFloat("_Kind",2);mat.SetFloat("_Gloss",.94f);
  mat.SetFloat("_Cull",(float)CullMode.Off);mat.SetFloat("_Write",0);
  mat.SetFloat("_Src",(float)BlendMode.SrcAlpha);mat.SetFloat("_Dst",(float)BlendMode.OneMinusSrcAlpha);
  drinkingAssets.Add(mesh);drinkingAssets.Add(mat);
  var obj=new GameObject(label);obj.transform.SetParent(waterCup,false);
  obj.AddComponent<MeshFilter>().sharedMesh=mesh;
  var rend=obj.AddComponent<MeshRenderer>();rend.sharedMaterial=mat;
  rend.shadowCastingMode=ShadowCastingMode.Off;
  return obj.transform;
 }
 void BuildCup(){
  waterCup=new GameObject("饮水机 · 玻璃杯").transform;
  waterCup.SetParent(campus,false);
  CupPart("杯身",new Color32(190,230,243,36),3,
           0,.001f,.041f,.001f,.044f,.005f,.045f,.151f,.043f,.153f,.042f,.008f,0,.008f);
  CupPart("杯口",new Color32(219,246,250,156),4,
           .045f,.148f,.0456f,.151f,.0446f,.153f,.0425f,.153f,.042f,.15f);
  CupPart("杯底",new Color32(49,154,157,214),2,.044f,.003f,.0446f,.013f,.044f,.016f);
  waterLevel=CupPart("水面",new Color32(80,185,216,141),0,
                       0,0,.041f,0,.0415f,1,.038f,.996f,0,1);
  waterLevel.localPosition=Vector3.up*.006f;
  waterJet=CupPart("水流",new Color32(175,234,255,167),1,.88f,0,.79f,.23f,.94f,.82f,1,1);
  waterRipple=CupPart("涟漪",new Color32(227,255,255,164),2,.86f,0,.94f,.0012f,1,0);
 }
 void BuildWaterSound(){
  const int rate=22050;
  var samples=new float[rate*3];
  var rng=new System.Random(310);
  float phase=0,last=0;
  for(int i=0;i<samples.Length;i++){
   float t=(float)i/rate,f=Clamp01((t-PourStart)/.14f)*Clamp01((3-t)/.13f);
   float noise=(float)rng.NextDouble()*2-1;
   last=Lerp(last,noise,.38f);
   phase+=(530+185*t+67*Sin(28*t))*2*PI/rate;
   samples[i]=f*(.35f*last+.075f*Sin(phase)*Pow(Abs(Sin(21*t)),8));
  }
  var clip=AudioClip.Create("接水",samples.Length,1,rate,false);clip.SetData(samples,0);
  drinkingAssets.Add(clip);
  tapSound=waterCup.gameObject.AddComponent<AudioSource>();
  tapSound.playOnAwake=false;tapSound.volume=.3f;tapSound.clip=clip;
 }
}
