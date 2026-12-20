using UnityEngine;
using static UnityEngine.Mathf;

/// <summary>Locomotion, seating and greetings on the school uniform avatar.</summary>
public sealed class CampusWalker
{
    const float Tau = 2 * PI, Thigh = .425f, Shin = .415f;
    readonly Transform hips, spine, head, eyes, bag, charm;
    readonly Limb left, right;
    float phase = .12f, velocity;
    bool sitting;
    float waveTime = 2;

    sealed class Limb
    {
        public readonly Transform arm, forearm, thigh, shin, foot;
        public readonly int sign;
        public Limb(Transform[] all, int side)
        {
            sign = side;
            string tag = side > 0 ? ".L" : ".R";
            arm = Find(all, "Arm" + tag);
            forearm = Find(all, "Forearm" + tag);
            thigh = Find(all, "Thigh" + tag);
            shin = Find(all, "Shin" + tag);
            foot = Find(all, "Sneaker" + tag);
        }
    }

    static Transform Find(Transform[] all, string name)
    {
        foreach (Transform joint in all)
            if (joint.name == name) return joint;
        throw new System.ArgumentException("Missing avatar joint " + name);
    }

    public CampusWalker(Transform root)
    {
        var all = root.GetComponentsInChildren<Transform>(true);
        hips = Find(all, "Hips");
        spine = Find(all, "Spine");
        head = Find(all, "Head");
        eyes = Find(all, "Eyes");
        bag = Find(all, "Daypack");
        charm = Find(all, "Ginkgo");
        left = new Limb(all, 1);
        right = new Limb(all, -1);
        Tick(0, 0, 0);
    }

    // Three.js uses intrinsic XYZ Euler angles. Convert the quaternion directly
    // through the Z reflection used for the imported vertices and pivots.
    static Quaternion Rotation(float x, float y = 0, float z = 0)
    {
        float sx = Sin(x * .5f), cx = Cos(x * .5f);
        float sy = Sin(y * .5f), cy = Cos(y * .5f);
        float sz = Sin(z * .5f), cz = Cos(z * .5f);
        return new Quaternion(
            -sx * cy * cz - cx * sy * sz,
            -cx * sy * cz + sx * cy * sz,
            cx * cy * sz + sx * sy * cz,
            cx * cy * cz - sx * sy * sz);
    }

    static float Smooth(float value, float low, float high)
    {
        float f = Clamp01((value - low) / (high - low));
        return f * f * (3 - 2 * f);
    }

    // The caller places the avatar origin at the seat surface, not on the floor.
    public void Sit(bool seated)
    {
        if (sitting == seated) return;
        sitting = seated;
        velocity = 0;
        waveTime = 2;
        bag.localScale = new Vector3(1, 1, seated ? .68f : 1);
        Tick(0, 0, Time.time);
    }

    public void Wave() => waveTime = 0;

    // Both rigs face +Z in their local pose space. The forearm target is
    // relative to the shoulder so that the elbow stays attached while blending.
    internal static float Greeting(float t, out Quaternion upper, out Quaternion forearm)
    {
        upper = Quaternion.Euler(-68, 0, -36);
        var hand = Quaternion.AngleAxis(17 * Sin((t - .31f) * 13), Vector3.forward)
            * Quaternion.AngleAxis(-161, Vector3.right);
        forearm = Quaternion.Inverse(upper) * hand;
        return Smooth(t, 0, .32f) * (1 - Smooth(t, 1.12f, 1.54f));
    }

    static void Rest(Limb limb)
    {
        int side = limb.sign;
        float knee = 1.47f + side * .09f;
        limb.thigh.localRotation = Rotation(1.47f, 0, side * .065f);
        limb.shin.localRotation = Rotation(-knee);
        limb.foot.localRotation = Rotation(knee - 1.47f, -side * .08f);
        limb.arm.localRotation = Rotation(.14f, 0, side * .075f);
        limb.forearm.localRotation = Rotation(1.36f, 0, -side * .34f);
    }

    public void Tick(float dt, float speed, float t)
    {
        dt = Clamp(dt, 0, .08f);
        velocity = sitting ? 0 : Lerp(velocity, Clamp(speed, 0, 8), 1 - Exp(-dt * 15));
        float walk = Smooth(velocity, 0, .85f), run = Smooth(velocity, 3.15f, 7.6f);
        float rate = Min(1.36f, .74f + velocity * .2f) + .47f * run;
        phase = (phase + dt * rate * walk) % 1f;
        float stride = velocity / rate;
        float planted = Clamp((.68f + .08f * run) / Max(.1f, stride), .165f, .57f);
        float beat = Tau * (phase - planted * .5f), cycle = Cos(2 * beat);
        float rest = 1 - walk, breath = Sin(t * 2.25f) * rest, sway = Sin(beat) * walk;
        float height = sitting ? .087f : Lerp(.917f, .887f + .026f * cycle + run * (-.004f - .082f * cycle), walk);
        hips.localPosition = new Vector3(.018f * walk * Cos(beat) + .006f * rest * Sin(t * 1.5f), height, 0);
        float lean = (sitting ? -.12f : -.018f) - .15f * run - .032f * walk + .009f * breath;
        float twist = sway * (.12f + .11f * run), roll = .026f * walk * Cos(beat);
        spine.localRotation = Rotation(lean, twist, roll);
        spine.localScale = new Vector3(1, 1 + .008f * breath, 1);
        head.localRotation = Rotation(-.63f * lean + .018f * cycle * walk,
            -.65f * twist + .125f * rest * Sin(t * 1.1f), -.53f * roll);
        eyes.localScale = new Vector3(1, 1 - .93f * Pow(Max(0, Cos(t * 1.68f - 3)), 185), 1);
        var pack = bag.localPosition;
        pack.y = .227f + .005f * breath + .012f * walk * Sin(2 * beat);
        bag.localPosition = pack;
        bag.localRotation = Rotation(.028f * cycle * walk, -.037f * sway, .033f * sway);
        charm.localRotation = Rotation(-.17f - .26f * walk * (1 + cycle), 0,
            .095f * Sin(t * 2.6f) + sway * (.56f + .32f * run));
        if (sitting)
        {
            Rest(left);
            Rest(right);
        }
        else
        {
            Swing(left, phase, walk, run, breath, stride, planted, height);
            Swing(right, (phase + .5f) % 1f, walk, run, breath, stride, planted, height);
        }
        if (waveTime < 1.54f)
        {
            waveTime += dt;
            float weight = Greeting(waveTime, out var upper, out var forearm);
            right.arm.localRotation = Quaternion.Slerp(right.arm.localRotation, upper, weight);
            right.forearm.localRotation = Quaternion.Slerp(right.forearm.localRotation, forearm, weight);
        }
    }

    static void Swing(Limb limb, float p, float walk, float run, float breath,
                      float stride, float planted, float hipHeight)
    {
        float arm = Sin(Tau * (p - planted * .5f) - .12f) * walk;
        int side = limb.sign;
        limb.arm.localRotation = Rotation(-.135f - .255f * run + arm * (.45f + .37f * run),
            0, side * (.135f + .028f * breath + .045f * walk + .042f * run));
        limb.forearm.localRotation = Rotation(.225f + .2f * walk + .84f * run + .27f * arm,
            0, -side * (.066f + (.16f + .24f * arm) * run));

        // Fixed speed during stance, heel lift and toe lead on the return.
        float span = stride * planted * .5f, lift = 0, forward, pitch;
        if (p < planted)
        {
            float f = p / planted;
            forward = span * (1 - 2 * f);
            pitch = .18f * (1 - Smooth(f, 0, .28f)) - (.4f + .19f * run) * Smooth(f, .63f, 1);
        }
        else
        {
            float f = (p - planted) / (1 - planted);
            float s = Sin(PI * f), c = Cos(PI * f);
            forward = -span * (c + (.22f + .29f * run) * Sin(Tau * f));
            lift = (.077f + .253f * run) * s * s * (1 + .6f * c);
            pitch = -(.4f + .19f * run) - (.35f + .54f * run) * s + (.58f + .19f * run) * Smooth(f, .28f, .85f);
        }
        pitch *= walk;
        float ankle = .091f * Cos(pitch) + Max(.073f * Sin(pitch), -.179f * Sin(pitch)) + lift;
        float down = hipHeight - ankle;
        // Analytic two-link IK. Limit the cosine at maximum knee extension.
        float bend = Acos(Clamp((down * down + forward * forward - Thigh * Thigh - Shin * Shin) /
            (2 * Thigh * Shin), -1, 1));
        float thigh = Atan2(forward, down) + Atan2(Shin * Sin(bend), Thigh + Shin * Cos(bend));
        limb.thigh.localRotation = Rotation(thigh);
        limb.shin.localRotation = Rotation(-bend);
        limb.foot.localRotation = Rotation(pitch - thigh + bend, -side * .066f);
    }
}
