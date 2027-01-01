using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using CompanionKit;
using CultOfTheLambCompanion;

var failed = 0;
void Check(string what, bool ok) { if (!ok) { failed++; Console.WriteLine("FAILED: " + what); } }
void Same<T>(string what, T got, T want) => Check($"{what}: got {got}, want {want}", EqualityComparer<T>.Default.Equals(got, want));
string Words(IEnumerable<string> list) => string.Join(" ", list);

// Troubles, the worst first.
static Body Well() => new() { Curse = "None", Satiation = 80, Rest = 70 };
Same("all is well", Words(Rules.Troubles(Well())), "");
Same("the one big trouble first", Words(Rules.Troubles(Well() with { Curse = "Dissenter", Satiation = 20, Rest = 10, NoBed = true, Drunk = true })), "dissenting hungry tired homeless drunk");
Same("starving is said once, and not hungry too", Words(Rules.Troubles(Well() with { Curse = "BecomeStarving", Satiation = 0, Starvation = 40 })), "starving");
Same("starving before the game says so", Words(Rules.Troubles(Well() with { Satiation = 0, Starvation = 1 })), "starving");
Same("a state that is no trouble, or one of a newer game", Words(Rules.Troubles(Well() with { Curse = "OldAge" }).Concat(Rules.Troubles(Well() with { Curse = "Enlightened" }))), "");

Same("exhausted comes before hungry", Words(Rules.Troubles(Well() with { Exhausted = true, Satiation = 20 })), "exhausted hungry");
Same("and after starving", Words(Rules.Troubles(Well() with { Exhausted = true, Starvation = 3 })), "starving exhausted");

// The crusade's map: what the game hides must not come out, in any field.
RawNode Raw(int x, int y, string kind, bool hidden, params (int, int)[] to) => new() { X = x, Y = y, AtX = x * 1.234, AtY = y * 2, Kind = kind, Pic = "node:" + kind, Hidden = hidden, To = to.ToList() };
var raw = new List<RawNode>
{
    Raw(1, 0, "FirstFloor", false, (0, 1), (2, 1)), Raw(0, 1, "Secret", true, (1, 2)), Raw(2, 1, "Tarot", false, (1, 2), (9, 9)), Raw(1, 2, "Boss", false),
};
var map = Rules.Masked(raw, new[] { (1, 0) });
Check("a question mark tells nothing: " + JsonSerializer.Serialize(map, new JsonSerializerOptions { IncludeFields = true }), !JsonSerializer.Serialize(map, new JsonSerializerOptions { IncludeFields = true }).Contains("Secret"));
Same("states", Words(map.Select(n => n.state)), "here next next later");
Same("ways, without one to nowhere", string.Join("|", map.Select(n => string.Join(",", n.to))), "1,2|3|3|");
map = Rules.Masked(raw, new[] { (1, 0), (0, 1) });
Same("where the player has been is known", map[1].kind, "Secret");
Same("states further on", Words(map.Select(n => n.state)), "done here later next");
Same("before the first step", Words(Rules.Masked(raw, Array.Empty<(int, int)>()).Select(n => n.state)), "later later later later");
Same("no map", Rules.Masked(Array.Empty<RawNode>(), Array.Empty<(int, int)>()).Count, 0);

// Texts.
Same("marks", Rules.Plain("<color=#FFD201>+20</color>  Faith<br>each\n day <sprite name=\"x\">\uF004"), "+20 Faith each day");
Same("half a heart in place of the word", Rules.Plain("Gain an extra <sprite name=\"icon_HalfRedHeart\">"), "Gain an extra \u00BD \u2665");
Same("hearts inside a text", Rules.Plain("10% chance of gaining <sprite name=\"icon_BlueHeart\"> when killing, two <sprite name=\"icon_RedHeart\">."), "10% chance of gaining \U0001F499 when killing, two \u2665.");
Same("a picture next to its word", Rules.Plain("Gain a Frozen Heart <sprite name=\"icon_UIHeartIce\">"), "Gain a Frozen Heart");
Same("a sign that is no mark", Rules.Plain("a < b"), "a < b");
Same("nothing", Rules.Plain(null), "");
Same("failure on the page", Rules.ForThePage("flock: System.NullReferenceException: x at y"), "flock: System.NullReferenceException");

// A soft edge keeps its colour.
var soft = new byte[] { 100, 50, 0, 128, 9, 9, 9, 0, 10, 20, 30, 255 };
Pixels.Straight(soft);
Same("undimmed", string.Join(" ", soft), "199 100 0 128 9 9 9 0 10 20 30 255");

// The same in light: half of a full red comes back as 188, and is full again.
soft = new byte[] { 188, 0, 0, 128 };
Pixels.Straight(soft, linear: true);
Check($"undimmed as light: {soft[0]}", soft[0] >= 254);
// Drawings that were dimmed twice: what is brighter than it is solid was not.
Check("still dimmed", Pixels.StillDimmed(new byte[] { 100, 50, 0, 128, 255, 255, 255, 255 }));
Check("not dimmed any more", !Pixels.StillDimmed(new byte[] { 100, 50, 0, 128, 200, 0, 0, 100 }));
Check("nor as light", !Pixels.StillDimmed(new byte[] { 230, 0, 0, 100 }, linear: true));

// Nothing to see.
var points = new byte[100 * 100 * 4];
Check("empty", !Pixels.Visible(points));
for (var i = 0; i < 10; i++) points[i * 4 + 3] = 255;
Check("a few points are nothing", !Pixels.Visible(points));
for (var i = 0; i < 1000; i++) points[i * 4 + 3] = 255;
Check("a black icon is something", Pixels.Visible(points));
Check("a black follower is not", !Pixels.Visible(points, lit: true));
for (var i = 0; i < 100; i++) points[i * 4] = 200;
Check("one with colours is", Pixels.Visible(points, lit: true));

// Numbers.
var said = new List<string>();
Same("a share", Rules.Share("food", .456, said.Add), .46);
Same("a little over", Rules.Share("food", 1.2, said.Add), 1.0);
Same("nonsense", Rules.Share("food", double.NaN, said.Add), null);
Same("and it is said", said.Count, 1);
Same("no extra hearts", Rules.Extra(0), null);
Same("some", Rules.Extra(2.5f), 3);
Same("a print is the same in every run", Rules.Print("Fern"), 17 * 923521 + 'F' * 29791 + 'e' * 961 + 'r' * 31 + 'n');

// Slices: failures start over, three in a row end it.
var runs = 0;
var bad = new Slices(100, () => { IEnumerable<string> Go() { yield return "a"; if (++runs != 2) throw new Exception("x"); } return Go(); });
int Tries(Slices s, int n) { var thrown = 0; for (var i = 0; i < n; i++) try { s.Step(); } catch (Exception) { thrown++; } return thrown; }
Same("a good run in between forgives", Tries(bad, 2), 1);
Same("three in a row", Tries(bad, 5), 5);
Same("and then it does not run any more", runs, 5);

// The shelf.
var folder = Directory.CreateTempSubdirectory("shelf").FullName;
try
{
    foreach (var n in new[] { "000.png", "001.png" }) File.WriteAllBytes(Path.Combine(folder, n), new byte[] { 1 });
    void Put(Stream file, byte what) => file.Write(new[] { what }, 0, 1);
    var shelf = new Shelf(folder, "1", said.Add);
    Same("room", shelf.Room, 2);
    shelf.Ask(new[] { "a", "b" });
    Check("a and b fit", shelf.Add("a", f => Put(f, 10)) && shelf.Add("b", f => Put(f, 11)));
    Check("all in use: c has to wait", !shelf.Add("c", f => Put(f, 12)));
    shelf.Ask(new[] { "b", "c" });
    Check("nobody asks for a any more", shelf.Add("c", f => Put(f, 12)) && !shelf.Has("a") && shelf.Has("b"));
    Same("c is in the file of a, under a new address", shelf.State(new[] { "a", "b", "c" }).pics["c"], "000.png?3");
    Same("and really there", File.ReadAllBytes(Path.Combine(folder, "000.png"))[0], (byte)12);
    try { new Shelf(folder, "1", said.Add).Add("d", _ => throw new IOException()); } catch (IOException) { }
    Same("nothing left lying about", Directory.GetFiles(folder).Length, 3);
    Same("kept for the next start", new Shelf(folder, "1", said.Add).State(new[] { "a", "b", "c" }).pics.Count, 2);
    Same("only what is asked for is named", shelf.State(new[] { "c" }).pics.Count, 1);
    Same("not for another game version", new Shelf(folder, "2", said.Add).State(new[] { "a", "b", "c" }).pics.Count, 0);
}
finally { Directory.Delete(folder, true); }

// Pictures.
Same("whole, not larger", Pixels.Fit(600, 300, 200), (200, 100));
Same("small ones stay", Pixels.Fit(60, 30, 200), (60, 30));
Same("bottom row first", Pixels.TopFirst(Pixels.MarkerPicture()), false);
Same("not what was sent", Pixels.TopFirst(new byte[Pixels.Marker * Pixels.Marker * 4]), null);

// The link: token first, then every topic, hello first, and each line of a fixture's shape goes to the file the page's tests read.
Environment.SetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN", "secret");
var server = new TcpListener(IPAddress.Loopback, 0);
server.Start();
var port = ((IPEndPoint)server.LocalEndpoint).Port;
server.Stop(); // DroidDeck comes later than the mod
var link = new CompanionLink(port, 1, "hello", "status", "cult", "flock", "stores", "crusade", "map", "art");
link.Publish("map", new Map { load = 7, nodes = Rules.Masked(raw, new[] { (1, 0) }) });
link.Publish("cult", new Cult { load = 7, name = "The Fold", day = 12, phase = "dusk", time = .7, faith = .6, food = .4, health = .9, beds = 8 });
link.Publish("flock", new Flock { load = 7, list = { new Follower { id = 3, name = "Fern", level = 4, age = 21, role = "Farmer", task = "Farm", troubles = { "hungry" }, food = .2, rest = .5, health = 1, loyalty = .4, traits = new() { new Trait { name = "Faithful", text = "More faith.", good = true, pic = "trait:Faithful" } }, pic = "face:3:9" }, new Follower { id = 4, name = "Moss", away = "mission", old = true } } });
link.Publish("stores", new Stores { load = 7, list = { new Thing { id = "LOG", name = "Lumber", count = 40, kind = "material", pic = "item:LOG" } } });
link.Publish("crusade", new Crusade { active = true, load = 7, place = "Gloomfen", players = new() { new Player { red = 5, redMax = 6, blue = 2, fervour = .5, weapon = new Gear { name = "Axe", level = 2 }, relic = new Gear { name = "Relic", charge = .3 }, cards = { new Card { id = "Sun", name = "The Sun" } } } } });
link.Publish("art", new Art { stamp = "1", pics = { ["item:LOG"] = "000.png?1" } });
link.Publish("status", new Status { stage = "playing", load = 7, parts = { ["cult"] = "ok" }, slowest = { ["cult"] = 1 } });
link.Publish("hello", new Hello { exporter = "0.1.0", game = "1.5", unity = "2021" });
server = new TcpListener(IPAddress.Loopback, port);
server.Start();
using (var client = server.AcceptTcpClient())
using (var reader = new StreamReader(client.GetStream(), Encoding.UTF8))
{
    Same("the secret first", reader.ReadLine(), "secret");
    var lines = Enumerable.Range(0, 8).Select(_ => reader.ReadLine()!).ToList();
    Check("hello first", lines[0].Contains("\"t\":\"hello\""));
    Check("no unknown value is sent", !string.Join("", lines).Contains("null"));
    if (args.Length > 0) File.WriteAllText(args[0], string.Join("\n", lines.Select(l => System.Text.RegularExpressions.Regex.Replace(l, "\"session\":\"[^\"]+\"", "\"session\":\"a\""))) + "\n");
}
link.Close();
Console.WriteLine(failed == 0 ? "game side: all good" : $"game side: {failed} failed");
return failed == 0 ? 0 : 1;
