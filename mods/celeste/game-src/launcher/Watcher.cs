using CompanionKit;
using System.Diagnostics;
using System.Reflection;
using System.Runtime.CompilerServices;
using Microsoft.Xna.Framework;
using Monocle;

namespace CelesteCompanion;

#nullable enable

/// <summary>The game's thread copies numbers out twice a second (Tick); the link's own thread sends them.</summary>
static class Watcher
{
    const int Port = 27479, ProtocolVersion = 1;
    const int MaxFailures = 3, TickMs = 500, JournalMs = 5000, StartPatienceMs = 300_000;
    static readonly string[] Topics = { "hello", "status", "chapter", "found", "now", "room", "journal" };

    static ModLog log = null!;
    static CompanionLink link = null!;
    static readonly Dictionary<string, Part> parts = new();
    static readonly Stopwatch clock = Stopwatch.StartNew();
    static readonly Dictionary<string, object> fresh = new(); // topic -> state, on its way to the worker
    static readonly AutoResetEvent wake = new(false);
    static volatile bool stopped, playing;
    static volatile string lastError = "";
    static long nextTick, nextJournal;
    static double slowest;
    static int failures;

    /// <summary>Waits in the background until the game shows its first screen, then asks XNA to call us once per frame.</summary>
    public static void Wait(string folder, ModLog companionLog)
    {
        log = companionLog;
        new Thread(() =>
        {
            try
            {
                while (!Started())
                {
                    if (clock.ElapsedMilliseconds > StartPatienceMs)
                    {
                        log.Line($"the game never showed a screen; the companion stays off. Entry: {Assembly.GetEntryAssembly()?.GetName().Name ?? "none"}");
                        return;
                    }
                    Thread.Sleep(250);
                }
                Start(folder);
            }
            catch (Exception e) { log.Line("the companion stays off, the game goes on: " + e); }
        }) { IsBackground = true, Name = "Companion start" }.Start();
    }

    /// <summary>Nothing of the game is touched before it runs: its classes set themselves up on first use.</summary>
    static bool Started() => Assembly.GetEntryAssembly()?.GetName().Name == Program.Game && Up();

    [MethodImpl(MethodImplOptions.NoInlining)]
    static bool Up() => global::Celeste.Celeste.Instance != null && Engine.Scene != null;

    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Start(string folder)
    {
        var version = Reader.GameVersion();
        log.Line("2/3 game " + version + " is up, secret " +
            (string.IsNullOrEmpty(Environment.GetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN")) ? "MISSING: was the game started from DroidDeck?" : "found"));
        Reader.Say = Once;
        // Compiled here, in the background, so that the first read costs the game's thread nothing extra.
        foreach (var method in typeof(Reader).GetMethods(BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly))
            try { RuntimeHelpers.PrepareMethod(method.MethodHandle); } catch (Exception) { } // its own part will say so
        foreach (var name in Topics.Skip(2)) parts[name] = new Part(name, Failed);
        link = new CompanionLink(Port, ProtocolVersion, Topics);
        link.Publish("hello", new Hello { mod = Program.Version, game = version, files = Directory.Exists(Path.Combine(folder, "Content", "Maps")) ? true : null });
        new Thread(Work) { IsBackground = true, Name = "Companion work", Priority = ThreadPriority.BelowNormal }.Start();
        global::Celeste.Celeste.Instance.Components.Add(new Listener(global::Celeste.Celeste.Instance));
    }

    /// <summary>XNA's own way to run something once per frame, after the game's update. Also while the game is paused.</summary>
    sealed class Listener : GameComponent
    {
        public Listener(Game game) : base(game) { }
        public override void Update(GameTime time) => Tick();
    }

    static readonly HashSet<string> said = new();

    /// <summary>One clear line per thing left out, not one per read.</summary>
    static void Once(string text) { lock (said) if (!said.Add(text)) return; log.Line(text); }

    static void Failed(string text)
    {
        lastError = text.Length > 300 ? text.Substring(0, 300) : text;
        log.Line(text);
    }

    static void Tick()
    {
        var now = clock.ElapsedMilliseconds;
        if (stopped || now < nextTick) return;
        nextTick = now + TickMs;
        try
        {
            Read(now);
            failures = 0;
        }
        catch (Exception e)
        {
            if (++failures < MaxFailures) { Failed($"read, try {failures} of {MaxFailures}: {e}"); return; }
            Failed("stopped, the game goes on without it: " + e);
            stopped = true; // the worker says so to the page, or old numbers would look alive
            wake.Set();
        }
    }

    static void Read(long now)
    {
        var from = Stopwatch.StartNew();
        var on = Reader.Playing();
        // Each of these answers null while nothing changed. A new chapter is the most work: the rest waits for the next turn.
        if (on && !Copy("chapter", Reader.Chapter))
        {
            Copy("room", Reader.Room);
            Copy("now", Reader.Now);
            Copy("found", Reader.Found);
        }
        if (now >= nextJournal && Reader.HasSave())
        {
            nextJournal = now + JournalMs;
            Copy("journal", Reader.Journal);
        }
        playing = on;
        slowest = Math.Max(slowest, from.Elapsed.TotalMilliseconds);
        wake.Set();
    }

    /// <returns>Whether there was something new.</returns>
    static bool Copy(string topic, Func<object?> read)
    {
        object? state = null;
        parts[topic].Run(() => state = read());
        if (state == null) return false;
        lock (fresh) fresh[topic] = state;
        return true;
    }

    /// <summary>The worker. Nothing here touches the game's thread or its objects.</summary>
    static void Work()
    {
        var done = false;
        while (true)
        {
            try
            {
                wake.WaitOne(1000);
                Dictionary<string, object> news;
                lock (fresh) { news = new(fresh); fresh.Clear(); }
                foreach (var topic in Topics) if (news.TryGetValue(topic, out var state)) link.Publish(topic, state);

                var status = new Status { stage = stopped ? "stopped" : playing ? "playing" : "menu", slowestMs = Math.Ceiling(slowest), error = lastError.Length == 0 ? null : lastError };
                foreach (var part in parts) status.parts[part.Key] = part.Value.State;
                link.Publish("status", status);

                if (!done && parts.All(p => p.Value.State != "waiting"))
                {
                    done = true;
                    log.Line("3/3 first data read: " + string.Join(", ", parts.Select(p => p.Key + " " + p.Value.State)) + $"; slowest read {slowest:0.0} ms");
                }
            }
            catch (ThreadAbortException) { return; } // the game is closing
            catch (Exception e)
            {
                Failed("worker: " + e);
                Thread.Sleep(5000);
            }
        }
    }
}
