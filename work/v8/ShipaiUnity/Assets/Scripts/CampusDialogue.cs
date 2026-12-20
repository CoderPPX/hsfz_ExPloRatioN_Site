using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

public sealed partial class CampusGame {
 static readonly string[] names={"小满","阿澈","一帆","小棠","阿禾","小宇","可欣","清和","嘉言","子墨","星遥","林川","阿榆","思齐","景明","小葵","南星","知夏","小林","阿桐","知远","小陶","小安","雨霖","晨曦","小叶","乐乐","阿岚","小杨","晓晴","小顾","小白"};
 static string Classmate(int id)=>names[(id*13+id/7+3)%names.Length];
 readonly HashSet<int> greeted=new HashSet<int>();
 public string Speaker=>Talking?Classmate(partnerId):"";
 public string Line {get;private set;}
 public string Activity {get;private set;}
 public string Ask(int i)=>topic[i+1];
 string[] topic;
 float beforeYaw,beforePitch,beforeLens;
 bool beforeFirst;
 // Each scene supplies two questions, two answers and a local follow-up.
 static readonly string[][] chats={
  new[]{"课间","写到哪儿了？","等会儿去哪？","最后一题。换了张草稿纸，刚发现图画反了。","去走廊接水。你看见领跑者榜旁边那排饮水机了吗？","再借我两分钟，我想把这道题收个尾。"},
  new[]{"自习","在看什么？","这里能坐吗？","一本游记。看到广州这页，写的刚好是木棉开花。","当然。窗边光线好，往里面挪一点就不会反光了。","我先把这一页看完，待会儿见。"},
  new[]{"午饭","今天吃什么？","哪儿有空位？","饭快吃完了。一会儿去小卖部买瓶酸奶，你呢？","靠窗还有位子。想吹风的话，旁边也有露天的桌子。","餐盘记得带出去，沿着有顶的走廊就能找到回收桶。"},
  new[]{"礼堂","演到哪儿了？","坐哪里好？","嘘，刚到我最喜欢的那一段。听，和声进来了。","中间那几排看得清。靠边坐的话，还能看见侧台。","我们小声点，散场再聊。"},
  new[]{"课间","聊什么呢？","想出去转转吗？","在想黑板报画什么。把状元桥画上去怎么样？","好啊。去后黑板旁的小阳台看看，那里刚好能透透气。","你要是想到好点子，记得告诉我。"},
  new[]{"校道","赶着去哪儿？","附近有什么？","想抄近道去图书馆。上了大台阶，右手边就是。","去奥翔楼门口看看吧。有时候能碰见猫在草坪边晒太阳。","下课再见。下次碰面，记得跟我打个招呼。"},
  new[]{"操场","跑完了吗？","哪里能打球？","刚走了一圈。跑道那边风大，走一走挺舒服的。","体育馆一楼有篮球场。想打气排球就去小卖部对面。","我再活动活动，回头见。"},
  new[]{"聚清园","去哪儿看晚霞？","桥那边是哪儿？","去五楼走廊的半圆处。太阳落下去，整排窗子都是金色的。","往北走是格物楼。穿过旁边的阶梯教室就能到操场。","等会儿桥上见吧，我想再看看池子里的倒影。"},
  new[]{"雨天","怎么走不淋雨？","雨停了去哪？","先沿架空层走吧。听，雨落在花坛里沙沙响。","想回去看看窗外的木棉树，每次下完雨叶子都特别亮。","我再等一会儿。你出门记得带伞。"},
  new[]{"课间","下节什么课？","在找什么？","去格物楼上实验课。我总记不住要往哪一头走。","我把水杯落在靠窗的桌子上了，希望还在。","等找到水杯我就得走啦。"},
  new[]{"下课路上","今天有活动吗？","你常去哪儿？","刚路过修业楼，架空层有棋艺社的摊位。","我喜欢在状元桥上站一会儿，能看到两边走廊的人。","下回见，我们再慢慢逛。"}
 };
 int Conversation(CampusStudents.Person p){
  if(p.act=="eat"||p.act=="dine"||place.Contains("食堂"))return 2;
  if(p.act=="watch"||place.Contains("礼堂"))return 3;
  if(place.Contains("图书馆"))return 1;
  if(p.seated)return p.act=="read"?1:p.act=="chat"?4:0;
  if(place.Contains("操场")||place.Contains("田径")||place.Contains("球场")||place.Contains("体育馆"))return 6;
  if(climate>1)return 8;
  if(place.Contains("聚清园")||place.Contains("状元桥"))return 7;
  if(place.Contains("走廊")||place.Contains("楼梯"))return 9;
  return (p.id&1)==0?5:10;
 }
 static readonly string[] openings={
  "嗨，来得正好！我正跟最后一道题较劲呢。","嗨，坐吧。翻书的时候轻一点就好。","嗨！你也来吃饭啦？","嘿，这儿。小声点，台上要开始了。","刚说到我们班的黑板报呢，你来得正好。",
  "嗨！你也刚下课吗？","嗨！要不要一起绕操场走一圈？","嗨！站在桥上吹会儿风吧。","嗨！雨下大了，你带伞了吗？","哎，你看到我的水杯了吗？","嗨，今天放学打算去哪儿？"
 };
 int lastQuestion;
 void Greet(CampusStudents.Person p){
  partnerId=p.id;lastQuestion=-1;
  int scene=Conversation(p);
  topic=chats[scene];Activity=topic[0];
  Line=greeted.Add(p.id)?openings[scene]:"又碰到你啦！刚才聊到哪儿了？";
  students.Talk(p.id,pos,true);walk.Wave();
  beforeYaw=yaw;beforePitch=pitch;beforeLens=lens;beforeFirst=first;
  velocity=Vector3.zero;lens=1;message="";hidden=false;Unlock();Fingers.Clear();
  LookAtPartner(.04f);
 }
 void LookAtPartner(float dt){
  if(!students.TryGet(partnerId,out var p)){EndTalk(false);return;}
  var d=p.head-pos;float r=Max(.32f,Sqrt(d.x*d.x+d.z*d.z));
  float aim=Atan2(d.x,-d.z),blend=1-Exp(-10*dt);
  yaw=LerpAngle(yaw*Rad2Deg,aim*Rad2Deg,blend)*Deg2Rad;
  if(!Sitting)playerYaw=LerpAngle(playerYaw*Rad2Deg,aim*Rad2Deg,blend)*Deg2Rad;
  pitch=Lerp(pitch,Clamp(Atan2((Sitting?.755f:1.57f)-d.y,r)+.18f,-.75f,.92f),blend);
 }
 public void Reply(int i){
  if(!Talking||i<0||i>1)return;
  Line=topic[lastQuestion==i?5:i+3];lastQuestion=i;
 }
 public void EndTalk(bool farewell){
  if(!Talking)return;
  if(farewell)Toast(Speaker+" · 回头见！");
  students.Talk(-1,pos);partnerId=-1;Fingers.Clear();
  yaw=beforeYaw;pitch=beforePitch;lens=beforeLens;first=beforeFirst;
  if(!Sitting)playerYaw=yaw;
  dist=Sitting?1.7f:zoom;
  holdSelection=0;FindTargets();
 }
}
