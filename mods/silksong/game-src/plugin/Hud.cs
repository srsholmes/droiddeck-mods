using UnityEngine;

namespace SilksongCompanion;

#nullable enable

/// <summary>
/// The parts of the game's own display that the page shows too. Hidden with Renderer.forceRenderingOff, which the game itself never
/// uses: its objects stay active and its animations go on underneath, so a part is right at once when it comes back. The tools stay on
/// top, because the page does not show them all the time. The inventory, the shops and the menus have their own drawings and are not touched.
/// </summary>
static class Hud
{
    public const string Health = "health", Money = "money";
    static readonly List<Renderer> some = new();
    static readonly List<Transform> life = new(), money = new();
    static Transform? root, masks;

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
        if (root == null || masks == null) Locate();
        foreach (var at in part == Money ? money : life)
        {
            if (at == null) continue;
            at.GetComponentsInChildren(true, some);
            // The dark edge of the screen at the last mask stays: it is a warning, not a number.
            foreach (var drawing in some) if (drawing.name.IndexOf("Vignette", StringComparison.Ordinal) < 0 && !to.Contains(drawing)) to.Add(drawing);
            some.Clear();
        }
    }

    static void Locate()
    {
        var cameras = GameCameras.SilentInstance;
        if (cameras == null || cameras.hudCanvasSlideOut == null || cameras.silkSpool == null) throw new MissingFieldException("GameCameras", "hudCanvasSlideOut or silkSpool");
        root = cameras.hudCanvasSlideOut.transform;
        masks = root.Find("Health") is { } found && found != null ? found : throw new MissingMemberException(root.name, "Health");
        life.Clear();
        life.AddRange(new[] { masks, cameras.silkSpool.transform });
        foreach (var name in new[] { "Crest Get Effects", "Blue_Health_Overblue_HUD_burst", "Blue_Health_Overblue_HUD_drips" })
            if (root.Find(name) is { } effect && effect != null) life.Add(effect);
        money.Clear();
        foreach (var counter in root.GetComponentsInChildren<CurrencyCounter>(true)) money.Add(counter.transform);
        if (money.Count == 0) throw new MissingMemberException(root.name, "CurrencyCounter");
    }

    /// <summary>The game's own drawings for what the page shows beside its numbers.</summary>
    public static IEnumerable<(string Key, tk2dBaseSprite? Icon)> Icons()
    {
        if (root == null || masks == null) Locate();
        tk2dBaseSprite? At(string path) => root!.Find(path) is { } at && at != null ? at.GetComponent<tk2dBaseSprite>() : null;
        yield return ("ui:mask", At("Health/Health 1/Idle"));
        yield return ("ui:rosary", At("Counters/Geo Counter/Parent/Geo Sprite"));
        yield return ("ui:shard", At("Counters/Shard Counter/Parent/Geo Sprite"));
    }
}
