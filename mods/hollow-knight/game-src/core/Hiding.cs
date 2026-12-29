namespace HollowKnightCompanion;

#nullable enable

/// <summary>
/// Hides parts of the game's own screen and brings them back. Knows nothing of the game: a drawing is anything that can be switched.
/// It only brings back what it hid itself. A failure brings everything back at once; the third in a row turns the hiding off, and nothing else.
/// </summary>
public sealed class Hiding<T> where T : class
{
    static readonly string[] Nothing = Array.Empty<string>();
    readonly Action<string, List<T>> find;
    readonly Func<T, bool> hide;
    readonly Action<T> show;
    readonly Action work;
    readonly Part part;
    // Kept from look to look, so that one leaves nothing for the garbage collector.
    readonly Dictionary<string, HashSet<T>> hidden = new();
    readonly HashSet<T> seen = new();
    readonly List<T> drawings = new();
    string[] wanted = Nothing;
    bool done;

    /// <summary>What is hidden now.</summary>
    public string[] Now { get; private set; } = Nothing;
    public string State => part.State;

    /// <param name="find">Adds every drawing of a part to the list, new ones too. None at all is a failure.</param>
    /// <param name="hide">False if it was hidden already, by the game: then the game brings it back, not we.</param>
    /// <param name="show">Must bear a drawing that the game has thrown away.</param>
    public Hiding(Action<string, List<T>> find, Func<T, bool> hide, Action<T> show, Action<string> fail)
    {
        (this.find, this.hide, this.show, work) = (find, hide, show, Work);
        part = new Part("hiding", fail);
    }

    /// <summary>Hides these parts and shows all others. Call again now and then: the game makes new drawings.</summary>
    public void Look(string[] parts)
    {
        if (part.State == "off" || (parts.Length == 0 && Now.Length == 0)) return;
        (wanted, done) = (parts, false);
        part.Run(work);
        if (done) Now = parts;
        else ShowAll();
    }

    void Work()
    {
        foreach (var name in Now) if (Array.IndexOf(wanted, name) < 0) Show(name);
        foreach (var name in wanted)
        {
            drawings.Clear();
            find(name, drawings);
            if (drawings.Count == 0) throw new InvalidOperationException($"{name} was not found on the game's screen");
            if (!hidden.TryGetValue(name, out var mine)) hidden[name] = mine = new HashSet<T>();
            seen.Clear();
            foreach (var drawing in drawings)
            {
                seen.Add(drawing);
                if (!mine.Contains(drawing) && hide(drawing)) mine.Add(drawing);
            }
            foreach (var drawing in mine) if (!seen.Contains(drawing)) show(drawing); // it is no longer in this part
            mine.IntersectWith(seen);
        }
        done = true;
    }

    /// <summary>Everything back, whatever happened. Never throws.</summary>
    public void ShowAll()
    {
        foreach (var name in hidden.Keys) Show(name);
        Now = Nothing;
    }

    void Show(string name)
    {
        if (!hidden.TryGetValue(name, out var mine)) return;
        foreach (var drawing in mine) try { show(drawing); } catch (Exception) { }
        mine.Clear();
    }
}
