using UnityEngine;
using UnityEngine.Rendering;

namespace OuterWildsCompanion;

#nullable enable

/// <summary>
/// Copies one picture at a time out of the player's own running game: the graphics card makes a plain copy, it comes back some frames
/// later without anyone waiting, and a background thread writes the file.
/// </summary>
sealed class ArtCopier
{
    const int Most = 512;
    const string Format = "1"; // raise when the pictures are made differently

    /// <summary>Drawings from the game's own screens that everybody sees: the sun, the suit and the ship.</summary>
    static readonly Dictionary<string, string> Everyday = new() { ["UI_Sun_d"] = "ui:sun", ["HUD_HealthOutline_d"] = "ui:suit", ["HUD_ShipIcon_d"] = "ui:ship" };

    readonly Shelf shelf;
    readonly Action<string> say;
    readonly Dictionary<string, Texture> everyday = new();
    readonly HashSet<string> skipped = new();
    bool? topFirst;
    volatile bool busy, news = true, off;
    bool searched, tested;

    public ArtCopier(string folder, string gameVersion, Action<string> say)
    {
        this.say = say;
        shelf = new Shelf(folder, $"{Format} {gameVersion}", say);
    }

    public bool Off => off;

    /// <summary>The list for the page, when it changed.</summary>
    public Art? News()
    {
        if (!news) return null;
        news = false;
        return shelf.State();
    }

    /// <summary>One frame's work, at most one picture.</summary>
    public void Step(IReadOnlyDictionary<string, Sprite> wanted)
    {
        if (busy || off) return;
        if (!tested)
        {
            tested = true;
            if (!SystemInfo.supportsAsyncGPUReadback) { Stop("this graphics layer cannot hand pictures back"); return; }
            Test();
            return;
        }
        if (!searched) { searched = true; FindEveryday(); return; }
        foreach (var pair in everyday)
            if (pair.Value != null && Free(pair.Key)) { Copy(pair.Key, pair.Value, new Rect(0, 0, pair.Value.width, pair.Value.height)); return; }
        foreach (var pair in wanted)
        {
            var sprite = pair.Value;
            if (!Free(pair.Key) || sprite == null || sprite.texture == null) continue;
            if (sprite.packed && sprite.packingMode == SpritePackingMode.Tight) { skipped.Add(pair.Key); say("a picture is packed in a way we cannot cut out"); continue; }
            Copy(pair.Key, sprite.texture, sprite.textureRect);
            return;
        }
    }

    bool Free(string pic) => !skipped.Contains(pic) && !shelf.Has(pic);

    void Stop(string why) { off = true; say("pictures are off: " + why); }

    /// <summary>One look through the loaded textures, by name. Only when something is still missing.</summary>
    void FindEveryday()
    {
        if (Everyday.Values.All(shelf.Has)) return;
        foreach (var texture in Resources.FindObjectsOfTypeAll<Texture2D>())
            if (Everyday.TryGetValue(texture.name, out var pic)) everyday[pic] = texture;
    }

    /// <summary>A picture we know, sent the same way first: it tells which way up this computer hands them back.</summary>
    void Test()
    {
        const int n = Pixels.Marker;
        var marker = new Texture2D(n, n, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point };
        marker.LoadRawTextureData(Pixels.MarkerPicture());
        marker.Apply();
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
        var (w, h) = Pixels.Fit((int)part.width, (int)part.height, Most);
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
