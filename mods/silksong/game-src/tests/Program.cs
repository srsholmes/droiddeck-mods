using System.Net;
using System.Net.Sockets;
using CompanionKit;
using HollowKit;
using SilksongCompanion;

var failed = 0;
void Check(string what, bool ok)
{
    if (!ok) failed++;
    if (!ok) Console.WriteLine("FAILED: " + what);
}
void Same<T>(string what, T got, T want) => Check($"{what}: got {got}, want {want}", EqualityComparer<T>.Default.Equals(got, want));

// The map.
Same("middle of a room", Rules.OnMap(2, 1, 50, 100), 2.0);
Same("left end", Rules.OnMap(2, 1, 0, 100), 1.5);
Same("never outside the room", Rules.OnMap(2, 1, 500, 100), 2.5);
Same("a room without a size", Rules.OnMap(2, 1, 5, 0), null);
Same("a place that is no number", Rules.OnMap(2, 1, double.NaN, 100), null);
Same("a room that is no number", Rules.OnMap(double.PositiveInfinity, 1, 5, 100), null);
Same("not on the bought drawing, not found: a secret", Rules.RoomLook(0, false), RoomLook.None);
Same("on the bought drawing, not found", Rules.RoomLook(1, false), RoomLook.Rough);
Same("drawn in by the mapmaker", Rules.RoomLook(2, false), RoomLook.Full);
foreach (var start in new[] { 0, 1, 2 }) Same("found", Rules.RoomLook(start, true), RoomLook.Full);

// Words.
Same("markup", Rules.Plain("Test<br>Area"), "Test Area");
Same("markup in long text", Rules.Plain("Throws a pin.<br><br>Good <i>early</i> on. "), "Throws a pin. Good early on.");
Same("a text the game does not have", Rules.Plain("!!Quests/NO_SUCH!!") + Rules.Plain("#!#NO_SUCH#!#") + Rules.Plain(null), "");
Same("a text that shouts", Rules.Plain("!! Beware"), "!! Beware");

// Tasks.
string Counted(Step s) => $"{s.name ?? "-"} {s.have} {s.need?.ToString() ?? "?"}";
Same("a count", Counted(Rules.Step("Berries", 2, 3, false)), "Berries 2 3");
Same("never more than asked for", Counted(Rules.Step("", 9, 3, false)), "- 3 3");
Same("the game keeps the total to itself", Counted(Rules.Step("Fleas", 4, 30, true)), "Fleas 4 ?");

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
{
    var pixels = new byte[16 * 16 * 4];
    pixels[(5 * 16 + 6) * 4 + 3] = 200;
    Check("a picture with something in it", !Pixels.Empty(pixels, 16, 4, 4, 4, 4));
    Check("next to it there is nothing", Pixels.Empty(pixels, 16, 7, 4, 4, 4) && Pixels.Empty(pixels, 16, 0, 0, 6, 16));
}
Same("no test picture, no sheet", Pixels.Turned(new byte[32 * 32 * 4], 32), null);
using (var png = new MemoryStream())
{
    // Noise, so that it does not fit in one part of the file.
    const int W = 200, H = 150;
    var picture = new byte[W * H * 4];
    new Random(1).NextBytes(picture);
    Png.Write(png, picture, W, H);
    var bytes = png.ToArray();
    uint Number(byte[] from, int at) => (uint)(from[at] << 24 | from[at + 1] << 16 | from[at + 2] << 8 | from[at + 3]);
    var kinds = new List<string>();
    var squeezed = new List<byte>();
    for (var at = 8; at < bytes.Length;)
    {
        var length = (int)Number(bytes, at);
        var kind = System.Text.Encoding.ASCII.GetString(bytes, at + 4, 4);
        var crc = 0xffffffff;
        for (var i = at + 4; i < at + 8 + length; i++)
        {
            crc ^= bytes[i];
            for (var k = 0; k < 8; k++) crc = (crc & 1) != 0 ? 0xedb88320 ^ (crc >> 1) : crc >> 1;
        }
        Same("png: sum of " + kind, Number(bytes, at + 8 + length), ~crc);
        if (kind == "IDAT") squeezed.AddRange(bytes.Skip(at + 8).Take(length));
        kinds.Add(kind);
        at += 12 + length;
    }
    Check("png: in several parts", kinds.Count > 3 && kinds[0] == "IHDR" && kinds[^1] == "IEND" && kinds.Skip(1).SkipLast(1).All(k => k == "IDAT"));
    using var zlib = new System.IO.Compression.ZLibStream(new MemoryStream(squeezed.ToArray()), System.IO.Compression.CompressionMode.Decompress);
    using var rows = new MemoryStream();
    zlib.CopyTo(rows);
    var back = rows.ToArray();
    Same("png: size", back.Length, (W * 4 + 1) * H);
    Check("png: the same picture comes back", Enumerable.Range(0, H).All(y => back[y * (W * 4 + 1)] == 0 && back.Skip(y * (W * 4 + 1) + 1).Take(W * 4).SequenceEqual(picture.Skip(y * W * 4).Take(W * 4))));
    uint a = 1, b = 0;
    foreach (var v in back) { a = (a + v) % 65521; b = (b + a) % 65521; }
    Same("png: sum of all", Number(squeezed.ToArray(), squeezed.Count - 4), b << 16 | a);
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
    var hud = new Dictionary<string, List<Drawing>> { ["health"] = new() { new(), new(), new() { Off = true } }, ["money"] = new() { new() } };
    var told = new List<string>();
    var looked = 0;
    Exception? broken = null;
    Hiding<Drawing> New() => new((name, to) => { looked++; if (broken != null) throw broken; to.AddRange(hud[name]); }, d => !d.Off && (d.Off = true), d => { if (d.Gone) throw new Exception("gone"); d.Off = false; }, told.Add);
    string Off(string name) => string.Concat(hud[name].Select(d => d.Off ? "x" : "."));
    var hiding = New();
    void Look(params string[] parts) => hiding.Look(parts);

    Look(); Look();
    Same("nothing chosen: not even looked at", $"{looked} {hiding.State} {Off("health")}{Off("money")}", "0 waiting ..x.");
    Look("money");
    Same("one part leaves the other alone", $"{hiding.State} {Off("health")} {Off("money")} {string.Join(",", hiding.Now)}", "ok ..x x money");
    Look("health", "money");
    hud["health"].Add(new());
    Look("health", "money");
    Same("a new mask", Off("health"), "xxxx");
    var lost = hud["health"][0];
    hud["health"].RemoveAt(0);
    Look("health", "money");
    Check("a drawing that left the part is shown", !lost.Off);
    Look("health");
    Same("Money back, masks not", $"{Off("health")} {Off("money")}", "xxx .");
    hud["health"][0].Gone = true;
    Look();
    Same("all back, but not what the game itself had hidden", $"{Off("health")[1..]} {hiding.Now.Length} {hiding.State}", "x. 0 ok");
    hud["health"].RemoveAt(0);

    Look("health", "money");
    broken = new Exception("no");
    Look("health", "money");
    Same("a failure brings everything back at once", $"{Off("health")} {Off("money")} {hiding.Now.Length} {hiding.State}", "x. . 0 ok");
    broken = null;
    Look("health", "money");
    Same("and it tries again", $"{Off("health")} {Off("money")} {hiding.State}", "xx x ok");
    broken = new Exception("no");
    for (var i = 0; i < 3; i++) Look("health", "money");
    Same("off after three in a row, with everything back", $"{Off("health")} {Off("money")} {hiding.Now.Length} {hiding.State}", "x. . 0 off");
    (broken, looked) = (null, 0);
    Look("health");
    Same("and stays off", $"{looked} {Off("health")}", "0 x.");
    Check("the log says why", told[^1].StartsWith("hiding is off: Exception: no"));

    hiding = New();
    hud["money"].Clear();
    Look("health", "money");
    Same("a part that is not there fails, and the other comes back too", $"{Off("health")} {hiding.Now.Length}", "x. 0");
    Look("health");
    hiding.ShowAll(); hiding.ShowAll();
    Same("stopped", $"{Off("health")} {hiding.Now.Length}", "x. 0");
}

// What the plugin sends, over a real socket. `bun run check` holds these lines against src/protocol.ts.
var listener = new TcpListener(IPAddress.Loopback, 0);
listener.Start();
Environment.SetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN", "secret");
var topics = new[] { "hello", "status", "art", "hornet", "here", "map", "crest", "tasks" };
var link = new CompanionLink(((IPEndPoint)listener.LocalEndpoint).Port, 1, topics);
link.Publish("hello", new Hello { mod = "0.1.0", game = "1.1.33502", unity = "6000.0.61f1" });
link.Publish("status", new Status { stage = "playing", slowestMs = 2, slowestArtMs = 4, parts = topics.Skip(3).Append("pictures").Append("hiding").ToDictionary(t => t, _ => "ok"), hidden = new[] { "money" }, save = new Save { slot = 4, load = 1, played = 12 } });
link.Publish("art", new Art { stamp = "1", done = false });
link.Publish("hornet", new Hornet { health = 4, maxHealth = 5, blue = 1, silk = 6, silkMax = 9, rosaries = 184, shards = 96, cocoon = new Cocoon { rosaries = 90, area = "Test Area", x = -8.2, y = 5.1 } });
link.Publish("here", new Here { zone = "MOSS_CAVE", area = "Test Area", scene = "Room_02", x = -1, y = 6.7, compass = true, mappable = true });
link.Publish("map", new MapState
{
    hasMap = true, quill = true, zones = { "MOSS_CAVE" }, labels = { new Label { zone = "MOSS_CAVE", name = "Test Area" } }, pins = { new Pin { kind = "marker_0", x = 1, y = 6.2 } },
    rooms = { new Room { id = "Test/Room_02", zone = "MOSS_CAVE", pic = "room:Test/Room_02/1/9DBB7C", color = "#9DBB7C", x = -1.11, y = 6.61, w = 1.58, h = .75, full = true } },
});
link.Publish("crest", new Crest { load = 1, name = "Test Crest", text = "What it is.", pic = "crest:test", w = 4, h = 5.2, slots = { new Slot { x = 0, y = 1.9, kind = "skill", tool = "test" }, new Slot { kind = "blue", extra = true } }, tools = { new Tool { id = "test", name = "Test Tool", text = "What it does.", kind = "red", pic = "tool:test", left = 3, most = 9 } } });
link.Publish("tasks", new Tasks { load = 1, list = { new Wish { id = "test", name = "Test Task", type = "Gather", color = "#9CC98B", text = "What is asked.", pic = "task:test", steps = { Rules.Step("Berries", 2, 3, false) } } } });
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
