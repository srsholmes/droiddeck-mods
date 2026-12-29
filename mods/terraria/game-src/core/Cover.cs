namespace TerrariaCompanion;

#nullable enable

/// <summary>
/// Hides one part of the game's own screen: puts an empty value in the place that says how the part is drawn, and puts back what was
/// there. Knows nothing of the game. A failure brings the part back at once; the third in a row turns this off, and nothing else.
/// </summary>
public sealed class Cover<T>
{
    const int AgainMs = 500; // after a failure
    readonly Func<bool> may;
    readonly Func<T> empty, read;
    readonly Action<T> write;
    readonly bool yields;
    readonly Part part;
    readonly Action work;
    T was = default!;
    bool ours, left, done;
    long wait;

    /// <summary>The game does not draw it now.</summary>
    public bool Hidden { get; private set; }
    public string State => part.State;

    /// <param name="may">False: show it for now, whatever was asked.</param>
    /// <param name="yields">What the player puts there meanwhile stays, until the next time it is asked for. Otherwise it is covered again, and is what comes back.</param>
    public Cover(string name, Func<bool> may, Func<T> empty, Func<T> read, Action<T> write, bool yields, Action<string> fail)
    {
        (this.may, this.empty, this.read, this.write, this.yields, work) = (may, empty, read, write, yields, Work);
        part = new Part(name, fail);
    }

    /// <summary>Every frame. Costs nothing while nobody asks.</summary>
    public void Look(bool want, long now)
    {
        if (!want) { Show(); return; }
        if (part.State == "off" || now < wait) return;
        done = false;
        part.Run(work);
        if (done) return;
        wait = now + AgainMs;
        Show();
    }

    void Work()
    {
        if (may())
        {
            T now = read(), none = empty();
            var first = !ours;
            if (first) (ours, was) = (true, now);
            if (Same(now, none)) Hidden = true;
            else if (left || (yields && !first)) (left, Hidden) = (true, false);
            else
            {
                was = now;
                write(none);
                Hidden = true;
            }
        }
        else Show();
        done = true;
    }

    /// <summary>Back to what it was, unless somebody else has changed it since. Never throws.</summary>
    public void Show()
    {
        if (!ours && !Hidden) return;
        try { if (ours && !left && Same(read(), empty())) write(was); }
        catch (Exception) { }
        (ours, left, Hidden) = (false, false, false);
    }

    static bool Same(T a, T b) => EqualityComparer<T>.Default.Equals(a, b);
}
