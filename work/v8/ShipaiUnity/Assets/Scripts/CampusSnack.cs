using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

public sealed partial class CampusGame {
 readonly Mesh[] snackModels=new Mesh[5];
 MeshFilter snackView;
 Material snackMaterial;

 // Meshes are authored in the same local space as campusSnack.js. Reflect Z
 // once at creation. Bake a soft key and rim into the packaging colours.
 static Mesh SnackModel(int kind){
  var xyz=new List<Vector3>();
  var rgb=new List<Color>();
  var ix=new List<int>();
  const float Tau=2*PI;
  const int white=0xfff8e6,red=0xd74155,leaf=0x168460,gold=0xf8bc49;
  int vertex(float x,float y,float z,int color,float light=1){
   xyz.Add(new Vector3(x,y,-z));
   var c=new Color((color>>16)/255f,((color>>8)&255)/255f,(color&255)/255f).linear;
   rgb.Add(new Color(c.r*light,c.g*light,c.b*light));
   return xyz.Count-1;
  }
  void Tri(int a,int b,int c){ix.Add(a);ix.Add(b);ix.Add(c);}
  void quad(int a,int b,int c,int d){Tri(a,b,c);Tri(a,c,d);}
  void rim(float y,float r,float h,float s,int color,float x=0,float z=0){
   int first=xyz.Count;
   for(int i=0;i<=48;i++){
    float a=Tau*i/48,u=Sin(a),v=Cos(a);
    float l=.54f+.44f*Max(0,v*.82f-u*.57f)+.21f*Pow(Max(0,Cos(a+.63f)),45);
    int k=vertex(x+r*u,y,z+r*v,color,l*.92f);
    vertex(x+s*u,h,z+s*v,color,l);
    if(k>first)quad(k-2,k,k+1,k-1);
   }
  }
  void oval(float x,float y,float z,float w,float h,int c,float tilt=0){
   int k=vertex(x,y,z,c);
   for(int i=0;i<=32;i++){
    float u=w*Cos(Tau*i/32),v=h*Sin(Tau*i/32);
    int j=vertex(x+u*Cos(tilt)-v*Sin(tilt),y+v*Cos(tilt)+u*Sin(tilt),z,c);
    if(i>0)Tri(k,j-1,j);
   }
  }
  void panel(float x,float y,float z,float w,float h,int c,float r=.008f){
   int k=vertex(x,y,z,c);
   for(int i=0;i<24;i++){
    int q=i/6;float a=(q+i%6/5f)*Tau/4;
    int j=vertex(x+(q==0||q==3?1:-1)*(w/2-r)+r*Cos(a),y+(q<2?1:-1)*(h/2-r)+r*Sin(a),z,c);
    Tri(k,i>0?j-1:k+24,j);
   }
  }
  if(kind==1){
    rim(-.49f,.26f,-.45f,.29f,0xc3b7ad);rim(-.45f,.29f,.38f,.372f,white);
    rim(-.408f,.296f,-.316f,.306f,red);rim(.26f,.366f,.39f,.38f,red);
    rim(.39f,.405f,.426f,.405f,0xffdaca);rim(.426f,.409f,.45f,.409f,red);
    rim(.45f,.409f,.451f,0,0xe34f62);rim(.452f,.307f,.453f,0,white);
    oval(0,-.022f,.349f,.176f,.185f,red);
    oval(-.045f,-.032f,.352f,.045f,.075f,white,.45f);oval(.045f,-.007f,.352f,.045f,.075f,white,-.45f);
    oval(.033f,.18f,.361f,.077f,.033f,leaf,.42f);
    for(int i=-1;i<=1;i++)oval(i*.05f,-.245f,.326f,.012f,.012f,red);
  }else if(kind==2){
    rim(-.5f,.157f,-.455f,.199f,0xdb6916);rim(-.455f,.199f,.208f,.199f,0xffa320);
    rim(.208f,.199f,.326f,.106f,0xffb737);rim(.326f,.106f,.40f,.106f,0xffc55a);
    rim(.373f,.117f,.39f,.117f,white);rim(.40f,.121f,.497f,.121f,leaf);rim(.497f,.121f,.5f,0,0x5ec98a);
    rim(-.314f,.201f,.145f,.201f,0xffef98);rim(-.315f,.203f,-.282f,.203f,0xec6014);
    oval(0,-.081f,.204f,.123f,.123f,white);oval(0,-.081f,.206f,.103f,.103f,0xf87b15);
    for(int i=0;i<3;i++)oval(0,-.081f,.208f,.1f,.006f,white,i*Tau/6);
    oval(.032f,.058f,.209f,.067f,.025f,leaf,.46f);
  }else if(kind==3){
    rim(-.344f,.577f,-.319f,.619f,0xab7857);rim(-.319f,.619f,-.31f,0,white);
    var corners=new (float,float)[]{(-.49f,.23f),(.36f,.35f),(.35f,-.38f)};
    float y=-.302f;
    foreach(var (h,c) in new (float,int)[]{(.075f,0xaa5725),(.116f,0xffc166),(.062f,white),(.146f,0xfac368),(.064f,0xfff3cd)}){
      int k=xyz.Count;
      foreach(var (x,z) in corners){vertex(x,y,z,c,.74f);vertex(x,y+h,z,c);}
      for(int i=0;i<3;i++){int a=k+2*i,b=k+(2*i+2)%6;quad(a,b,b+1,a+1);}
      Tri(k+1,k+3,k+5);y+=h;
    }
    rim(y,.145f,y+.105f,.095f,white,.1f);rim(y+.105f,.095f,y+.11f,0,white,.1f);
    rim(y+.073f,.08f,y+.18f,.115f,red,.10f);rim(y+.18f,.115f,y+.252f,.027f,red,.10f);
    oval(.16f,y+.26f,.025f,.077f,.03f,leaf,.38f);
  }else{
    panel(0,0,0,1.45f,.91f,0x114b45,.07f);panel(0,.022f,.022f,1.45f,.91f,0x167263,.07f);
    panel(0,.318f,.024f,1.45f,.046f,gold);panel(0,-.29f,.024f,1.45f,.064f,0x064d4c);
    panel(-.42f,.012f,.026f,.31f,.233f,0xffcd67,.042f);
    foreach(float x in new[]{-.47f,-.37f})panel(x,.012f,.028f,.011f,.216f,0x98683a,.004f);
    foreach(float y in new[]{-.034f,.057f})panel(-.42f,y,.03f,.305f,.011f,0x98683a,.004f);
    oval(.423f,.052f,.032f,.147f,.147f,white);
    oval(.389f,.038f,.034f,.034f,.068f,leaf,.48f);oval(.464f,.067f,.034f,.037f,.075f,leaf,-.58f);
    for(int i=0;i<4;i++)panel(i*.204f-.5f,-.192f,.032f,.159f,.026f,white);
  }

  var mesh=new Mesh{name="小卖部 · "+kind};
  mesh.SetVertices(xyz);mesh.SetColors(rgb);mesh.SetTriangles(ix,0);
  mesh.RecalculateNormals();mesh.UploadMeshData(true);
  return mesh;
 }

 public void SnackPose(int kind,float t,bool eating=false){
  if(kind<1||kind>4||t<=0||t>=1){
   if(snackView&&snackView.gameObject.activeSelf)snackView.gameObject.SetActive(false);
   return;
  }
  if(!snackModels[kind])snackModels[kind]=SnackModel(kind);
  if(!snackView){
   var prop=new GameObject("校园随身物品");
   prop.transform.SetParent(eye.transform,false);
   snackView=prop.AddComponent<MeshFilter>();
   snackMaterial=new Material(Shader.Find("Shipai/Campus")){renderQueue=3999};
   snackMaterial.SetFloat("_Lit",0);snackMaterial.SetFloat("_Cull",0);
   snackMaterial.SetFloat("_Src",(int)BlendMode.SrcAlpha);
   snackMaterial.SetFloat("_Dst",(int)BlendMode.OneMinusSrcAlpha);
   var renderer=prop.AddComponent<MeshRenderer>();
   renderer.sharedMaterial=snackMaterial;
   renderer.shadowCastingMode=ShadowCastingMode.Off;renderer.receiveShadows=false;
  }
  if(!snackView.gameObject.activeSelf)snackView.gameObject.SetActive(true);
  if(snackView.sharedMesh!=snackModels[kind])snackView.sharedMesh=snackModels[kind];
  float fade=SmoothStep(0,1,Min(t,1-t)/.17f),lift=eating?Pow(Sin(PI*t),3):0;
  snackMaterial.color=new Color(1,1,1,fade);
  float d=eye.nearClipPlane*1.42f,h=2*d*Tan(eye.fieldOfView*Deg2Rad*.5f);
  var tr=snackView.transform;
  tr.localPosition=new Vector3(h*eye.aspect*(-.105f+.034f*lift),h*(-.218f-.195f*(1-fade)+.09f*lift),d);
  tr.localScale=Vector3.one*(h*(kind==4?.218f:.247f)*(1+.16f*lift));
  tr.localRotation=Quaternion.AngleAxis(-(.098f+.23f*lift)*Rad2Deg,Vector3.right)
   *Quaternion.AngleAxis(-(.18f+.15f*Sin(5*t))*Rad2Deg,Vector3.up)
   *Quaternion.AngleAxis((.09f+.26f*(1-fade))*Rad2Deg,Vector3.forward);
 }

 public void DisposeSnack(){
  if(snackView)Destroy(snackView.gameObject);
  if(snackMaterial)Destroy(snackMaterial);
  foreach(var mesh in snackModels)if(mesh)Destroy(mesh);
 }
}
