namespace HollowKnightCompanion;

#nullable enable

/// <summary>One topic's reader. It turns itself off after three failures in a row, so one broken part never costs the others.</summary>
public sealed class Part
{
    const int MaxFailures = 3;
    public readonly string Name;
    readonly Action read;
    readonly Action<string> fail;
    int failures;

    public string State { get; private set; } = "waiting"; // waiting, ok, off

    public Part(string name, Action read, Action<string> fail) { (Name, this.read, this.fail) = (name, read, fail); }

    public void Off(string why)
    {
        State = "off";
        fail($"{Name} is off: {why}");
    }

    public void Run()
    {
        if (State == "off") return;
        try
        {
            read();
            failures = 0;
            State = "ok";
        }
        catch (Exception e)
        {
            var cause = e.InnerException ?? e;
            if (++failures >= MaxFailures) Off($"{cause.GetType().Name}: {cause.Message}");
            else fail($"{Name}, try {failures} of {MaxFailures}: {cause}");
        }
    }
}

/// <summary>A short log next to the plugin, started again with every start of the game.</summary>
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
