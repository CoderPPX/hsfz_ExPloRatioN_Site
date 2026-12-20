using System;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEditor;
using UnityEditor.SceneManagement;
using System.IO;

#pragma warning disable CS0649
public static class ImportCampus {
 const string Root="Assets/Campus/";
 [Serializable] class Item {public string name; public int parent,mesh,material; public float[] p,q,s; public bool cast;}
 [Serializable] class Surface {public string name; public int texture,normal; public float cut,alpha,gain,roughness,metal; public bool unlit,trans; public float[] color;}
 [Serializable] class Part {public string name;public int n,k;}
 [Serializable] class Manifest {public Item[] list;public Surface[] record;public Part[] meshes;public int alt,screen;}
 static string Key(int i,string name)=>i.ToString("D3")+"_"+name.Replace("/","_").Replace(":","_");
 static Texture2D Tex(int index)=>AssetDatabase.LoadAssetAtPath<Texture2D>(Root+"Textures/T"+index+".png");
 // Preserve non-power-of-two classroom atlas cells. Packed NR uses RGB for
 // normal XY and independent roughness, not Unity's normal-map encoding.
 static Texture2D Sheet(string name,bool linear=false,int limit=2048,bool clamp=false){
    var path=Root+"Textures/"+name+".png";
    var importer=AssetImporter.GetAtPath(path) as TextureImporter;
    if(!importer)throw new FileNotFoundException("Missing web surface",path);
    var wrap=clamp?TextureWrapMode.Clamp:TextureWrapMode.Repeat;
    if(importer.sRGBTexture==linear || importer.maxTextureSize!=limit || importer.npotScale!=TextureImporterNPOTScale.None ||
       importer.wrapMode!=wrap || importer.anisoLevel!=4 || !importer.mipmapEnabled){
      importer.sRGBTexture=!linear;
      importer.maxTextureSize=limit;
      importer.npotScale=TextureImporterNPOTScale.None;
      importer.mipmapEnabled=true;importer.wrapMode=wrap;importer.anisoLevel=4;
      importer.SaveAndReimport();
    }
    var image=AssetDatabase.LoadAssetAtPath<Texture2D>(path);
    if(!image)throw new InvalidDataException(path);
    return image;
 }
 static Vector3[] V3(BinaryReader br,int n) {
    var a=new Vector3[n];for(int i=0;i<n;i++)a[i]=new Vector3(br.ReadSingle(),br.ReadSingle(),br.ReadSingle());return a;
 }
 public static void Run(){
    var input=Path.GetFullPath("..");
    var doc=JsonUtility.FromJson<Manifest>(File.ReadAllText(Path.Combine(input,"world.json")));
    var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
    foreach(string dir in new[]{"Geometry","Materials"})if(!AssetDatabase.IsValidFolder(Root+dir))AssetDatabase.CreateFolder("Assets/Campus",dir);
    if(!AssetDatabase.IsValidFolder("Assets/Scenes"))AssetDatabase.CreateFolder("Assets","Scenes");
    var meshes=new Mesh[doc.meshes.Length];var mats=new Material[doc.record.Length];
    var shader=Shader.Find("Shipai/Campus");if(!shader)throw new Exception("Missing shader");
    Texture2D wear=Sheet("patina"),micro=Sheet("patinaNR",true),places=Sheet("places",false,2048,true);
    var packed=new Texture2D[mats.Length];
    Texture2D fine=null;
    for(int i=0;i<mats.Length;i++){
      var s=doc.record[i];
      if(s.normal>=0){
        packed[i]=Sheet("NR"+s.normal,true);
        if(s.name=="plaster")fine=packed[i];
      }
      if(s.texture>=0 && (s.normal>=0||s.name.StartsWith("hsfzWall")||s.name=="华附 · 一体机课件"))
         Sheet("T"+s.texture,false,s.name=="华附 · 一体机课件"?4096:2048);
    }
    if(!fine)throw new InvalidDataException("Missing plaster micro surface");
    AssetDatabase.StartAssetEditing();
    try {
     for(int i=0;i<mats.Length;i++){
       var s=doc.record[i];
       var mat=new Material(shader){name=s.name};mats[i]=mat;
       if(s.texture>=0){mat.mainTexture=Tex(s.texture); if(!mat.mainTexture)throw new Exception("Missing "+s.texture);}
       mat.color=new Color(s.color[0],s.color[1],s.color[2],s.alpha).gamma;
       mat.SetFloat("_Cull",s.name=="leaf"||s.name=="canopy"||s.trans?0:2);
       mat.SetFloat("_Lit",s.unlit||s.name=="舞台追光"?0:1);

       float gloss=.195f,height=0;int kind=0;
       switch(s.name){
         case "steel": case "metal": case "brushed": case "食堂 · 保温台": case "奖杯 · 镀金":kind=1;gloss=.67f;height=.00039f;break;
         case "glass":case "glazing":case "jindeGlass":case "stairGlass":case "食堂 · 透明玻璃":case "liftGlass":case "透明篮板":kind=2;gloss=.71f;break;
         case "canopy":case "leaf":case "hedge":case "grass":kind=3;gloss=.08f;height=.0041f;break;
         case "water":kind=4;gloss=.82f;height=.016f;break;
         case "oak":case "wood":case "舞台木纹":gloss=.49f;height=.00136f;break;
         case "tiles":case "mosaic":case "reeds":case "ceramic":gloss=.41f;height=.00245f;break;
         case "stone":case "granite":case "sanded":case "jindeStone":case "明日之星 · 芝麻灰":gloss=.24f;height=.0064f;break;
         case "bark":height=.0042f;break;
         case "floor":case "terrazzo":case "runner":case "食堂 · 灰麻地砖":case "宿舍 · 釉面地砖":case "篮球场地胶":gloss=.52f;height=.0026f;break;
         case "light":kind=6;break;
         case "石牌 · 粉笔与板报":case "教室 · 印刷与织物":kind=5;break;
       }
       if(s.name.StartsWith("hsfzWall"))kind=5;
       if(!s.unlit && s.name!="舞台追光"){
         var masonry=System.Text.RegularExpressions.Regex.IsMatch(s.name,"stone|plaster|tiles|reeds|mosaic|ceramic|granite|sanded|terrazz|grass|地砖|麻|jindeStone|track");
         var outdoor=System.Text.RegularExpressions.Regex.IsMatch(s.name,"stone|granite|track|tiles|terrazz|floor|grass|runner|plaster|reeds|ceramic");
         var coarse=System.Text.RegularExpressions.Regex.IsMatch(s.name,"granite|sanded|runner|track|terrazzo|stone|灰麻");
         float stain=s.name=="grass"?1.18f:kind==3||kind==5?0:s.name=="stone"?.77f:masonry?.54f:s.name=="plain"?.23f:.12f;
         float grain=kind==2?.013f:kind==1?.091f:masonry?.21f:s.name=="fabric"?.54f:.112f;
         if(packed[i])mat.SetTexture("_NormalRough",packed[i]);
         if(s.roughness>=0)gloss=1-s.roughness;
         mat.SetTexture("_Weathering",wear);mat.SetTexture("_Speck",coarse?micro:fine);mat.SetTexture("_Environment",places);
         mat.SetVector("_Finish",new Vector4(packed[i]?s.gain:0,s.roughness<0?1-gloss:s.roughness,kind==1&&s.metal==0?1:s.metal,1));
         mat.SetVector("_Aging",new Vector4(stain,outdoor?1:0,grain,s.name=="brushed"?1:0));
       }
       mat.SetFloat("_Kind",kind);mat.SetFloat("_Height",packed[i]?0:height);mat.SetFloat("_Gloss",gloss);
       mat.SetFloat("_Cutoff",s.cut);
       if(s.cut>0)mat.renderQueue=2450;
       if(s.trans){
        mat.SetOverrideTag("RenderType","Transparent"); mat.renderQueue=3000;
        mat.SetFloat("_Src",5);mat.SetFloat("_Dst",s.name=="舞台追光"?1:10);mat.SetFloat("_Write",0);
        if(s.name=="舞台追光")mat.SetFloat("_Cone",1);
       }
       AssetDatabase.CreateAsset(mat,Root+"Materials/"+Key(i,s.name)+".mat");
     }
     using(var file=new BinaryReader(new BufferedStream(File.OpenRead(Path.Combine(input,"world.bin")),1024*1024))){
      for(int i=0;i<meshes.Length;i++){
       var d=doc.meshes[i];int n=d.n;
       var m=meshes[i]=new Mesh{name=d.name,indexFormat=n>=65535?IndexFormat.UInt32:IndexFormat.UInt16};
       m.vertices=V3(file,n);m.normals=V3(file,n);var col=new Color32[n];
       for(int j=0;j<n;j++)col[j]=new Color32(file.ReadByte(),file.ReadByte(),file.ReadByte(),file.ReadByte());
       m.colors32=col;
       var uv=new Vector2[n];for(int j=0;j<n;j++)uv[j]=new Vector2(file.ReadSingle(),file.ReadSingle());
       m.uv=uv;
       var indices=new int[d.k];Buffer.BlockCopy(file.ReadBytes(d.k*4),0,indices,0,d.k*4);m.triangles=indices;
       m.RecalculateBounds();
       AssetDatabase.CreateAsset(m,Root+"Geometry/"+Key(i,d.name)+".asset");
       if(i%150==0)Debug.Log("Shipai meshes "+i);
      }
      if(file.BaseStream.Position!=file.BaseStream.Length)throw new InvalidDataException();
     }
    }finally{AssetDatabase.StopAssetEditing();}
    var objects=new GameObject[doc.list.Length];
    for(int i=0;i<objects.Length;i++){
      var o=doc.list[i];var g=objects[i]=new GameObject(o.name);var t=g.transform;
      if(o.parent>=0)t.SetParent(objects[o.parent].transform,false);
      t.localPosition=new Vector3(o.p[0],o.p[1],-o.p[2]); t.localScale=new Vector3(o.s[0],o.s[1],o.s[2]);
      t.localRotation=new Quaternion(-o.q[0],-o.q[1],o.q[2],o.q[3]);
      if(o.mesh>=0){
       g.AddComponent<MeshFilter>().sharedMesh=meshes[o.mesh];
       var r=g.AddComponent<MeshRenderer>();r.sharedMaterial=mats[o.material];
       var h=doc.record[o.material];
       r.shadowCastingMode=(o.cast||h.name=="人物 · 校服")&&!h.trans&&h.cut==0?ShadowCastingMode.On:ShadowCastingMode.Off;
       r.lightProbeUsage=LightProbeUsage.Off;
       r.reflectionProbeUsage=ReflectionProbeUsage.Off;
      }
      if(o.name=="食堂 · 隔板与座号"||o.name=="社团日 · 棋艺社")g.SetActive(false);
    }
    var sun=new GameObject("晨光").AddComponent<Light>();sun.type=LightType.Directional;sun.shadows=LightShadows.Soft;
    sun.shadowBias=.035f;sun.shadowNormalBias=.21f;sun.shadowCustomResolution=4096;
    sun.transform.rotation=Quaternion.LookRotation(new Vector3(-109,-186,102));
    sun.intensity=.68f;RenderSettings.sun=sun;
    RenderSettings.ambientMode=AmbientMode.Trilight;
    RenderSettings.ambientSkyColor=new Color(.74f,.79f,.86f);
    RenderSettings.ambientEquatorColor=new Color(.72f,.72f,.70f);
    RenderSettings.ambientGroundColor=new Color(.75f,.69f,.62f);
    var cam=new GameObject("Main Camera").AddComponent<Camera>();cam.tag="MainCamera";cam.gameObject.AddComponent<AudioListener>();
    cam.transform.position=new Vector3(0,1.642f,-19f);cam.fieldOfView=64;cam.nearClipPlane=.1f;cam.farClipPlane=620;
    cam.allowHDR=false;cam.allowMSAA=true;
    PlayerSettings.companyName="Juqing";PlayerSettings.productName="聚清漫游 · 石牌校区";
    PlayerSettings.defaultScreenWidth=1440;PlayerSettings.defaultScreenHeight=900;
    PlayerSettings.fullScreenMode=FullScreenMode.Windowed;PlayerSettings.resizableWindow=true;
    const string scenePath="Assets/Scenes/Shipai.unity";
    if(!EditorSceneManager.SaveScene(scene,scenePath))throw new Exception("save failed");
    EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(scenePath,true)};
    AssetDatabase.SaveAssets();Debug.Log("IMPORT COMPLETE "+meshes.Length+" meshes / "+objects.Length+" objects.");
    if(doc.alt<0 || doc.screen<0 || !Tex(doc.alt)) throw new Exception("Missing stage texture in world.json");
    CampusBuild.First(doc.alt);
 }
}
