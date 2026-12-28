namespace OuterWildsCompanion;

#nullable enable

/// <summary>One note as the game holds it.</summary>
public sealed class RawFact
{
    public string Text = "";
    /// <summary>The card a rumour came from.</summary>
    public string? Source;
    public bool Revealed, Rumour;
    public int Order;
}

/// <summary>One card as the game holds it, discovered or not.</summary>
public sealed class RawEntry
{
    public string Id = "", Name = "", Color = "", Body = "", Parent = "";
    public Known State;
    public bool Curiosity, Unread, More;
    public double X, Y;
    public string? Pic;
    public List<RawFact> Facts = new();
}

public sealed class RawBody { public string Id = "", Name = ""; public string? Pic; }

public enum Known { Hidden, Heard, Visited }

/// <summary>What may leave the game: exactly what the player's own log shows. Nothing here needs the game, so all of it is tested.</summary>
public static class Rules
{
    public static Log Filter(IReadOnlyList<RawEntry> all, IEnumerable<RawBody> bodies, string? moreText)
    {
        var log = new Log { moreText = moreText };
        var known = all.Where(e => e.State != Known.Hidden).ToDictionary(e => e.Id);
        var page = bodies.ToList();
        var listed = new HashSet<string>(page.Select(b => b.Id));
        foreach (var e in all)
        {
            if (e.State == Known.Hidden) continue;
            var visited = e.State == Known.Visited;
            var parent = known.TryGetValue(e.Parent, out var p) ? p : null;
            var shown = e.Facts.Where(f => f.Revealed).ToList();
            log.entries.Add(new Entry
            {
                id = e.Id,
                name = e.Name,
                state = visited ? "visited" : "heard",
                x = e.X,
                y = e.Y,
                size = parent != null ? parent.Curiosity ? .8 : .6 : e.Curiosity ? 2 : 1,
                color = e.Color,
                body = listed.Contains(e.Body) ? e.Body : null, // on no page of the game: nobody says where it is
                parent = parent?.Id,
                pic = visited ? e.Pic : null, // a place heard of has no photo in the game either
                unread = e.Unread,
                more = visited && e.More,
                order = shown.Count > 0 ? shown.Max(f => f.Order) : null,
                facts = shown.Where(f => f.Rumour != visited).Select(f => f.Text).ToList(),
            });
        }
        log.links = Links(known);
        foreach (var b in page)
        {
            var here = known.Values.Where(e => e.Body == b.Id).ToList();
            if (here.Count == 0) continue;
            log.bodies.Add(new Body { id = b.Id, name = b.Name, pic = b.Pic, unread = here.Any(e => e.Unread), state = here.Any(e => e.State == Known.Visited) ? "visited" : "heard" });
        }
        return log;
    }

    /// <summary>
    /// The planets with a card the log shows, in the order of the game's planet page. One that is not on that page is left out:
    /// the game never names it there. When the page could not be read, the cards have to do.
    /// </summary>
    public static List<string> Listed(IEnumerable<string> page, IEnumerable<RawEntry> entries)
    {
        var known = entries.Where(e => e.State != Known.Hidden && e.Body.Length > 0).Select(e => e.Body).Distinct().ToList();
        var order = page.Distinct().ToList();
        return order.Count == 0 ? known : order.Where(known.Contains).ToList();
    }

    /// <summary>An arrow from the source of a rumour to what it tells about. Of two opposite ones the older stays, as in the game.</summary>
    static List<Link> Links(Dictionary<string, RawEntry> known)
    {
        var found = new Dictionary<(string From, string To), (int Order, Link Link)>();
        foreach (var e in known.Values)
        foreach (var f in e.Facts)
        {
            if (!f.Revealed || !f.Rumour || f.Source == null || f.Source == e.Id || !known.ContainsKey(f.Source)) continue;
            var key = (f.Source, e.Id);
            if (!found.TryGetValue(key, out var had)) had = (int.MaxValue, new Link { from = f.Source, to = e.Id });
            had.Link.facts.Add(f.Text);
            found[key] = (Math.Min(had.Order, f.Order), had.Link);
        }
        return found.Where(a => !found.TryGetValue((a.Key.To, a.Key.From), out var back) || a.Value.Order < back.Order
            || a.Value.Order == back.Order && string.CompareOrdinal(a.Key.From, a.Key.To) < 0).Select(a => a.Value.Link).ToList();
    }

    /// <summary>
    /// "playing" is only said once the log of this very game was read, so the last profile's never shows. A log that cannot be
    /// read keeps nobody waiting: the suit and the ship are there without it.
    /// </summary>
    public static string Stage(string game, bool stopped, bool logRead, bool logOff) =>
        stopped ? "stopped" : game == "playing" && !logRead && !logOff ? "loading" : game;

    /// <summary>A share of a tank, 0 to 1. Null, with one line in our log, when the number makes no sense.</summary>
    public static double? Share(string what, double value, Action<string> say)
    {
        if (value >= -.01 && value <= 1.5) return Math.Round(Math.Min(1, Math.Max(0, value)), 2); // a tank can be a little over full
        say($"left out {what}: {value}");
        return null;
    }

    /// <summary>Where something is, seen from above, from the sun. Null for nonsense and for places outside the map.</summary>
    public static (double X, double Y)? OnMap(string what, double x, double y, double edge, Action<string> say)
    {
        if (double.IsNaN(x) || double.IsInfinity(x) || double.IsNaN(y) || double.IsInfinity(y)) { say($"left out where {what} is: not a number"); return null; }
        if (x * x + y * y > edge * edge) return null;
        return (Math.Round(x), Math.Round(y));
    }

    /// <summary>What the page may say about a failure: the part and the kind of error. The rest can hold the game's inner names, which give places away.</summary>
    public static string ForThePage(string text)
    {
        const string kind = "Exception";
        var end = text.IndexOf(kind, StringComparison.Ordinal);
        if (end >= 0) return text.Substring(0, end + kind.Length);
        return text.Length > 120 ? text.Substring(0, 120) : text;
    }

    /// <summary>Mixes one more number into a fingerprint.</summary>
    public static int Mix(int print, int more) => unchecked(print * 31 + more);
}
