// The DroidDeck link for games with their own .NET: .NET Framework 4, Mono, .NET 5 and later. Older Unity: ../csharp35.
#nullable enable
using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace CompanionKit;

/// <summary>
/// Sends topics to DroidDeck from a background thread. Call Publish from the game thread with plain data only
/// (copy values out of game objects first). It makes the JSON at once, also of a state that did not change: publish a big
/// topic from a thread of the mod's own, or only when it changed. Keeps the latest of each topic and replays them on every connection.
/// </summary>
public sealed class CompanionLink
{
    static readonly int[] RetryMs = { 1000, 2000, 5000 };
    const int SteadyMs = 10000; // up this long: DroidDeck took the token, so this was a real connection
    static readonly JsonSerializer Json = JsonSerializer.Create(new JsonSerializerSettings { NullValueHandling = NullValueHandling.Ignore });

    readonly int port, version;
    readonly string[] order;
    readonly Action<string>? log;
    readonly string? token = Environment.GetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN");
    readonly string session = Guid.NewGuid().ToString("N").Substring(0, 8);
    readonly object gate = new(); // held for a moment only, never while sending
    readonly Dictionary<string, string> bodies = new();
    readonly List<string> changed = new();
    long seq;
    volatile bool connected, closed;
    volatile TcpClient? current;
    volatile string[]? words; // what may be hidden; null: this mod takes no commands and nothing is read
    volatile Ear? ear; // of this connection only, so an old one never decides anything

    /// <param name="order">Topic names in the order to replay them, "hello" first.</param>
    public CompanionLink(int port, int version, params string[] order) : this(port, version, null, order) { }

    /// <param name="log">Told when the link comes and goes, from the background thread.</param>
    /// <param name="order">Topic names in the order to replay them, "hello" first.</param>
    public CompanionLink(int port, int version, Action<string>? log, params string[] order)
    {
        (this.port, this.version, this.log, this.order) = (port, version, log, order);
        new Thread(Loop) { IsBackground = true, Name = "CompanionLink" }.Start();
    }

    /// <summary>False while nobody listens. What is published then is kept, and sent when somebody does.</summary>
    public bool Connected => connected;

    /// <summary>Full state of a topic. Does nothing when it is the same as last time. Null fields are left out.</summary>
    public void Publish(string topic, object state)
    {
        if (Array.IndexOf(order, topic) < 0) throw new ArgumentException($"Unknown topic {topic}");
        var body = JObject.FromObject(state, Json).ToString(Formatting.None);
        lock (gate)
        {
            if (bodies.TryGetValue(topic, out var old) && old == body) return;
            bodies[topic] = body;
            if (!changed.Contains(topic)) changed.Add(topic);
            Monitor.Pulse(gate);
        }
    }

    /// <summary>
    /// Call once to let the page say which parts of the game's own screen to hide. Until then nothing the page sends is read.
    /// The page's command is <c>hide</c> with <c>{ parts: [...] }</c>, repeated every 5 seconds (useTellGame in the page kit).
    /// </summary>
    /// <param name="parts">The only words that count. Everything else the page sends is ignored.</param>
    public void AllowHiding(params string[] parts)
    {
        words = parts;
        lock (gate) Monitor.Pulse(gate);
    }

    /// <summary>
    /// What to hide now, in the order of AllowHiding. Empty, so show everything, before the first word of the page, after 15 seconds
    /// without one, and as soon as the link is gone. Cheap enough for every frame, and the same array as long as nothing changed.
    /// </summary>
    public string[] Hidden => ear?.Now(ForgetMs) ?? Nothing;
    internal int ForgetMs = 15000; // a test makes it shorter
    static readonly string[] Nothing = new string[0];

    /// <summary>For the game's quit event: drops the connection, for good.</summary>
    public void Close()
    {
        closed = true;
        ear = null;
        try { current?.Close(); } catch (Exception) { }
        lock (gate) Monitor.Pulse(gate);
    }

    // Call with the lock held, for lines that are sent next: so seq rises from line to line.
    string Line(string topic, string body) =>
        $"{{\"t\":\"{topic}\",\"v\":{version},\"session\":\"{session}\",\"seq\":{++seq}{(body == "{}" ? "}" : "," + body.Substring(1))}";

    void Loop()
    {
        var failures = 0;
        var refused = false; // the last connection was dropped early; said once, not at every try
        while (!closed)
        {
            var wasUp = false;
            var upSince = 0;
            try
            {
                using var client = new TcpClient { NoDelay = true, SendTimeout = 3000 };
                current = client;
                client.Connect(IPAddress.Loopback, port);
                using var stream = client.GetStream();
                if (token != null) Send(stream, token);
                var batch = new List<string>();
                lock (gate)
                {
                    changed.Clear();
                    foreach (var topic in order) if (bodies.TryGetValue(topic, out var body)) batch.Add(Line(topic, body));
                }
                foreach (var line in batch) Send(stream, line);
                connected = wasUp = true;
                upSince = Environment.TickCount;
                if (!refused) Say($"connected to DroidDeck on port {port}");
                Pump(client, stream);
            }
            catch (Exception e)
            {
                // Everything means "try again later": refused, dropped, timed out, closed by us. Nothing may leave this thread, or the game ends.
                if (wasUp && unchecked(Environment.TickCount - upSince) >= SteadyMs)
                {
                    refused = false;
                    failures = 0;
                    Say($"connection lost: {e.Message}");
                }
                else if (wasUp)
                {
                    // A missing or wrong token looks like this: taken, then closed.
                    if (!refused) Say($"cannot stay connected, DroidDeck closed it early: {e.Message}");
                    refused = true;
                }
                else if (failures == 0 && !refused) Say($"cannot connect to DroidDeck on port {port}: {e.Message}");
            }
            connected = false;
            current = null;
            ear = null;
            if (!closed) Thread.Sleep(RetryMs[Math.Min(failures++, RetryMs.Length - 1)]);
        }
    }

    void Pump(TcpClient client, Stream stream)
    {
        var batch = new List<string>();
        while (!closed)
        {
            if (ear == null && words is { } allowed)
            {
                var mine = new Ear(allowed, version);
                ear = mine;
                new Thread(() => mine.Listen(client.Client, () => ear == mine && !closed)) { IsBackground = true, Name = "CompanionLink ear" }.Start();
            }
            batch.Clear();
            lock (gate)
            {
                if (changed.Count == 0) Monitor.Wait(gate, 2000);
                foreach (var topic in changed) batch.Add(Line(topic, bodies[topic]));
                changed.Clear();
                if (batch.Count == 0) batch.Add(Line("beat", "{}"));
            }
            foreach (var line in batch) Send(stream, line);
        }
    }

    static void Send(Stream stream, string line)
    {
        var bytes = Encoding.UTF8.GetBytes(line + "\n");
        stream.Write(bytes, 0, bytes.Length);
    }

    void Say(string text)
    {
        if (closed) return;
        try { log?.Invoke(text); } catch (Exception) { }
    }

    /// <summary>Listens to the page on one connection, on a thread of its own. Keeps only the last choice, and when it came.</summary>
    sealed class Ear
    {
        const int MaxLine = 1024;
        // Exactly what the page kit's send() writes. No JSON reader: Celeste brings none, and nothing else is to be understood.
        static readonly Regex Command = new("^\\{\"c\":\"hide\",\"v\":([0-9]{1,9}),\"id\":[0-9]+,\"args\":\\{\"parts\":\\[((?:\"[^\"\\\\]*\",?)*)\\]\\}\\}\\r?$", RegexOptions.CultureInvariant);

        sealed class Choice
        {
            public readonly string[] Parts;
            public readonly int At = Environment.TickCount;
            public Choice(string[] parts) => Parts = parts;
        }

        readonly string[] words;
        readonly int version;
        Choice? last;

        public Ear(string[] words, int version) => (this.words, this.version) = (words, version);

        public string[]? Now(int forgetMs)
        {
            var choice = Volatile.Read(ref last);
            if (choice == null) return null;
            if (unchecked(Environment.TickCount - choice.At) < forgetMs) return choice.Parts;
            Interlocked.CompareExchange(ref last, null, choice); // unless a newer one just came
            return null;
        }

        public void Listen(Socket socket, Func<bool> wanted)
        {
            try
            {
                var bytes = new byte[1024];
                var line = new byte[MaxLine];
                var length = 0; // above MaxLine: too long, skipped up to its end
                while (wanted())
                {
                    if (!socket.Poll(500000, SelectMode.SelectRead)) continue; // never waits inside Receive, which not every Mono ends on Close
                    var count = socket.Receive(bytes);
                    if (count == 0) break;
                    for (var i = 0; i < count; i++)
                    {
                        if (bytes[i] != '\n')
                        {
                            if (length < MaxLine) line[length] = bytes[i];
                            if (length <= MaxLine) length++;
                            continue;
                        }
                        if (length <= MaxLine && Read(Encoding.UTF8.GetString(line, 0, length)) is { } parts) Volatile.Write(ref last, new Choice(parts));
                        length = 0;
                    }
                }
            }
            catch (Exception) { } // the link is gone; the thread that sends notices and connects again
            Volatile.Write(ref last, null);
        }

        /// <summary>Null: not a hide command, so the last choice stands.</summary>
        string[]? Read(string line)
        {
            var command = Command.Match(line);
            if (!command.Success || int.Parse(command.Groups[1].Value) != version) return null;
            var asked = command.Groups[2].Value.Split(',');
            var next = Array.FindAll(words, w => Array.IndexOf(asked, "\"" + w + "\"") >= 0);
            var now = Volatile.Read(ref last)?.Parts;
            return now != null && string.Join(",", now) == string.Join(",", next) ? now : next;
        }
    }
}
