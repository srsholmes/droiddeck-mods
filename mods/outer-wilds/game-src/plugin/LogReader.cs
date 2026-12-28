using UnityEngine;

namespace OuterWildsCompanion;

#nullable enable

/// <summary>
/// Reads the ship log a few cards per frame. First a cheap look whether anything changed, spread over many frames; only then the texts.
/// A hidden card gives nothing but the fact that it is hidden.
/// </summary>
sealed class LogReader
{
    const int LooksPerFrame = 12, ReadsPerFrame = 3;
    const float Rest = 1f;

    public sealed class Copied { public List<RawEntry> Entries = new(); public List<RawBody> Bodies = new(); public string? MoreText; }

    readonly Func<List<GameReader.Planet>> planets;
    readonly Dictionary<string, Sprite> sprites = new();
    ShipLogManager? manager;
    Copied? copy;
    int at, print, done;
    float next;

    public LogReader(Func<List<GameReader.Planet>> planets) { this.planets = planets; }

    /// <summary>Pictures of what the log shows now, by the name the page knows them under.</summary>
    public IReadOnlyDictionary<string, Sprite> Sprites => sprites;

    /// <summary>Forget everything: another profile may be opened, or the next loop starts.</summary>
    public void Reset()
    {
        (manager, copy, at, print, done, next) = (null, null, 0, 0, 0, 0);
        sprites.Clear();
    }

    /// <summary>One frame's work. Gives the whole log when it has changed and was read to the end.</summary>
    public Copied? Step(float now)
    {
        var here = Locator.GetShipLogManager();
        if (here == null || now < next) return null;
        if (!ReferenceEquals(here, manager)) { Reset(); manager = here; }
        var all = here.GetEntryList();
        if (copy == null)
        {
            for (var n = 0; n < LooksPerFrame && at < all.Count; n++) print = Look(all[at++], print);
            if (at < all.Count) return null;
            var seen = Rules.Mix(print, (int)TextTranslation.Get().GetLanguage()) | 1; // never 0: that means nothing was read yet
            (at, print) = (0, 0);
            if (seen == done) { next = now + Rest; return null; }
            (done, copy) = (seen, new Copied());
            return null;
        }
        for (var n = 0; n < ReadsPerFrame && at < all.Count; n++) copy.Entries.Add(Read(here, all[at++]));
        if (at < all.Count) return null;
        copy.MoreText = UITextLibrary.GetString(UITextType.ShipLogMoreThere);
        AddBodies(copy);
        var whole = copy;
        (copy, at, next) = (null, 0, now + Rest);
        return whole;
    }

    static int Look(ShipLogEntry e, int print)
    {
        print = Rules.Mix(print, (int)e.GetState());
        if (e.GetState() is ShipLogEntry.State.Hidden or ShipLogEntry.State.None) return print;
        var shown = 0;
        foreach (var f in e.GetRumorFacts()) if (f.IsRevealed()) shown++;
        foreach (var f in e.GetExploreFacts()) if (f.IsRevealed()) shown += 100;
        print = Rules.Mix(print, shown);
        return Rules.Mix(print, (e.HasUnreadFacts() ? 1 : 0) + (e.HasMoreToExplore() ? 2 : 0));
    }

    RawEntry Read(ShipLogManager log, ShipLogEntry e)
    {
        var id = e.GetID();
        var state = e.GetState();
        if (state is ShipLogEntry.State.Hidden or ShipLogEntry.State.None) return new RawEntry { Id = id };
        var place = log.GetEntryCardPosition(id);
        var raw = new RawEntry
        {
            Id = id,
            State = state == ShipLogEntry.State.Explored ? Known.Visited : Known.Heard,
            Name = e.GetName(false),
            Body = e.GetAstroObjectID() ?? "",
            Parent = e.GetParentID() ?? "",
            Curiosity = e.IsCuriosity(),
            Unread = e.HasUnreadFacts(),
            More = e.HasMoreToExplore(),
            Color = "#" + ColorUtility.ToHtmlStringRGB(Locator.GetUIStyleManager().GetCuriosityColor(e.GetCuriosityName())),
            X = Math.Round(place.x),
            Y = Math.Round(place.y),
        };
        Add(raw, e.GetRumorFacts(), true);
        Add(raw, e.GetExploreFacts(), false);
        if (raw.State == Known.Visited && e.GetSprite() is { } photo && photo != null)
        {
            raw.Pic = "photo:" + id + ":" + photo.name; // the game can change a photo later
            sprites[raw.Pic] = photo;
        }
        return raw;
    }

    static void Add(RawEntry raw, List<ShipLogFact> facts, bool rumour)
    {
        foreach (var f in facts)
            if (f.IsRevealed()) raw.Facts.Add(new RawFact { Revealed = true, Rumour = rumour, Text = f.GetText(), Order = f.GetRevealOrder(), Source = f.HasSource() ? f.GetSourceID() : null });
    }

    void AddBodies(Copied to)
    {
        var known = new HashSet<string>(to.Entries.Where(e => e.State != Known.Hidden).Select(e => e.Body));
        known.Remove("");
        var pictures = planets().GroupBy(p => p.Id).ToDictionary(g => g.Key, g => g.First().Sprite);
        foreach (var id in pictures.Keys.Concat(known).Distinct()) // the page's own order first
        {
            if (!known.Contains(id)) continue;
            var name = GameReader.BodyName(id);
            var body = new RawBody { Id = id, Name = string.IsNullOrEmpty(name) ? "?" : name };
            if (pictures.TryGetValue(id, out var sprite) && sprite != null) sprites[body.Pic = "body:" + id] = sprite;
            to.Bodies.Add(body);
        }
    }
}
