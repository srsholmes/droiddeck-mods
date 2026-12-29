namespace HollowKnightCompanion;

#nullable enable

/// <summary>One number for everything a topic is made of. Counting it up is cheap and leaves next to nothing for the garbage collector, which the game keeps off during play.</summary>
public sealed class Stamp
{
    public ulong Value { get; private set; } = 14695981039346656037;

    public void Add(int v) => Value = unchecked((Value ^ (uint)v) * 1099511628211);
    public void Add(bool v) => Add(v ? 1 : 2);
    public void Add(float v) => Add(v.GetHashCode());

    public void Add(string? v)
    {
        Add(v == null ? -1 : v.Length);
        if (v != null) foreach (var c in v) Add(c);
    }
}

/// <summary>A big topic is only put together when something it is made of changed, or for another save.</summary>
public sealed class OnChange
{
    ulong last;
    bool known;

    public void Forget() => known = false;

    /// <param name="work">False when there was nothing to read yet: then it runs again next time, as after an exception.</param>
    public void Run(ulong stamp, Func<bool> work)
    {
        if (known && stamp == last) return;
        known = false;
        if (!work()) return;
        (last, known) = (stamp, true);
    }
}
