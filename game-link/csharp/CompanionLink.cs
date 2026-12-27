using System.Collections.Concurrent;
using System.Net.Sockets;
using System.Text;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace CompanionKit;

/// <summary>
/// Sends topics to DroidDeck from a background thread. Call Publish from the game thread with plain data only
/// (copy values out of game objects first). Keeps the latest of each topic and replays them on every connection.
/// </summary>
public sealed class CompanionLink
{
    readonly int port, version;
    readonly string[] order;
    readonly string? token = Environment.GetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN");
    readonly string session = Guid.NewGuid().ToString("N")[..8];
    readonly ConcurrentDictionary<string, string> latest = new();
    readonly ConcurrentDictionary<string, string> bodies = new();
    readonly ConcurrentQueue<string> changed = new();
    readonly AutoResetEvent wake = new(false);
    long seq;

    /// <param name="order">Topic names in the order to replay them, "hello" first.</param>
    public CompanionLink(int port, int version, params string[] order)
    {
        (this.port, this.version, this.order) = (port, version, order);
        new Thread(Loop) { IsBackground = true, Name = "CompanionLink" }.Start();
    }

    /// <summary>Full state of a topic. Does nothing when it is the same as last time. Null fields are left out.</summary>
    public void Publish(string topic, object state)
    {
        if (Array.IndexOf(order, topic) < 0) throw new ArgumentException($"Unknown topic {topic}");
        var body = JObject.FromObject(state, Json);
        var text = body.ToString(Formatting.None);
        if (bodies.TryGetValue(topic, out var old) && old == text) return;
        bodies[topic] = text;
        latest[topic] = Line(topic, body);
        changed.Enqueue(topic);
        wake.Set();
    }

    static readonly JsonSerializer Json = JsonSerializer.Create(new JsonSerializerSettings { NullValueHandling = NullValueHandling.Ignore });

    string Line(string topic, JObject body)
    {
        var o = new JObject { ["t"] = topic, ["v"] = version, ["session"] = session, ["seq"] = Interlocked.Increment(ref seq) };
        o.Merge(body);
        return o.ToString(Formatting.None);
    }

    void Loop()
    {
        while (true)
        {
            try
            {
                using var client = new TcpClient { NoDelay = true };
                client.Connect("127.0.0.1", port);
                using var stream = client.GetStream();
                void Send(string line) => stream.Write(Encoding.UTF8.GetBytes(line + "\n"));
                if (token != null) Send(token);
                changed.Clear();
                foreach (var t in order) if (latest.TryGetValue(t, out var l)) Send(l);
                while (true)
                {
                    if (!wake.WaitOne(2000)) Send(Line("beat", new JObject()));
                    var topics = new HashSet<string>();
                    while (changed.TryDequeue(out var t)) topics.Add(t);
                    foreach (var t in topics) Send(latest[t]);
                }
            }
            catch (Exception e) when (e is SocketException or IOException) { Thread.Sleep(2000); }
        }
    }
}
