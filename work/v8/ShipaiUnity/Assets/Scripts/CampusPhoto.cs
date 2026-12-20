using UnityEngine;
using UnityEngine.Rendering;
using System.Collections.Generic;

// Cached orthographic survey of the campus. Only moving well beyond the
// current tile or changing sun angle requires another pass through the city.
[DisallowMultipleComponent, RequireComponent(typeof(Camera))]
public sealed class CampusPhoto : MonoBehaviour {
 Texture3D lightField;
 RenderTexture atlas,people;
 readonly CommandBuffer moving = new CommandBuffer {name="石牌 · 学生投影"};
 static RenderTextureFormat DepthColor=>SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.RHalf)?RenderTextureFormat.RHalf:RenderTextureFormat.ARGBHalf;
 Material grade;
 Camera eye;
 Light sun;
 bool phone, high, valid;
 Vector3 anchor,previous;
 float span;
 readonly List<MeshRenderer> casters=new List<MeshRenderer>();
 readonly List<MeshRenderer> explorer=new List<MeshRenderer>();
 public void Setup(Transform campus,Light key,bool mobile,Transform avatar){
  eye=GetComponent<Camera>();phone=mobile;sun=key;
  foreach(var r in campus.GetComponentsInChildren<MeshRenderer>(true)){
   Material m=r.sharedMaterial;
   if(!m||m.shader.name!="Shipai/Campus"||m.renderQueue>=3000||m.GetFloat("_Lit")<.5f||m.name=="water")continue;
   if(r.transform.IsChildOf(avatar)){explorer.Add(r);continue;}
   casters.Add(r);
  }
  if(SystemInfo.maxTexture3DSize>=440&&SystemInfo.SupportsTextureFormat(TextureFormat.RG16)){
  var data=Resources.Load<TextAsset>("CampusIrradiance");
  lightField=new Texture3D(440,52,300,TextureFormat.RG16,false){wrapMode=TextureWrapMode.Clamp,filterMode=FilterMode.Bilinear};
  lightField.SetPixelData(data.bytes,0);
  lightField.Apply(false,true);Resources.UnloadAsset(data);
  }else{
   lightField=new Texture3D(1,1,1,TextureFormat.RGBA32,false);
   lightField.SetPixels(new[]{new Color(.66f,.16f,0,1)});lightField.Apply(false,true);
  }
  Shader.SetGlobalTexture("_CampusVolume",lightField);
  Shader.SetGlobalFloat("_CampusReady",1);
  grade=new Material(Resources.Load<Shader>("CampusFinish"));
  grade.SetFloat("_Phone",phone?1:0);
  SetQuality(true);
  Debug.Log("Campus light probes: "+lightField.width+" x "+lightField.height+" x "+lightField.depth+" / casters "+casters.Count);
 }
 public void SetQuality(bool enabledEffects){
  high=enabledEffects;
  eye.depthTextureMode=high?DepthTextureMode.Depth:DepthTextureMode.None;
  if(grade)grade.SetFloat("_Contact",high?1:0);
  valid=false;
 }
 internal void Refresh(CampusStudents students,int climate){
  Survey();
  if(!high||climate>=2||eye.transform.position.y>40){
   Shader.SetGlobalVector("_PeopleTile",Vector4.zero);return;
  }
  if(!people){
   int size=phone?1024:1536;
   people=new RenderTexture(size,size,16,DepthColor,RenderTextureReadWrite.Linear){
    name="石牌 · 近景角色",filterMode=FilterMode.Point,wrapMode=TextureWrapMode.Clamp,useMipMap=false};
  }
  if(!people.IsCreated())people.Create();
  float radius=phone?17f:25f;
  var center=eye.transform.position+eye.transform.forward*(radius*.45f);
  Shader.SetGlobalVector("_PeopleTile",new Vector4(center.x,center.y,center.z,radius));
  Shader.SetGlobalVector("_PeopleSize",new Vector4(people.width,1f/people.width,0,0));
  moving.Clear();moving.SetRenderTarget(people);
  moving.ClearRenderTarget(true,true,new Color(-500,0,0,0));
  students.CastNearby(moving,center,radius);
  if(explorer.Count>0&&explorer[0].gameObject.activeInHierarchy){
   moving.SetGlobalVector("_SunTile",new Vector4(center.x,center.y,center.z,radius));
   foreach(var renderer in explorer)if(renderer.gameObject.activeInHierarchy)moving.DrawRenderer(renderer,renderer.sharedMaterial,0,2);
   moving.SetGlobalVector("_SunTile",new Vector4(anchor.x,anchor.y,anchor.z,span));
  }
  Graphics.ExecuteCommandBuffer(moving);
  Shader.SetGlobalTexture("_PeopleSun",people);
 }
 void Survey(){
  Vector3 focus=eye.transform.position;
  bool air=focus.y>40;
  if(air)focus=new Vector3(0,8,25);
  Vector3 L=-sun.transform.forward;
  float desired=air?231:phone?78:95;
  if(valid&&desired==span&&(focus-anchor).sqrMagnitude<.205f*span*span&&Vector3.Dot(previous,L)>.9999f&&atlas&&atlas.IsCreated())return;
  anchor=focus;previous=L;span=desired;
  int size=Mathf.Min(SystemInfo.maxTextureSize,high?(phone?2560:4096):1536);
  if(!atlas||atlas.width!=size){
   if(atlas){atlas.Release();Destroy(atlas);}
   atlas=new RenderTexture(size,size,16,DepthColor,RenderTextureReadWrite.Linear){
    name="石牌 · 日光遮挡",filterMode=FilterMode.Point,wrapMode=TextureWrapMode.Clamp,useMipMap=false};
  }
  if(!atlas.IsCreated())atlas.Create();
  Vector3 R=Vector3.Cross(Vector3.up,L).normalized,U=Vector3.Cross(L,R);
  Shader.SetGlobalVector("_SunTile",new Vector4(focus.x,focus.y,focus.z,span));
  Shader.SetGlobalVector("_SunAxisX",new Vector4(R.x,R.y,R.z,1f/size));
  Shader.SetGlobalVector("_SunAxisY",new Vector4(U.x,U.y,U.z,2*span/size));
  Shader.SetGlobalVector("_SunAxisZ",new Vector4(L.x,L.y,L.z,high?1:0));
  var cmd=new CommandBuffer{name="石牌 · 日光投影"};
  cmd.SetRenderTarget(atlas);cmd.ClearRenderTarget(true,true,new Color(-500,0,0,0));
  foreach(var r in casters){
   if(!r||!r.gameObject.activeInHierarchy)continue;
   var b=r.bounds;var d=b.center-focus;var margin=b.extents.magnitude;
   if(Mathf.Abs(Vector3.Dot(d,R))>span+margin||Mathf.Abs(Vector3.Dot(d,U))>span+margin)continue;
   cmd.DrawRenderer(r,r.sharedMaterial,0,2);
  }
  Graphics.ExecuteCommandBuffer(cmd);cmd.Release();
  Shader.SetGlobalTexture("_CampusSun",atlas);valid=true;
 }
 void OnRenderImage(RenderTexture src,RenderTexture dest){
  if(!grade){Graphics.Blit(src,dest);return;}
  grade.SetMatrix("_Space",eye.cameraToWorldMatrix);
  var p=eye.projectionMatrix;
  grade.SetVector("_Lens",new Vector4(1f/p.m00,1f/p.m11,0,0));
  RenderTexture ao=null;
  if(high){
   var fmt=SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.RGHalf)?RenderTextureFormat.RGHalf:RenderTextureFormat.ARGBHalf;
   int w=phone?src.width*2/3:src.width,h=phone?src.height*2/3:src.height;
   ao=RenderTexture.GetTemporary(w,h,0,fmt,RenderTextureReadWrite.Linear);
   ao.filterMode=FilterMode.Bilinear;
   Graphics.Blit(src,ao,grade,0);
   grade.SetTexture("_Cavity",ao);
   grade.SetVector("_CavityPixel",new Vector4(1f/w,1f/h,0,0));
  }
  Graphics.Blit(src,dest,grade,1);
  if(ao)RenderTexture.ReleaseTemporary(ao);
 }
 void OnDestroy(){
  Shader.SetGlobalFloat("_CampusReady",0);
  moving.Release();
  if(people){people.Release();Destroy(people);}
  if(lightField)Destroy(lightField);
  if(grade)Destroy(grade);
  if(atlas){atlas.Release();Destroy(atlas);}
 }
}
