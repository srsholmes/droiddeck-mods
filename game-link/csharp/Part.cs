#nullable enable
using System;

namespace CompanionKit;

/// <summary>One topic's work. It turns itself off after three failures in a row, so one broken part never costs the others.</summary>
public sealed class Part
{
    const int MaxFailures = 3;
    public readonly string Name;
    readonly Action<string> fail;
    readonly Action? work;
    int failures;

    /// <summary>waiting, ok or off. Another thread may ask.</summary>
    public string State => state;
    volatile string state = "waiting";

    /// <param name="fail">Told about each failure, for the log.</param>
    public Part(string name, Action<string> fail) { (Name, this.fail) = (name, fail); }

    /// <param name="work">What Run() does.</param>
    public Part(string name, Action work, Action<string> fail) : this(name, fail) { this.work = work; }

    /// <summary>For good, when it is clear that it can't work: this version of the game lacks something.</summary>
    public void Off(string why)
    {
        state = "off";
        fail($"{Name} is off: {why}");
    }

    public void Run() => Run(work ?? throw new InvalidOperationException("no work given"));

    public void Run(Action work)
    {
        if (state == "off") return;
        try
        {
            work();
            if (state == "off") return; // turned off by its own work
            failures = 0;
            state = "ok";
        }
        catch (Exception e)
        {
            var cause = e.InnerException ?? e;
            if (++failures >= MaxFailures) Off($"{cause.GetType().Name}: {cause.Message}");
            else fail($"{Name}, try {failures} of {MaxFailures}: {cause}");
        }
    }

    /// <summary>
    /// The state of one topic that is worked on in two steps, by two parts: each thread needs its own, or the step that works
    /// hides the failures of the other.
    /// </summary>
    public static string Both(Part a, Part b) => a.State == "off" || b.State == "off" ? "off" : a.State == "ok" && b.State == "ok" ? "ok" : "waiting";
}
