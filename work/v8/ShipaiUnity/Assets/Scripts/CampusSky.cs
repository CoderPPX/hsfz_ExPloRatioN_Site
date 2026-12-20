using UnityEngine;
using UnityEngine.Rendering;

/// <summary>Campus daylight, sunset, showers and rainy night. All effects are generated locally.</summary>
public sealed class CampusSky : System.IDisposable
{
    readonly Camera camera;
    readonly Light sun;
    readonly Material sky;
    readonly Material previousSky;
    readonly Material water;
    readonly Mesh particles;
    readonly GameObject effects;
    readonly bool runtime;
    Color fogColour;
    int climate;
    float elapsed;
    bool aerial;

    static readonly int GlobalDay = Shader.PropertyToID("_ShipaiClimate");
    static readonly int GlobalFog = Shader.PropertyToID("_ShipaiFog");
    static readonly int GlobalGround = Shader.PropertyToID("_ShipaiGround");
    static readonly int GlobalAmbient = Shader.PropertyToID("_ShipaiAmbient");
    static readonly int GlobalSun = Shader.PropertyToID("_ShipaiSunColor");
    static readonly int GlobalSunDir = Shader.PropertyToID("_ShipaiSunDir");

    static Color Ink(int rgb)
    {
        return new Color32((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb, 255);
    }

    // The palette is expressed as display values. Raw shader vectors need the
    // conversion explicitly, whereas Unity's Light and Fog fields do it for us.
    static Color Working(Color c) => QualitySettings.activeColorSpace == ColorSpace.Linear ? c.linear : c;

    public CampusSky(Camera cam, Light sun, Material skyMaterial)
    {
        camera = cam;
        this.sun = sun;
        runtime = Application.isPlaying;
        previousSky = RenderSettings.skybox;
        sky = runtime && skyMaterial != null ? new Material(skyMaterial) { name = "石牌 · 天色" } : skyMaterial;
        if (sky != null)
        {
            RenderSettings.skybox = sky;
            if (camera != null) camera.clearFlags = CameraClearFlags.Skybox;
            if (runtime)
            {
                water = new Material(sky) { name = "石牌 · 雨水和喷泉", renderQueue = 3010 };
                water.SetFloat("_WaterLayer", 1f);
                particles = BuildWater();
                effects = new GameObject("阵雨 · 荷塘涟漪 · 体育馆喷泉");
                effects.AddComponent<MeshFilter>().sharedMesh = particles;
                var renderer = effects.AddComponent<MeshRenderer>();
                renderer.sharedMaterial = water;
                renderer.shadowCastingMode = ShadowCastingMode.Off;
                renderer.receiveShadows = false;
                renderer.reflectionProbeUsage = ReflectionProbeUsage.Off;
                renderer.lightProbeUsage = LightProbeUsage.Off;
            }
        }
        Set(0);
    }

    public void Set(int climate)
    {
        this.climate = Mathf.Clamp(climate, 0, 3);
        bool dusk = this.climate == 1, wet = this.climate >= 2, dark = this.climate == 3;
        // Directions point to the sun. Unity Z runs north, opposite the source map's Z.
        Vector3 direction = (dusk ? new Vector3(-214, 58, 24) : new Vector3(109, 186, -102)).normalized;
        Color beam = Ink(dusk ? 0xffb775 : wet ? 0xd5eaff : 0xffefd5);
        Color zenith = Ink(dark ? 0x576d93 : wet ? 0xc4d3df : dusk ? 0xe7c6cb : 0xc4dafa);
        Color earth = Ink(dark ? 0x344260 : wet ? 0xb4b0ab : dusk ? 0xd3a98f : 0xcfbaa3);
        fogColour = Ink(dark ? 0x1e283e : wet ? 0xc2cbd2 : dusk ? 0xf7c2a2 : 0xcce7f6);
        float intensity = dark ? .09f : wet ? .32f : dusk ? .86f : .82f;
        float sunlight = dark ? .068f : wet ? .25f : dusk ? .83f : .81f;
        if (sun != null)
        {
            sun.type = LightType.Directional;
            sun.transform.rotation = Quaternion.LookRotation(-direction);
            sun.color = beam;
            sun.intensity = intensity;
            sun.shadowStrength = wet ? .32f : .82f;
            RenderSettings.sun = sun;
        }
        if (sky != null) sky.SetFloat("_Climate", this.climate);
        if (water != null) water.SetFloat("_Climate", this.climate);
        if (camera != null) camera.backgroundColor = fogColour;
        RenderSettings.ambientMode = AmbientMode.Trilight;
        RenderSettings.ambientSkyColor = zenith;
        RenderSettings.ambientEquatorColor = Color.Lerp(earth, zenith, .5f);
        RenderSettings.ambientGroundColor = earth;
        RenderSettings.fog = true;
        RenderSettings.fogMode = FogMode.ExponentialSquared;
        RenderSettings.fogColor = fogColour;
        Shader.SetGlobalVector(GlobalSunDir, direction);
        Shader.SetGlobalVector(GlobalSun, Working(beam * sunlight));
        Shader.SetGlobalVector(GlobalAmbient, Working(zenith));
        Shader.SetGlobalVector(GlobalGround, Working(earth));
        SetFog(IsAerial());
        Tick(0);
    }

    bool IsAerial() => camera != null && camera.transform.position.y > 40f;

    void SetFog(bool high)
    {
        aerial = high;
        float density = high ? .00235f : climate >= 2 ? .00925f : .00465f;
        RenderSettings.fogDensity = density;
        var c = Working(fogColour);
        Shader.SetGlobalVector(GlobalFog, new Vector4(c.r, c.g, c.b, density));
    }

    public void Tick(float dt)
    {
        elapsed += dt;
        bool high = IsAerial();
        if (high != aerial) SetFog(high);
        Shader.SetGlobalVector(GlobalDay, new Vector4(climate, climate >= 2 ? 1 : 0, climate == 3 ? 1 : 0, elapsed));
    }

    // A single immutable mesh stores particle seeds and quad corners. Wind,
    // ballistic motion, the roof mask and splash timing all run on the GPU.
    static Mesh BuildWater()
    {
        const int drops = 8400, waves = 1050, foam = 6 * 142;
        const int count = 4 + drops + waves + foam;
        var positions = new Vector3[count * 4];
        var corners = new Vector2[count * 4];
        var kinds = new Vector2[count * 4];
        var indices = new int[count * 6];
        var rng = new System.Random(731);
        for (int i = 0; i < count; ++i)
        {
            // Draw the two reflective surfaces and two illuminated panels before spray and drops.
            int offset = i - 4;
            Vector2 kind = i < 4 ? new Vector2(3 + i, 0) :
                offset < foam ? new Vector2(2, offset) :
                offset < foam + waves ? new Vector2(1, offset - foam) :
                new Vector2(0, offset - foam - waves);
            var seed = new Vector3((float)rng.NextDouble(), (float)rng.NextDouble(), (float)rng.NextDouble());
            int v = 4 * i;
            for (int n = 0; n < 4; ++n)
            {
                positions[v + n] = seed;
                kinds[v + n] = kind;
                corners[v + n] = new Vector2(n == 0 || n == 3 ? -1 : 1, n < 2 ? -1 : 1);
            }
            int t = i * 6;
            indices[t] = indices[t + 3] = v;
            indices[t + 1] = v + 1;
            indices[t + 2] = indices[t + 4] = v + 2;
            indices[t + 5] = v + 3;
        }
        var mesh = new Mesh { name = "石牌 · 粒子采样", vertices = positions, uv = corners, uv2 = kinds, triangles = indices };
        mesh.bounds = new Bounds(new Vector3(0, 35, 40), new Vector3(640, 190, 640));
        mesh.UploadMeshData(true);
        return mesh;
    }

    public void Dispose()
    {
        if (!runtime) return;
        if (RenderSettings.skybox == sky) RenderSettings.skybox = previousSky;
        if (effects != null) Object.Destroy(effects);
        if (particles != null) Object.Destroy(particles);
        if (water != null) Object.Destroy(water);
        if (sky != null) Object.Destroy(sky);
    }
}
