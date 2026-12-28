namespace TerrariaCompanion;

#nullable enable

/// <summary>One topic's work. It turns itself off after three failures in a row, so one broken part never costs the others.</summary>
public sealed class Part
{
    const int MaxFailures = 3;
    public readonly string Name;
    readonly Action<string> fail;
    int failures;

    public volatile string State = "waiting"; // waiting, ok, off

    /// <summary>The state of one topic that is worked on in two steps, by two parts: each thread needs its own, or the step that works hides the failures of the other.</summary>
    public static string Both(Part a, Part b) => a.State == "off" || b.State == "off" ? "off" : a.State == "ok" && b.State == "ok" ? "ok" : "waiting";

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

    public ModLog(string path)
    {
        this.path = path;
        try { File.WriteAllText(path, ""); } catch (Exception) { }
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
