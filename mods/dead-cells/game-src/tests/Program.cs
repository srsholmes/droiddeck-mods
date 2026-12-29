// Checks the parts that do not need the running game, against a real copy of its res.pak, and sends one run over a real socket.
// usage: Tests <game folder with res.pak> <folder to put the art in> [file for the received messages]
using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using CompanionKit;
using DeadCellsCompanion;

var (gameDir, artDir) = (args[0], args[1]);
var bad = 0;
void Is(string what, object? got, object? want)
{
    var ok = Equals(got, want);
    if (!ok) bad++;
    Console.WriteLine($"{(ok ? "ok  " : "FAIL")} {what}{(ok ? "" : $": got {got}, want {want}")}");
}

var timer = Stopwatch.StartNew();
using var pak = new Pak(Path.Combine(gameDir, "res.pak"));
var catalog = Catalog.From(pak);
Console.WriteLine($"     database read in {timer.ElapsedMilliseconds} ms");
Is("item name", catalog.Items["StartSword"].Name, "Rusty Sword");
Is("item stats", string.Join(",", catalog.Items["StandardTurret"].Stats), "tactics,brutality");
Is("a bow counts arrows", catalog.Items["StartBow"].LimitedAmmo, true);
Is("a sword does not", catalog.Items["StartSword"].LimitedAmmo, false);
Is("a thrown glaive shows no count, as in the game", catalog.Items["LaserGlaive"].LimitedAmmo, false);
Is("biome name", catalog.PlaceName("PrisonCourtyard"), "Promenade of the Condemned");
Is("passage name", catalog.PlaceName("T_Roof"), "Ramparts");
Is("fork without expansions", catalog.PlaceName("T_AfterBridge"), "Stilt Village, Slumbering Sanctuary");
Is("nothing left in French", string.Join(",", catalog.Levels.Values.Where(l => l.Name.StartsWith("Passage vers") || l.Name.StartsWith("DLCP_")).Select(l => l.Id)), "");

string Ahead(string at, params string[] exits) => string.Join("; ", Doors.Ahead(catalog, at, exits).Select(d => $"{d.When} {d.Name} {d.At}"));
Is("doors from the Promenade", Ahead("PrisonCourtyard"), "next Ossuary 481; next Ramparts 481; later Stilt Village, Slumbering Sanctuary 901; later Graveyard 1171");
Is("only the exits this run has", Ahead("PrisonCourtyard", "T_Roof"), "next Ramparts 481; later Stilt Village, Slumbering Sanctuary 901; later Graveyard 1171");
Is("in the passage", Ahead("T_Roof"), "here Ramparts 481; later Stilt Village, Slumbering Sanctuary 901; later Graveyard 1171");
Is("an expansion shows once it is in the run", Ahead("PrisonStart", "T_Courtyard", "T_PurpleGarden").Contains("later Dracula's Castle 481"), true);
Is("no doors near the end", Ahead("Throne"), "");
Is("unknown level", Ahead("Nowhere"), "");

// A level is several maps with the same id and seed, and rooms numbered from 0 in each: here with the same number of rooms too.
LevelLayout MapOf(int index, string id, params string?[] exits) => new(
    MapMemory.Key(1, id, 7, index), id, 100, 50, exits.Select((exit, i) => new RoomValues(i, i * 10, 0, 10, 10, "Combat", exit, [])).ToDictionary(r => r.Id));
var maps = new MapMemory();
void Enter(int index, LevelLayout map) { if (!maps.Has(map.Key, map.Rooms.Count)) maps.Enter(map, map.Rooms.Count, main: index == 0); }
var (mainMap, sideArea, rift) = (MapOf(0, "PrisonStart", null, "T_Courtyard", "T_PurpleGarden"), MapOf(1, "PrisonStart", null, null, null), MapOf(2, "Challenge", null, null));
Snapshot At() => new(new RunValues(1, 1, 0, 0, 0, 0, 0, 0, 0, 60, true, null, null, "PrisonStart"), [], maps.Layout, maps.Seen, 0, 0, 0) { Main = maps.Main };
string DoorsNow() => System.Text.Json.JsonSerializer.Serialize(Messages.DoorList(At(), catalog));
Enter(0, mainMap);
maps.See(0);
maps.See(1);
var doorsOfMain = DoorsNow();
Is("the run's own exits count", doorsOfMain.Contains("Dracula\\u0027s Castle"), true);
Enter(1, sideArea);
Is("a side area is another map", ReferenceEquals(maps.Layout, sideArea), true);
Is("nothing explored in a new side area", maps.Seen.Length, 0);
maps.See(2);
Is("same doors in a side area", DoorsNow(), doorsOfMain);
Enter(2, rift);
Is("same doors in a rift", DoorsNow(), doorsOfMain);
Enter(0, mainMap);
Is("back on the main map", (ReferenceEquals(maps.Layout, mainMap), string.Join(",", maps.Seen)), (true, "0,1"));

timer.Restart();
var sprites = GameArt.Sprites(pak.Read("atlas/ui.atlas"));
Is("all sprites found", sprites.Count, 10);
GameArt.Copy(pak, artDir);
Console.WriteLine($"     art copied in {timer.ElapsedMilliseconds} ms");
Is("nothing copied twice", GameArt.Copy(pak, artDir), 0);
var ids = GameArt.BackdropIds(pak);
Is("backdrop of a passage", GameArt.BackdropFor(catalog, ids, "T_Roof"), "PrisonRoof");
Is("no backdrop", GameArt.BackdropFor(catalog, ids, "BossRushHUB"), null);

try { new Pak(Path.Combine(gameDir, "missing.pak")); Is("missing archive fails", false, true); }
catch (FileNotFoundException) { Is("missing archive fails", true, true); }
var junk = Path.GetTempFileName();
File.WriteAllText(junk, "not an archive at all");
try { new Pak(junk); Is("wrong archive fails", false, true); }
catch (InvalidDataException) { Is("wrong archive fails", true, true); }
File.Delete(junk);

// The read always fails, following the room always works: it still has to stop, at the third read.
var pace = new SampleClock();
var (failedReads, gaveUp) = (0, false);
for (var ms = 0; ms < 10_000 && !gaveUp; ms += 16)
    switch (pace.Next(TimeSpan.FromMilliseconds(ms)))
    {
        case SampleJob.Track: pace.Worked(SampleJob.Track); break;
        case SampleJob.Read: failedReads++; gaveUp = pace.Failed(SampleJob.Read, TimeSpan.FromMilliseconds(ms)); break;
    }
Is("gives up although room tracking works", (gaveUp, failedReads), (true, 3));
pace = new SampleClock();
pace.Failed(SampleJob.Read, default);
pace.Failed(SampleJob.Read, default);
pace.Worked(SampleJob.Read);
Is("a hiccup is forgiven", pace.Failed(SampleJob.Read, default), false);

// Everything fails for 1.5 seconds, as while a level is built: the frequent job must not use up its three tries in that time.
pace = new SampleClock();
gaveUp = false;
for (var ms = 0; ms < 1500; ms += 16)
    if (pace.Next(TimeSpan.FromMilliseconds(ms)) is { } job) gaveUp |= pace.Failed(job, TimeSpan.FromMilliseconds(ms));
Is("a level being built is waited for", gaveUp, false);

Is("words from an id", Messages.Words("T_PrisonDepths"), "Prison Depths");

// One run through the real messages and the real link.
RoomValues Room(int id, int x, int y, int w, int h, string type, string? exit, params (int, int, int)[] links) => new(id, x, y, w, h, type, exit, links);
var level = new LevelLayout("1:PrisonCourtyard:7:0", "PrisonCourtyard", 200, 80, new[]
{
    Room(0, 0, 20, 30, 16, "Entrance", null, (29, 12, 1)),
    Room(1, 30, 18, 40, 20, "Combat", null, (0, 14, 0), (39, 10, 2)),
    Room(2, 70, 18, 20, 14, "Exit", "T_Roof", (0, 10, 1)),
}.ToDictionary(r => r.Id));
var sample = new Snapshot(
    new RunValues(83, 120, 2310, 14, 8, 3, 2, 21, 0, 346.7, true, 2, 4, "PrisonCourtyard"),
    [new("Weapon", "Bleeder", 0, 0), new("Weapon", "StartBow", 1, 6), new("Active", "StandardTurret", 0, 0), new("Perk", "P_Bleed", -1, 0), new("Meta", "LadderKey", -1, 0), new("Weapon", "StartSword", -1, 0)],
    level, [0, 1], 1, 44, 30);
var listener = new TcpListener(IPAddress.Loopback, 0);
listener.Start();
Environment.SetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN", "secret");
var link = new CompanionLink(((IPEndPoint)listener.LocalEndpoint).Port, 1, "hello", "status", "art", "run", "gear", "map", "here", "doors");
link.Publish("hello", new { exporter = "0.1.0", loader = "35.17.4.0", game = 35, tested = true });
link.Publish("status", new { stage = "run", problem = (string?)null, missing = (string[]?)null });
link.Publish("art", new { ready = true, dir = "coremod/data/DeadCellsCompanion", sprites });
link.Publish("run", Messages.Run(sample, catalog, ids));
link.Publish("gear", Messages.Gear(sample, catalog));
link.Publish("map", Messages.Map(sample, catalog)!);
link.Publish("here", Messages.Here(sample));
link.Publish("doors", Messages.DoorList(sample, catalog)!);
using var client = await listener.AcceptTcpClientAsync().WaitAsync(TimeSpan.FromSeconds(10));
using var reader = new StreamReader(client.GetStream());
var got = new List<string>();
for (var i = 0; i < 9; i++) got.Add((await reader.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(5)))!);
Is("token first", got[0], "secret");
Is("hello second", got[1].Contains("\"t\":\"hello\""), true);
Is("only equipped gear", got.Single(l => l.Contains("\"t\":\"gear\"")).Contains("Rusty Sword"), false);
Is("the unexplored exit stays secret", got.Single(l => l.Contains("\"t\":\"map\"")).Contains("Ramparts"), false);
if (args.Length > 2) File.WriteAllLines(args[2], got.Skip(1));

Console.WriteLine(bad == 0 ? "all good" : $"{bad} failed");
return bad == 0 ? 0 : 1;
