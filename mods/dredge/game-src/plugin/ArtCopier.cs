using UnityEngine;
using UnityEngine.Rendering;

namespace DredgeCompanion;

#nullable enable

/// <summary>
/// Copies one picture at a time out of the player's own running game: the graphics card makes a plain copy, it comes back some frames
/// later without anyone waiting, and a background thread writes the file.
/// </summary>
sealed class ArtCopier
{
    const int Most = 512, Large = 1024; // the paper and the land are looked at from close by
    const string Format = "1"; // raise when the pictures are made differently

    /// <summary>Drawings from the game's own screens that everybody sees.</summary>
    static readonly Dictionary<string, string> Everyday = new()
    {
        ["HeadingLines"] = "ui:rays", ["MapIcon"] = "ui:map", ["map-marker-icon"] = "ui:cross", ["cog-icon"] = "ui:cog",
        ["FishEncyclopediaBG"] = "ui:page", ["FishEncyclopediaPageMarker"] = "ui:tab", ["FishEncyclopediaUnderline"] = "ui:line",
        ["Eye_Open"] = "ui:eye", ["Eye_Pupil"] = "ui:pupil",
    };

    const double Budget = 1.5;
    Shelf shelf = null!; // there once `ready`
    readonly Action<string> say;
    readonly Dictionary<string, Sprite> everyday = new();
    readonly HashSet<string> skipped = new();
    bool? topFirst;
    volatile bool busy, news = true, off;
    volatile bool ready;
    bool tested, searched;
    Texture2D? marker;
    Sprite[]? loaded;
    int looked;
    int told = -1;

    public ArtCopier(string folder, string gameVersion, Action<string> say)
    {
        this.say = say;
        // Reads files and compiles the JSON reader: nothing for the game's thread.
        Task.Run(() =>
        {
            try { shelf = new Shelf(folder, $"{Format} {gameVersion}", say); ready = true; }
            catch (Exception e) { Stop(e.GetType().Name + " while opening the folder"); }
        });
    }

    /// <summary>What the last turn did, for the log.</summary>
    public string Doing { get; private set; } = "";

    public bool Off => off;

    /// <summary>The list for the page, when it changed: only pictures of what this player's game shows, and the everyday ones.</summary>
    /// <param name="shown">Only grows, until Forget.</param>
    public Art? News(IReadOnlyDictionary<string, Sprite> shown)
    {
        if (!ready || !news && shown.Count == told) return null;
        (news, told) = (false, shown.Count);
        return shelf.State(new HashSet<string>(shown.Keys.Concat(Everyday.Values)));
    }

    /// <summary>The page's list was emptied.</summary>
    public void Forget() => told = -1;

    /// <summary>One frame's work, at most one picture.</summary>
    public void Step(IReadOnlyDictionary<string, Sprite> wanted)
    {
        Doing = "waiting";
        if (busy || off || !ready) return;
        if (!tested)
        {
            if (!SystemInfo.supportsAsyncGPUReadback) { tested = true; Stop("this graphics layer cannot hand pictures back"); return; }
            if (marker == null) { Doing = "making the test picture"; marker = Marker(); return; }
            Doing = "sending the test picture";
            tested = true;
            Test(marker);
            marker = null;
            return;
        }
        if (!searched) { FindEveryday(); return; }
        Doing = "copying a picture";
        foreach (var pair in everyday.Concat(wanted))
        {
            var sprite = pair.Value;
            if (!Free(pair.Key) || sprite == null || sprite.texture == null) continue;
            if (sprite.packed && sprite.packingMode == SpritePackingMode.Tight) { skipped.Add(pair.Key); say("a picture is packed in a way we cannot cut out"); continue; }
            // The whole drawing with its empty edge: the game places it by that size.
            Copy(pair.Key, sprite.texture, sprite.packed ? sprite.textureRect : sprite.rect);
            return;
        }
    }

    bool Free(string pic) => !skipped.Contains(pic) && !shelf.Has(pic);

    void Stop(string why) { off = true; say("pictures are off: " + why); }

    /// <summary>One look through the loaded textures, by name, over several turns. Only when something is still missing.</summary>
    void FindEveryday()
    {
        if (loaded == null)
        {
            Doing = "listing the loaded pictures";
            if (Everyday.Values.All(shelf.Has)) searched = true;
            else loaded = Resources.FindObjectsOfTypeAll<Sprite>(); // cannot be cut into pieces; its time is in the log
            return;
        }
        Doing = "looking through the loaded pictures";
        var watch = System.Diagnostics.Stopwatch.StartNew();
        for (; looked < loaded.Length && watch.Elapsed.TotalMilliseconds < Budget; looked++)
            if (loaded[looked] is { } sprite && sprite != null && Everyday.TryGetValue(sprite.name, out var pic)) everyday[pic] = sprite;
        if (looked < loaded.Length && everyday.Count < Everyday.Count) return;
        (searched, loaded) = (true, null);
    }

    static Texture2D Marker()
    {
        var marker = new Texture2D(Pixels.Marker, Pixels.Marker, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point };
        marker.LoadRawTextureData(Pixels.MarkerPicture());
        marker.Apply();
        return marker;
    }

    /// <summary>A picture we know, sent the same way first: it tells which way up this computer hands them back.</summary>
    void Test(Texture2D marker)
    {
        const int n = Pixels.Marker;
        Fetch(marker, new Rect(0, 0, n, n), n, n, raw =>
        {
            topFirst = Pixels.TopFirst(raw);
            if (topFirst == null) Stop("the test picture did not come back as it was sent");
            else say("pictures: the test picture came back, top row " + (topFirst.Value ? "first" : "last"));
        });
        UnityEngine.Object.Destroy(marker);
    }

    void Copy(string pic, Texture from, Rect part)
    {
        if (shelf.Full) { Stop("no room for more"); return; }
        var (w, h) = Pixels.Fit((int)part.width, (int)part.height, pic.StartsWith("land:") || pic is "ui:rays" or "ui:page" ? Large : Most);
        Fetch(from, part, w, h, raw =>
        {
            shelf.Add(pic, file => Png.Write(file, raw, w, h, topFirst!.Value));
            news = true;
        }, () => skipped.Add(pic));
    }

    /// <param name="done">On a background thread.</param>
    void Fetch(Texture from, Rect part, int w, int h, Action<byte[]> done, Action? failed = null)
    {
        var plain = new RenderTexture(w, h, 0, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB);
        var before = RenderTexture.active;
        try
        {
            Graphics.Blit(from, plain, new Vector2(part.width / from.width, part.height / from.height), new Vector2(part.x / from.width, part.y / from.height));
        }
        finally { RenderTexture.active = before; }
        busy = true;
        AsyncGPUReadback.Request(plain, 0, TextureFormat.RGBA32, answer =>
        {
            byte[]? raw = null;
            var watch = System.Diagnostics.Stopwatch.StartNew();
            try { if (!answer.hasError) raw = answer.GetData<byte>().ToArray(); }
            catch (Exception e) { say("could not read a picture: " + e.Message); }
            plain.Release();
            UnityEngine.Object.Destroy(plain);
            if (watch.Elapsed.TotalMilliseconds > 5) say($"a picture took long to come back: {watch.Elapsed.TotalMilliseconds:0.0} ms on the game's thread");
            if (raw == null)
            {
                if (topFirst == null) Stop("the test picture did not come back");
                failed?.Invoke();
                busy = false;
                return;
            }
            Task.Run(() =>
            {
                try { done(raw); }
                catch (Exception e) { Stop(e.GetType().Name + " while writing one"); }
                finally { busy = false; }
            });
        });
    }
}
