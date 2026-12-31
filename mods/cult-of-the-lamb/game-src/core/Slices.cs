using System.Diagnostics;

namespace CultOfTheLambCompanion;

#nullable enable

/// <summary>
/// A longer read cut into small pieces, a few per frame: after each `yield return` the frame may end. The text it yields says what
/// was just done, for our log. The first run of each piece is the slow one, because the game's code behind it is compiled then.
/// </summary>
public sealed class Slices
{
    const int MaxFailures = 3;
    readonly Func<IEnumerable<string>> begin;
    readonly double budget;
    IEnumerator<string>? work;
    int failures;
    GivenUp? over;

    /// <param name="budget">No new piece is started after this many ms.</param>
    public Slices(double budget, Func<IEnumerable<string>> begin) { (this.budget, this.begin) = (budget, begin); }

    /// <summary>The longest piece so far, for the log.</summary>
    public string Longest { get; private set; } = "";
    double longest;

    /// <summary>Forget what is half done.</summary>
    public void Reset() => work = null;

    /// <summary>
    /// One frame's work; true when it was read to the end. After a failure it starts again from the beginning, and throws every time
    /// once that has failed three times in a row: the good frames before the bad one must not hide it.
    /// </summary>
    public bool Step()
    {
        if (over != null) throw over;
        var watch = Stopwatch.StartNew();
        var before = 0.0;
        try
        {
            work ??= begin().GetEnumerator();
            do
            {
                if (!work.MoveNext()) { (work, failures) = (null, 0); return true; }
                var now = watch.Elapsed.TotalMilliseconds;
                if (now - before > longest) { longest = now - before; Longest = $"{work.Current} {longest:0.0} ms"; }
                before = now;
            } while (before < budget);
            return false;
        }
        catch (Exception e)
        {
            work = null;
            if (++failures < MaxFailures) throw;
            throw over = new GivenUp(e);
        }
    }

    public sealed class GivenUp : Exception { public GivenUp(Exception why) : base(why.Message, why) { } }
}
