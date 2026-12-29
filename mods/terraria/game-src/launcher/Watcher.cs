using System.Diagnostics;
using System.Reflection;
using System.Runtime.CompilerServices;
using Terraria;

namespace TerrariaCompanion;

#nullable enable

/// <summary>
/// The game's thread copies numbers out (Tick); a worker thread turns them into messages, works out what can be crafted and
/// draws the map pieces. The one thing it changes is what the player chose on the page: see Screen.cs.
/// </summary>
static class Watcher
{
    const int Port = 27474, ProtocolVersion = 1;
    const int MaxFailures = 3, TickMs = 500, SlowEvery = 4, StartPatienceMs = 180_000;
    static readonly string[] Topics = { "hello", "status", "me", "world", "map", "bag", "craft", "town", "bosses" };

    static ModLog log = null!;
    static CompanionLink link = null!;
    static MapWriter map = null!;
    static Cover<int> mapCover = null!;
    static Cover<object> healthCover = null!;
    static readonly Dictionary<string, Part> parts = new();
    static readonly Part recipes = new("craft", Failed); // the worker's half of "craft"; the game's thread has the other
    static readonly Stopwatch clock = Stopwatch.StartNew();
    static readonly AutoResetEvent wake = new(false);
    static readonly object gate = new();
    static readonly Dictionary<string, object> fresh = new(); // topic -> state, from the game's thread
    static Reach? reach;
    static volatile bool playing, multiplayer, stopped;
    static volatile string lastError = "";
    static readonly string[] Nothing = new string[0];
    static volatile string[] hidden = Nothing;
    static long nextTick;
    static int turn, failures;
    static double slowest;

    /// <summary>Waits in the background until the game has set itself up. Touching its main class earlier would set it up on our thread.</summary>
    public static void Wait(Assembly game, string folder, ModLog companionLog)
    {
        log = companionLog;
        new Thread(() =>
        {
            try
            {
                while (!AppDomain.CurrentDomain.GetAssemblies().Any(a => a.GetName().Name == "ReLogic")) Thread.Sleep(250);
                while (!Loaded())
                {
                    if (clock.ElapsedMilliseconds > StartPatienceMs) { log.Line("the game never said it was ready; the companion stays off"); return; }
                    Thread.Sleep(250);
                }
                Start(game, folder);
            }
            catch (Exception e) { log.Line("the companion stays off, the game goes on: " + e); }
        }) { IsBackground = true, Name = "Companion start" }.Start();
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    static bool Loaded() => Terraria.Program.LoadedEverything;

    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Start(Assembly game, string folder)
    {
        if (typeof(Terraria.Program).Assembly != game) throw new InvalidOperationException("the game was loaded twice");
        log.Line("2/3 game " + Reader.GameVersion() + " is up, secret " +
            (string.IsNullOrEmpty(Environment.GetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN")) ? "MISSING: was the game started from DroidDeck?" : "found"));
        foreach (var name in Topics.Skip(2)) parts[name] = new Part(name, Failed);
        map = new MapWriter(Path.Combine(folder, "DroidDeckTerraria", "map"));
        link = new CompanionLink(Port, ProtocolVersion, log.Line, Topics);
        link.AllowHiding(Screen.Map, Screen.Health);
        (mapCover, healthCover) = (Screen.MapCover(Failed), Screen.HealthCover(Failed));
        link.Publish("hello", new Hello { mod = Program.Version, game = Reader.GameVersion(), files = Directory.Exists(Path.Combine(folder, "Content", "Images")) ? true : null });
        new Thread(Work) { IsBackground = true, Name = "Companion work", Priority = ThreadPriority.BelowNormal }.Start();
        Listen();
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Listen() => Main.OnTickForThirdPartySoftwareOnly += Tick;

    static void Failed(string text)
    {
        lastError = text.Length > 300 ? text.Substring(0, 300) : text;
        log.Line(text);
    }

    /// <summary>On the game's thread, every frame.</summary>
    static void Tick()
    {
        var now = clock.ElapsedMilliseconds;
        Look(now);
        Hide(now);
    }

    /// <summary>Each part only while the page shows it itself: in a world, and as long as it can be read.</summary>
    static void Hide(long now)
    {
        var asked = playing && !stopped ? link.Hidden : Nothing;
        mapCover.Look(Asks(asked, Screen.Map, "map"), now);
        healthCover.Look(Asks(asked, Screen.Health, "me"), now);
        if (mapCover.Hidden == Array.IndexOf(hidden, Screen.Map) >= 0 && healthCover.Hidden == Array.IndexOf(hidden, Screen.Health) >= 0) return;
        hidden = (mapCover.Hidden, healthCover.Hidden) switch
        {
            (true, true) => new[] { Screen.Map, Screen.Health },
            (true, false) => new[] { Screen.Map },
            (false, true) => new[] { Screen.Health },
            _ => Nothing,
        };
        wake.Set();
    }

    static bool Asks(string[] asked, string part, string topic) => Array.IndexOf(asked, part) >= 0 && parts[topic].State == "ok";

    /// <summary>Copies only; twice a second at most.</summary>
    static void Look(long now)
    {
        if (stopped || now < nextTick) return;
        nextTick = now + TickMs;
        try
        {
            Read();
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

    static void Read()
    {
        var on = Reader.Playing();
        if (on)
        {
            var from = Stopwatch.StartNew();
            multiplayer = Reader.Multiplayer();
            // Life and place every time; the others take turns, so no single frame does it all. Only on entering a world all at once,
            // or the page would show the last world's until their turn comes.
            Copy("me", Reader.Me);
            if (playing) Slow(turn++ % SlowEvery);
            else for (var i = 0; i < SlowEvery; i++) Slow(i);
            slowest = Math.Max(slowest, from.Elapsed.TotalMilliseconds);
        }
        playing = on;
        wake.Set();
    }

    static void Slow(int which)
    {
        switch (which)
        {
            case 0: Copy("world", Reader.World); break;
            case 1: Copy("bag", Reader.Bag); break;
            case 2:
                if (recipes.State != "off") parts["craft"].Run(() => { var r = Reader.Reach(); lock (gate) reach = r; });
                break;
            default:
                if (multiplayer) break;
                Copy("town", Reader.Town);
                Copy("bosses", Reader.Bosses);
                break;
        }
    }

    static void Copy(string topic, Func<object> read) => parts[topic].Run(() =>
    {
        var state = read();
        lock (gate) fresh[topic] = state;
    });

    /// <summary>The worker. Nothing here touches the game's thread.</summary>
    static void Work()
    {
        List<Row>? rows = null;
        Dictionary<int, int[]>? groups = null;
        string reachKey = "";
        Me? me = null;
        World? world = null;
        var said = false;
        long nextMap = 0;
        while (true)
        {
            try
            {
                wake.WaitOne(1000);
                if (stopped) { Tell("stopped"); continue; }
                if (!playing)
                {
                    if (world != null) { world = null; me = null; reachKey = ""; map.Leave(); lock (gate) { fresh.Clear(); reach = null; } Publish("map", map.State()); }
                    Tell("title");
                    continue;
                }
                Dictionary<string, object> news;
                Reach? at;
                lock (gate) { news = new(fresh); fresh.Clear(); at = reach; reach = null; }
                if (news.TryGetValue("me", out var m)) me = (Me)m;
                if (news.TryGetValue("world", out var w)) world = (World)w;
                foreach (var n in news) Publish(n.Key, n.Value);

                if (at != null && at.Key() is var key && key != reachKey) recipes.Run(() =>
                {
                    rows ??= Reader.Rows();
                    groups ??= Reader.Groups();
                    link.Publish("craft", Recipes.Craftable(rows, at, groups));
                    reachKey = key;
                });
                if (me != null && world != null && clock.ElapsedMilliseconds >= nextMap)
                {
                    parts["map"].Run(() => { if (map.Step(me, world)) link.Publish("map", map.State()); });
                    nextMap = clock.ElapsedMilliseconds + map.PauseMs;
                }
                Tell("playing");
                if (!said && parts.All(p => State(p.Value) != "waiting" || (multiplayer && p.Key is "town" or "bosses")))
                {
                    said = true;
                    log.Line("3/3 first data read: " + string.Join(", ", parts.Select(p => p.Key + " " + State(p.Value))) + $"; slowest read {slowest:0.0} ms");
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

    static string State(Part part) => part.Name == "craft" ? Part.Both(part, recipes) : part.State;

    static void Publish(string topic, object state) => link.Publish(topic, state);

    static void Tell(string stage)
    {
        var status = new Status
        {
            stage = stage, multiplayer = stage == "playing" && multiplayer, slowestMs = Math.Ceiling(slowest),
            slowestMapMs = map.SlowestMs > 0 ? Math.Ceiling(map.SlowestMs) : null, error = lastError.Length == 0 ? null : lastError,
        };
        foreach (var part in parts) status.parts[part.Key] = State(part.Value);
        status.parts["hiding"] = mapCover.State == "off" || healthCover.State == "off" ? "off" : mapCover.State == "ok" || healthCover.State == "ok" ? "ok" : "waiting";
        if (hidden is { Length: > 0 } now) status.hidden = now;
        link.Publish("status", status);
    }
}
