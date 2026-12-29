using UnityEngine;

namespace OuterWildsCompanion;

#nullable enable

/// <summary>
/// Reads the ship log in small pieces. First a cheap look whether anything changed; only then the texts.
/// A hidden card gives nothing but the fact that it is hidden.
/// </summary>
sealed class LogReader
{
    const float Rest = 1f;
    const double Budget = 1.5;

    public sealed class Copied { public List<RawEntry> Entries = new(); public List<RawBody> Bodies = new(); public string? MoreText; }

    readonly Func<List<GameReader.Planet>?> planets;
    readonly Dictionary<string, Sprite> sprites = new();
    readonly Slices slices;
    ShipLogManager? manager;
    Copied? whole;
    int done;
    float next;

    public LogReader(Func<List<GameReader.Planet>?> planets)
    {
        this.planets = planets;
        slices = new Slices(Budget, () => Read(manager!));
    }

    /// <summary>Pictures of what the log shows now, by the name the page knows them under.</summary>
    public IReadOnlyDictionary<string, Sprite> Sprites => sprites;
    /// <summary>The names of those pictures, once the log was read to the end. A new set after every change.</summary>
    public HashSet<string>? Shown { get; private set; }
    public string Longest => slices.Longest;

    /// <summary>Forget everything: another profile may be opened, or the next loop starts.</summary>
    public void Reset()
    {
        (manager, whole, Shown, done, next) = (null, null, null, 0, 0);
        slices.Reset();
        sprites.Clear();
    }

    /// <summary>One frame's work. Gives the whole log when it has changed and was read to the end.</summary>
    public Copied? Step(float now)
    {
        var here = Locator.GetShipLogManager();
        if (here == null || now < next) return null;
        if (!ReferenceEquals(here, manager)) { Reset(); manager = here; }
        if (!slices.Step()) return null;
        next = now + Rest;
        if (whole is not { } copy) return null;
        whole = null;
        Shown = new HashSet<string>(sprites.Keys);
        return copy;
    }

    IEnumerable<string> Read(ShipLogManager log)
    {
        whole = null;
        var all = log.GetEntryList();
        var print = 0;
        for (var n = 0; n < all.Count; n++) { print = Look(all[n], print); yield return "a look at a card"; }
        var seen = Rules.Mix(print, (int)TextTranslation.Get().GetLanguage()) | 1; // never 0: that means nothing was read yet
        if (seen == done) yield break;

        var copy = new Copied();
        for (var n = 0; n < all.Count; n++)
        {
            var e = all[n];
            var raw = new RawEntry { Id = e.GetID() };
            copy.Entries.Add(raw);
            var state = e.GetState();
            if (state is ShipLogEntry.State.Hidden or ShipLogEntry.State.None) continue;
            // From here on it is known. Should it become visited between two pieces, the next look sees that and reads it again.
            raw.State = state == ShipLogEntry.State.Explored ? Known.Visited : Known.Heard;
            raw.Name = e.GetName(false);
            yield return "a name";
            Describe(raw, log, e);
            yield return "a card";
            raw.Color = "#" + ColorUtility.ToHtmlStringRGB(Locator.GetUIStyleManager().GetCuriosityColor(e.GetCuriosityName()));
            yield return "a colour";
            Add(raw, e.GetRumorFacts(), true);
            yield return "rumours";
            Add(raw, e.GetExploreFacts(), false);
            yield return "notes";
            if (raw.State != Known.Visited) continue;
            AddPhoto(raw, e);
            yield return "a photo";
        }
        copy.MoreText = UITextLibrary.GetString(UITextType.ShipLogMoreThere);
        yield return "a sentence";
        var found = planets();
        var page = found ?? new();
        yield return "the planet page";
        foreach (var id in Rules.Listed(page.Select(p => p.Id), copy.Entries))
        {
            AddBody(copy, id, page.Find(p => p.Id == id)?.Sprite);
            yield return "a planet";
        }
        (done, whole) = (found == null ? 0 : seen, copy); // without a ship there was no planet page: look again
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

    static void Describe(RawEntry raw, ShipLogManager log, ShipLogEntry e)
    {
        var place = log.GetEntryCardPosition(raw.Id);
        (raw.X, raw.Y) = (Math.Round(place.x), Math.Round(place.y));
        raw.Body = e.GetAstroObjectID() ?? "";
        raw.Parent = e.GetParentID() ?? "";
        raw.Curiosity = e.IsCuriosity();
        raw.Unread = e.HasUnreadFacts();
        raw.More = e.HasMoreToExplore();
    }

    static void Add(RawEntry raw, List<ShipLogFact> facts, bool rumour)
    {
        foreach (var f in facts)
            if (f.IsRevealed()) raw.Facts.Add(new RawFact { Revealed = true, Rumour = rumour, Text = f.GetText(), Order = f.GetRevealOrder(), Source = f.HasSource() ? f.GetSourceID() : null });
    }

    void AddPhoto(RawEntry raw, ShipLogEntry e)
    {
        var photo = e.GetSprite();
        if (photo == null) return;
        raw.Pic = "photo:" + raw.Id + ":" + photo.name; // the game can change a photo later
        sprites[raw.Pic] = photo;
    }

    void AddBody(Copied to, string id, Sprite? sprite)
    {
        var name = GameReader.BodyName(id);
        var body = new RawBody { Id = id, Name = string.IsNullOrEmpty(name) ? "?" : name };
        if (sprite != null) sprites[body.Pic = "body:" + id] = sprite;
        to.Bodies.Add(body);
    }
}
