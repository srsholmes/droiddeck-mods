using BepInEx;
using CompanionKit;
using System.Diagnostics;
using UnityEngine;

namespace HollowKnightCompanion;

#nullable enable

/// <summary>Started by BepInEx. Patches nothing: it only looks at the game twice a second and tells DroidDeck what changed.</summary>
[BepInPlugin("droiddeck.hollowknight", "DroidDeck companion", Version)]
public sealed class Plugin : BaseUnityPlugin
{
    public const string Version = "0.1.2";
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
    static ArtCopier? copier;
    static readonly FirstReads first = new(WaitForAll);
    static float nextRead, playingSince = -1;
    static double slowest, slowestArt;
    static int turn;
    static bool said;
    static GameManager gm = null!;

    public static void Start(string companionFolder, ModLog companionLog)
    {
        (folder, log) = (companionFolder, companionLog);
        log.Line("2/3 waiting for DroidDeck, secret " + (string.IsNullOrEmpty(Environment.GetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN")) ? "MISSING: was the game started from DroidDeck?" : "found"));
        link = new CompanionLink(Port, ProtocolVersion, log.Line, Topics);
        Application.quitting += link.Close;
        parts = new[]
        {
            Make("knight", GameReader.KnightFields, () => Send("knight", GameReader.Knight(gm))),
            Make("here", GameReader.HereFields, () => Send("here", GameReader.Here(gm))),
            Make("map", GameReader.MapFields, () => Send("map", GameReader.MapState(gm))),
            Make("charms", GameReader.CharmFields, () => Send("charms", GameReader.Charms(gm))),
            Make("finds", GameReader.FindsFields, () => Send("finds", GameReader.Finds(gm))),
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

    static Part Make(string name, string[] needs, Action read)
    {
        var part = new Part(name, read, Failed);
        if (Fields.Missing(needs) is { } missing) part.Off(missing);
        return part;
    }

    /// <summary>Null: nothing to read at this moment, as between two rooms.</summary>
    static void Send(string topic, object? state)
    {
        if (state == null) return;
        link.Publish(topic, state);
        first.Got(topic);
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

    static void Tick()
    {
        var now = Time.realtimeSinceStartup;
        var drawing = copier != null && playingSince >= 0 && now - playingSince > SettleSeconds;
        if (now < nextRead && !drawing) return;
        var playing = GameReader.Playing();
        if (playing == null)
        {
            playingSince = -1;
            if (now >= nextRead) { nextRead = now + ReadEvery; Tell("title"); }
            return;
        }
        gm = playing;
        if (playingSince < 0)
        {
            playingSince = now;
            first.Begin(now, parts.Select(p => p.Name));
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
        var status = new Status { stage = stage, slowestMs = Math.Ceiling(slowest), error = lastError.Length == 0 ? null : lastError };
        if (slowestArt > 0) status.slowestArtMs = Math.Ceiling(slowestArt);
        foreach (var part in parts) status.parts[part.Name] = part.State;
        status.parts["pictures"] = pictures.State;
        link.Publish("status", status);
    }
}
