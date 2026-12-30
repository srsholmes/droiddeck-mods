using Newtonsoft.Json;
using UnityEngine;
using UnityEngine.Rendering;

namespace HollowKit;

#nullable enable

/// <summary>
/// Copies pictures from the player's own running game into sheets the page can read. Once: later starts reuse them. The graphics card
/// puts a few pictures per frame on a sheet, the sheet comes back without waiting for it, and a background thread writes the file.
/// </summary>
sealed class ArtCopier
{
    const int Size = 2048, PerFrame = 8, MaxSheets = 24, PlaceholderBytes = 200;
    const string Format = "5"; // raise when the sheets are made differently

    sealed class Index { public string key = ""; public Art art = new(); }
    sealed class Item { public string Key = ""; public Sprite? Sprite; public tk2dSpriteDefinition? Shape; public Color Tint; public bool Tight; public int Rank, X, Y, W, H; public bool Drawn; }
    sealed class Job { public int Number; public readonly List<Item> Items = new(); public SheetPacker Packer = new(Size); }

    readonly string folder, key;
    readonly Func<IEnumerable<Picture>> list;
    readonly Action<string> log;
    readonly object gate = new();
    readonly Art art = new();
    readonly Queue<Job> jobs = new();
    Job? job;
    int next, busy, restarts;
    Exception? broken;
    byte[]? raw, pixels; // one sheet each, used again for the next: the game keeps the garbage collector off during play
    readonly HashSet<string> needed = new(), asked = new();
    RenderTexture? sheet;
    Material? paint;
    bool planned, saved, again, added;

    /// <param name="list">Every picture worth copying that is loaded now.</param>
    public ArtCopier(string folder, string gameVersion, Func<IEnumerable<Picture>> list, Action<string> log)
    {
        (this.folder, this.list, this.log, key) = (folder, list, log, $"{Format} {gameVersion}");
        var file = Path.Combine(folder, "index.json");
        art.stamp = DateTime.UtcNow.Ticks.ToString("x");
        try
        {
            var kept = JsonConvert.DeserializeObject<Index>(File.ReadAllText(file));
            if (kept != null && kept.key == key && kept.art.sheets.All(s => new FileInfo(Path.Combine(folder, s.file)).Length > PlaceholderBytes)) art = kept.art;
        }
        catch (Exception e) { log("no pictures from last time: " + e.Message); }
        if (art.pics.Count > 0) log($"pictures from last time: {art.pics.Count}");
    }

    public Art State()
    {
        lock (gate) return new Art { stamp = art.stamp, done = art.done, sheets = art.sheets.ToList(), pics = new Dictionary<string, int[]>(art.pics) };
    }

    /// <summary>A save was opened: once the copying in hand is done, copy what was not loaded before, like the rough rooms of a younger save.</summary>
    public void LookAgain()
    {
        asked.Clear();
        again = true;
    }

    /// <summary>The page is about to be told to show this one. One that was not there when the list was made is copied now, asked for once.</summary>
    public void Need(string? picture)
    {
        if (!string.IsNullOrEmpty(picture)) needed.Add(picture!);
    }

    /// <summary>Call every frame while playing. Returns true when there is something new to tell the page.</summary>
    public bool Step()
    {
        if (broken != null) throw broken; // until the part that runs this turns itself off
        try { return Next(); }
        catch (Exception e)
        {
            if (++restarts >= 3) broken = e;
            // Start the list over: what is on a finished sheet is not copied again.
            if (sheet != null) { sheet.Release(); UnityEngine.Object.Destroy(sheet); }
            (job, sheet, planned) = (null, null, false);
            jobs.Clear();
            throw;
        }
    }

    bool Next()
    {
        if (saved)
        {
            if (needed.Count > 0)
            {
                lock (gate) needed.ExceptWith(art.pics.Keys);
                foreach (var picture in needed) again |= asked.Add(picture);
                needed.Clear();
            }
            if (!again) return false;
            again = planned = saved = false;
        }
        if (!planned)
        {
            lock (gate) if (busy > 0) return false; // its pictures are not on the list yet
            Plan();
            return true;
        }
        if (job == null)
        {
            if (jobs.Count == 0) return Finish();
            lock (gate) if (busy > 0) return false; // one sheet at a time
            Open(jobs.Dequeue());
            return false;
        }
        for (var n = 0; n < PerFrame && next < job.Items.Count; n++)
        {
            var item = job.Items[next++];
            try { Draw(item); }
            catch (Exception e) { log($"picture {item.Key} left out: {e.Message}"); }
        }
        if (next < job.Items.Count) return false;
        // Gone from memory before its turn, as when the player quits to the title. Not listed, so it is tried again and not kept as a hole.
        if (job.Items.RemoveAll(i => !i.Drawn) is > 0 and var lost) log($"sheet {job.Number}: {lost} pictures were gone");
        Collect(job, sheet!);
        (job, sheet) = (null, null);
        return false;
    }

    void Plan()
    {
        var items = new List<Item>();
        foreach (var picture in list())
        {
            if (art.pics.ContainsKey(picture.Key)) continue;
            var size = picture.Shape != null ? Extent(picture.Shape).Size : picture.Tight ? Box(picture.Sprite!).size * picture.Sprite!.pixelsPerUnit : picture.Sprite!.rect.size;
            var item = new Item { Key = picture.Key, Sprite = picture.Sprite, Shape = picture.Shape, Tint = picture.Tint, Tight = picture.Tight, Rank = picture.Rank, W = Mathf.CeilToInt(size.x), H = Mathf.CeilToInt(size.y) };
            if (item.W > 0 && item.H > 0 && item.W < Size - 8 && item.H < Size - 24) items.Add(item);
        }
        // A sheet that failed leaves its number free.
        var free = new Queue<int>(Enumerable.Range(0, MaxSheets).Where(n => n >= art.sheets.Count || art.sheets[n].file.Length == 0));
        Job? current = null;
        foreach (var item in items.OrderBy(i => i.Rank).ThenByDescending(i => i.H).ThenBy(i => i.Key, StringComparer.Ordinal))
        {
            if (current == null || !current.Packer.TryPlace(item.W, item.H, out item.X, out item.Y))
            {
                if (free.Count == 0) { log("no room for more pictures"); break; }
                jobs.Enqueue(current = new Job { Number = free.Dequeue() });
                current.Packer.TryPlace(item.W, item.H, out item.X, out item.Y);
            }
            current.Items.Add(item);
        }
        added |= items.Count > 0;
        planned = true; // not before: a list that fails is asked for again, and in the end the part turns itself off
        log($"pictures to copy: {items.Count} on {jobs.Count} sheets");
    }

    void Open(Job opened)
    {
        (job, next) = (opened, 0);
        sheet = new RenderTexture(Size, Size, 0, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB);
        sheet.Create();
        var before = RenderTexture.active;
        RenderTexture.active = sheet;
        GL.Clear(false, true, Color.clear);
        RenderTexture.active = before;
        const int n = SheetPacker.Marker;
        var marker = new Texture2D(n, n, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point };
        marker.LoadRawTextureData(Pixels.MarkerPicture());
        marker.Apply();
        Put(marker, new[] { new Vector2(0, 0), new Vector2(0, n), new Vector2(n, n), new Vector2(n, 0) },
            new[] { new Vector2(0, 0), new Vector2(0, 1), new Vector2(1, 1), new Vector2(1, 0) }, new ushort[] { 0, 1, 2, 0, 2, 3 });
        UnityEngine.Object.Destroy(marker);
    }

    /// <summary>Lower left corner in the drawing's own units, and size in pixels.</summary>
    static (Vector2 From, Vector2 Size) Extent(tk2dSpriteDefinition shape)
    {
        Vector2 from = shape.positions[0], to = from;
        foreach (Vector2 p in shape.positions) (from, to) = (Vector2.Min(from, p), Vector2.Max(to, p));
        return (from, new Vector2((to.x - from.x) / shape.texelSize.x, (to.y - from.y) / shape.texelSize.y));
    }

    /// <summary>The drawn part of a sprite in its own units: many have a wide empty edge.</summary>
    public static Bounds Box(Sprite sprite)
    {
        var corners = sprite.vertices;
        if (corners.Length == 0) return default;
        Vector2 from = corners[0], to = from;
        foreach (var p in corners) (from, to) = (Vector2.Min(from, p), Vector2.Max(to, p));
        return new Bounds((from + to) / 2, to - from);
    }

    void Draw(Item item)
    {
        if (item.Shape is { } shape)
        {
            var material = shape.materialInst != null ? shape.materialInst : shape.material;
            if (material == null || material.mainTexture == null) return;
            var from = Extent(shape).From;
            var at = shape.positions.Select(p => new Vector2(item.X + (p.x - from.x) / shape.texelSize.x, item.Y + (p.y - from.y) / shape.texelSize.y)).ToArray();
            Put(material.mainTexture, at, shape.uvs, shape.indices.Select(i => (ushort)i).ToArray());
            item.Drawn = true;
            return;
        }
        if (item.Sprite == null || item.Sprite.texture == null) return;
        var sprite = item.Sprite;
        Vector2[] places = sprite.vertices, uv = sprite.uv;
        var pivot = item.Tight ? -(Vector2)Box(sprite).min * sprite.pixelsPerUnit : sprite.pivot;
        for (var i = 0; i < places.Length; i++)
        {
            var (x, y) = Pixels.Corner(places[i].x, places[i].y, sprite.pixelsPerUnit, pivot.x, pivot.y, item.X, item.Y);
            places[i] = new Vector2(x, y);
        }
        Put(sprite.texture, places, uv, sprite.triangles);
        item.Drawn = true;
    }

    /// <summary>Draws triangles of a texture on the sheet, pixel for pixel and without blending.</summary>
    /// <param name="places">Corners in pixels of the sheet.</param>
    void Put(Texture from, Vector2[] places, Vector2[] uv, ushort[] triangles)
    {
        if (paint == null)
        {
            var shader = Shader.Find("Hidden/BlitCopy"); // the one behind Graphics.Blit, always part of the game
            if (shader == null) throw new InvalidOperationException("no shader to copy pictures with");
            paint = new Material(shader) { hideFlags = HideFlags.HideAndDontSave };
        }
        var before = RenderTexture.active;
        GL.PushMatrix();
        try
        {
            RenderTexture.active = sheet;
            GL.LoadPixelMatrix(0, Size, 0, Size);
            paint.mainTexture = from;
            if (!paint.SetPass(0)) throw new InvalidOperationException("the shader to copy pictures with does not work");
            GL.Begin(GL.TRIANGLES);
            try
            {
                foreach (var corner in triangles)
                {
                    GL.TexCoord2(uv[corner].x, uv[corner].y);
                    GL.Vertex3(places[corner].x, places[corner].y, 0);
                }
            }
            finally { GL.End(); }
        }
        finally
        {
            GL.PopMatrix();
            RenderTexture.active = before;
            paint.mainTexture = null; // or it would keep the game's texture in memory
        }
    }

    void Collect(Job done, RenderTexture target)
    {
        lock (gate) busy++;
        AsyncGPUReadback.Request(target, 0, TextureFormat.RGBA32, request =>
        {
            var watch = System.Diagnostics.Stopwatch.StartNew();
            var came = false;
            try
            {
                if (!request.hasError)
                {
                    request.GetData<byte>().CopyTo(raw ??= new byte[Size * Size * 4]);
                    came = true;
                }
            }
            catch (Exception e) { log("could not read a sheet: " + e.Message); }
            target.Release();
            UnityEngine.Object.Destroy(target);
            if (!came) { log($"sheet {done.Number} did not come back"); lock (gate) busy--; return; }
            var ms = watch.Elapsed.TotalMilliseconds;
            Task.Run(() => Write(done, raw!, ms));
        });
    }

    void Write(Job done, byte[] raw, double ms)
    {
        try
        {
            var turned = Pixels.Turned(raw, Size) ?? throw new InvalidDataException("the test picture is not on the sheet");
            if (turned.Sheet) Pixels.FlipRows(raw, Size);
            var height = done.Packer.UsedHeight;
            pixels ??= new byte[Size * Size * 4];
            Array.Clear(pixels, 0, pixels.Length);
            // Rows now run from the bottom up unless each picture was turned.
            foreach (var i in done.Items) Pixels.Copy(raw, pixels, Size, i.X, i.Y, i.W, i.H, turned.Each, i.Tint.r, i.Tint.g, i.Tint.b, i.Tint.a);
            var name = $"sheet-{done.Number}.png";
            using (var file = new FileStream(Path.Combine(folder, name), FileMode.Create, FileAccess.Write)) Png.Write(file, pixels, Size, height);
            lock (gate)
            {
                restarts = 0;
                while (art.sheets.Count <= done.Number) art.sheets.Add(new Sheet());
                art.sheets[done.Number] = new Sheet { file = name, stamp = DateTime.UtcNow.Ticks.ToString("x"), w = Size, h = height };
                foreach (var i in done.Items) art.pics[i.Key] = Pixels.Empty(pixels, Size, i.X, i.Y, i.W, i.H) ? new[] { done.Number, 0, 0, 0, 0 } : new[] { done.Number, i.X, i.Y, i.W, i.H };
            }
            log($"sheet {done.Number}: {done.Items.Count} pictures, sheet turned {turned.Sheet}, pictures turned {turned.Each}, fetched in {ms:0} ms");
        }
        catch (Exception e) { log($"sheet {done.Number} skipped: {e.Message}"); }
        finally { lock (gate) busy--; }
    }

    bool Finish()
    {
        lock (gate)
        {
            if (busy > 0) return false;
            saved = art.done = true;
            raw = pixels = null;
            log($"pictures ready: {art.pics.Count}");
            // Only whole sets are kept: a sheet that failed is tried again at the next start.
            if (!added || art.pics.Count == 0 || art.sheets.Any(s => s.file.Length == 0)) return true;
            added = false;
        }
        var whole = new Index { key = key, art = State() };
        Task.Run(() =>
        {
            try { File.WriteAllText(Path.Combine(folder, "index.json"), JsonConvert.SerializeObject(whole)); }
            catch (Exception e) { log("the list of pictures was not kept: " + e.Message); }
        });
        return true;
    }
}

/// <param name="Rank">Low ones get their place on the sheets first.</param>
/// <param name="Tight">Without the empty edge, see ArtCopier.Box.</param>
/// <param name="Shape">For what the game draws with 2D Toolkit instead of a sprite.</param>
record struct Picture(string Key, Sprite? Sprite, Color Tint, int Rank, tk2dSpriteDefinition? Shape = null, bool Tight = false);
