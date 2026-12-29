using UnityEngine;

namespace HollowKnightCompanion;

#nullable enable

/// <summary>
/// The parts of the game's own display that the page shows too. Hidden with Renderer.forceRenderingOff, which the game itself never
/// uses: its objects stay active and its animations, which switch "enabled" and move things, go on underneath. So a part is right at
/// once when it comes back. The inventory, the shops and the menus have their own drawings and are not touched, and neither is the
/// game's HUD Appearance setting, which moves the whole display out of sight.
/// </summary>
static class Hud
{
    public const string Health = "health", Geo = "geo";
    static readonly List<Renderer> some = new();
    static Transform? masks, soul, geo;
    static Renderer? warning, glow, drops;

    /// <summary>Changes when the game adds or takes away a mask, as with lifeblood. Cheap enough for every frame.</summary>
    public static int Masks => masks == null ? 0 : masks.childCount;

    public static Hiding<Renderer> Hiding(Action<string> fail) => new(Find, Hide, Show, fail);

    static bool Hide(Renderer drawing)
    {
        if (drawing.forceRenderingOff) return false;
        drawing.forceRenderingOff = true;
        return true;
    }

    static void Show(Renderer drawing)
    {
        if (drawing != null) drawing.forceRenderingOff = false;
    }

    static void Find(string part, List<Renderer> to)
    {
        if (masks == null || soul == null || geo == null) Locate();
        if (part == Geo)
        {
            Add(geo!, to);
            return;
        }
        Add(masks!, to);
        Add(soul!, to);
        // The game moves these two out of the masks when it starts.
        if (glow != null && !to.Contains(glow)) to.Add(glow);
        if (drops != null && !to.Contains(drops)) to.Add(drops);
        if (warning != null) to.Remove(warning); // the dark edge of the screen at the last mask stays: it is a warning, not a number
    }

    static void Add(Transform part, List<Renderer> to)
    {
        part.GetComponentsInChildren(true, some);
        to.AddRange(some);
        some.Clear();
    }

    static void Locate()
    {
        var cameras = GameCameras.instance;
        if (cameras == null || cameras.hudCanvas == null) throw new MissingFieldException("GameCameras", "hudCanvas");
        var canvas = cameras.hudCanvas.transform;
        (masks, soul, geo) = (Child(canvas, "Health"), Child(canvas, "Soul Orb"), Child(canvas, "Geo Counter"));
        Renderer? Effect(string name)
        {
            var at = masks!.Find(name);
            if (at == null && cameras.hudCamera != null) at = cameras.hudCamera.transform.Find(name);
            return at == null ? null : at.GetComponent<Renderer>();
        }
        (warning, glow, drops) = (Effect("Low Health Vignette"), Effect("Low Health Light"), Effect("Low Health Particles"));
    }

    static Transform Child(Transform canvas, string name) => canvas.Find(name) is { } child && child != null ? child : throw new MissingMemberException("Hud Canvas", name);
}
