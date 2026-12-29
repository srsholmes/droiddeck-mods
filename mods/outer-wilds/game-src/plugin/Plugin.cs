using BepInEx;
using CompanionKit;
using System.Diagnostics;
using System.Reflection;
using System.Runtime.CompilerServices;
using UnityEngine;

namespace OuterWildsCompanion;

#nullable enable

/// <summary>Started by BepInEx. Patches nothing: it only looks at the game and tells DroidDeck what changed.</summary>
[BepInPlugin("droiddeck.outerwilds", "DroidDeck companion", Version)]
public sealed class Plugin : BaseUnityPlugin
{
    public const string Version = "0.1.3";

    void Awake()
    {
        var folder = Path.GetDirectoryName(Info.Location)!;
        var log = new ModLog(Path.Combine(folder, "companion.log"));
        try
        {
            log.Line($"1/3 plugin {Version} loaded, game {Application.version}, Unity {Application.unityVersion}");
            Watcher.Start(folder, log);
            // The game may clear away BepInEx's object, so the watcher lives on its own.
            UnityEngine.SceneManagement.SceneManager.activeSceneChanged += (_, _) => Watcher.Revive();
        }
        catch (Exception e) { log.Line("stopped, the game goes on without it: " + e); }
    }
}

/// <summary>The game's thread copies small things out, at most one part per frame. A worker thread turns them into messages.</summary>
sealed class Watcher : MonoBehaviour
{
    const int Port = 27481, ProtocolVersion = 1;
    const float StageEvery = .25f, SkyEvery = 2f, PicturesAfter = 8f, PictureEvery = .2f;
    static readonly string[] Topics = { "hello", "status", "art", "log", "suit", "ship", "sky", "clock" };

    sealed class Turn { public Part Part = null!; public float Every, Next; public double Slowest; public Func<string>? Longest; }

    static Watcher? alive;
    static CompanionLink link = null!;
    static ModLog log = null!;
    static readonly AutoResetEvent wake = new(false);
    static readonly Dictionary<string, object> fresh = new(); // topic to state, on its way to the worker
    static readonly HashSet<string> said = new();
    static readonly List<Turn> turns = new();
    static readonly LogReader reader = new(() => planets ??= Safe(GameReader.Planets));
    static List<GameReader.Planet>? planets;
    static HashSet<string> onMap = new();
    static readonly Slices sky = new(1.5, () => GameReader.Sky(onMap, whole => Post("sky", whole)));
    static ArtCopier? copier;
    static volatile string stage = "title", lastError = "";
    static volatile bool logRead, stopped;
    static string folder = "";
    static float nextStage, nextSky, playingSince;
    static int from;

    public static void Start(string companionFolder, ModLog companionLog)
    {
        (folder, log) = (companionFolder, companionLog);
        log.Line("2/3 waiting for DroidDeck, secret " + (string.IsNullOrEmpty(Environment.GetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN")) ? "MISSING: was the game started from DroidDeck?" : "found"));
        GameReader.Say = Once;
        link = new CompanionLink(Port, ProtocolVersion, log.Line, Topics);
        Application.quitting += link.Close;
        Post("hello", new Hello { mod = Plugin.Version, game = Application.version, unity = Application.unityVersion });
        Add("log", 0, () =>
        {
            if (reader.Step(Time.realtimeSinceStartup) is not { } whole) return;
            onMap = new HashSet<string>(whole.Bodies.Select(b => b.Id));
            foreach (var planet in planets ?? new()) if (planet.Secret) onMap.Remove(planet.Id);
            if (planets == null || planets.Count == 0) onMap.Clear(); // not sure what is secret: show none
            Post("log", whole);
            if (copier is { Off: true }) Post("art", copier.News(reader.Shown)); // its own turn no longer comes; what is copied already stays
        }, () => reader.Longest);
        Add("suit", .5f, () => Post("suit", GameReader.Suit()));
        Add("ship", 1, () => Post("ship", GameReader.Ship()));
        Add("sky", 0, Sky, () => sky.Longest);
        Add("clock", 1, () => Post("clock", GameReader.Clock()));
        Add("pictures", PictureEvery, Pictures, () => copier?.Doing ?? "");
        new Thread(Work) { IsBackground = true, Name = "Companion work", Priority = System.Threading.ThreadPriority.BelowNormal }.Start();
        Revive();
    }

    static void Add(string name, float every, Action read, Func<string>? longest = null) => turns.Add(new Turn { Every = every, Longest = longest, Part = new Part(name, read, Failed) });

    /// <summary>Makes the hidden object that gets a turn every frame, again if the game cleared it away.</summary>
    public static void Revive()
    {
        if (alive != null) return;
        var home = new GameObject("DroidDeckCompanion") { hideFlags = HideFlags.HideAndDontSave };
        DontDestroyOnLoad(home);
        alive = home.AddComponent<Watcher>();
    }

    static List<GameReader.Planet>? Safe(Func<List<GameReader.Planet>?> read)
    {
        try { return read(); }
        catch (Exception e) { Failed("no planet pictures and no live map: " + e); return new(); }
    }

    /// <summary>One clear line per thing left out, not one per read.</summary>
    static void Once(string text) { lock (said) if (!said.Add(text.Split(':')[0])) return; log.Line(text); }

    static void Failed(string text)
    {
        lastError = Rules.ForThePage(text);
        log.Line(text);
    }

    /// <summary>Null: nothing to read at this moment.</summary>
    static void Post(string topic, object? state)
    {
        if (state == null) return;
        lock (fresh) fresh[topic] = state;
        wake.Set();
    }

    void Update()
    {
        if (stopped) return;
        try { Tick(Time.realtimeSinceStartup); }
        catch (Exception e)
        {
            Failed("stopped, the game goes on without it: " + e);
            stopped = true;
            wake.Set();
        }
    }

    static void Tick(float now)
    {
        if (now >= nextStage)
        {
            nextStage = now + StageEvery;
            var was = stage;
            var next = GameReader.Stage();
            if (next != was) Enter(next, now);
        }
        if (stage != "playing") return;
        // One part per frame, taking turns, so that no frame carries two.
        for (var n = 0; n < turns.Count; n++)
        {
            var turn = turns[(from + n) % turns.Count];
            if (now < turn.Next || turn.Part.State == "off" || turn.Part.Name == "pictures" && now - playingSince < PicturesAfter) continue;
            from = (from + n + 1) % turns.Count;
            turn.Next = now + turn.Every;
            var watch = Stopwatch.StartNew();
            turn.Part.Run();
            var took = watch.Elapsed.TotalMilliseconds;
            if (took > turn.Slowest)
            {
                if (took > 5 && took > turn.Slowest * 1.5) log.Line($"slowest so far, {turn.Part.Name}: {took:0.0} ms{(turn.Longest?.Invoke() is { Length: > 0 } piece ? ", longest piece: " + piece : "")}");
                turn.Slowest = took;
            }
            return;
        }
    }

    static void Enter(string next, float now)
    {
        logRead = false;
        reader.Reset();
        sky.Reset();
        nextSky = 0;
        planets = null;
        onMap = new();
        if (next == "title")
        {
            // Another profile may come next: nothing of this one stays, or it would show what the other has not found.
            Post("log", new LogReader.Copied());
            Post("sky", new Sky());
            Post("art", new Art());
            copier?.Forget();
        }
        if (next == "playing") playingSince = now;
        stage = next;
        wake.Set();
    }

    static void Sky()
    {
        var now = Time.realtimeSinceStartup;
        if (logRead && now >= nextSky && sky.Step()) nextSky = now + SkyEvery;
    }

    static void Pictures()
    {
        copier ??= new ArtCopier(Path.Combine(folder, "art"), Application.version, Once);
        copier.Step(reader.Sprites);
        Post("art", copier.News(reader.Shown));
        if (copier.Off) turns.Single(t => t.Part.Name == "pictures").Part.Off("see the lines above");
    }

    /// <summary>The worker. Nothing here touches the game's thread or its objects.</summary>
    static void Work()
    {
        // Compiled here, in the background, so that the first reads cost the game's thread nothing extra.
        foreach (var type in new[] { typeof(GameReader), typeof(LogReader), typeof(HiddenPlaces), typeof(ArtCopier), typeof(Slices), typeof(Rules) }.SelectMany(t => t.GetNestedTypes(BindingFlags.Public | BindingFlags.NonPublic).Prepend(t)))
            foreach (var method in type.GetMethods(BindingFlags.Static | BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly))
                try { RuntimeHelpers.PrepareMethod(method.MethodHandle); } catch (Exception) { } // its own part will say so
        var done = false;
        while (true)
        {
            try
            {
                wake.WaitOne(1000);
                Dictionary<string, object> news;
                lock (fresh) { news = new(fresh); fresh.Clear(); }
                foreach (var topic in Topics)
                {
                    if (!news.TryGetValue(topic, out var state)) continue;
                    if (state is LogReader.Copied raw)
                    {
                        link.Publish(topic, Rules.Filter(raw.Entries, raw.Bodies, raw.MoreText));
                        logRead = raw.Entries.Count > 0;
                    }
                    else link.Publish(topic, state);
                }
                var status = new Status { stage = Rules.Stage(stage, stopped, logRead, turns.Single(t => t.Part.Name == "log").Part.State == "off"), error = lastError.Length == 0 ? null : lastError };
                foreach (var turn in turns)
                {
                    status.parts[turn.Part.Name] = turn.Part.State;
                    if (turn.Slowest > 0) status.slowest[turn.Part.Name] = Math.Ceiling(turn.Slowest);
                }
                link.Publish("status", status);
                if (!done && turns.All(t => t.Part.State != "waiting"))
                {
                    done = true;
                    log.Line("3/3 first data read: " + string.Join(", ", turns.Select(t => $"{t.Part.Name} {t.Part.State} {t.Slowest:0.0} ms")));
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
