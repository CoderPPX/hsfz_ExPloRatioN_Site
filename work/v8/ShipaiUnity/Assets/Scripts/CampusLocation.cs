using UnityEngine;
using static System.Math;

/// <summary>Campus labels and discovery IDs in the original plan coordinates.</summary>
public static class CampusLocation
{
    static string WestPlace(float x, float z, float y, out int id)
    {
        id = -1;
        if (x > -60 || z < 1 || z > 85) return null;
        if (x >= -113.15f && x <= -74.88f && z >= 1.85f && z <= 28.06f)
        {
            id = 6;
            return x > -89.4f && z > 18 ? "图书馆 · 入馆大厅" : "图书馆 · 阅览室";
        }
        if (x >= -74 && x <= -67.5f && z >= 28.8f && z <= 37.8f) return "图书馆 · 大台阶";
        if (x >= -113.15f && x <= -74 && z > 28 && z < 39) return "图书馆 · 门前平台";
        if (x < -104 && x >= -111.3f && z > 40 && z < 48.3f) { id = 25; return "聚菁园 · 咖啡屋"; }
        if (x >= -104 && x <= -84 && z >= 39 && z <= 62 && x + z <= -27)
        {
            id = 25;
            return "聚菁园";
        }
        if (y > 1.98f && x <= -74 && x >= -124 && z >= 39 && z <= 79)
        {
            id = 24;
            int level = CampusMotion.WestLevel(y);
            bool room = x >= -120.8f && x <= -102.8f && z >= 65.75f && level >= 4;
            string zone = room ? (level == 4 ? "408 会面室" : (level == 5 ? "513" : "605") + " 会议室") :
                z < 55 ? "北门厅" : x < -101 ? level + "F 西翼" : "大厅";
            return "德政楼 · " + zone;
        }
        return x < -60 && z < 39 ? "图书馆旁" : null;
    }

    public static string Get(CampusData data, Vector3 p, out int id)
    {
        float x = p.x, y = p.y, z = p.z, a = Abs(x);
        string west = WestPlace(x, z, y, out id);
        if (west != null) return west;
        int floor = (int)Floor(y / 4.05f + .500001f) + 1;
        bool east = x > 0;
        string wing = east ? "致知楼" : "修业楼";
        string side = east ? "东 " : "西 ";
        string north = east ? "东北" : "西北", south = east ? "东南" : "西南";
        const float Step = 30.52f;

        if (y > 3.9f)
        {
            foreach (var door in data.balconies)
            {
                if (!door.Outside(p)) continue;
                id = east ? 4 : 3;
                return side + (floor * 100 + door.i + 1) + " · 小阳台";
            }
        }
        if(z>=39.75f && z<48.4f && a<32 && (floor==5 || (floor==2 && x>16))){
            id=a<16?21:22;
            return "进德楼 · "+floor+"F "+side+(id==21?"物理实验室":"教师办公室");
        }
        if(x>=94.55f && x<101 && Abs(z-30)<7){id=23;return "奥翔楼 · 西门";}
        if(x>=61 && x<94.55f && z>=17 && z<49){id=-1;return x>90&&Abs(z-25)<2?"奥翔楼 · 花坛边":"奥翔楼 · 校友园";}
        if(x>=101 && x<=176 && z>=23 && z<=37.4f){
            id=23;
            string area="大堂";
            if(floor==1 && x<105.7f)area="门厅";
            else if(z<33 && x>125.25f)area=floor==3?"讲学厅":floor==1?"iStudy":"国际部课室";
            else if(z<33 && x<112.55f)area=floor==2?"国际部课室":"国际部办公室";
            else if(z<28)area="楼梯";
            return "奥翔楼 · "+floor+"F "+area;
        }
        float u=.942755f*(x+84)+.333487f*(z+42), v=-.333487f*(x+84)+.942755f*(z+42);
        if(u>=14.8f && u<=18.3f && v>=-19.52f && v<=4 && y>.08f && y<12.15f)
            return "体育馆 · 大楼梯";
        if(y<1 && u>=-16 && u<=18.65f && Abs(v)<21){
            id=17;
            return u>13?"体育馆 · 一楼门厅":"体育馆 · 首层球场";
        }
        if(y>3.91f && y<4.35f && z<-34 && z>-42.4f && a>=25.28f && a<49.55f){id=5;return "格物楼 · 二层连廊";}
        if (a >= 28.5f && a <= 49.5f && z >= -61 && z <= -41)
        {
            id = east ? 20 : 18;
            return east ? "格物楼 · 东阶梯教室" : "格物楼 · 西阶梯教室";
        }
        if (y > 3.7f && z >= -44.97f && z <= -42.1f && a < 28.1f)
        {
            id = 5;
            return "格物楼 · " + floor + "F 外廊";
        }
        if (y > 10 && Abs(x + 84) < 31 && Abs(z + 42) < 40)
        {
            id = 12;
            return "体育馆 · 四楼礼堂";
        }
        if (z <= -22 && z >= -34 && a > 25.4f && a < 43.03f && !(y < .15f && a < 32.4f && z < -31))
            return north + (a > 36.58f ? "楼梯" : a < 32.4f ? "卫生间" : "走廊") + " · " + floor + "F";
        if (z >= Step && z <= 42.57f && a >= 26.41f && a <= 43.54f)
        {
            if (a > 36.58f && a < 42.23f && z > 36.61f && y > 3.6f)
            {
                id = east ? 14 : 15;
                return south + "小办公室 · " + floor + "F";
            }
            id = east ? 9 : 10;
            string area = a > 36.58f && z >= 31.43f && z < 36.64f ? "楼梯" :
                a < 30.56f && Abs(z - 32.8f) < 2.27f ? "电梯" : "连接厅";
            return south + area + " · " + floor + "F";
        }

        int room = -1;
        if (y > 3.8f && z > -22.06f && z < Step)
            foreach (var r in data.rooms)
                if (r.Inside(p)) { room = r.i; break; }
        if (y > 3.8f && z >= 23.53f && z < Step && a >= 24.62f && a < 36.7f && room < 0)
            return south + "花坛前厅 · " + floor + "F";
        if (y > 3.95f && z >= 37.3f && z < 40 && a < 26.42f)
        {
            id = 2;
            return "进德楼 · " + floor + "F 连廊";
        }
        if (y > 3.9f && a >= 18.5f && a < 49.8f && z > -22.06f && z < 28.06f)
        {
            if (room >= 0)
            {
                id = east ? 4 : 3;
                var row = data.rooms[(east?5:0)+room].classes;
                var label = floor>=2 && row!=null && floor-2<row.Length ? row[floor-2] : "";
                return wing+" · "+side+(100*floor+room+1)+(string.IsNullOrEmpty(label)?"":"  "+label);
            }
            if (a > 26 || z > 7.34f)
                return wing + " · " + floor + "F " + (a > 35.72f || a < 32.54f ? "教室短廊" : "公共走廊");
        }
        if (y < 1 && a >= 6.78f && a < 32 && z > 37.25f && z < 40.73f)
        {
            id = 2;
            return "进德楼 · 首层北走廊";
        }
        if (y < 3.91f && a > 36.6f && a < 43 && z > -22 && z < -19.87f) return north + " · 首层斜梯";
        if (a >= 31 && a < 45 && z > -22 && z < 28) return wing + " · 架空层";
        if (x < -60 && z > 0 && z < 1) return "图书馆前";
        if (x >= 62.85f && x <= 81.1f && z >= -97.1f && z <= -71.9f) { id = -1; return "气排球场"; }
        if (z < -60 && x < 82) { id = 7; return "田径运动场"; }
        if (z > 92 && x < -32 && z < 115) { id = 8; return "室外球场"; }
        if (x < -49 && x > -74 && z < -17 && z > -48) return "体育馆 · 入口广场";
        if (x < -55 && z < 0) return "体育馆旁";
        if (x < -67 && z >= 35) return "德政楼旁";
        float dU=z+70,dV=130-x;
        if(dU>=-31.1f && dU<=21.1f && dV>=-13.5f && dV<13.5f){
            id=13;
            return "师生食堂 · "+(dU>5.5f&&dV<8.5f?"右侧餐室":dU>5.5f?"露天餐区出口":dU< -4?"售餐区":"一楼过厅");
        }
        if(dU>=21 && dU<31 && dV>-12 && dV<14){id=13;return "师生食堂 · 宿舍旁露天餐区";}
        if(dV>=13.5f && dV<=41.5f && dU>=-31.1f && dU<=4.5f){
            id=13;
            string section=dV>=32?(dU<-23?"小餐厅":dU<-6.9f&&dU>=-16.1f?"小卖部":"露天餐区"):
                dU<-26.35f?"回收走廊":dU<-6.3f?"大餐厅":dU<-2&&dV>19?"洗手台":"门前";
            return "师生食堂 · "+section;
        }
        if(dV>41.5f && dV<49 && Abs(dU+11.5f)<5){id=13;return "师生食堂 · 小卖部门前";}
        if (x > 90 && z < -47) return z < -99 ? "北区" : "师生食堂";
        if (x >= 98 && x <= 182)
        {
            bool northDorm = z < -17.5f;
            float along = northDorm ? z+33 : -2-z, offset = Abs(x-140);
            if(along > -5.87f && along < 6.84f)
            {
                int story = 1+(int)Floor((y-.069f)/3.3f+.500001f);
                bool inside = offset>2.245f && offset<38.165f && along<4.55f;
                string tag = inside ? (along< -3.16f ? "阳台" :
                    (story==1 && northDorm && Abs(x-108.57f)<2.22f ? "宿舍样间" : "宿舍")) :
                    offset<2.245f && along<4.55f ? "楼梯" : "走廊";
                id = inside ? 19 : 11;
                return "自华园 · "+(northDorm?"北楼":"南楼")+story+"F · "+tag;
            }
        }
        if (x > 90 && z < 40) { id = 11; return "自华园"; }
        if (x > 82 && z >= 40) return "游泳馆旁";
        if (a < 28.1f && z < -44.91f && z > -58.65f)
        {
            bool lab = a > 10.54f;
            bool stairs = ((z < -55.2f && a > 1.65f) || (z < -50.18f && a > 6.36f)) && a < 9.4f;
            id = lab && floor!=5 ? 16 : 5;
            return "格物楼 · " + floor + "F " + (lab ? (east ? "东" : "西") + (a < 19.24f ? "一" : "二") + (floor==5?"生物实验室":"化学实验室") : stairs ? "折梯" : "中厅");
        }
        if (z < -31 && a < 53) return "格物楼前";
        if (a < 32 && z > 37.25f && z < 51) { id = 2; return "进德楼 · 首层穿堂"; }
        if (a < 25 && z > 91) { id = 1; return "石牌校区正门"; }
        if (a < 42 && z > 51) return "进德广场";
        if (a < 26 && z > -32 && z <= 37.25f)
        {
            id = 0;
            return a < 2 && Abs(z) < 12 ? "状元桥" : "聚清园";
        }
        return east ? "东校道" : "西校道";
    }
}
