namespace HollowKnightCompanion;

#nullable enable

/// <summary>
/// After the title screen another save may be open, and the page still holds what the last one had. So "playing" is only said once
/// every topic was read again, or after <c>most</c> seconds, so a topic with nothing to say never holds up the rest.
/// </summary>
public sealed class FirstReads
{
    readonly double most;
    readonly HashSet<string> left = new();
    double since;

    public FirstReads(double most) => this.most = most;

    public void Begin(double now, IEnumerable<string> topics)
    {
        since = now;
        left.Clear();
        left.UnionWith(topics);
    }

    /// <summary>This topic was sent for the open save, or is off and never will be.</summary>
    public void Got(string topic) => left.Remove(topic);

    public bool Done(double now) => left.Count == 0 || now - since >= most;
}
