using System.Collections.Concurrent;
using System.Diagnostics;
using CompanionKit;
using ModCore;
using ModCore.Events.Interfaces.Game;
using ModCore.Mods;
using ModCore.Storage;

namespace DeadCellsCompanion;

/// <summary>Samples the run twice a second on the game thread and hands plain values to a worker, which names, compares and sends them.</summary>
public sealed class CompanionMod(ModInfo info) : ModBase(info), IOnFrameUpdate, IOnGameExit
{
    const int Port = 27471, Protocol = 1, TestedGame = 35;

    readonly BlockingCollection<Snapshot> samples = new(2);
    readonly Stopwatch clock = Stopwatch.StartNew();
    ModLog log = null!;
    GameReader reader = null!;
    readonly SampleClock pace = new();
    double worstMs;
    long reads;
    volatile string? problem, artProblem;
    volatile bool stopped = true;
    volatile string[] missing = [];
    volatile int gameVersion;

    public override void Initialize()
    {
        var game = FolderInfo.GameRoot.FullPath;
        log = new ModLog(Path.Combine(game, "coremod", "dead-cells-companion.log"), maxLines: 300);
        log.Line($"companion {Info.Version}, loader {GameInfo.DCCMVersion}, {(Environment.GetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN") == null ? "NOT started by DroidDeck (no token)" : "started by DroidDeck")}");
        reader = new GameReader(log);
        new Thread(() => Work(game)) { IsBackground = true, Name = "DeadCellsCompanion", Priority = ThreadPriority.BelowNormal }.Start();
        stopped = false;
    }

    void IOnFrameUpdate.OnFrameUpdate(double dt)
    {
        var now = clock.Elapsed;
        if (stopped || pace.Next(now) is not { } job) return;
        try
        {
            if (job == SampleJob.Track) reader.TrackRoom();
            else
            {
                // A game object, so it is read here and not on the worker; at Initialize the game is not running yet.
                if (gameVersion == 0) gameVersion = GameInfo.GameVersion;
                var sample = reader.Read();
                missing = [.. reader.Missing];
                samples.TryAdd(sample); // a full queue means the worker is behind; the next sample carries everything again
                reads++;
            }
            pace.Worked(job);
        }
        catch (Exception e)
        {
            log.Line($"{job} failed: {e}");
            if (!pace.Failed(job, now)) return;
            stopped = true;
            problem = $"Reading the game failed: {e.GetType().Name}: {e.Message}";
            samples.TryAdd(new Snapshot(null, [], null, [], null, 0, 0));
            log.Line("stopped after three failures in a row; the game carries on");
        }
        finally
        {
            var ms = (clock.Elapsed - now).TotalMilliseconds;
            if (reads > 5 && ms > worstMs + 1) log.Line($"slowest sample so far {worstMs = ms:0.0} ms (sample {reads})");
        }
    }

    void IOnGameExit.OnGameExit() => log.Line($"game closed after {reads} samples");

    void Work(string game)
    {
        CompanionLink? link = null;
        try
        {
            link = new CompanionLink(Port, Protocol, log.Line, "hello", "status", "art", "run", "gear", "map", "here", "doors");
            link.Publish("hello", new { exporter = Info.Version, loader = GameInfo.DCCMVersion.ToString() });
            link.Publish("status", new { stage = "starting" });
            Catalog? catalog = null;
            HashSet<string> backdrops = [];
            var data = Path.Combine(game, "coremod", "data", "DeadCellsCompanion");
            try
            {
                var timer = Stopwatch.StartNew();
                using var pak = new Pak(Path.Combine(game, "res.pak"));
                catalog = Catalog.From(pak);
                log.Line($"database: {catalog.Items.Count} items, {catalog.Levels.Count} levels, {timer.ElapsedMilliseconds} ms");
                var sprites = GameArt.Sprites(pak.Read("atlas/ui.atlas"));
                var written = GameArt.Copy(pak, data);
                backdrops = GameArt.BackdropIds(pak);
                link.Publish("art", new { ready = true, dir = "coremod/data/DeadCellsCompanion", sprites });
                log.Line($"art ready: {written} files copied, {sprites.Count} sprites, {timer.ElapsedMilliseconds} ms");
            }
            catch (Exception e)
            {
                artProblem = $"{e.GetType().Name}: {e.Message}";
                link.Publish("art", new { ready = false, problem = artProblem });
                log.Line($"no art or names from res.pak: {e}");
            }

            string? lastStage = null;
            var versionSent = false;
            foreach (var s in samples.GetConsumingEnumerable())
            {
                if (!versionSent && gameVersion is var version and > 0)
                {
                    versionSent = true;
                    link.Publish("hello", new { exporter = Info.Version, loader = GameInfo.DCCMVersion.ToString(), game = version, tested = version == TestedGame });
                    log.Line($"game version {version}{(version == TestedGame ? "" : $" (made for {TestedGame})")}");
                }
                var stage = problem != null ? "stopped" : s.Run == null ? "menu" : "run";
                link.Publish("status", new { stage, problem, missing = missing.Length > 0 ? missing : null });
                if (stage != lastStage) log.Line($"stage: {lastStage = stage}");
                link.Publish("run", Messages.Run(s, catalog, backdrops));
                if (s.Run == null) continue;
                link.Publish("gear", Messages.Gear(s, catalog));
                if (Messages.Map(s, catalog) is { } map) link.Publish("map", map);
                link.Publish("here", Messages.Here(s));
                if (Messages.DoorList(s, catalog) is { } doors) link.Publish("doors", doors);
            }
        }
        catch (Exception e)
        {
            stopped = true;
            log.Line($"sending stopped, the game carries on: {e}");
            // The link's own thread keeps beating, so without this the page would show the last run as live.
            link?.Publish("status", new { stage = "stopped", problem = $"Sending failed: {e.GetType().Name}: {e.Message}" });
        }
    }
}
