namespace CelesteCompanion;

#nullable enable

/// <summary>One topic's work. It turns itself off after three failures in a row, so one broken part never costs the others.</summary>
public sealed class Part
{
    const int MaxFailures = 3;
    public readonly string Name;
    readonly Action<string> fail;
    int failures;

    public volatile string State = "waiting"; // waiting, ok, off

    public Part(string name, Action<string> fail) { (Name, this.fail) = (name, fail); }

    public void Run(Action work)
    {
        if (State == "off") return;
        try
        {
            work();
            failures = 0;
            State = "ok";
        }
        catch (Exception e)
        {
            var cause = e.InnerException ?? e;
            if (++failures < MaxFailures) { fail($"{Name}, try {failures} of {MaxFailures}: {cause}"); return; }
            State = "off";
            fail($"{Name} is off: {cause.GetType().Name}: {cause.Message}");
        }
    }
}

/// <summary>A short log, started again with every start of the game.</summary>
public sealed class ModLog
{
    const int MaxLines = 200;
    readonly string path;
    readonly object gate = new();
    int lines;

    /// <param name="fresh">Start again. The starter does; the part inside the game writes on.</param>
    public ModLog(string path, bool fresh)
    {
        this.path = path;
        if (fresh) try { File.WriteAllText(path, ""); } catch (Exception) { }
    }

    public void Line(string text)
    {
        lock (gate)
        {
            if (++lines > MaxLines) return;
            try { File.AppendAllText(path, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss} {text}\r\n"); } catch (Exception) { }
        }
    }
}
