using UnityEngine;

// Both reader faces share a tiny backlit display. Draw only when the price changes.
public sealed partial class CampusGame {
 Mesh readerMesh;
 Material readerMat;
 Texture2D readerFace;
 GameObject readers;
 int displayedPrice;
 void ReaderPrice(int amount){
  if(displayedPrice==amount)return;
  displayedPrice=amount;
  if(amount==0){if(readers)readers.SetActive(false);return;}
  if(!readers){
   readers=new GameObject("收银台 · 应付金额");readers.transform.SetParent(campus,false);
   readerFace=new Texture2D(128,56,TextureFormat.RGBA32,true);
   readerFace.wrapMode=TextureWrapMode.Clamp;
   readerMat=new Material(monitor.shader){mainTexture=readerFace};
   readerMat.SetFloat("_Lit",0);readerMat.SetFloat("_Cull",0);
   readerMesh=new Mesh();
   const float w=.123f,h=.054f;
   readerMesh.vertices=new[]{new Vector3(0,-h,w),new Vector3(0,h,w),new Vector3(0,h,-w),new Vector3(0,-h,-w)};
   readerMesh.uv=new[]{Vector2.zero,Vector2.up,Vector2.one,Vector2.right};
   readerMesh.colors=new[]{Color.white,Color.white,Color.white,Color.white};
   readerMesh.triangles=new[]{0,1,2,0,2,3};readerMesh.RecalculateNormals();
   for(int s=-1;s<=1;s+=2){
    var panel=new GameObject("刷卡机");
    panel.transform.SetParent(readers.transform,false);
    panel.transform.position=World(new Vector3(ShopX+.805f,1.313f,ShopZ+s*1.735f));
    panel.AddComponent<MeshFilter>().sharedMesh=readerMesh;
    var rend=panel.AddComponent<MeshRenderer>();rend.sharedMaterial=readerMat;
    rend.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
   }
  }
  var pix=new Color32[128*56];
  for(int i=0;i<pix.Length;i++)pix[i]=new Color32(144,242,213,255);
  void Line(int x,int y,int w,int h){
   for(int j=0;j<h;j++)for(int i=0;i<w;i++)pix[(55-y-j)*128+x+i]=new Color32(16,47,42,255);
  }
  // Currency and three seven-segment digits.
  for(int i=0;i<12;i++){Line(9+i/2,11+i,5,1);Line(26-i/2,11+i,5,1);}
  Line(17,21,5,24);Line(9,23,22,4);Line(9,31,22,4);Line(63,40,5,5);
  void Digit(int x,int n){
   if(n!=4){Line(x,10,20,5);Line(x,40,20,5);}
   if(n!=0)Line(x,25,20,5);
   if(n!=3)Line(x,11,5,17);
   if(n==0||n==6)Line(x,26,5,18);
   if(n!=6)Line(x+15,11,5,17);
   Line(x+15,26,5,18);
  }
  Digit(39,amount);Digit(73,0);Digit(98,0);
  readerFace.SetPixels32(pix);readerFace.Apply();readers.SetActive(true);
 }
 void DisposeReader(){
  if(readers)Destroy(readers);if(readerMesh)Destroy(readerMesh);
  if(readerMat)Destroy(readerMat);if(readerFace)Destroy(readerFace);
 }
}
