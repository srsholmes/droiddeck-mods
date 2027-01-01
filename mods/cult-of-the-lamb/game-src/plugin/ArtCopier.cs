using System.Collections.Concurrent;
using UnityEngine;
using UnityEngine.Rendering;

namespace CultOfTheLambCompanion;

#nullable enable

/// <summary>Something to copy: a sprite of the game, or a drawing we make ourselves into a texture of ours.</summary>
/// <remarks>Both are asked for when it is this picture's turn. Null: the game has not loaded it yet, asked again later, less and less often.</remarks>
sealed class Wanted
{
    public readonly string Pic;
    public readonly Func<Sprite?>? Sprite;
    /// <summary>Gets the number of the way to draw it, see Drawings.</summary>
    public readonly Func<int, Drawing?>? Draw;
    /// <summary>The way to try next. -1: the one that worked for others of its kind.</summary>
    public volatile int Way = -1;
    /// <summary>"face", "card" ...</summary>
    public string Kind => Pic.Split(':')[0];
    float after, pause = 10;
    public Wanted(string pic, Func<Sprite?>? sprite, Func<int, Drawing?>? draw = null) => (Pic, Sprite, Draw) = (pic, sprite, draw);

    public bool Waiting => Time.realtimeSinceStartup < after;

    public void Later()
    {
        after = Time.realtimeSinceStartup + pause;
        pause = Math.Min(pause * 2, 300);
    }
}

/// <summary>
/// Copies one picture at a time out of the player's own running game: the graphics card makes a plain copy, it comes back some
/// frames later without anyone waiting, and a background thread writes the file.
/// </summary>
sealed class ArtCopier
{
    public const int Most = 192;
    const string Format = "3"; // raise when the pictures are made differently

    Shelf shelf = null!; // there once `ready`
    readonly Action<string> say;
    readonly ConcurrentDictionary<string, bool> skipped = new();
    /// <summary>By kind: the way of drawing that gave a picture, and how many pictures no way gave.</summary>
    readonly ConcurrentDictionary<string, int> works = new(), hopeless = new();
    const int GiveUp = 3;
    readonly bool linear = QualitySettings.activeColorSpace == ColorSpace.Linear;
    /// <summary>Whether the top row comes back first, of a plain copy and of what we draw.</summary>
    bool? topFirst, drawnTopFirst;
    volatile bool busy, news = true, off, ready;
    bool asked;
    int tests;
    /// <summary>All the page draws, and what of it there is room for.</summary>
    HashSet<string> use = new();
    List<string> first = new();
    Texture2D? marker;

    public ArtCopier(string folder, string gameVersion, Action<string> say)
    {
        this.say = say;
        // Reads files and compiles the JSON reader: nothing for the game's thread.
        System.Threading.Tasks.Task.Run(() =>
        {
            try
            {
                shelf = new Shelf(folder, $"{Format} {gameVersion}", say);
                if (shelf.Room == 0) Stop("the folder " + folder + " has no empty pictures to fill");
                else ready = true;
            }
            catch (Exception e) { Stop(e.GetType().Name + " while opening the folder"); }
        });
    }

    /// <summary>What the last turn did, for the log.</summary>
    public string Doing { get; private set; } = "";

    public bool Off => off;

    /// <summary>What the page draws now, what matters most first. Only these are named to it: the folder can hold pictures from another save.</summary>
    public void Ask(IReadOnlyList<Wanted> wanted)
    {
        first = wanted.Select(w => w.Pic).ToList();
        use = new HashSet<string>(first);
        asked = news = true;
    }

    /// <summary>The list for the page, when it changed.</summary>
    public Art? News()
    {
        if (!ready || !news) return null;
        news = false;
        // What does not fit is not asked for, so what matters more always finds a place.
        if (asked) shelf.Ask(first.Take(shelf.Room));
        asked = false;
        return shelf.State(use);
    }

    /// <summary>One frame's work, at most one picture.</summary>
    public void Step(IReadOnlyList<Wanted> wanted)
    {
        Doing = "waiting";
        if (busy || off || !ready) return;
        switch (tests)
        {
            case 0:
                tests++;
                Doing = "making the test picture";
                if (SystemInfo.supportsAsyncGPUReadback) marker = Marker();
                else Stop("this graphics layer cannot hand pictures back");
                return;
            case 1:
                tests++;
                Doing = "sending the test picture";
                Test(marker!);
                return;
            case 2:
                tests++;
                Doing = "drawing the test picture";
                TestDrawing(marker!);
                UnityEngine.Object.Destroy(marker);
                marker = null;
                return;
        }
        foreach (var next in wanted.Take(shelf.Room))
        {
            if (next.Waiting || skipped.ContainsKey(next.Pic) || shelf.Has(next.Pic)) continue;
            if (next.Draw != null && hopeless.TryGetValue(next.Kind, out var failed) && failed >= GiveUp) continue;
            Doing = "copying " + next.Pic;
            if (next.Draw != null) Draw(next);
            else Copy(next);
            return;
        }
    }

    void Stop(string why) { off = true; say("pictures are off: " + why); }

    /// <summary>One bad picture is left out once, and never tried again in this run.</summary>
    void Skip(string pic, string why)
    {
        skipped[pic] = true;
        say($"left out the picture {pic}: {why}");
    }

    void Copy(Wanted next)
    {
        Sprite? sprite;
        try { sprite = next.Sprite!(); }
        catch (Exception e) { Skip(next.Pic, e.GetType().Name + ": " + e.Message); return; }
        if (sprite == null || sprite.texture == null)
        {
            next.Later();
            return;
        }
        if (sprite.packed && sprite.packingMode == SpritePackingMode.Tight)
        {
            Drawing? cut;
            try { cut = Drawings.Cut(sprite, next.Way); }
            catch (Exception e) { Skip(next.Pic, e.GetType().Name + ": " + e.Message); return; }
            if (cut == null) Skip(next.Pic, "no shader cuts it out");
            else Keep(next, cut.Picture, cut);
            return;
        }
        var part = sprite.textureRect;
        var (w, h) = Pixels.Fit((int)part.width, (int)part.height, Most);
        var plain = Plain(w, h);
        var before = RenderTexture.active;
        try { Graphics.Blit(sprite.texture, plain, new Vector2(part.width / sprite.texture.width, part.height / sprite.texture.height), new Vector2(part.x / sprite.texture.width, part.y / sprite.texture.height)); }
        finally { RenderTexture.active = before; }
        Keep(next, plain);
    }

    void Draw(Wanted next)
    {
        if (next.Way < 0) next.Way = works.TryGetValue(next.Kind, out var way) ? way : 0;
        Drawing? drawn;
        try { drawn = next.Draw!(next.Way); }
        catch (Exception e)
        {
            say($"drawing a {next.Kind} failed, way {next.Way}: {e}");
            Another(next, next.Way);
            return;
        }
        if (drawn == null)
        {
            next.Later();
            return;
        }
        Doing += " with " + drawn.Shader;
        Keep(next, drawn.Picture, drawn);
    }

    /// <summary>The next way, one of the next frames, or none any more: then the page shows its own drawing.</summary>
    void Another(Wanted next, int failed)
    {
        next.Way = failed + 1;
        if (next.Way < Drawings.Ways) return;
        hopeless.AddOrUpdate(next.Kind, 1, (_, n) => n + 1);
        Skip(next.Pic, "no way of drawing it worked");
    }

    public static RenderTexture Plain(int w, int h) => new(w, h, 0, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB);

    void Keep(Wanted next, RenderTexture plain, Drawing? drawn = null)
    {
        var pic = next.Pic;
        var (w, h) = (plain.width, plain.height);
        Fetch(plain, raw =>
        {
            if (!Pixels.Visible(raw, lit: drawn != null))
            {
                if (drawn == null) { Skip(pic, "it came back empty"); return; }
                say($"a {next.Kind} came back empty, drawn with {drawn.Shader}: {drawn.Facts}");
                Another(next, drawn.Way);
                return;
            }
            if (drawn != null)
            {
                works[next.Kind] = drawn.Way;
                say($"a {next.Kind} came out, drawn with {drawn.Shader}: {drawn.Facts}");
                Pixels.Straight(raw, linear);
                if (drawn.Dims && Pixels.StillDimmed(raw, linear)) Pixels.Straight(raw, linear);
            }
            var top = (drawn == null ? topFirst : drawnTopFirst)!.Value;
            if (shelf.Add(pic, file => Png.Write(file, raw, w, h, top))) news = true;
            else next.Later(); // everything in the folder is in use
        }, () => Skip(pic, "it did not come back"));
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
        var plain = Plain(Pixels.Marker, Pixels.Marker);
        var before = RenderTexture.active;
        try { Graphics.Blit(marker, plain); }
        finally { RenderTexture.active = before; }
        Fetch(plain, raw =>
        {
            topFirst = Pixels.TopFirst(raw);
            if (topFirst == null) Stop("the test picture did not come back as it was sent");
            else say("pictures: the test picture came back, top row " + (topFirst.Value ? "first" : "last"));
        }, () => Stop("the test picture did not come back"));
    }

    /// <summary>The same picture, drawn the way followers and cards are: that can be the other way up.</summary>
    void TestDrawing(Texture2D marker)
    {
        drawnTopFirst = topFirst;
        RenderTexture? drawn = null;
        try { drawn = Drawings.Square(marker); }
        catch (Exception e) { say("the test drawing failed: " + e); }
        if (drawn == null) return;
        Fetch(drawn, raw =>
        {
            var top = Pixels.TopFirst(raw);
            if (top != null) drawnTopFirst = top;
            say("drawings: the test drawing " + (top == null ? "did not come back as it was drawn" : "came back, top row " + (top.Value ? "first" : "last")) + (linear ? ", linear colours" : ", gamma colours"));
        }, () => say("the test drawing did not come back"));
    }

    /// <param name="done">On a background thread.</param>
    void Fetch(RenderTexture plain, Action<byte[]> done, Action failed)
    {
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
            if (raw == null) { failed(); busy = false; return; }
            System.Threading.Tasks.Task.Run(() =>
            {
                try { done(raw); }
                catch (Exception e) { Stop(e.GetType().Name + " while writing one"); }
                finally { busy = false; }
            });
        });
    }
}
