using System.Net;
using System.Net.Sockets;
using CompanionKit;
using HollowKnightCompanion;

var failed = 0;
void Check(string what, bool ok)
{
    if (!ok) failed++;
    if (!ok) Console.WriteLine("FAILED: " + what);
}
void Same<T>(string what, T got, T want) => Check($"{what}: got {got}, want {want}", EqualityComparer<T>.Default.Equals(got, want));

// Completion: nothing, everything, and the odd ones.
var none = Rules.Completion(_ => false, name => name == "maxHealthBase" ? 5 : 0, _ => false);
Same("a new save", none.Sum(g => g.got), 0);
Same("the game counts to 112", none.Sum(g => g.of), 112);
int Full(string name) => name switch { "maxHealthBase" => 9, "MPReserveMax" => 99, "nailSmithUpgrades" or "royalCharmState" => 4, _ => 2 };
Same("a finished save", Rules.Completion(_ => true, Full, _ => true).Sum(g => g.got), 112);
Same("banishing Grimm counts once", Rules.Completion(f => f is "killedNightmareGrimm" or "destroyedNightmareLantern", n => n == "maxHealthBase" ? 5 : 0, _ => false).Sum(g => g.got), 1);
double CharmsWith(int royal) => Rules.Completion(f => f is "gotCharm_36" or "gotCharm_1", n => n == "royalCharmState" ? royal : 0, _ => false).Single(g => g.id == "charms").got;
Same("one white fragment is not a charm yet", CharmsWith(1), 1.0);
Same("the other one neither", CharmsWith(2), 1.0);
Same("Kingsoul is", CharmsWith(3), 2.0);
Same("no field twice", Rules.CompletionFields().Count(), Rules.CompletionFields().Distinct().Count());

// The map.
Same("middle of a room", Rules.OnMap(2, 1, 50, 0, 100), 2.0);
Same("left end", Rules.OnMap(2, 1, 0, 0, 100), 1.5);
Same("never outside the room", Rules.OnMap(2, 1, 500, 0, 100), 2.5);
Same("a room without a size", Rules.OnMap(2, 1, 5, 0, 0), null);
Check("no map bought", !Rules.RoomShown(false, true, true, true));
Check("on the bought drawing", Rules.RoomShown(true, true, false, false));
Check("found, no Quill", !Rules.RoomShown(true, false, true, false));
Check("found, with Quill", Rules.RoomShown(true, false, true, true));
Check("not found", !Rules.RoomShown(true, false, false, true));
Same("the Hive is on Kingdom's Edge's map", Rules.MapArea("HIVE"), "OUTSKIRTS");
Same("dreams have no map", Rules.MapArea("DREAM_WORLD"), null);
foreach (var area in Rules.Areas) Same("every area maps to itself", Rules.MapArea(area.Zone), area.Zone);
Same("numbered pin", Rules.PinKind("pin_stag_station (7)"), "stag_station");
Same("pin with a space", Rules.PinKind("Pin_Backer Ghost"), "backer_ghost");
Same("not a pin", Rules.PinKind("Next Area (2)"), null);

// Shards and fragments.
var (shards, vessels) = Rules.Pieces(f => f is "slyShellFrag2" or "dreamReward5" or "vesselFragStagNest", new[] { ("Crossroads_13", "Heart Piece"), ("Fungus1_13", "Vessel Fragment"), ("Town", "Door") });
Same("shards", string.Join(" ", shards), "Crossroads_13 sly:2");
Same("fragments", string.Join(" ", vessels), "Cliffs_03 Fungus1_13 seer");

// Words.
Same("markup", Rules.Plain("Crystal<br>Peak"), "Crystal Peak");
Same("markup in long text", Rules.Plain("Gathers Geo.<br><br>Good <i>early</i> on. "), "Gathers Geo. Good early on.");
Same("Void Heart", Rules.CharmKeys(36, false, false, 4, 0)[0], "_C");
Same("a broken charm", Rules.CharmKeys(24, true, false, 0, 0)[0], "_BRK");

// Sheets.
var packer = new SheetPacker(256);
var placed = new List<(int X, int Y, int W, int H)>();
for (var i = 0; i < 60; i++) if (packer.TryPlace(20 + i % 7 * 5, 40 - i / 4, out var px, out var py)) placed.Add((px, py, 20 + i % 7 * 5, 40 - i / 4));
Check("some fit, some do not", placed.Count is > 20 and < 60);
Check("nothing overlaps", !placed.Any(a => placed.Any(b => a != b && a.X < b.X + b.W && b.X < a.X + a.W && a.Y < b.Y + b.H && b.Y < a.Y + a.H)));
Check("all inside, clear of the test picture", placed.All(a => a.X + a.W <= 256 && a.Y + a.H <= packer.UsedHeight && a.Y > SheetPacker.Marker));

// Orientation: a picture whose lower row is white and upper row blue must come out upright however the sheet comes back.
foreach (var sheet in new[] { false, true })
foreach (var each in new[] { false, true })
{
    const int n = 32;
    var raw = new byte[n * n * 4];
    void Paint(byte[] picture, int w, int h, int x, int y)
    {
        for (var row = 0; row < h; row++) Buffer.BlockCopy(picture, (each ? h - 1 - row : row) * w * 4, raw, ((y + row) * n + x) * 4, w * 4);
    }
    Paint(Pixels.MarkerPicture(), 8, 8, 0, 0);
    Paint(new byte[] { 255, 255, 255, 255, 0, 0, 255, 255 }, 1, 2, 4, 12);
    if (sheet) Pixels.FlipRows(raw, n);
    var turned = Pixels.Turned(raw, n);
    Same("orientation", turned, (sheet, each));
    if (sheet) Pixels.FlipRows(raw, n);
    var copied = new byte[n * n * 4];
    Pixels.Copy(raw, copied, n, 4, 12, 1, 2, each, 1, .5f, 1, 1);
    Same("blue on top", copied[(12 * n + 4) * 4], (byte)0);
    Same("white below, tinted", copied[(13 * n + 4) * 4 + 1], (byte)127);
}
Same("no test picture, no sheet", Pixels.Turned(new byte[32 * 32 * 4], 32), null);
using (var png = new MemoryStream())
{
    Png.Write(png, Enumerable.Range(0, 7 * 5 * 4).Select(i => (byte)(i * 3)).ToArray(), 7, 5);
    File.WriteAllBytes(Path.Combine(Path.GetTempPath(), "hollow-knight-test.png"), png.ToArray());
    Check("png", png.Length > 60);
}

// A part gives up after three failures in a row, not after three in all.
var worked = false;
var said = new List<string>();
var part = new Part("test", () => { if (!worked) throw new InvalidOperationException("no"); }, said.Add);
part.Run(); part.Run(); worked = true; part.Run();
Same("recovers", part.State, "ok");
worked = false; part.Run(); part.Run(); part.Run(); part.Run();
Same("gives up", part.State, "off");
Same("and says so once", said.Count(s => s.Contains("is off")), 1);

// Another save: the page hears "playing" only when nothing of the last save is left.
var first = new FirstReads(10);
first.Begin(100, new[] { "here", "map" });
Check("nothing read yet", !first.Done(100.5));
first.Got("map");
Check("one still from the last save", !first.Done(101));
first.Got("here");
Check("all read", first.Done(101.5));
first.Begin(200, new[] { "here", "map" });
Check("the next save starts over", !first.Done(201));
Check("a silent topic does not hold it up for ever", first.Done(210));

// What the plugin sends, over a real socket. `bun run check` holds these lines against src/protocol.ts.
var listener = new TcpListener(IPAddress.Loopback, 0);
listener.Start();
Environment.SetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN", "secret");
var topics = new[] { "hello", "status", "art", "knight", "here", "map", "charms", "finds" };
var link = new CompanionLink(((IPEndPoint)listener.LocalEndpoint).Port, 1, topics);
link.Publish("hello", new Hello { mod = "0.1.1", game = "1.5.12620", unity = "6000.0.61f1" });
link.Publish("status", new Status { stage = "playing", slowestMs = 2, slowestArtMs = 4, parts = topics.Skip(2).Append("pictures").ToDictionary(t => t, _ => "ok") });
link.Publish("art", new Art { stamp = "1", done = false });
link.Publish("knight", new Knight { health = 4, maxHealth = 6, blue = 1, soul = 66, soulMax = 99, reserve = 0, reserveMax = 33, geo = 512, shade = new Shade { geo = 90, area = "Greenpath", x = -8.2, y = 5.1 } });
link.Publish("here", new Here { zone = "CROSSROADS", area = "Forgotten Crossroads", scene = "Crossroads_01", x = -1, y = 6.7, mappable = true });
link.Publish("map", new MapState
{
    hasMap = true, quill = true, zones = { "CROSSROADS" }, labels = { new Label { zone = "CROSSROADS", name = "Forgotten Crossroads" } }, pins = { new Pin { kind = "bench", x = 1, y = 6.2 } },
    rooms = { new Room { id = "Crossroads_01", zone = "CROSSROADS", pic = "room:CROSSROADS/Crossroads_01", color = "#B5DDFB", x = -1.11, y = 6.61, w = 1.58, h = .75, full = true } },
});
link.Publish("charms", new Charms { slots = 3, used = 1, equipped = { 2 }, owned = { new Charm { id = 2, cost = 1, name = "Test Charm", text = "What it does.", pic = "charm:test" } } });
link.Publish("finds", new Finds { percent = none.Sum(g => g.got), groups = none, grubs = { "Crossroads_03" }, visited = { "CROSSROADS" }, shardPieces = 1 });
using (var client = listener.AcceptTcpClient())
using (var reader = new StreamReader(client.GetStream()))
{
    client.ReceiveTimeout = 5000;
    Same("the secret comes first", reader.ReadLine(), "secret");
    var lines = new List<string>();
    foreach (var topic in topics)
    {
        var line = reader.ReadLine()!;
        Check($"{topic} in its place", line.StartsWith($"{{\"t\":\"{topic}\""));
        lines.Add(System.Text.RegularExpressions.Regex.Replace(line, "\"session\":\"[^\"]*\"", "\"session\":\"mod\""));
    }
    File.WriteAllLines(args[0], lines);
}

Console.WriteLine(failed == 0 ? "game side: all checks passed" : $"game side: {failed} failed");
return failed == 0 ? 0 : 1;
