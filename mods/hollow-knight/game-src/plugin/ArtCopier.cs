using Newtonsoft.Json;
using UnityEngine;
using UnityEngine.Rendering;

namespace HollowKnightCompanion;

#nullable enable

/// <summary>
/// Copies pictures from the player's own running game into sheets the page can read. Once: later starts reuse them. The graphics card
/// puts a few pictures per frame on a sheet, the sheet comes back without waiting for it, and a background thread writes the file.
/// </summary>
sealed class ArtCopier
{
    const int Size = 2048, PerFrame = 8, MaxSheets = 10, PlaceholderBytes = 200;
    const string Format = "1"; // raise when the sheets are made differently

    sealed class Index { public string key = ""; public Art art = new(); }
    sealed class Item { public string Key = ""; public Sprite Sprite = null!; public Color Tint; public int X, Y, W, H; public bool Drawn; }
    sealed class Job { public int Number; public readonly List<Item> Items = new(); public SheetPacker Packer = new(Size); }

    readonly string folder, key;
    readonly Action<string> log;
    readonly object gate = new();
    readonly Art art = new();
    readonly Queue<Job> jobs = new();
    Job? job;
    int next, busy;
    RenderTexture? sheet;
    bool planned, saved, again;

    public ArtCopier(string folder, string gameVersion, Action<string> log)
    {
        (this.folder, this.log, key) = (folder, log, $"{Format} {gameVersion}");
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
    public void LookAgain() => again = true;

    /// <summary>Call every frame while playing. Returns true when there is something new to tell the page.</summary>
    public bool Step(GameManager gm)
    {
        if (saved)
        {
            if (!again) return false;
            again = planned = saved = false;
        }
        if (!planned) { Plan(gm); return true; }
        if (job == null)
        {
            if (jobs.Count == 0) return Finish();
            lock (gate) if (busy > 0) return false; // one sheet at a time
            Open(jobs.Dequeue());
            return false;
        }
        for (var n = 0; n < PerFrame && next < job.Items.Count; n++) Draw(job.Items[next++]);
        if (next < job.Items.Count) return false;
        // Gone from memory before its turn, as when the player quits to the title. Not listed, so it is tried again and not kept as a hole.
        if (job.Items.RemoveAll(i => !i.Drawn) is > 0 and var lost) log($"sheet {job.Number}: {lost} pictures were gone");
        Collect(job, sheet!);
        (job, sheet) = (null, null);
        return false;
    }

    void Plan(GameManager gm)
    {
        planned = true;
        var items = new List<Item>();
        foreach (var pair in GameReader.Pictures(gm))
        {
            if (art.pics.ContainsKey(pair.Key)) continue;
            var rect = pair.Value.Sprite.rect;
            var item = new Item { Key = pair.Key, Sprite = pair.Value.Sprite, Tint = pair.Value.Tint, W = Mathf.CeilToInt(rect.width), H = Mathf.CeilToInt(rect.height) };
            if (item.W > 0 && item.H > 0 && item.W < Size - 8 && item.H < Size - 24) items.Add(item);
        }
        Job? current = null;
        foreach (var item in items.OrderByDescending(i => i.H).ThenBy(i => i.Key, StringComparer.Ordinal))
        {
            if (current == null || !current.Packer.TryPlace(item.W, item.H, out item.X, out item.Y))
            {
                if (art.sheets.Count + jobs.Count >= MaxSheets) { log("no room for more pictures"); break; }
                jobs.Enqueue(current = new Job { Number = art.sheets.Count + jobs.Count });
                current.Packer.TryPlace(item.W, item.H, out item.X, out item.Y);
            }
            current.Items.Add(item);
        }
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
        Put(marker, 0, 0, n, n, 0, 0);
        UnityEngine.Object.Destroy(marker);
    }

    void Draw(Item item)
    {
        if (item.Sprite == null || item.Sprite.texture == null) return;
        // The picture without its empty edges, back where it belongs inside its full size.
        Rect part = item.Sprite.textureRect;
        Vector2 offset = item.Sprite.textureRectOffset;
        int x = Mathf.RoundToInt(offset.x), y = Mathf.RoundToInt(offset.y);
        Put(item.Sprite.texture, Mathf.RoundToInt(part.x), Mathf.RoundToInt(part.y), Mathf.Min(Mathf.RoundToInt(part.width), item.W - x), Mathf.Min(Mathf.RoundToInt(part.height), item.H - y), item.X + x, item.Y + y);
        item.Drawn = true;
    }

    /// <summary>Through a plain copy first: the game's textures are compressed, and a sheet can only take its own format.</summary>
    void Put(Texture from, int x, int y, int w, int h, int toX, int toY)
    {
        if (w <= 0 || h <= 0) return;
        var plain = RenderTexture.GetTemporary(from.width, from.height, 0, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB);
        var before = RenderTexture.active;
        try
        {
            Graphics.Blit(from, plain);
            Graphics.CopyTexture(plain, 0, 0, x, y, w, h, sheet, 0, 0, toX, toY);
        }
        finally
        {
            RenderTexture.active = before;
            RenderTexture.ReleaseTemporary(plain);
        }
    }

    void Collect(Job done, RenderTexture target)
    {
        lock (gate) busy++;
        AsyncGPUReadback.Request(target, 0, TextureFormat.RGBA32, request =>
        {
            byte[]? raw = null;
            try { if (!request.hasError) raw = request.GetData<byte>().ToArray(); }
            catch (Exception e) { log("could not read a sheet: " + e.Message); }
            target.Release();
            UnityEngine.Object.Destroy(target);
            if (raw == null) { log($"sheet {done.Number} did not come back"); lock (gate) busy--; return; }
            Task.Run(() => Write(done, raw));
        });
    }

    void Write(Job done, byte[] raw)
    {
        try
        {
            var turned = Pixels.Turned(raw, Size) ?? throw new InvalidDataException("the test picture is not on the sheet");
            if (turned.Sheet) Pixels.FlipRows(raw, Size);
            var height = done.Packer.UsedHeight;
            var pixels = new byte[Size * height * 4];
            // Rows now run from the bottom up unless each picture was turned.
            foreach (var i in done.Items) Pixels.Copy(raw, pixels, Size, i.X, i.Y, i.W, i.H, turned.Each, i.Tint.r, i.Tint.g, i.Tint.b, i.Tint.a);
            var name = $"sheet-{done.Number}.png";
            using (var file = new FileStream(Path.Combine(folder, name), FileMode.Create, FileAccess.Write)) Png.Write(file, pixels, Size, height);
            lock (gate)
            {
                while (art.sheets.Count <= done.Number) art.sheets.Add(new Sheet());
                art.sheets[done.Number] = new Sheet { file = name, w = Size, h = height };
                foreach (var i in done.Items) art.pics[i.Key] = new[] { done.Number, i.X, i.Y, i.W, i.H };
            }
            log($"sheet {done.Number}: {done.Items.Count} pictures, sheet turned {turned.Sheet}, pictures turned {turned.Each}");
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
            // Only whole sets are kept: a sheet that failed is tried again at the next start.
            if (art.pics.Count > 0 && art.sheets.All(s => s.file.Length > 0)) File.WriteAllText(Path.Combine(folder, "index.json"), JsonConvert.SerializeObject(new Index { key = key, art = art }));
            log($"pictures ready: {art.pics.Count}");
            return true;
        }
    }
}
