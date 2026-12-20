using UnityEngine;
using static UnityEngine.Mathf;

public sealed partial class CampusGame {
 // Coordinates relative to the shutter, with u pointing south and v into the store.
 const float ShopX=88.65f, ShopZ=-81.5f;
 static readonly string[] Snacks={"","酸奶","橙汁","芝士蛋糕"};
 static readonly int[] Prices={0,3,4,6};
 int basket,carrying,displayKind;
 bool consuming;
 float displayTime;
 AudioClip cardNote;
 string ShopLabel(int id){
  if(id==0)return basket==0?"查看收银台":"刷卡 · "+Prices[basket]+" 元";
  if(id==5)return (carrying==3?"吃":"喝")+Snacks[carrying];
  return (basket==id?"放回":basket!=0?"换成":"拿取")+Snacks[id];
 }
 bool InShop => pos.y<.42f && pos.x>ShopX-1.15f && pos.x<ShopX+9.28f && Abs(pos.z-ShopZ)<4.46f;
 void ShopTargets(){
  if(Sitting){
   string kind=data.seats[seatId].kind;
   if(carrying!=0&&(kind=="餐凳"||kind=="长椅"))targets.Insert(0,new Target{verb=Verb.Shop,id=5,cost=-12});
   return;
  }
  if(!InShop)return;
  float u=pos.z-ShopZ,v=pos.x-ShopX;
  int side=u<0?-1:1;
  if(v<1.37f)
   AddTarget(Verb.Shop,0,new Vector3(ShopX+.762f,1.237f,ShopZ+side*1.735f),-2,1.86f);
  if(carrying!=0||v<1.05f)return;
  if(Abs(u)>1.83f&&v>1.61f&&v<8.4f)
   AddTarget(Verb.Shop,side<0?1:2,new Vector3(ShopX+Clamp(v,3.27f,6.59f),1.276f,ShopZ+side*3.272f),-1.82f,2.04f);
  if(v<2.8f||Abs(u)<1.08f||Abs(u)>1.8f){
   float end=v<2.8f?2.67f:Clamp(v,3,4.85f);
   float edge=v<2.8f?1.438f:Abs(u)<1.08f?1.09f:1.787f;
   AddTarget(Verb.Shop,3,new Vector3(ShopX+end,1.001f,ShopZ+side*edge),-1.05f,2.04f);
  }
 }
 void PresentSnack(int kind,bool eating=false){
  displayTime=0;displayKind=kind;consuming=eating;SnackPose(kind,0,eating);
 }
 void ShopUse(int id){
  if(id==5){
   if(!Sitting||carrying==0)return;
   PresentSnack(carrying,true);
   Toast(Snacks[carrying]+(carrying==3?"吃完了":"喝完了"));
   carrying=0;return;
  }
  if(!InShop||Sitting)return;
  if(id==0){
   if(carrying!=0){Toast("带着"+Snacks[carrying]+"去找餐凳或长椅吧");return;}
   if(basket==0){Toast("先到两侧冷柜或中间货架选一件点心");return;}
   carrying=basket;basket=0;
   PresentSnack(4);
   if(sound){if(!cardNote)cardNote=Tone(1340,1690,.24f);speaker.PlayOneShot(cardNote,.12f);}
   Toast("校园卡已刷 "+Prices[carrying]+" 元 · 找个座位享用"+Snacks[carrying]);
   return;
  }
  if(carrying!=0)return;
  basket=basket==id?0:id;ReaderPrice(Prices[basket]);PresentSnack(basket);
  Toast(basket==0?"已放回"+Snacks[id]:Snacks[id]+" "+Prices[id]+" 元 · 到门口刷校园卡");
 }
 void ShopTick(float dt){
  if(basket!=0&&!InShop){basket=0;ReaderPrice(0);PresentSnack(0);Toast("离开小卖部，未结账的点心已放回");}
  if(displayKind!=4&&basket==0)ReaderPrice(0);
  if(displayKind==0)return;
  displayTime+=dt;
  float t=displayTime/(consuming?2.55f:1.91f);
  if(t>=1||InConversationUI||air||hud.IsOpen){PresentSnack(0);return;}
  SnackPose(displayKind,t,consuming);
 }
}
