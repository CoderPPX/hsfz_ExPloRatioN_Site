using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Build.Reporting;
using UnityEngine;
using System;
using System.IO;
using System.Linq;

public static class CampusBuild {
 const string Stage="Assets/Scenes/Shipai.unity";
 [MenuItem("Shipai/Open campus")]
 public static void Open(){
  if(!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())return;
  EditorSceneManager.OpenScene(Stage);
  EditorApplication.delayCall += () => {
    var view=SceneView.lastActiveSceneView;
    if(view!=null){
      view.orthographic=false;
      view.LookAt(new Vector3(0,9,0),Quaternion.Euler(28,22,0),49,false,true);
      view.Repaint();
    }
  };
 }
 public static void Setup(int stageAlt=-1){
  var scene=EditorSceneManager.OpenScene(Stage);
  var root=GameObject.Find("聚清漫游 · 石牌校园");
  if(!root)throw new Exception("Missing campus");
  var game=UnityEngine.Object.FindAnyObjectByType<CampusGame>();
  if(!game)game=new GameObject("聚清漫游 · 游戏控制").AddComponent<CampusGame>();
  game.campus=root.transform;game.eye=Camera.main;game.sun=RenderSettings.sun;
  game.navigation=AssetDatabase.LoadAssetAtPath<TextAsset>("Assets/Campus/CampusData.json");
  // Indexing follows each export. An already imported scene retains its reference.
  if(stageAlt>=0)game.stagePicture=AssetDatabase.LoadAssetAtPath<Texture2D>($"Assets/Campus/Textures/T{stageAlt}.png");
  string sky="Assets/Campus/Materials/Sky.mat";
  game.skyMaterial=AssetDatabase.LoadAssetAtPath<Material>(sky);
  if(!game.skyMaterial){
   game.skyMaterial=new Material(Shader.Find("Shipai/Sky"));
   AssetDatabase.CreateAsset(game.skyMaterial,sky);
  }
  new CampusSky(game.eye,game.sun,game.skyMaterial);
  var avatar=root.transform.Find("拾叶 · Explorer");
  avatar.position=new Vector3(0,.069f,-19);
  game.eye.transform.position=new Vector3(0,2.422f,-23.38f);
  if(!game.campus||!game.eye||!game.sun||!game.skyMaterial||!game.navigation||!game.stagePicture)throw new Exception("Missing asset");
  var parts=root.GetComponentsInChildren<MeshFilter>(true);
  long triangles=0;
  foreach(var part in parts){
   if(!part.sharedMesh||!part.GetComponent<MeshRenderer>().sharedMaterial)throw new Exception("Mesh reference lost "+part.name);
   triangles+=(long)part.sharedMesh.GetIndexCount(0)/3;
  }
  Debug.Log("Shipai native scene: "+parts.Length+" renderers, "+triangles+" triangles");
  EditorSceneManager.MarkSceneDirty(scene);EditorSceneManager.SaveScene(scene);
  EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(Stage,true)};
  EditorSceneManager.playModeStartScene=AssetDatabase.LoadAssetAtPath<SceneAsset>(Stage);
  AssetDatabase.SaveAssets();
 }
 public static void First(int stageAlt){Setup(stageAlt);Build();}
 [MenuItem("Shipai/Build Windows")]
 public static void Build(){
  var outDir=Path.GetFullPath("../ShipaiWindows");
  Directory.CreateDirectory(outDir);
  var report=BuildPipeline.BuildPlayer(new BuildPlayerOptions{
   scenes=new[]{Stage},locationPathName=Path.Combine(outDir,"Shipai.exe"),
   target=BuildTarget.StandaloneWindows64,options=BuildOptions.CompressWithLz4});
  Debug.Log("WINDOWS BUILD "+report.summary.result+" / "+report.summary.totalSize+" bytes");
  if(report.summary.result!=BuildResult.Succeeded)throw new Exception("Build failed");
 }
}
