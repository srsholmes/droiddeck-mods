using BepInEx;
using CompanionKit;
using System.Diagnostics;
using UnityEngine;

namespace SilksongCompanion;

#nullable enable

/// <summary>
/// Started by BepInEx. Patches nothing: it looks at the game twice a second and tells DroidDeck what changed. The one thing it
/// changes is what the player chose on the page: parts of the game's display are not drawn while the companion is there. See Hud.cs.
/// </summary>
[BepInPlugin("droiddeck.silksong", "DroidDeck companion", Version)]
public sealed class Plugin : BaseUnityPlugin
{
    public const string Version = "0.1.0";
    static ModLog? log;

    void Awake()
    {
        var folder = Path.GetDirectoryName(Info.Location)!;
        log = new ModLog(Path.Combine(folder, "companion.log"));
        try
        {
            log.Line($"1/3 plugin {Version} loaded, Unity {Application.unityVersion}");
            // The game may clear away BepInEx's object, so the reader lives on its own.
            Watcher.Start(folder, log);
            UnityEngine.SceneManagement.SceneManager.activeSceneChanged += (_, _) => Watcher.Revive();
        }
        catch (Exception e) { log.Line("stopped, the game goes on without it: " + e); }
    }
}

sealed class Watcher : MonoBehaviour
{
    const int Port = 27488, ProtocolVersion = 1;
    const float ReadEvery = 0.5f, SettleSeconds = 3f, WaitForAll = 10f;
    static readonly string[] Topics = { "hello", "status", "art", "hornet", "here", "map", "crest", "tasks" };

    static Watcher? alive;
    static CompanionLink link = null!;
    static ModLog log = null!;
    static string folder = "", lastError = "";
    static Part[] parts = Array.Empty<Part>();
    static Part pictures = null!;
    static Hiding<Renderer> hiding = null!;
    static string[] wanted = Array.Empty<string>();
    static int masks;
    static ArtCopier? copier;
    static Task telling = Task.CompletedTask;
    static readonly FirstReads first = new(WaitForAll);
    static readonly List<OnChange> kept = new();
    static float nextRead, nextLook, playingSince = -1;
    static double slowest, slowestArt;
    static int turn, tickFailures, hideFailures;
    static long load; // goes up with every save that is opened, also in the next run of the game
    static Save? save;
    static bool said, playing;
    static GameManager gm = null!;

    public static void Start(string companionFolder, ModLog companionLog)
    {
        (folder, log) = (companionFolder, companionLog);
        log.Line("2/3 waiting for DroidDeck, secret " + (string.IsNullOrEmpty(Environment.GetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN")) ? "MISSING: was the game started from DroidDeck?" : "found"));
        link = new CompanionLink(Port, ProtocolVersion, log.Line, Topics);
        link.AllowHiding(Hud.Health, Hud.Money);
        hiding = Hud.Hiding(Failed);
        Application.quitting += link.Close;
        parts = new[]
        {
            Make("hornet", GameReader.HornetFields, () => GameReader.Hornet(gm)),
            Make("here", GameReader.HereFields, () => MapReader.Here(gm)),
            Make("map", GameReader.MapFields, () => MapReader.State(gm), MapReader.Stamp),
            Make("crest", GameReader.CrestFields, Crest, GameReader.CrestStamp),
            Make("tasks", Array.Empty<string>(), () => GameReader.Tasks(gm, load), GameReader.TasksStamp),
        };
        pictures = new Part("pictures", CopyPictures, Failed);
        link.Publish("hello", new Hello { mod = Plugin.Version, game = GameVersion(), unity = Application.unityVersion });
        Tell("title");
        Revive();
    }

    /// <summary>Makes the hidden object that gets a turn every frame, again if the game cleared it away.</summary>
    public static void Revive()
    {
        if (alive != null) return;
        var home = new GameObject("DroidDeckCompanion") { hideFlags = HideFlags.HideAndDontSave };
        DontDestroyOnLoad(home);
        alive = home.AddComponent<Watcher>();
    }

    static string GameVersion()
    {
        try { return typeof(Constants).GetField("GAME_VERSION")?.GetRawConstantValue() as string ?? "unknown"; }
        catch (Exception) { return "unknown"; }
    }

    /// <param name="more">For a big topic, which is only read when something changed: what it is made of besides the fields it needs.</param>
    static Part Make(string name, string[] needs, Func<object?> read, Action<GameManager, Stamp>? more = null)
    {
        Action work = () => Send(name, read());
        if (more != null)
        {
            var changes = new OnChange();
            kept.Add(changes);
            work = () =>
            {
                var stamp = new Stamp();
                Fields.AddTo(stamp, gm.playerData, needs);
                more(gm, stamp);
                changes.Run(stamp.Value, () => Send(name, read()));
            };
        }
        var part = new Part(name, work, Failed);
        if (Fields.Missing(needs) is { } missing) part.Off(missing);
        return part;
    }

    /// <summary>A tool looks different once it is empty or switched, and the game only has the picture for how it is now.</summary>
    static object? Crest()
    {
        var crest = GameReader.Crest(gm, load);
        if (crest != null && copier != null) foreach (var tool in crest.tools) copier.Need(tool.pic);
        return crest;
    }

    /// <summary>Null: nothing to read at this moment, as between two rooms.</summary>
    static bool Send(string topic, object? state)
    {
        if (state == null) return false;
        link.Publish(topic, state);
        first.Got(topic);
        return true;
    }

    static void Failed(string text)
    {
        lastError = text.Length > 300 ? text.Substring(0, 300) : text;
        log.Line(text);
    }

    void Update()
    {
        try { if (Tick()) tickFailures = 0; }
        catch (Exception e) { Stop(e, ++tickFailures); }
    }

    /// <summary>After everything that moves the game's display, so that a new mask is hidden before it was ever drawn.</summary>
    void LateUpdate()
    {
        try { Hide(); hideFailures = 0; }
        catch (Exception e) { Stop(e, ++hideFailures); }
    }

    /// <summary>After three failures in a row nothing is read any more. The page is told, or it would go on showing the last it heard as if it were now.</summary>
    void Stop(Exception e, int failures)
    {
        if (failures < 3) { Failed($"try {failures} of 3: {e}"); return; }
        Failed("stopped, the game goes on without it: " + e);
        enabled = false;
        var status = new Status { stage = "playing", slowestMs = Math.Ceiling(slowest), error = lastError };
        foreach (var name in parts.Select(p => p.Name).Append("pictures").Append("hiding")) status.parts[name] = "off";
        link.Publish("status", status);
    }

    /// <summary>Also when the game clears this object away: nobody would be left to bring the display back.</summary>
    void OnDisable() => hiding.ShowAll();

    /// <summary>Only while the page shows masks and money itself: not at the title screen, and not when they can't be read.</summary>
    static void Hide()
    {
        var parts = playing && Watcher.parts[0].State == "ok" ? link.Hidden : Array.Empty<string>();
        if (parts.Length == 0 && hiding.Now.Length == 0) return;
        var now = Time.realtimeSinceStartup;
        if (ReferenceEquals(parts, wanted) && now < nextLook && masks == Hud.Masks) return;
        var watch = Stopwatch.StartNew();
        hiding.Look(parts);
        (wanted, nextLook, masks) = (parts, now + ReadEvery, Hud.Masks);
        slowest = Math.Max(slowest, watch.Elapsed.TotalMilliseconds);
    }

    /// <returns>Whether it looked at the game. Most frames it is not time yet, and then nothing could fail.</returns>
    static bool Tick()
    {
        var now = Time.realtimeSinceStartup;
        var drawing = copier != null && playingSince >= 0 && now - playingSince > SettleSeconds;
        if (now < nextRead && !drawing) return false;
        var game = GameReader.Playing();
        if (game == null)
        {
            playingSince = -1;
            if (now < nextRead) return false;
            nextRead = now + ReadEvery;
            Tell("title");
            return true;
        }
        gm = game;
        if (playingSince < 0)
        {
            load = Math.Max(load + 1, DateTimeOffset.UtcNow.ToUnixTimeSeconds());
            save = new Save { slot = gm.profileID, load = load, played = (int)(gm.playerData.playTime / 60) };
            first.Begin(now, parts.Select(p => p.Name));
            foreach (var changes in kept) changes.Forget();
            copier?.LookAgain();
            playingSince = now; // last: when something above fails, all of it is done again
        }
        if (now >= nextRead)
        {
            nextRead = now + ReadEvery;
            var watch = Stopwatch.StartNew();
            // Health and place every time; one of the three bigger ones each time.
            Timed(parts[0]);
            Timed(parts[1]);
            Timed(parts[2 + turn++ % 3]);
            slowest = Math.Max(slowest, watch.Elapsed.TotalMilliseconds);
            if (!said && parts.All(p => p.State != "waiting"))
            {
                said = true;
                log.Line("3/3 first data read: " + string.Join(", ", parts.Select(p => p.Name + " " + p.State)) + $"; slowest read {slowest:0.0} ms");
            }
            copier ??= new ArtCopier(Path.Combine(folder, "art"), GameVersion(), () => GameReader.Pictures(gm), log.Line);
            foreach (var part in parts) if (part.State == "off") first.Got(part.Name);
            Tell(first.Done(now) ? "playing" : "title");
            return true; // pictures get their own frames
        }
        pictures.Run();
        return false;
    }

    /// <summary>Longer than this is worth a line in the log: a frame has 16 ms for everything.</summary>
    const double Slow = 8;
    static readonly Dictionary<string, double> longest = new();

    static void Timed(Part part)
    {
        var watch = Stopwatch.StartNew();
        part.Run();
        Took(part.Name, watch.Elapsed.TotalMilliseconds);
    }

    static void Took(string what, double ms)
    {
        // The first reads also compile this code, so they have a record of their own.
        if (ms < Slow) return;
        if (Time.realtimeSinceStartup - playingSince > 10) what += ", in play,";
        if (longest.TryGetValue(what, out var before) && ms < before * 1.5) return;
        longest[what] = ms;
        log.Line($"{what} took {ms:0} ms in {gm.sceneName}, {Time.realtimeSinceStartup - playingSince:0.0} s after loading");
    }

    static void CopyPictures()
    {
        var watch = Stopwatch.StartNew();
        var news = copier!.Step();
        Took("pictures", watch.Elapsed.TotalMilliseconds);
        slowestArt = Math.Max(slowestArt, watch.Elapsed.TotalMilliseconds);
        // A long list: put into words away from the game's own thread, one after the other so the newest goes last.
        if (news) telling = telling.ContinueWith(_ => link.Publish("art", copier.State()));
    }

    static void Tell(string stage)
    {
        playing = stage == "playing";
        var status = new Status { stage = stage, slowestMs = Math.Ceiling(slowest), error = lastError.Length == 0 ? null : lastError, save = playing ? save : null };
        if (slowestArt > 0) status.slowestArtMs = Math.Ceiling(slowestArt);
        foreach (var part in parts) status.parts[part.Name] = part.State;
        status.parts["pictures"] = pictures.State;
        status.parts["hiding"] = hiding.State;
        if (hiding.Now.Length > 0) status.hidden = hiding.Now;
        link.Publish("status", status);
    }
}
