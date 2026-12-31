using Newtonsoft.Json;

namespace CultOfTheLambCompanion;

#nullable enable

/// <summary>
/// The folder with copied pictures. The package brings empty files "000.png" and on, and each picture takes one of them, so
/// DroidDeck removes them all again when the companion is turned off. When all are taken, the picture that was not asked for
/// the longest makes room: followers change their clothes, and nobody needs the old portraits.
/// </summary>
public sealed class Shelf
{
    sealed class Kept
    {
        public string key = "", stamp = "";
        /// <summary>Picture to file and the number of times that file was written, such as "017.png?3": a new picture in an old file is another address.</summary>
        public Dictionary<string, string> pics = new();
        public int writes;
    }

    readonly string folder;
    readonly object gate = new();
    readonly Queue<string> free = new();
    readonly Dictionary<string, long> asked = new();
    readonly HashSet<string> onTheWay = new();
    readonly Kept kept;
    long clock;

    /// <param name="key">Pictures made by another version of the game or of this mod are made again.</param>
    public Shelf(string folder, string key, Action<string> say)
    {
        this.folder = folder;
        kept = new Kept { key = key, stamp = DateTime.UtcNow.Ticks.ToString("x") };
        try
        {
            var old = File.Exists(Index) ? JsonConvert.DeserializeObject<Kept>(File.ReadAllText(Index)) : null;
            if (old != null && old.key == key && old.pics.Values.All(f => File.Exists(Path.Combine(folder, Name(f))))) kept = old;
        }
        catch (Exception e) { say("no pictures from last time: " + e.GetType().Name); }
        var taken = new HashSet<string>(kept.pics.Values.Select(Name));
        if (Directory.Exists(folder))
            foreach (var file in Directory.GetFiles(folder, "???.png").Select(f => Path.GetFileName(f)!).OrderBy(f => f, StringComparer.Ordinal))
                if (!taken.Contains(file)) free.Enqueue(file);
        Room = free.Count + kept.pics.Count;
    }

    string Index => Path.Combine(folder, "index.json");
    static string Name(string address) => address.Split('?')[0];

    /// <summary>How many pictures fit. 0: the folder is not as the package brought it.</summary>
    public int Room { get; }

    /// <summary>Whether it is here or on its way.</summary>
    public bool Has(string pic) { lock (gate) return kept.pics.ContainsKey(pic) || onTheWay.Contains(pic); }

    /// <summary>What the page draws from now. These are never thrown out.</summary>
    public void Ask(IEnumerable<string> pics)
    {
        lock (gate)
        {
            clock++;
            foreach (var pic in pics) asked[pic] = clock;
        }
    }

    /// <param name="may">Only these are named.</param>
    public Art State(ICollection<string> may)
    {
        lock (gate) return new Art { stamp = kept.stamp, pics = kept.pics.Where(p => may.Contains(p.Key)).ToDictionary(p => p.Key, p => p.Value) };
    }

    /// <summary>On a background thread. Written beside its place first, so nobody reads half a picture.</summary>
    /// <returns>False: everything on the shelf is in use, and this one has to wait.</returns>
    public bool Add(string pic, Action<Stream> write)
    {
        string name;
        lock (gate)
        {
            if (kept.pics.ContainsKey(pic) || onTheWay.Contains(pic)) return true;
            if (free.Count == 0 && !MakeRoom()) return false;
            name = free.Dequeue();
            onTheWay.Add(pic);
        }
        try { Swap(name, write); }
        catch (Exception)
        {
            lock (gate) { free.Enqueue(name); onTheWay.Remove(pic); }
            throw;
        }
        string json;
        lock (gate)
        {
            onTheWay.Remove(pic);
            kept.pics[pic] = $"{name}?{++kept.writes}";
            json = JsonConvert.SerializeObject(kept);
        }
        Swap("index.json", file => { using var text = new StreamWriter(file); text.Write(json); });
        return true;
    }

    bool MakeRoom()
    {
        long Last(string pic) => asked.TryGetValue(pic, out var at) ? at : 0;
        var oldest = kept.pics.Keys.Where(p => Last(p) < clock).OrderBy(Last).FirstOrDefault();
        if (oldest == null) return false;
        free.Enqueue(Name(kept.pics[oldest]));
        kept.pics.Remove(oldest);
        asked.Remove(oldest);
        return true;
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
