using System.Net;
using System.Net.Sockets;
using System.Text.Json;
using CompanionKit;
using DredgeCompanion;

var failed = 0;
void Check(string what, bool ok) { if (!ok) { failed++; Console.WriteLine("FAILED: " + what); } }
void Same<T>(string what, T got, T want) => Check($"{what}: got {got}, want {want}", EqualityComparer<T>.Default.Equals(got, want));

// Where things lie: an L of three cells, turned against the clock as the game does. y grows downwards.
var corner = new[] { (0, 0), (1, 0), (0, 1) };
string Lies(int turn) => string.Join(" ", Rules.Cells(corner, 5, 5, turn).Select(c => $"{c[0]},{c[1]}"));
Same("as made", Lies(0), "5,5 6,5 5,6");
Same("a quarter", Lies(90), "5,5 5,4 6,5");
Same("half", Lies(180), "5,5 4,5 5,4");
Same("three quarters", Lies(270), "5,5 5,6 4,5");

// The game's limits, with fish that keep three days.
Same("just caught", Rules.Freshness(3, 3, false), "fresh");
Same("exactly a day old", Rules.Freshness(2, 3, false), "stale");
Same("its last day begins", Rules.Freshness(1, 3, false), "stale");
Same("its last day", Rules.Freshness(.99, 3, false), "rotting");
Same("infected counts first", Rules.Freshness(3, 3, true), "infected");

Same("marks of the game's screens", Rules.Plain("Bring <color=#FF0000>two</color> crates.<br>Soon."), "Bring two crates.\nSoon.");
Same("nothing left", Rules.Plain("<sprite=3> "), null);
Same("no such text", Rules.Plain("No translation found for 'x' in Items"), null);
Same("a smaller-than sign is no mark", Rules.Plain("2 < 3"), "2 < 3");

Same("to half a unit", Rules.Round(12.2601), 12.5);
Same("back again", Rules.Round(-12.24), -12.0);
Same("the game writes 10:47 until 10:48 is there", Rules.Minute(.45f), Rules.Minute((10 * 60 + 47) / 1440.0));
Same("also just before the next minute", Rules.Minute((17 * 60 + 45.97) / 1440), Rules.Minute((17 * 60 + 45.01) / 1440));
Same("a boat at rest sends nothing", Rules.Round(100.01), Rules.Round(100.1));
Same("north", Rules.Heading(359), 0);
Same("east", Rules.Heading(92), 90);
Same("its drawing", Rules.BoatPicture(Rules.Heading(92)), 4);
Same("the last drawing", Rules.BoatPicture(Rules.Heading(338)), 15);
Same("one step before a full turn is the first again", Rules.BoatPicture(Rules.Heading(355)), 0);

Same("a failure on the page: no inner names", Rules.ForThePage("marks, try 1 of 3: System.NullReferenceException: at Secret.Place()"), "marks, try 1 of 3: System.NullReferenceException");

// Reads cut into pieces.
var begun = 0;
IEnumerable<string> Three() { begun++; yield return "one"; yield return "two"; }
var slices = new Slices(0, Three);
Check("not through after one piece", !slices.Step());
slices.Reset();
Check("after a reset from the start", !slices.Step() && begun == 2);
Check("then the rest", !slices.Step() && slices.Step());
IEnumerable<string> Bad() { yield return "good"; throw new InvalidOperationException("bad"); }
var bad = new Slices(100, Bad);
var ends = 0;
for (var i = 0; i < 5; i++) try { bad.Step(); } catch (Slices.GivenUp) { ends++; } catch (InvalidOperationException) { }
Same("given up after three", ends, 3);

// Pictures: a known one goes round, a PNG is a PNG, the shelf keeps to its places.
Same("rows as sent", Pixels.TopFirst(Pixels.MarkerPicture()), false);
Same("nothing came back", Pixels.TopFirst(new byte[Pixels.Marker * Pixels.Marker * 4]), null);
Same("never larger", Pixels.Fit(300, 100, 512), (300, 100));
Same("made smaller", Pixels.Fit(2584, 2112, 1024), (1024, 837));
var folder = Directory.CreateTempSubdirectory("dredge-test").FullName;
try
{
    foreach (var name in new[] { "000.png", "001.png" }) File.WriteAllBytes(Path.Combine(folder, name), new byte[1]);
    var shelf = new Shelf(folder, "1 test", _ => { });
    var picture = new byte[2 * 3 * 4];
    Array.Fill(picture, (byte)200);
    shelf.Add("item:cod", file => Png.Write(file, picture, 2, 3, true));
    shelf.Add("item:secret", file => Png.Write(file, picture, 2, 3, true));
    Check("both places are taken", shelf.Full);
    Same("a picture", File.ReadAllBytes(Path.Combine(folder, "000.png"))[1], (byte)'P');
    var told = shelf.State(new[] { "item:cod" });
    Same("only what this save has seen", string.Join(" ", told.pics.Keys), "item:cod");
    var again = new Shelf(folder, "1 test", _ => { });
    Check("kept for next time", again.Has("item:cod") && again.Full);
    Check("made again after an update", !new Shelf(folder, "1 other", _ => { }).Has("item:cod"));
    Check("nothing else in the folder", Directory.GetFiles(folder).Length == 3);
}
finally { Directory.Delete(folder, true); }

// The messages have the fields of the page's protocol: the real link, a fixture beside it.
var listener = new TcpListener(IPAddress.Loopback, 0);
listener.Start();
Environment.SetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN", "secret");
var link = new CompanionLink(((IPEndPoint)listener.LocalEndpoint).Port, 1, "hello", "status", "now", "boat", "chart", "marks", "hold", "quests", "fish", "art");
link.Publish("hello", new Hello { exporter = "x", game = "1", unity = "2" });
link.Publish("status", new Status { stage = "playing", parts = { ["now"] = "ok" }, slowest = { ["now"] = 1 }, error = "e" });
link.Publish("now", new Now { place = "p", docked = true });
link.Publish("boat", new Boat());
link.Publish("chart", new Chart { land = { new Land() }, areas = { new Label() }, docks = { new Label() }, piers = { new Spot() } });
link.Publish("marks", new Marks { pots = { new Pot() }, crosses = { new Spot() }, stamps = { new Stamp { color = "#FFFFFF" } }, spots = { new FishSpot { name = "n", pic = "p" } } });
link.Publish("hold", new Hold { grids = { new Crate { kind = "hold", cells = { "-" }, items = { new Packed { name = "n", size = "1", fresh = "fresh", worth = 1, trophy = true, broken = true, wear = 1, unsold = true, cells = { new[] { 0, 0 } } } } } } });
link.Publish("quests", new Quests { parts = 1, book = new Book(), list = { new Quest { summary = "s", now = "n", lines = { new Line() } } } });
link.Publish("fish", new Fishes { list = { new Fish { text = "t", zone = "z", water = "w", depth = "d", largest = "l", tint = "#FFFFFF", odd = true, trophy = true, here = true, gear = { "rod" } } } });
link.Publish("art", new Art { pics = { ["a"] = "b" } });
using var client = listener.AcceptTcpClient();
client.ReceiveTimeout = 5000;
using var reader = new StreamReader(client.GetStream());
Check("the secret comes first", reader.ReadLine()!.Contains("secret"));
var sent = new Dictionary<string, JsonElement>();
while (sent.Count < 10)
{
    var line = JsonDocument.Parse(reader.ReadLine()!).RootElement;
    if (line.GetProperty("t").GetString() is { } topic && topic != "beat") sent[topic] = line;
}
link.Close();
static IEnumerable<string> Fields(JsonElement e, string at) => e.ValueKind switch
{
    JsonValueKind.Object => e.EnumerateObject().SelectMany(p => Fields(p.Value, at is ".pics" or ".parts" or ".slowest" ? at + ".*" : at + "." + p.Name)),
    JsonValueKind.Array => e.EnumerateArray().SelectMany(x => Fields(x, at + "[]")).Append(at),
    _ => new[] { at },
};
var recorded = new HashSet<string>();
foreach (var line in File.ReadLines(args[0]).Where(l => l.Contains("\"t\"")))
{
    var root = JsonDocument.Parse(line).RootElement;
    var topic = root.GetProperty("t").GetString()!;
    var ours = Fields(sent[topic], "").ToHashSet();
    foreach (var field in Fields(root, "").Where(f => !ours.Contains(f))) Check($"the page knows {topic}{field}, the mod never sends it", false);
}

// 230 pages at once: how long is the longest message?
var many = new Fishes { list = Enumerable.Range(0, 230).Select(i => new Fish { name = "A fish " + i, text = new string('x', 180), zone = "Somewhere", water = "Deep" }).ToList() };
Check("every fish of the game fits in 100 KB", JsonSerializer.Serialize(many, new JsonSerializerOptions { IncludeFields = true }).Length < 100_000);

// The game throws its own objects away between two saves. C#'s ??= takes those for good ones, and the fish then had no waters.
foreach (var file in Directory.GetFiles(Path.Combine(Path.GetDirectoryName(args[0])!, "../game-src/plugin"), "*.cs"))
    foreach (var text in File.ReadLines(file).Where(l => l.Contains("??=") && l.Contains("Resources."))) Check($"{Path.GetFileName(file)} looks up again what the game threw away: {text.Trim()}", false);

Console.WriteLine(failed == 0 ? "game side: all tests passed" : $"{failed} failed");
return failed == 0 ? 0 : 1;
