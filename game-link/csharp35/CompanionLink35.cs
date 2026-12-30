// The DroidDeck link for games on an old runtime: Unity 4 and 5 (Mono with the .NET 2.0/3.5 libraries).
// Same behaviour as ../csharp/CompanionLink.cs, without tasks, concurrent collections, Newtonsoft or System.Core.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

namespace CompanionKit
{
    public delegate void LinkLog(string text);

    /// <summary>
    /// Sends topics to DroidDeck from a background thread. Call Publish from the game thread with finished JSON.
    /// Keeps the latest of each topic and replays them on every connection: token, then topics in order.
    /// </summary>
    public sealed class CompanionLink35
    {
        static readonly int[] RetryMs = { 1000, 2000, 5000 };
        const int SteadyMs = 10000; // up this long: DroidDeck took the token, so this was a real connection

        readonly int port, version;
        readonly string token, session;
        readonly string[] order;
        readonly LinkLog log;
        readonly object gate = new object();
        readonly Dictionary<string, string> bodies = new Dictionary<string, string>();
        readonly Dictionary<string, string> lines = new Dictionary<string, string>();
        readonly List<string> changed = new List<string>();
        long seq;
        volatile bool connected, closed;
        TcpClient current;
        volatile string[] allowed;
        volatile Ear ear;

        /// <param name="token">DROIDDECK_COMPANION_TOKEN, or null when the package does not use one.</param>
        /// <param name="order">Topic names in the order to replay them, "hello" first.</param>
        /// <param name="log">Called from the background thread; may be null.</param>
        public CompanionLink35(int port, int version, string token, string[] order, LinkLog log)
        {
            this.port = port;
            this.version = version;
            this.token = token;
            this.order = order;
            this.log = log;
            session = Guid.NewGuid().ToString("N").Substring(0, 8);
            Thread thread = new Thread(Loop);
            thread.IsBackground = true;
            thread.Name = "CompanionLink35";
            thread.Start();
        }

        /// <summary>False while nobody listens: skip reading the game then.</summary>
        public bool Connected { get { return connected; } }

        /// <summary>Full state of a topic as a JSON object, "{...}". Does nothing when it is the same as last time.</summary>
        public void Publish(string topic, string json)
        {
            if (Array.IndexOf(order, topic) < 0) throw new ArgumentException("Unknown topic " + topic);
            if (json.Length < 2 || json[0] != '{') throw new ArgumentException("Not a JSON object: " + topic);
            lock (gate)
            {
                string old;
                if (bodies.TryGetValue(topic, out old) && old == json) return;
                bodies[topic] = json;
                lines[topic] = Line(topic, json);
                if (!changed.Contains(topic)) changed.Add(topic);
                Monitor.Pulse(gate);
            }
        }

        /// <summary>
        /// Call once to hear the page's commands. Until then nothing the page sends is read.
        /// </summary>
        /// <param name="commands">
        /// Every command that counts, whole: its name, a space and its args exactly as the page writes them, <c>boost {"name":"speed","on":true}</c>.
        /// Everything else the page sends is ignored.
        /// </param>
        public void AllowCommands(params string[] commands)
        {
            allowed = commands;
            lock (gate) Monitor.Pulse(gate);
        }

        /// <summary>
        /// The oldest command not taken yet, as given to AllowCommands, or null. For the game thread, cheap enough for every frame.
        /// At most 16 wait; they are forgotten when the link is gone.
        /// </summary>
        public string NextCommand()
        {
            Ear now = ear;
            return now == null ? null : now.Next();
        }

        /// <summary>For the game's quit event: drops the socket so the thread cannot hold the game open.</summary>
        public void Close()
        {
            closed = true;
            ear = null;
            TcpClient client = current;
            if (client != null) try { client.Close(); } catch (Exception) { }
            lock (gate) Monitor.Pulse(gate);
        }

        // Call with the lock held: seq has to rise in the order lines are sent.
        string Line(string topic, string json)
        {
            string head = "{\"t\":\"" + topic + "\",\"v\":" + version.ToString(CultureInfo.InvariantCulture)
                + ",\"session\":\"" + session + "\",\"seq\":" + (++seq).ToString(CultureInfo.InvariantCulture);
            return json == "{}" ? head + "}" : head + "," + json.Substring(1);
        }

        void Loop()
        {
            int failures = 0;
            bool refused = false; // the last connection was dropped early; say so once, not at every try
            while (!closed)
            {
                bool wasUp = false;
                int upSince = 0;
                try
                {
                    using (TcpClient client = new TcpClient())
                    {
                        current = client;
                        client.NoDelay = true;
                        client.SendTimeout = 3000;
                        client.Connect(new IPEndPoint(IPAddress.Loopback, port));
                        NetworkStream stream = client.GetStream();
                        if (token != null) Send(stream, token);
                        List<string> batch = new List<string>();
                        lock (gate)
                        {
                            changed.Clear();
                            foreach (string topic in order) if (lines.ContainsKey(topic)) batch.Add(lines[topic]);
                        }
                        foreach (string line in batch) Send(stream, line);
                        connected = wasUp = true;
                        upSince = Environment.TickCount;
                        if (!refused) Say("connected to DroidDeck on port " + port);
                        Pump(client.Client, stream);
                    }
                }
                catch (Exception e)
                {
                    // Every failure means "try again later": refused, dropped, timed out, or closed by us.
                    bool steady = wasUp && unchecked(Environment.TickCount - upSince) >= SteadyMs;
                    if (steady)
                    {
                        refused = false;
                        failures = 0;
                        if (!closed) Say("connection lost: " + e.Message);
                    }
                    else if (wasUp)
                    {
                        // A missing or wrong token looks like this: accepted, then closed.
                        if (!refused && !closed) Say("cannot stay connected, DroidDeck closed it early: " + e.Message);
                        refused = true;
                    }
                    else if (failures == 0 && !refused) Say("cannot connect to DroidDeck on port " + port + ": " + e.Message);
                }
                connected = false;
                current = null;
                ear = null;
                if (!closed) Thread.Sleep(RetryMs[Math.Min(failures++, RetryMs.Length - 1)]);
            }
        }

        void Pump(Socket socket, NetworkStream stream)
        {
            List<string> batch = new List<string>();
            while (!closed)
            {
                if (ear == null && allowed != null) Listen(socket);
                batch.Clear();
                lock (gate)
                {
                    if (changed.Count == 0) Monitor.Wait(gate, 2000);
                    foreach (string topic in changed) batch.Add(lines[topic]);
                    changed.Clear();
                    if (batch.Count == 0) batch.Add(Line("beat", "{}"));
                }
                foreach (string line in batch) Send(stream, line);
            }
        }

        void Listen(Socket socket)
        {
            Ear mine = new Ear(allowed, version);
            ear = mine;
            Thread thread = new Thread(delegate() { mine.Listen(socket, delegate { return ear == mine && !closed; }); });
            thread.IsBackground = true;
            thread.Name = "CompanionLink35 ear";
            thread.Start();
        }

        static void Send(NetworkStream stream, string line)
        {
            byte[] bytes = Encoding.UTF8.GetBytes(line + "\n");
            stream.Write(bytes, 0, bytes.Length);
        }

        void Say(string text)
        {
            if (log != null) try { log(text); } catch (Exception) { }
        }

        delegate bool Wanted();

        /// <summary>Listens to the page on one connection, on a thread of its own.</summary>
        sealed class Ear
        {
            const int MaxLine = 1024, MaxWaiting = 16;
            // Exactly what the page kit's send() writes. No JSON reader: nothing but the allowed commands is to be understood.
            static readonly Regex Command = new Regex("^\\{\"c\":\"([A-Za-z]+)\",\"v\":([0-9]{1,9}),\"id\":[0-9]+,\"args\":(\\{.*\\})\\}\\r?$", RegexOptions.CultureInvariant);

            readonly string[] allowed;
            readonly int version;
            readonly Queue<string> waiting = new Queue<string>();

            public Ear(string[] allowed, int version)
            {
                this.allowed = allowed;
                this.version = version;
            }

            public string Next()
            {
                lock (waiting) return waiting.Count == 0 ? null : waiting.Dequeue();
            }

            public void Listen(Socket socket, Wanted wanted)
            {
                try
                {
                    byte[] bytes = new byte[1024], line = new byte[MaxLine];
                    int length = 0; // above MaxLine: too long, skipped up to its end
                    while (wanted())
                    {
                        if (!socket.Poll(500000, SelectMode.SelectRead)) continue; // never waits inside Receive, which not every Mono ends on Close
                        int count = socket.Receive(bytes);
                        if (count == 0) break;
                        for (int i = 0; i < count; i++)
                        {
                            if (bytes[i] != '\n')
                            {
                                if (length < MaxLine) line[length] = bytes[i];
                                if (length <= MaxLine) length++;
                                continue;
                            }
                            if (length <= MaxLine) Hear(Encoding.UTF8.GetString(line, 0, length));
                            length = 0;
                        }
                    }
                }
                catch (Exception) { } // the link is gone; the thread that sends notices and connects again
            }

            void Hear(string line)
            {
                Match command = Command.Match(line);
                if (!command.Success || int.Parse(command.Groups[2].Value, CultureInfo.InvariantCulture) != version) return;
                int known = Array.IndexOf(allowed, command.Groups[1].Value + " " + command.Groups[3].Value);
                if (known < 0) return;
                lock (waiting) if (waiting.Count < MaxWaiting) waiting.Enqueue(allowed[known]);
            }
        }
    }

    /// <summary>Writes one JSON object by hand. Unknown values are left out by not calling Add.</summary>
    public sealed class JsonText
    {
        readonly StringBuilder sb = new StringBuilder(256);
        bool comma;

        public JsonText Open(string key) { Key(key); sb.Append('{'); comma = false; return this; }
        public JsonText Open() { return Open(null); }
        public JsonText Close() { sb.Append('}'); comma = true; return this; }
        public JsonText List(string key) { Key(key); sb.Append('['); comma = false; return this; }
        public JsonText EndList() { sb.Append(']'); comma = true; return this; }

        public JsonText Add(string key, string value) { Key(key); Quote(value); return this; }
        public JsonText Add(string key, long value) { Key(key); sb.Append(value.ToString(CultureInfo.InvariantCulture)); return this; }
        public JsonText Add(string key, bool value) { Key(key); sb.Append(value ? "true" : "false"); return this; }
        public JsonText Add(string key, IEnumerable<string> values)
        {
            List(key);
            foreach (string value in values) Add(null, value);
            return EndList();
        }

        public override string ToString() { return sb.ToString(); }

        void Key(string key)
        {
            if (comma) sb.Append(',');
            comma = true;
            if (key == null) return;
            Quote(key);
            sb.Append(':');
        }

        void Quote(string s)
        {
            sb.Append('"');
            foreach (char c in s)
            {
                if (c == '"' || c == '\\') sb.Append('\\').Append(c);
                else if (c < ' ') sb.Append("\\u").Append(((int)c).ToString("x4"));
                else sb.Append(c);
            }
            sb.Append('"');
        }
    }
}
