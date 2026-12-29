using BepInEx;
using CompanionKit;
using System.Diagnostics;
using UnityEngine;

namespace HollowKnightCompanion;

#nullable enable

/// <summary>
/// Started by BepInEx. Patches nothing: it looks at the game twice a second and tells DroidDeck what changed. The one thing it
/// changes is what the player chose on the page: parts of the game's display are not drawn while the companion is there. See Hud.cs.
/// </summary>
[BepInPlugin("droiddeck.hollowknight", "DroidDeck companion", Version)]
public sealed class Plugin : BaseUnityPlugin
{
    public const string Version = "0.1.4";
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
    const int Port = 27472, ProtocolVersion = 1;
    const float ReadEvery = 0.5f, SettleSeconds = 3f, WaitForAll = 10f;
    static readonly string[] Topics = { "hello", "status", "art", "knight", "here", "map", "charms", "finds" };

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
    static readonly FirstReads first = new(WaitForAll);
    static readonly List<OnChange> kept = new();
    static float nextRead, nextLook, playingSince = -1;
    static double slowest, slowestArt;
    static int turn;
    static bool said, playing;
    static GameManager gm = null!;

    public static void Start(string companionFolder, ModLog companionLog)
    {
        (folder, log) = (companionFolder, companionLog);
        log.Line("2/3 waiting for DroidDeck, secret " + (string.IsNullOrEmpty(Environment.GetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN")) ? "MISSING: was the game started from DroidDeck?" : "found"));
        link = new CompanionLink(Port, ProtocolVersion, log.Line, Topics);
        link.AllowHiding(Hud.Health, Hud.Geo);
        hiding = Hud.Hiding(Failed);
        Application.quitting += link.Close;
        parts = new[]
        {
            Make("knight", GameReader.KnightFields, () => GameReader.Knight(gm)),
            Make("here", GameReader.HereFields, () => GameReader.Here(gm)),
            Make("map", GameReader.MapFields, () => GameReader.MapState(gm), GameReader.MapStamp),
            Make("charms", GameReader.CharmFields, () => GameReader.Charms(gm), GameReader.CharmsStamp),
            Make("finds", GameReader.FindsFields, () => GameReader.Finds(gm), GameReader.FindsStamp),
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
        try { Tick(); }
        catch (Exception e)
        {
            Failed("stopped, the game goes on without it: " + e);
            enabled = false;
        }
    }

    /// <summary>After everything that moves the game's display, so that a new mask is hidden before it was ever drawn.</summary>
    void LateUpdate()
    {
        try { Hide(); }
        catch (Exception e)
        {
            Failed("stopped, the game goes on without it: " + e);
            enabled = false;
        }
    }

    /// <summary>Also when the game clears this object away: nobody would be left to bring the display back.</summary>
    void OnDisable() => hiding.ShowAll();

    /// <summary>Only while the page shows masks and Geo itself: not at the title screen, and not when they can't be read.</summary>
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

    static void Tick()
    {
        var now = Time.realtimeSinceStartup;
        var drawing = copier != null && playingSince >= 0 && now - playingSince > SettleSeconds;
        if (now < nextRead && !drawing) return;
        var game = GameReader.Playing();
        if (game == null)
        {
            playingSince = -1;
            if (now >= nextRead) { nextRead = now + ReadEvery; Tell("title"); }
            return;
        }
        gm = game;
        if (playingSince < 0)
        {
            playingSince = now;
            first.Begin(now, parts.Select(p => p.Name));
            foreach (var changes in kept) changes.Forget();
            copier?.LookAgain();
        }
        if (now >= nextRead)
        {
            nextRead = now + ReadEvery;
            var watch = Stopwatch.StartNew();
            // Health and place every time; one of the three bigger ones each time.
            parts[0].Run();
            parts[1].Run();
            parts[2 + turn++ % 3].Run();
            slowest = Math.Max(slowest, watch.Elapsed.TotalMilliseconds);
            if (!said && parts.All(p => p.State != "waiting"))
            {
                said = true;
                log.Line("3/3 first data read: " + string.Join(", ", parts.Select(p => p.Name + " " + p.State)) + $"; slowest read {slowest:0.0} ms");
            }
            copier ??= new ArtCopier(Path.Combine(folder, "art"), GameVersion(), log.Line);
            foreach (var part in parts) if (part.State == "off") first.Got(part.Name);
            Tell(first.Done(now) ? "playing" : "title");
            return; // pictures get their own frames
        }
        pictures.Run();
    }

    static void CopyPictures()
    {
        var watch = Stopwatch.StartNew();
        var news = copier!.Step(gm);
        slowestArt = Math.Max(slowestArt, watch.Elapsed.TotalMilliseconds);
        if (news) link.Publish("art", copier.State());
    }

    static void Tell(string stage)
    {
        playing = stage == "playing";
        var status = new Status { stage = stage, slowestMs = Math.Ceiling(slowest), error = lastError.Length == 0 ? null : lastError };
        if (slowestArt > 0) status.slowestArtMs = Math.Ceiling(slowestArt);
        foreach (var part in parts) status.parts[part.Name] = part.State;
        status.parts["pictures"] = pictures.State;
        status.parts["hiding"] = hiding.State;
        if (hiding.Now.Length > 0) status.hidden = hiding.Now;
        link.Publish("status", status);
    }
}
