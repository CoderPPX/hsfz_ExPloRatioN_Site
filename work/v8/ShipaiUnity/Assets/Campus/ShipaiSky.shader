Shader "Shipai/Sky"
{
    Properties
    {
        [Enum(Sun,0,Sunset,1,Shower,2,RainyNight,3)] _Climate ("Weather", Float) = 0
        [HideInInspector] _WaterLayer ("Water mesh", Float) = 0
    }
    SubShader
    {
        Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" }
        Cull Off
        ZWrite Off
        ZTest LEqual
        Blend SrcAlpha OneMinusSrcAlpha
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.5
            #include "UnityCG.cginc"

            float _Climate, _WaterLayer;
            float4 _ShipaiClimate;

            struct appdata
            {
                float4 vertex : POSITION;
                float2 corner : TEXCOORD0;
                float2 kind : TEXCOORD1;
            };
            struct interpolators
            {
                float4 pos : SV_POSITION;
                float3 world : TEXCOORD0;
                float4 data : TEXCOORD1;
            };

            float3 working(float3 rgb)
            {
                #if defined(UNITY_COLORSPACE_GAMMA)
                return saturate(rgb);
                #else
                return GammaToLinearSpace(saturate(rgb));
                #endif
            }
            // Vectorized lattice noise keeps the same elongated evening cloud
            // banks as the view looking west from room 505.
            float mist(float2 p)
            {
                float2 cell = floor(p), u = frac(p);
                float4 x = frac((cell.x + float4(0,1,0,1))*.1031);
                float4 y = frac((cell.y + float4(0,0,1,1))*.0973);
                float4 d = x*(y+33.33) + y*(x+19.19);
                float4 c = frac((x+d)*(y+d));
                u = u*u*(3.-2.*u);
                float2 t = lerp(c.xz,c.yw,u.x);
                return lerp(t.x,t.y,u.y);
            }
            float3 evening(float3 n)
            {
                float3 sun = normalize(float3(-214,58,-24));
                float h = saturate(n.y), d = length(n-sun);
                float west = saturate(dot(n.xz,normalize(sun.xz)));
                float glow = exp(-3.8*d);
                float3 horizon = lerp(float3(.97,.65,.67),float3(1,.851,.591),west*west);
                float3 pink = lerp(float3(.86,.568,.718),float3(1,.707,.632),west);
                float3 sky = lerp(horizon,pink,smoothstep(0.,.265,h));
                sky = lerp(sky,float3(.509,.455,.711),smoothstep(.16,.62,h));
                sky = lerp(sky,float3(.209,.289,.528),smoothstep(.46,.99,h));
                sky += float3(.20,.25,.129)*glow;

                float2 p = float2(.986*n.x-.166*n.z,.166*n.x+.986*n.z)/(h+.084);
                float2 a = p*float2(2.8,.62)+float2(8.37,-5.68);
                float warp = mist(p*1.22+float2(3.16,1.85));
                a.x += 1.04*warp;
                float layer = .50*mist(a)+.237*mist(a*2.23+6.7)+.15*mist(a*4.94-3.18)
                            + .073*mist(a*9.38)+.04*mist(a*19.1+8.);
                float f = layer+.094*(warp-.5);
                float cover = smoothstep(.427,.663,f)*smoothstep(.038,.18,h);
                float shade = smoothstep(.488,.762,f+.102*h);
                float3 edge = lerp(float3(1,.72,.806),float3(1,.828,.64),west);
                float3 deep = lerp(float3(.428,.321,.581),float3(.75,.438,.547),west*(1.-h));
                float3 cloud = lerp(edge,deep,shade)+glow*float3(.23,.245,.145);
                sky = lerp(sky,cloud,cover*.93);
                sky += float3(.22,.295,.166)*exp(-20.*d)*(1.-.68*shade);
                float disk = 1.-smoothstep(.013,.0165,d);
                return lerp(sky,float3(1,.996,.864),disk*(1.-.76*shade));
            }
            float3 skyDome(float3 n)
            {
                float h = saturate(n.y);
                float2 p = n.xz/(h+.11)*3.4 + _ShipaiClimate.w*float2(-.0025,.0008);
                p+=.39*float2(mist(p*.87),mist(p*.93+18.));
                float f = .508*mist(p)+.244*mist(p*2.32)+.142*mist(p*4.82)+.077*mist(p*11.7)
                        +.043*mist(p*22.9)+.027*mist(p*47.1);
                float3 col = lerp(float3(.79,.913,1),float3(.155,.515,.84),saturate(pow(h,.62)*1.3));
                float relief=smoothstep(.39,.71,.73*mist(p+float2(.13,-.165))+.27*mist(p*2.32+.19));
                float3 cloud=lerp(float3(1.,.991,.958),float3(.703,.78,.879),relief*.83);
                col = lerp(col,cloud,smoothstep(.454,.65,f)*smoothstep(.027,.237,h)*.94);
                float k = saturate(dot(n,normalize(float3(109,186,102))));
                col += float3(1,.81,.5)*(.27*pow(k,12.)+.5*pow(k,255.));
                if (_Climate > 2.5) col = float3(.038,.068,.122)+.065*f-.032*h;
                else if (_Climate > 1.5) col = float3(.61,.69,.77)+.21*f-.094*h;
                else if (_Climate > .5) col = evening(n);
                return col;
            }

            // All weather masks use the original east / south ground coordinates.
            float2 gym(float2 p)
            {
                p += float2(84,42);
                return float2(.942755*p.x+.333487*p.y,-.333487*p.x+.942755*p.y);
            }
            float2 fromGym(float2 p)
            {
                return float2(.942755*p.x-.333487*p.y,.333487*p.x+.942755*p.y)-float2(84,42);
            }
            float2 track(float2 p)
            {
                p -= float2(4,-140);
                return float2(.771246*p.x+.636537*p.y,-.636537*p.x+.771246*p.y);
            }
            bool within(float2 p, float2 center, float2 extent)
            {
                return all(abs(p-center)<extent);
            }
            float roof(float2 p)
            {
                float2 wing = float2(abs(p.x),p.y);
                if (within(wing,float2(39,3),float2(10.6,25.75)) ||
                    within(wing,float2(26.5,17.7),float2(7.5,10.4)) ||
                    within(wing,float2(34.5,-28),float2(9.8,6.54)) ||
                    within(wing,float2(37.65,34),float2(11.67,7.5)) ||
                    within(p,float2(0,44),float2(33,7.6))) return 25.2;
                if (within(p,float2(0,-51),float2(29,7.65))) return abs(p.x)<13.7 ? 20.6 : 16.5;
                if (within(wing,float2(34.5,-36.5),float2(1.32,2.7)) || within(wing,float2(26.45,-41.25),float2(1.31,1.42))) return 7.5;
    if (within(wing,float2(39.,-51.),float2(11.1,11.7))) return 11.7;
                if (within(p,float2(-94,15),float2(19.52,13.44))) return 13.5;
                if (within(p,float2(-73.8,15),float2(1.44,4.22))) return 4.6;
                if (within(p,float2(0,-42.8),float2(6,1.77))) return 4.;
                float2 g = gym(p);
                if (abs(g.x)<19.62 && abs(g.y)<35.6) return 28.4;
                if (g.x>18. && g.x<23.98 && abs(g.y)<12.35) return 9.5;
                if (within(track(p),float2(53,0),float2(9.3,16.7))) return 9.7;
                if (within(p,float2(-99,60),float2(26.5,20.7))) return 27.;
                if (within(p,float2(97,54),float2(10,17))) return 23.;
                if (within(p,float2(156,62),float2(41,18.7))) return 16.;
                if (within(p,float2(142.8,-70),float2(26.4,21.3))) return 13.;
                if (within(p,float2(113.75,-74),float2(3,10.9))) return 8.5;
                if (within(p,float2(107.25,-88.6),float2(9.6,12.94))) return 4.;
    if (within(p,float2(121.95,-96),float2(5.65,5.04))) return 4.;
                if (within(p,float2(94,-97),float2(4.11,4.12))) return 4.;
                if (within(p,float2(93.325,-81.5),float2(4.84,4.62))) return 3.8;
                if (within(p,float2(108.2,-61.43),float2(3.84,4.19))) return 3.6;
                if (within(p,float2(104.55,-75.7),float2(6.4,0.96))) return 2.72;
                if (abs(p.x-140.)<42.5 && min(abs(p.y+2.),abs(abs(p.y+1.5)-31.5))<6.) return 24.;
                if (within(p,float2(0,102),float2(14.4,1.6))) return 7.4;
                if (abs(p.x)<2.1 && abs(p.y)<11.9) return 1.55;
                return 0.;
            }
            float surface(float2 p)
            {
                float2 g = gym(p);
                float r = length(p);
                if (r<14.5) return r<8.1 ? .098 : .087;
                if (abs(g.y)<14.5 && g.x>19.2 && g.x<30.75) return .1;
                if (within(p,float2(0,0),float2(51,56.5))) return max(abs(p.x),abs(p.y))<15.4 ? .079 : min(abs(p.x),abs(p.y))<2.9 ? .067 : .047;
                if (within(p,float2(-5.86,85.66),float2(6.94,10.86))) return .083;
                if (within(p,float2(0,78),float2(15.5,43.5))) return .072;
                if (within(track(p),float2(0,0),float2(45,76))) return .082;
                return .028;
            }

            interpolators vert(appdata v)
            {
                interpolators o;
                o.data = float4(v.corner,v.kind.x,1.);
                if (_WaterLayer < .5)
                {
                    o.world = v.vertex.xyz*float3(1,1,-1);
                    o.pos = UnityObjectToClipPos(v.vertex);
                    return o;
                }
                float3 seed = v.vertex.xyz;
                float3 eye = _WorldSpaceCameraPos*float3(1,1,-1);
                float3 rightAxis = UNITY_MATRIX_V[0].xyz*float3(1,1,-1);
                float3 upAxis = UNITY_MATRIX_V[1].xyz*float3(1,1,-1);
                float2 st = v.corner;
                float kind = v.kind.x;
                float t = _ShipaiClimate.w;
                bool wet = _Climate>1.5;
                float3 p = 0;
                if (kind < .5 && wet && eye.y<40.)
                {
                    // The two concentric volumes wrap around the viewer without
                    // translating the falling drops when the player turns.
                    float k = frac(seed.y*417.39);
                    float span = seed.x<.33 ? 64. : 29.;
                    float3 cell = float3(span,16.,span);
                    float3 speed = float3(.63+seed.z*.16,-7.1-3.4*k,.14);
                    float3 delta = (frac(float3(frac(seed.x*19.1),seed.yz)+(speed*t-eye)/cell+.5)-.5)*cell;
                    p = eye+delta;
                    float fade = 1.-smoothstep(.33,.49,length(delta.xz)/span);
                    float tail = .5+.5*st.y;
                    o.data.w = (.27+k*.28)*lerp(1.,.09,tail)*fade*smoothstep(.75,2.5,length(delta))*
                            smoothstep(0.,.16,p.y-max(.089,roof(p.xz)))*(1.-smoothstep(6.3,7.95,abs(delta.y)));
                    p -= speed*tail*(.018+.014*k);
                    p += rightAxis*st.x*(.003+length(delta)*.00064);
                }
                else if (kind >= .5 && kind < 1.5 && wet && eye.y<22.)
                {
                    float now = seed.z+t*(1.17+seed.y*.68);
                    float age = frac(now);
                    float2 rel = (frac(seed.xy+floor(now)*float2(.3127,.771)-eye.xz/25.+.5)-.5)*25.;
                    float2 center = eye.xz+rel;
                    float r = length(center);
                    bool pond = r<14.5 || (abs(gym(center).y)<14.5 && abs(gym(center).x-26.)<4.7);
                    float sz = (.025+age*(.084+.043*seed.x))*(pond ? 1.7 : 1.);
                    p.xz = center+st*sz;
                    p.y = surface(center);
                    o.data.w = (pond ? .55 : .35)*(1.-age)*(1.-smoothstep(7.5,12.45,length(rel)));
                    if (roof(center)>0. || (r>7.89 && r<11.08)) o.data.w = 0.;
                }
                else if (kind >= 1.5 && kind < 2.5)
                {
                    // Each of six jets has a dense core, a spreading plume, and
                    // short-lived droplets at its base. Gravity sets the flight time.
                    float nozzle = floor(v.kind.y/142.);
                    float j = v.kind.y-nozzle*142.;
                    float row = nozzle-3.*floor(nozzle/3.);
                    bool core = j<42.;
                    float h = core ? .44+.55*seed.y : j>=117. ? .045+.16*seed.y : .52+1.43*seed.y*seed.y;
                    float phase = frac(t*rsqrt(8.*h/9.81)+seed.z);
                    h *= (wet ? 1. : .202)*(.91+.12*sin(t*3.3+row*1.52)+.12*sin(t*5.+row*2.432));
                    float angle = seed.x*6.2831853;
                    float speed = core ? .13*seed.z : j>=117. ? 1.4+seed.z*1.55 : .15+seed.z*.83;
                    float2 basePos = float2(26,(nozzle<3. ? -1. : 1.)*(5.+row*1.15));
                    p.xz = fromGym(basePos+float2(cos(angle),sin(angle))*phase*sqrt(8.*h/9.81)*speed);
                    p.y = .094+4.*phase*(1.-phase)*h;
                    float radius = core ? (.028+seed.y*.049)*(wet ? 1.36 : .8) : .009+seed.y*.015;
                    p += radius*(rightAxis*st.x+upAxis*st.y*(core ? 1.76 : 1.+1.47*abs(1.-2.*phase)));
                    o.data.w = (core ? .48 : .68)*(1.-smoothstep(70.,135.,length(p-eye)));
                }
                else if (kind > 2.5 && kind < 3.5 && wet)
                {
                    p.xz = fromGym(float2(26.47,0)+st*float2(4.26,14.475));
                    p.y = .086;
                }
                else if (kind > 3.5 && kind < 4.5 && wet)
                {
                    p = float3(st.x*15.45,.067,85.+st.y*21.55);
                }
                else if (kind > 4.5 && _Climate > 2.5)
                {
                    p = kind<5.5 ? float3(-6.1+st.x*3.105,1.375+st.y*1.328,93.119) :
                                   float3(-6.1+st.x*1.155,1.441+st.y*1.405,93.015);
                }
                else
                {
                    o.pos = float4(2,2,2,1);
                    o.world = 0;
                    return o;
                }
                o.world = p;
                o.pos = mul(UNITY_MATRIX_VP,float4(p.x,p.y,-p.z,1));
                return o;
            }

            float4 fountainFilm(float3 p, float3 eye, float t)
            {
                float2 q = gym(p.xz);
                float2 rel = float2(q.x-26.,abs(q.y)-6.15);
                float d = length(float2(rel.x,rel.y-clamp(floor(rel.y/1.15+.5),-1.,1.)*1.15));
                float wave = .5*sin(q.x*13.+t*2.9+sin(q.y*4.-t))+.4*sin(dot(q,float2(3,17))+t*2.1);
                wave += .25*sin(q.x*41.-q.y*4.+sin(q.y*24.+t*3.7)+t*4.5)+sin(38.*d-12.*t)*exp(-d*.83);
                float3 view = normalize(eye-p);
                float fresnel = pow(1.-saturate(view.y+wave*.06),3.);
                float wall = smoothstep(.2,.7,dot(view.xz,float2(.942755,.333487))+wave*.1);
                float3 c = lerp(float3(.62,.71,.78),float3(.47,.33,.29),wall);
                float air = (1.-smoothstep(.1,.63,d))*(.66+.26*sin(wave*3.+t*7.));
                c += .065*wave+.15*pow(max(0.,wave*.76),4.)+.56*air;
                return float4(working(c),(.27+.32*fresnel+.065*wave+.22*air)*(1.-smoothstep(3.9,4.26,abs(q.x-26.47))));
            }

            // Reflections of the illuminated stone sign and the low plinth on
            // wet granite. This avoids a second scene camera on rainy nights.
            float4 gateFilm(float3 pos, float3 eye, float t, float night)
            {
                float2 p = pos.xz;
                float grain = mist(p*float2(48,61)+float2(.43,-1.3)*t);
                float f = mist(p*float2(6,12)+float2(-.24,.52)*t);
                float ripple = .56*(grain-.5)+.44*(f-.5);
                float frost = mist(p*1.66)+.43*(grain-.5);
                float3 dir = pos-eye;
                float camH = max(.6,eye.y-.071);
                float2 v = p+dir.xz*.092/camH;
                float2 d = abs(v-float2(-6.95,89.24))-float2(2.42,1.68);
                float dist = max(d.x,d.y);
                float r = dist+ripple*min(.74,.16+abs(dist)*.61);
                float rim = exp(-abs(r)*4.66)+.47*exp(-abs(r)*1.52);
                float ray = (93.116-p.y)/max(.001,dir.z);
                float y = ray*camH+.34*ripple+abs(ray)*ripple*.73;
                float x = abs(p.x+ray*dir.x+6.1+ripple*(.43+abs(ray)*1.2));
                float onWall = step(0.,dir.z)*step(0.,ray)*(1.-smoothstep(2.83,3.4,x));
                float wash = onWall*exp(-.81*max(.12,y))*(.78+grain*.75);
                float3 gold = lerp(float3(.42,.47,.53),float3(1,.51,.2),smoothstep(1.,1.4,x));
                float3 shine = gold*wash+float3(1,.96,.85)*rim*(.74+.45*grain);
                float pools = exp(-abs(abs(p.x)-10.86+.38*ripple)*1.2);
                shine += float3(.58,.36,.17)*pools*(.13+.56*frost);
                float graz = 1.-abs(normalize(dir).y);
                float3 sky = lerp(float3(.49,.59,.64),float3(.095,.105,.14),night);
                float wt = clamp(.31*graz+.16*frost,.14,.57);
                float edge = 1.-smoothstep(.88,1.,max(abs(p.x)/15.45,abs(p.y-85.)/21.55));
                float reflected = .18+.61*night;
                float opacity = saturate(wt+reflected*max(rim,wash));
                return float4(working((sky*wt+reflected*shine)/opacity),edge*opacity);
            }
            float4 frag(interpolators i) : SV_Target
            {
                if (_WaterLayer < .5) return float4(working(skyDome(normalize(i.world))),1.);
                float2 st = i.data.xy;
                float kind = i.data.z, a = i.data.w;
                float night = _Climate>2.5 ? 1. : 0.;
                float3 eye = _WorldSpaceCameraPos*float3(1,1,-1);
                float t = _ShipaiClimate.w;
                if (kind < .5) return float4(working(float3(.85,.932,.983)),a*(1.-.35*night)*(1.-st.x*st.x));
                if (kind < 1.5)
                {
                    float d = length(st);
                    float edge = clamp(fwidth(d),.04,.21);
                    float wave = 1.-smoothstep(.045,.045+edge,abs(d-.73));
                    return float4(working(float3(.87,.96,1)),a*wave*(1.-.5*night));
                }
                if (kind < 2.5)
                {
                    float d = dot(st,st);
                    float3 foam = float3(.87,.95,1.)-.15*st.y-.16*d;
                    return float4(working(foam),a*(1.-smoothstep(.39,1.,d)));
                }
                if (kind < 3.5) return fountainFilm(i.world,eye,t);
                if (kind < 4.5) return gateFilm(i.world,eye,t,night);
                float lamp = exp(-.76*max(i.world.y-.29,0.))*(.66+.21*cos(abs(i.world.x+6.1)*3.1));
                if (kind < 5.5) return float4(working(float3(1.,.53,.29)+.81*lamp),lamp);
                return float4(working(float3(.73,.81,.86)),.87*exp(-2.34*max(0.,i.world.y-.223)));
            }
            ENDCG
        }
    }
    Fallback Off
}
