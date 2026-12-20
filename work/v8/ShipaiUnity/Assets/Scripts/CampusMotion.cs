using System;
using System.Collections.Generic;
using UnityEngine;
using static System.Math;

/// <summary>
/// The campus plan uses metres, +X east, +Y up and +Z south. Both the avatar
/// and the chase camera query the same oriented boxes, including live doors.
/// </summary>
public sealed class CampusMotion
{
    [Serializable]
    public class Block
    {
        public float x, z, w, d, lo, hi, c, s;
        public bool movable, disabled, cam;
    }

    const float Ground = .069f, Storey = 4.05f, Rise = .14f, SouthStep = 30.52f;
    const float Radius = .277f, CellSize = 8f;
    static readonly float StairCos = (float)Cos(34 * PI / 180);
    static readonly float StairSin = (float)Sin(34 * PI / 180);
    static readonly float GymCos = (float)Cos(.34);
    static readonly float GymSin = (float)Sin(.34);
    readonly Dictionary<int, List<Block>> grid = new Dictionary<int, List<Block>>();
    static int Cell(float v) => (int)Floor(v / CellSize);
    static int Key(int i, int j) => i * 1000 + j;

    [Serializable] public class Footprint
    {
        [Serializable] public class Slab { public Vector2[] points; }
        [Serializable] public class Arc { public float x,z,sn,c; }
        public float edge, landing, radius;
        public Slab[] polygons;
        public Arc[] balconies;

        public bool Contains(float x, float z)
        {
            // Wing-local t increases southward and v increases toward the courtyard.
            float t=z-3, v=38-Abs(x);
            if (v>=edge || (t>=landing && v>=1.4f)) return true;
            foreach (var slab in polygons)
            {
                var p=slab.points;
                bool inside=false;
                for (int j=0,k=p.Length-1;j<p.Length;k=j++)
                {
                    Vector2 a=p[k], b=p[j];
                    if ((a.y>v)!=(b.y>v) && t<a.x+(v-a.y)*(b.x-a.x)/(b.y-a.y)) inside=!inside;
                }
                if (inside) return true;
            }
            foreach (var arc in balconies)
            {
                float dx=x-arc.x,dz=z-arc.z;
                if (dx*dx+dz*dz<=radius*radius && dx*arc.sn+dz*arc.c<=.015f) return true;
            }
            return false;
        }
    }
    readonly Footprint footprint;
    public CampusMotion(CampusData data)
    {
        var blocks=data.blocks;
        footprint=data.wingFloor ?? throw new InvalidOperationException("Missing campus slab geometry");
        foreach (Block b in blocks)
        {
            // Include the sweep of each movable leaf. References stay valid
            // when its position, rotation or enabled state changes.
            float u = b.movable ? 1.84f : Abs(b.w * b.c) + Abs(b.d * b.s) + .45f;
            float v = b.movable ? 1.84f : Abs(b.d * b.c) + Abs(b.w * b.s) + .45f;
            int lastX = Cell(b.x + u), lastZ = Cell(b.z + v);
            for (int i = Cell(b.x - u); i <= lastX; ++i)
            for (int j = Cell(b.z - v); j <= lastZ; ++j)
            {
                int k = Key(i, j);
                if (!grid.TryGetValue(k, out var items)) grid[k] = items = new List<Block>();
                items.Add(b);
            }
        }
    }

    static bool InWell(float x, float z)
    {
        float t = z - 3, v = 38 - Abs(x);
        for (int i = 0; i < 5; ++i)
        {
            // The fifth room faces the courtyard, reversing both local axes.
            float u = i == 4 ? 10.04f + 10.49f - t : t + 20.24f - 11.57f * i;
            float h = i == 4 ? 7.78f - v : v;
            if (u < 2.85f || u > 8.48f || h > 2.26f) continue;
            if (h > -.311f - (u - 2.85f) * 1.799f / 3.10f &&
                h > -2.11f + (u - 5.95f) * 4.37f / 2.53f) return true;
        }
        return false;
    }

    // Resolve half-floor ties upward, compensating for the difference between
    // single-precision 4.05f and the original double-precision plan.
    static int RoundLevel(float n) => (int)Floor(n + .500001f);
    static int Nearest(float n, int last, int first = 0) =>
        Max(first, Min(last, RoundLevel(n)));
    static float Level(int j, bool north = false) =>
        j == 0 ? Ground : j * Storey + (north ? Rise : 0);

    static float? WingStairs(float x, float z, float prev)
    {
        const float Run = 3.85f, Width = 5.2f, Half = Width / 2;
        bool north = z <= 0;
        float start = north ? 37.1f : 37.8f, end = north ? 43 : 43.5f;
        float u = north ? -22.03f - z : z - 31.43f;
        float v = Abs(x) - start;
        float landing = (Ground + Level(1, north)) * .5f;
        if (north && prev < landing + .29f)
        {
            // The ground-floor flight reaches diagonally into the open arcade.
            float dv = v - Run, du = u - 1.37f;
            float along = StairCos * dv + StairSin * du;
            float across = StairCos * du - StairSin * dv;
            if (Abs(across) < 1.165f && along >= -4.4f && along <= 0)
                return landing + (landing - Ground) * along / 4.4f;
            if (u < Half && u >= 0 && Abs(x) <= end && dv >= -.76f && along >= 0)
                return landing;
            if (u < Half || v < 0) return null;
        }
        if (Abs(x) < 36.6f || Abs(x) > end || u < 0 || u > Width) return null;
        if (v <= 0) return Level(Nearest(prev / Storey, 5), north);
        float progress = v >= Run ? .5f : v / (2 * Run);
        if (u >= Half) progress = 1 - progress;
        int j = Nearest(prev / Storey - progress, 4);
        float floor = Level(j, north);
        return floor + (Level(j + 1, north) - floor) * progress;
    }

    static float? Science(float x, float z, float prev)
    {
        float a = Abs(x), v = z + 51;
        if (prev > 3.75f && prev < 4.55f)
        {
            if (a >= 25.28f && a <= 49.35f && z >= -41.01f && z <= -38.9f) return Storey;
            if (a >= 25.28f && a <= 27.62f && z >= -42.4f && z < -41) return Storey;
            if (a >= 33.23f && a <= 35.77f && z >= -38.9f && z <= -34)
                return Storey + Rise * (z + 38.9f) / 4.9f;
        }
        // Mirrored halls. +depth is towards Gewu. At the back, the two
        // flights turn outwards beside the windows to the suspended gallery.
        // Source dimensions in src/lecturePlan.js.
        float depth = 39 - a, side = Abs(v);
        if (Abs(depth) <= 10.5f && side <= 10)
        {
            if (depth < -8.48f) return 2.409f + 2.7f * Mathf.Clamp01((side - 4.05f) / 4.28f);
            if (prev > 3.75f && depth < -3)
                return 5.109f + (side >= 8.26f ? 0 : .18f * Max(0, Min(3, (int)Floor((-4.65f - depth) / .885f + .000005f))));
            if (side <= 7.15f && depth >= 6.5f)
                return .589f + (depth >= 6.94f && side <= 6.71f ? .16f : 0);
            return .429f + .18f * Max(0, Min(11, (int)Floor((4 - depth) / 1.025f + .000005f)));
        }
        if (side > 10 && side <= 11.6f && Abs(depth - 5.5f) <= 1.8f)
            return Ground + .36f * Mathf.Clamp01((11.6f - side) / 1.2f);
        if (prev < 1 && v > 5.48f && v < 8.96f && a < 5.82f && (v >= 6.03f || a <= 1.31f))
            return Ground + .303f * Min(1, Min((v - 5.48f) / .92f, (8.96f - v) / 1.02f));
        if (prev > 3.6f && v > 6 && v < 8.955f && a < 28.1f)
            return Level(Nearest(prev / Storey, 4, 1));
        if (v < -7.64f || v > 6.09f || a > 28.12f) return null;
        // First climb out from the centre, then turn toward the entrance.
        float progress;
        if (a >= 1.65f && a <= 9.4f && v <= -4.2f)
            progress = .5f * Min(1, (a - 1.65f) / (6.36f - 1.65f));
        else if (a >= 6.36f && a <= 9.4f && v <= .82f)
            progress = .5f + .5f * (v + 4.2f) / (.82f + 4.2f);
        else return Level(Nearest(prev / Storey, 4));
        int j = Nearest(prev / Storey - progress, 3);
        return Level(j) + (Level(j + 1) - Level(j)) * progress;
    }

    static float? Sports(float x, float z, float prev)
    {
        x += 84;
        z += 42;
        if (Abs(x)>32 || Abs(z)>41) return null;
        float u=GymCos*x+GymSin*z, v=GymCos*z-GymSin*x;
        if (u>=14.83f && u<=18.25f && v<=4 && v>=-19.52f)
        {
            float d=4-v, i=Min(2,(int)Floor(d/8.44f));
            float y=Ground+(12.15f-Ground)*(i+Min(1,(d-i*8.44f)/6.64f))/3;
            if(Abs(prev-y)<.54f) return y;
        }
        if (prev<1 && Abs(v)<11.2f && u>=16.37f && u<21.785f)
        {
            if(u>21.155f)return .465f-(u-21.155f)*(.465f-Ground)/.63f;
            if(u>18.35f)return .465f;
            if(Abs(Abs(v)-6.86f)<=2.02f)return Ground+.396f*(u-16.37f)/1.98f;
        }
        if(prev<10||Abs(u)>18.7f||Abs(v)>34.8f)return null;
        const float Hall=12.15f, Deck=13.345f, Gallery=18.25f;
        u=Abs((u+1.4f)/.79f);
        v/=.79f;
        if(u>18||Abs(v)>34||v>=-18.74f)return Hall;
        if(v> -20.95f) return u<2.75f?Hall+(-18.74f-v)*(Deck-Hall)/2.21f:Hall;
        if(u>=14.65f&&v>=-32.15f&&v< -25.75f)return Deck+(Gallery-Deck)*(v+32.15f)/6.4f;
        if(u>=11.42f&&v>=-25.75f&&v<=-22.36f&&prev>17)return Gallery;
        return Deck;
    }

    static float? International(float x, float z, float prev)
    {
        float u=x-119, v=z-30;
        if(x<101 && x>=94.55f && Abs(v)<3.5f) return Ground+.12f*Min(3,(int)Floor((x-94.55f)/.38f));
        if(u< -18||u>57.3f||v< -7.3f||v>7.15f)return null;
        float Story(int i)=>i>0?i*Storey:.429f;
        if(u<.5f && u>=-6.45f && v< -2 && v> -6.85f){
            float q=Min(.5f,(.5f-u)/9.8f);
            if(v< -4.425f) q=1-q;
            int j=Nearest(prev/Storey-q,1);
            if(prev>7.95f && v>=-4.425f && u>-.2f)return 8.1f;
            return Story(j)+(Story(j+1)-Story(j))*q;
        }
        return Story(Nearest(prev/Storey,2));
    }

    // Same mirrored two-flight stair and seven levels as src/dorm.js.
    static float? Dormitory(float x, float z, float prev)
    {
        if (x < 97.96f || x > 182.04f) return null;
        const float pitch=3.3f, start=1.86f, run=3.96f;
        bool north = z < -17.5f;
        float u=north ? x-140 : 140-x, v=north ? z+33 : -2-z;
        if(v < -5.87f || v > 6.84f) return null;
        float j=(prev-Ground)/pitch;
        if(Abs(u)<2.2f && v<start)
        {
            float q=Min(.5f,(start-v)/(2*run)), progress=u<0 ? q : 1-q;
            return Ground+pitch*(Nearest(j-progress,5)+progress);
        }
        return Ground+pitch*Nearest(j,6);
    }

    // Keep the raised west court and the six-storey office wing in sync with src/westPlan.js.
    internal const float WestPlaza = 2.229f, LibraryFloor = 2.469f, WestStorey = 3.8f;
    internal static int WestLevel(float y) => 1 + RoundLevel((y - WestPlaza) / WestStorey);

    static float? WestHeight(float x, float z, float prev)
    {
        if (x > -67.45f || x < -124.1f || z < 1.85f || z > 83) return null;
        if (z < 28.8f && x <= -74.9f && x >= -113.1f)
            return WestPlaza + (LibraryFloor - WestPlaza) * Mathf.Clamp01((28.8f - z) / .8f);
        if (x >= -74 && z >= 28.8f && z <= 37.8f)
            return Ground + 2.16f * Mathf.Clamp01((-67.5f - x) / 6.5f);
        if (x <= -74 && x >= -113.1f && z >= 27.9f && z < 39) return WestPlaza;

        const float Diagonal = .7071067812f;
        float v = (x + z + 14) * Diagonal, u = (x - z + 151) * Diagonal;
        if (v >= 0 && v <= 8.9f && Abs(u) < 6.2f)
            return WestPlaza - 2.16f * Mathf.Clamp01((v - 3.3f) / 5.4f);
        if (x > -74 || z < 39 || z > 77.1f || v > .12f || (x < -113.1f && z < 49)) return null;
        if (z < 55.5f || x > -101.9f) return WestPlaza;

        float level = (prev - WestPlaza) / WestStorey;
        if (x >= -115.9f && x <= -111.6f && z >= 57 && z <= 62.45f)
        {
            // Walk north up the east flight, turn on the half landing, and return south.
            float flight = z <= 58.95f ? 1 :
                x >= -113.75f ? Mathf.Clamp01((62.45f - z) / 3.5f) :
                1 + Mathf.Clamp01((z - 58.95f) / 3.5f);
            int lower = Nearest(level - .5f * flight, 4);
            return WestPlaza + WestStorey * lower + 1.9f * flight;
        }
        return WestPlaza + WestStorey * Nearest(level, 5);
    }

    public float Height(float x, float z, float prev)
    {
        float? west = WestHeight(x, z, prev);
        if (west.HasValue) return west.Value;
        float a = Abs(x);
        if (a < 1.67f && Abs(z) < 11.92f)
        {
            float t = z / 10.9f;
            return .06f + Max(0, 1 - t * t) * .99f + Min(.42f, (11.92f - Abs(z)) * .42f);
        }
        float? surface = Dormitory(x,z,prev) ?? International(x, z, prev) ?? Sports(x, z, prev) ?? Science(x, z, prev) ?? WingStairs(x, z, prev);
        if (surface.HasValue) return surface.Value;
        if (prev > 3.6f)
        {
            float level = Storey * RoundLevel(prev / Storey);
            if(a<32 && z>=37.32f && z<=48.6f)return level;
            if (a >= 25.5f && a <= 36.66f && z >= -34.03f && z <= -21.92f) return level + Rise;
            if (z > -22.12f && z < SouthStep &&
                (a >= 32.39f || (a > 18.6f && z > 7.34f)) && footprint.Contains(x,z)) return level + Rise;
            if ((a >= 26.37f && a <= 36.68f && z >= SouthStep && z < 41.14f) ||
                (a >= 36.52f && a <= 42.35f && z >= 36.56f && z < 42.63f) ||
                (z >= 37.32f && z <= 39.84f && a < 26.59f)) return level;
        }
        return Ground;
    }

    public void Step(ref Vector3 p, float dx, float dz)
    {
        int count = Max(1, (int)Ceiling(Sqrt(dx * dx + dz * dz) / .09));
        for (int i = 0; i < count; ++i) Move(ref p, dx / count, dz / count);
    }

    void Move(ref Vector3 p, float dx, float dz)
    {
        float x = p.x + dx, z = p.z + dz, y = Height(x, z, p.y);
        for (int pass = 0; pass < 2; ++pass)
        {
            if (!grid.TryGetValue(Key(Cell(x), Cell(z)), out var boxes)) break;
            foreach (Block b in boxes)
            {
                if (b.disabled || y + .18f >= b.hi || y + 1.73f <= b.lo) continue;
                float u = (x - b.x) * b.c - (z - b.z) * b.s;
                float v = (x - b.x) * b.s + (z - b.z) * b.c;
                float du = b.w + Radius - Abs(u), dv = b.d + Radius - Abs(v);
                if (du <= 0 || dv <= 0) continue;
                if (du < dv)
                {
                    if (u < 0) du = -du;
                    x += du * b.c;
                    z -= du * b.s;
                }
                else
                {
                    if (v < 0) dv = -dv;
                    x += dv * b.s;
                    z += dv * b.c;
                }
            }
        }
        y = Height(x, z, p.y);
        if (y > 3.3f && InWell(x, z)) return;
        if (Abs(p.y - y) < .36f) p = new Vector3(x, y, z);
    }

    static float Nonzero(float v) => v == 0 ? .000001f : v;

    // Short interaction rays stay within the neighbouring grid cells. Unlike
    // the chase camera, these must also stop at thin glass and closed doors.
    public bool ClearSight(Vector3 p, Vector3 end)
    {
        var dir=end-p;
        int ix=Cell(p.x), iz=Cell(p.z);
        for(int i=ix-1;i<=ix+1;i++)
        for(int j=iz-1;j<=iz+1;j++)
        {
            if(!grid.TryGetValue(Key(i,j),out var boxes))continue;
            foreach(var b in boxes)
            {
                if(b.disabled || b.hi<Min(p.y,end.y) || b.lo>Max(p.y,end.y))continue;
                float u=(p.x-b.x)*b.c-(p.z-b.z)*b.s, v=(p.x-b.x)*b.s+(p.z-b.z)*b.c;
                float du=Nonzero(dir.x*b.c-dir.z*b.s), dv=Nonzero(dir.x*b.s+dir.z*b.c), dy=Nonzero(dir.y);
                float x1=(-b.w-u)/du,x2=(b.w-u)/du,z1=(-b.d-v)/dv,z2=(b.d-v)/dv;
                float y1=(b.lo-p.y)/dy,y2=(b.hi-p.y)/dy;
                float start=Max(Max(Min(x1,x2),Min(z1,z2)),Max(.002f,Min(y1,y2)));
                float finish=Min(Min(Max(x1,x2),Max(z1,z2)),Min(.998f,Max(y1,y2)));
                if(start<finish)return false;
            }
        }
        return true;
    }

    // Trace from the eye-level pivot against expanded boxes in nearby cells.
    public float Limit(Vector3 p, Vector3 dir, float dist, bool seated=false)
    {
        int ix = Cell(p.x), iz = Cell(p.z);
        float uy = Nonzero(dir.y);
        for (int i = ix - 1; i <= ix + 1; ++i)
        for (int j = iz - 1; j <= iz + 1; ++j)
        {
            if (!grid.TryGetValue(Key(i, j), out var boxes)) continue;
            foreach (Block b in boxes)
            {
                if (seated && b.hi<=p.y+.19f && b.lo<p.y-.3f) continue;
                if (b.disabled || !b.cam || b.hi < p.y - 4 || b.lo > p.y + 5) continue;
                float u = (p.x - b.x) * b.c - (p.z - b.z) * b.s;
                float v = (p.x - b.x) * b.s + (p.z - b.z) * b.c;
                float ux = Nonzero(dir.x * b.c - dir.z * b.s);
                float uz = Nonzero(dir.x * b.s + dir.z * b.c);
                float x1 = (-b.w - .137f - u) / ux, x2 = (b.w + .137f - u) / ux;
                float z1 = (-b.d - .137f - v) / uz, z2 = (b.d + .137f - v) / uz;
                float y1 = (b.lo - .15f - p.y) / uy, y2 = (b.hi + .15f - p.y) / uy;
                float entry = Max(Max(Min(x1, x2), Min(z1, z2)), Min(y1, y2));
                float exit = Min(Min(Max(x1, x2), Max(z1, z2)), Max(y1, y2));
                if (exit > 0 && entry < exit && entry < dist) dist = Max(0, entry - .05f);
            }
        }
        return dir.y < 0 ? Min(dist, 1.35f / -dir.y) : dist;
    }
}
