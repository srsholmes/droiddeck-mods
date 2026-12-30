using System.Net;
using System.Net.Sockets;
using CompanionKit;
using HollowKit;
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
Check("no map bought", !Rules.RoomShown(false, true, true, true, true));
Check("on the bought drawing", Rules.RoomShown(true, true, true, false, false));
Check("on the bought drawing, but the game hides it", !Rules.RoomShown(true, true, false, false, true));
Check("the same room once it is found", Rules.RoomShown(true, true, false, true, true));
Check("found, no Quill", !Rules.RoomShown(true, false, false, true, false));
Check("found, with Quill", Rules.RoomShown(true, false, false, true, true));
Check("not found", !Rules.RoomShown(true, false, false, false, true));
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

// White Fragment, Kingsoul, Void Heart.
Same("pictures of charm 36", string.Join(" ", Enumerable.Range(1, 4).Select(Rules.RoyalPicture)), "charm_white_left charm_white_right charm_white_full charm_black");
Check("a half cannot be worn", Rules.IsHalf(36, 1) && Rules.IsHalf(36, 2));
Check("a whole one can, and so can the others", !Rules.IsHalf(36, 3) && !Rules.IsHalf(36, 4) && !Rules.IsHalf(35, 0));

// A big topic is only read when something it is made of changed.
ulong Of(params object?[] all)
{
    var stamp = new Stamp();
    foreach (var v in all) { if (v is int i) stamp.Add(i); else if (v is bool b) stamp.Add(b); else if (v is float f) stamp.Add(f); else stamp.Add((string?)v); }
    return stamp.Value;
}
Same("the same", Of("Town", 3, true, .5f), Of("Town", 3, true, .5f));
Check("each kind counts", new[] { Of("Town", 3, true, .5f), Of("Towm", 3, true, .5f), Of("Town", 4, true, .5f), Of("Town", 3, false, .5f), Of("Town", 3, true, .6f) }.Distinct().Count() == 5);
Check("where a name ends counts", Of("ab", "c") != Of("a", "bc") && Of("", null) != Of(null, ""));
var reads = 0;
var ready = false;
var changes = new OnChange();
bool Read() { reads++; return ready; }
changes.Run(1, Read); changes.Run(1, Read);
Same("nothing there yet: it tries again", reads, 2);
ready = true;
changes.Run(1, Read); changes.Run(1, Read); changes.Run(1, Read);
Same("read once while nothing changes", reads, 3);
changes.Run(2, Read); changes.Run(2, Read);
Same("read again after a change", reads, 4);
changes.Forget(); changes.Run(2, Read);
Same("read again for another save", reads, 5);
try { changes.Run(3, () => throw new InvalidOperationException()); } catch (InvalidOperationException) { }
changes.Run(3, Read);
Same("read again after a failure", reads, 6);

// Sheets.
var packer = new SheetPacker(256);
var placed = new List<(int X, int Y, int W, int H)>();
for (var i = 0; i < 60; i++) if (packer.TryPlace(20 + i % 7 * 5, 40 - i / 4, out var px, out var py)) placed.Add((px, py, 20 + i % 7 * 5, 40 - i / 4));
Check("some fit, some do not", placed.Count is > 20 and < 60);
Check("nothing overlaps", !placed.Any(a => placed.Any(b => a != b && a.X < b.X + b.W && b.X < a.X + a.W && a.Y < b.Y + b.H && b.Y < a.Y + a.H)));
Check("all inside, clear of the test picture", placed.All(a => a.X + a.W <= 256 && a.Y + a.H <= packer.UsedHeight && a.Y > SheetPacker.Marker));

// The game's atlas: this sprite lies in it turned by 180 degrees, with a piece of another one in the empty corner of its rectangle.
// Drawn by its own mesh it comes out upright and alone.
{
    const int n = 32, w = 8, h = 6;
    static byte Shade(int px, int py) => (byte)(100 + py * 10 + px);
    var atlas = new byte[n * n]; // one channel is enough
    for (var py = 0; py < h; py++) for (var px = 0; px < w; px++) atlas[(20 - 1 - py) * n + 18 - 1 - px] = py < 3 || px < 4 ? Shade(px, py) : (byte)255;
    // An L: all of the lower half, the left of the upper half. Corners from the pivot in the middle, 2 pixels to a unit.
    var shape = new (float X, float Y)[] { (0, 0), (8, 0), (8, 3), (0, 3), (4, 3), (4, 6), (0, 6) };
    var corners = shape.Select(c => Pixels.Corner((c.X - 4) / 2, (c.Y - 3) / 2, 2, 4, 3, 5, 9)).ToArray();
    var uv = shape.Select(c => (X: 18 - c.X, Y: 20 - c.Y)).ToArray();
    var drawn = new byte[n * n];
    foreach (var t in new[] { new[] { 0, 1, 2 }, new[] { 0, 2, 3 }, new[] { 3, 4, 5 }, new[] { 3, 5, 6 } })
    {
        var (a, b, c) = (corners[t[0]], corners[t[1]], corners[t[2]]);
        var area = (b.X - a.X) * (c.Y - a.Y) - (b.Y - a.Y) * (c.X - a.X);
        for (var py = 0; py < n; py++) for (var px = 0; px < n; px++)
        {
            float x = px + .5f, y = py + .5f, wa = ((b.X - x) * (c.Y - y) - (b.Y - y) * (c.X - x)) / area, wb = ((c.X - x) * (a.Y - y) - (c.Y - y) * (a.X - x)) / area, wc = 1 - wa - wb;
            if (wa < -1e-5 || wb < -1e-5 || wc < -1e-5) continue;
            drawn[py * n + px] = atlas[(int)(wa * uv[t[0]].Y + wb * uv[t[1]].Y + wc * uv[t[2]].Y) * n + (int)(wa * uv[t[0]].X + wb * uv[t[1]].X + wc * uv[t[2]].X)];
        }
    }
    var wrong = 0;
    for (var py = 0; py < n; py++) for (var px = 0; px < n; px++)
    {
        int x = px - 5, y = py - 9;
        var own = x is >= 0 and < w && y is >= 0 and < h && (y < 3 || x < 4);
        if (drawn[py * n + px] != (own ? Shade(x, y) : 0)) wrong++;
    }
    Same("a turned sprite, upright and alone", wrong, 0);
}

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

// Hiding parts of the game's display. A drawing is a box here; the game may throw one away or hide one itself.
{
    var hud = new Dictionary<string, List<Drawing>> { ["health"] = new() { new(), new(), new() { Off = true } }, ["geo"] = new() { new() } };
    var told = new List<string>();
    var looked = 0;
    Exception? broken = null;
    Hiding<Drawing> New() => new((name, to) => { looked++; if (broken != null) throw broken; to.AddRange(hud[name]); }, d => !d.Off && (d.Off = true), d => { if (d.Gone) throw new Exception("gone"); d.Off = false; }, told.Add);
    string Off(string name) => string.Concat(hud[name].Select(d => d.Off ? "x" : "."));
    var hiding = New();
    void Look(params string[] parts) => hiding.Look(parts);

    Look(); Look();
    Same("nothing chosen: not even looked at", $"{looked} {hiding.State} {Off("health")}{Off("geo")}", "0 waiting ..x.");
    Look("geo");
    Same("one part leaves the other alone", $"{hiding.State} {Off("health")} {Off("geo")} {string.Join(",", hiding.Now)}", "ok ..x x geo");
    Look("health", "geo");
    hud["health"].Add(new());
    Look("health", "geo");
    Same("a new mask", Off("health"), "xxxx");
    var lost = hud["health"][0];
    hud["health"].RemoveAt(0);
    Look("health", "geo");
    Check("a drawing that left the part is shown", !lost.Off);
    Look("health");
    Same("Geo back, masks not", $"{Off("health")} {Off("geo")}", "xxx .");
    hud["health"][0].Gone = true;
    Look();
    Same("all back, but not what the game itself had hidden", $"{Off("health")[1..]} {hiding.Now.Length} {hiding.State}", "x. 0 ok");
    hud["health"].RemoveAt(0);

    Look("health", "geo");
    broken = new Exception("no");
    Look("health", "geo");
    Same("a failure brings everything back at once", $"{Off("health")} {Off("geo")} {hiding.Now.Length} {hiding.State}", "x. . 0 ok");
    broken = null;
    Look("health", "geo");
    Same("and it tries again", $"{Off("health")} {Off("geo")} {hiding.State}", "xx x ok");
    broken = new Exception("no");
    for (var i = 0; i < 3; i++) Look("health", "geo");
    Same("off after three in a row, with everything back", $"{Off("health")} {Off("geo")} {hiding.Now.Length} {hiding.State}", "x. . 0 off");
    (broken, looked) = (null, 0);
    Look("health");
    Same("and stays off", $"{looked} {Off("health")}", "0 x.");
    Check("the log says why", told[^1].StartsWith("hiding is off: Exception: no"));

    hiding = New();
    hud["geo"].Clear();
    Look("health", "geo");
    Same("a part that is not there fails, and the other comes back too", $"{Off("health")} {hiding.Now.Length}", "x. 0");
    Look("health");
    hiding.ShowAll(); hiding.ShowAll();
    Same("stopped", $"{Off("health")} {hiding.Now.Length}", "x. 0");
}

// The journal: nothing of what was never beaten, whatever its count says, and the note only at the end.
Same("journal: not beaten", Rules.Written(false, 10), Rules.Page.Nothing);
Same("journal: not beaten, nothing to count", Rules.Written(false, 0), Rules.Page.Nothing);
Same("journal: beaten once", Rules.Written(true, 9), Rules.Page.Creature);
Same("journal: beaten often enough", Rules.Written(true, 0), Rules.Page.WithNote);

// What the plugin sends, over a real socket. `bun run check` holds these lines against src/protocol.ts.
var listener = new TcpListener(IPAddress.Loopback, 0);
listener.Start();
Environment.SetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN", "secret");
var topics = new[] { "hello", "status", "art", "knight", "here", "map", "charms", "finds", "journal", "kills" };
var link = new CompanionLink(((IPEndPoint)listener.LocalEndpoint).Port, 1, topics);
link.Publish("hello", new Hello { mod = "0.1.4", game = "1.5.12620", unity = "6000.0.61f1" });
link.Publish("status", new Status { stage = "playing", slowestMs = 2, slowestArtMs = 4, parts = topics.Skip(2).Append("pictures").Append("hiding").ToDictionary(t => t, _ => "ok"), hidden = new[] { "geo" }, save = new Save { slot = 4, load = 1, played = 12 } });
link.Publish("art", new Art { stamp = "1", done = false });
link.Publish("knight", new Knight { health = 4, maxHealth = 6, blue = 1, soul = 66, soulMax = 99, reserve = 0, reserveMax = 33, geo = 512, shade = new Shade { geo = 90, area = "Greenpath", x = -8.2, y = 5.1 } });
link.Publish("here", new Here { zone = "CROSSROADS", area = "Forgotten Crossroads", scene = "Crossroads_01", x = -1, y = 6.7, mappable = true });
link.Publish("map", new MapState
{
    hasMap = true, quill = true, zones = { "CROSSROADS" }, labels = { new Label { zone = "CROSSROADS", name = "Forgotten Crossroads" } }, pins = { new Pin { kind = "bench", x = 1, y = 6.2 } },
    rooms = { new Room { id = "Crossroads_01", zone = "CROSSROADS", pic = "room:CROSSROADS/Crossroads_01", color = "#B5DDFB", x = -1.11, y = 6.61, w = 1.58, h = .75, full = true } },
});
link.Publish("charms", new Charms { load = 1, slots = 3, used = 1, equipped = { 2 }, owned = { new Charm { id = 2, cost = 1, name = "Test Charm", text = "What it does.", pic = "charm:test" } } });
link.Publish("finds", new Finds { load = 1, percent = none.Sum(g => g.got), groups = none, grubs = { "Crossroads_03" }, visited = { "CROSSROADS" }, shardPieces = 1 });
link.Publish("journal", new Journal { load = 1, has = true, list = { new Creature { id = "Test", name = "Test Creature", text = "What it is.", pic = "creature:Test" }, new Creature { id = "Other", name = "Other Creature", text = "What it is.", note = "What the hunter thinks.", pic = "creature:Other" } } });
link.Publish("kills", new Kills { load = 1, left = { ["Test"] = 7 } });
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

sealed class Drawing { public bool Off, Gone; }
