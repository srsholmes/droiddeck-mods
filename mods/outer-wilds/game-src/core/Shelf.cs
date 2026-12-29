using Newtonsoft.Json;

namespace OuterWildsCompanion;

#nullable enable

/// <summary>
/// The folder with copied pictures. The package brings empty files "000.png" and on, and each picture takes the next free one:
/// so DroidDeck removes them all again when the companion is turned off, and nothing undiscovered is ever on the disk.
/// </summary>
public sealed class Shelf
{
    sealed class Kept { public string key = "", stamp = ""; public Dictionary<string, string> pics = new(); }

    readonly string folder;
    readonly object gate = new();
    readonly Queue<string> free = new();
    Kept kept;

    /// <param name="key">Pictures made by another version of the game or of this mod are made again.</param>
    public Shelf(string folder, string key, Action<string> say)
    {
        this.folder = folder;
        kept = new Kept { key = key, stamp = DateTime.UtcNow.Ticks.ToString("x") };
        try
        {
            var old = JsonConvert.DeserializeObject<Kept>(File.ReadAllText(Index));
            if (old != null && old.key == key && old.pics.Values.All(f => File.Exists(Path.Combine(folder, f)))) kept = old;
        }
        catch (Exception e) { say("no pictures from last time: " + e.GetType().Name); }
        var taken = new HashSet<string>(kept.pics.Values);
        if (Directory.Exists(folder))
            foreach (var file in Directory.GetFiles(folder, "???.png").Select(f => Path.GetFileName(f)!).OrderBy(f => f, StringComparer.Ordinal))
                if (!taken.Contains(file)) free.Enqueue(file);
    }

    string Index => Path.Combine(folder, "index.json");
    public bool Has(string pic) { lock (gate) return kept.pics.ContainsKey(pic); }
    public bool Full { get { lock (gate) return free.Count == 0; } }

    /// <summary>The pictures the page may know of. The folder can hold those of another profile, and their names tell what that player found.</summary>
    public Art State(ICollection<string> may)
    {
        lock (gate) return new Art { stamp = kept.stamp, pics = kept.pics.Where(p => may.Contains(p.Key)).ToDictionary(p => p.Key, p => p.Value) };
    }

    /// <summary>On a background thread. Written beside its place first, so nobody reads half a picture.</summary>
    public void Add(string pic, Action<Stream> write)
    {
        string name;
        lock (gate)
        {
            if (kept.pics.ContainsKey(pic) || free.Count == 0) return;
            name = free.Dequeue();
        }
        try
        {
            Swap(name, write);
        }
        catch (Exception)
        {
            lock (gate) free.Enqueue(name);
            throw;
        }
        string json;
        lock (gate)
        {
            kept.pics[pic] = name;
            json = JsonConvert.SerializeObject(kept);
        }
        Swap("index.json", file => { using var text = new StreamWriter(file); text.Write(json); });
    }

    void Swap(string name, Action<Stream> write)
    {
        string to = Path.Combine(folder, name), beside = to + ".new";
        try
        {
            using (var file = new FileStream(beside, FileMode.Create, FileAccess.Write)) write(file);
            File.Copy(beside, to, true);
        }
        finally { File.Delete(beside); } // DroidDeck does not know it, so it would stay behind
    }
}
