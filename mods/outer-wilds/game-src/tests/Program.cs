using System.Net;
using System.Net.Sockets;
using System.Text.Json;
using CompanionKit;
using OuterWildsCompanion;

var failed = 0;
void Check(string what, bool ok) { if (!ok) { failed++; Console.WriteLine("FAILED: " + what); } }
void Same<T>(string what, T got, T want) => Check($"{what}: got {got}, want {want}", EqualityComparer<T>.Default.Equals(got, want));

// All places are invented. "Secret" ones must never come out, in any field.
static RawFact Told(string text, int order, string? source = null, bool rumour = true) => new() { Text = text, Order = order, Source = source, Rumour = rumour, Revealed = true };
var secretFact = new RawFact { Text = "Secret text", Rumour = false, Order = -1 };
var entries = new List<RawEntry>
{
    new() { Id = "CAMP", Name = "Old Camp", Body = "HOME", State = Known.Visited, Curiosity = true, More = true, Color = "#F77F35", X = 0, Y = 0, Pic = "photo:CAMP:a", Facts = { Told("We camped here.", 1, null, false), secretFact, Told("Heard before the visit.", 0) } },
    new() { Id = "TOWER", Name = "A tall thing", Body = "HOME", Parent = "CAMP", State = Known.Heard, More = true, Color = "#F77F35", X = 200, Y = 120, Pic = "photo:TOWER:secret", Facts = { Told("Something tall stands past the camp.", 2, "CAMP"), new RawFact { Text = "Secret rumour", Rumour = true, Source = "CAVE" } } },
    new() { Id = "WELL", Name = "Well", Body = "HOME", Parent = "TOWER", State = Known.Visited, Unread = true, Color = "#8899AA", X = -240, Y = 90, Facts = { Told("It is deep.", 4, null, false), Told("Seen from the tower.", 3, "TOWER"), Told("Seen from the camp.", 5, "CAMP") } },
    new() { Id = "CAVE", Name = "Secret cave", Body = "MOON", Parent = "CAMP", State = Known.Hidden, Facts = { Told("Secret rumour of the cave", 9, "CAMP") } },
    new() { Id = "LAMP", Name = "Lamp", Body = "ROCK", Parent = "CAVE", State = Known.Visited, Color = "#8899AA", X = 40, Y = -260, Facts = { Told("It still burns.", 6, null, false), Told("The cave spoke of a lamp.", 7, "CAVE") } },
};
entries[0].Facts.Add(Told("The tower points back at the camp.", 8, "TOWER"));
entries.Add(new() { Id = "BUOY", Name = "Buoy", Body = "NOPAGE", State = Known.Visited, Color = "#8899AA", X = 10, Y = 300, Facts = { Told("It bobs.", 2, null, false) } });
var bodies = new[] { new RawBody { Id = "HOME", Name = "Home", Pic = "body:HOME" }, new RawBody { Id = "MOON", Name = "Secret moon", Pic = "body:MOON" }, new RawBody { Id = "ROCK", Name = "Little Rock" } };
var log = Rules.Filter(entries, bodies, "There is more to explore here.");
var text = JsonSerializer.Serialize(log, new JsonSerializerOptions { IncludeFields = true });
Check("nothing hidden comes out: " + text, !text.Contains("ecret") && !text.Contains("CAVE") && !text.Contains("MOON"));
Same("cards", string.Join(" ", log.entries.Select(e => e.id)), "CAMP TOWER WELL LAMP BUOY");
Check("a place the game puts on no planet page: nobody says where it is", !text.Contains("NOPAGE"));
Same("planets, in the order of the page", string.Join(" ", Rules.Listed(new[] { "ROCK", "MOON", "HOME", "HOME" }, entries)), "ROCK HOME");
Same("without the page the cards have to do", string.Join(" ", Rules.Listed(Array.Empty<string>(), entries)), "HOME ROCK NOPAGE");
Same("a failure on the page: no inner names", Rules.ForThePage("sky, try 1 of 3: System.MissingMethodException: Method not found: bool Player.InSecretPlace()"), "sky, try 1 of 3: System.MissingMethodException");
Check("nor from what follows", !Rules.ForThePage("no live map: System.NullReferenceException: x\n at Secret.Place()").Contains("Secret"));
Entry Card(string id) => log.entries.Single(e => e.id == id);
Same("the big one", Card("CAMP").size, 2.0);
Same("next to a big one", Card("TOWER").size, .8);
Same("next to a small one", Card("WELL").size, .6);
Same("its parent is hidden, so nobody says so", Card("LAMP").parent, null);
Same("and its size does not tell either", Card("LAMP").size, 1.0);
Same("no photo of a place only heard of", Card("TOWER").pic, null);
Check("no \"more\" on it either", !Card("TOWER").more && Card("CAMP").more);
Same("visited: what was seen, not what was heard", string.Join("|", Card("CAMP").facts), "We camped here.");
Same("heard of: what was heard", string.Join("|", Card("TOWER").facts), "Something tall stands past the camp.");
Same("newest news", Card("CAMP").order, 8);
Same("arrows; of two opposite ones the older", string.Join(" ", log.links.Select(l => l.from + ">" + l.to).OrderBy(l => l)), "CAMP>TOWER CAMP>WELL TOWER>WELL");
Same("planets", string.Join(" ", log.bodies.Select(b => $"{b.id}:{b.state}:{b.unread}")), "HOME:visited:True ROCK:visited:False");
Same("an empty log", Rules.Filter(new List<RawEntry>(), bodies, null).bodies.Count, 0);
Same("two arrows heard at once: one stays", Rules.Filter(new List<RawEntry>
{
    new() { Id = "A", State = Known.Heard, Facts = { Told("a", 1, "B") } },
    new() { Id = "B", State = Known.Heard, Facts = { Told("b", 1, "A") } },
}, bodies, null).links.Count, 1);

// How far it got.
Same("the log is not read yet", Rules.Stage("playing", false, false, false), "loading");
Same("the log is read", Rules.Stage("playing", false, true, false), "playing");
Same("the log cannot be read: the rest goes on", Rules.Stage("playing", false, false, true), "playing");
Same("at the title that changes nothing", Rules.Stage("title", false, false, true), "title");
Same("stopped", Rules.Stage("playing", true, true, true), "stopped");

// Numbers.
var said = new List<string>();
Same("a share", Rules.Share("oxygen", .456, said.Add), .46);
Same("a little over full", Rules.Share("oxygen", 1.2, said.Add), 1.0);
Same("nothing to say yet", said.Count, 0);
Same("nonsense", Rules.Share("oxygen", double.NaN, said.Add), null);
Same("far out", Rules.Share("oxygen", 50, said.Add), null);
Same("said why", said.Count, 2);
Same("on the map", Rules.OnMap("ship", 100.4, -20, 30000, said.Add), ((double, double)?)(100, -20));
Same("off the map, without a word", Rules.OnMap("ship", 1e6, 0, 30000, said.Add), null);
Same("not a place", Rules.OnMap("ship", double.NaN, 0, 30000, said.Add), null);
Same("said so", said.Count, 3);
Check("fingerprints differ", Rules.Mix(Rules.Mix(0, 1), 2) != Rules.Mix(Rules.Mix(0, 2), 1));

// Pictures: which way up, and a file that a real decoder reads back.
var up = Pixels.MarkerPicture();
Same("as Unity takes them", Pixels.TopFirst(up), (bool?)false);
Same("the other way", Pixels.TopFirst(up.Chunk(32).Reverse().SelectMany(r => r).ToArray()), (bool?)true);
Same("not our picture", Pixels.TopFirst(new byte[up.Length]), null);
Same("too short", Pixels.TopFirst(new byte[4]), null);
Same("wide", Pixels.Fit(899, 574, 512), (512, 327));
Same("never larger", Pixels.Fit(100, 50, 512), (100, 50));
static byte[] Decode(byte[] png, int w, int h)
{
    int at = 8; var data = new MemoryStream();
    while (at < png.Length)
    {
        var size = (png[at] << 24) | (png[at + 1] << 16) | (png[at + 2] << 8) | png[at + 3];
        if ((char)png[at + 4] == 'I' && (char)png[at + 5] == 'D') data.Write(png, at + 8, size);
        at += size + 12;
    }
    data.Position = 0;
    var raw = new byte[h * (w * 4 + 1)];
    using var inflate = new System.IO.Compression.ZLibStream(data, System.IO.Compression.CompressionMode.Decompress); // also checks the sum
    inflate.ReadExactly(raw);
    return raw;
}
var dots = new byte[] { 1, 2, 3, 255, 4, 5, 6, 255, 7, 8, 9, 255 }; // 1 wide, 3 high
foreach (var top in new[] { true, false })
{
    var file = new MemoryStream();
    Png.Write(file, dots, 1, 3, top);
    var back = Decode(file.ToArray(), 1, 3);
    Same("first row", back[1], top ? (byte)1 : (byte)7);
    Same("last row", back[11], top ? (byte)7 : (byte)1);
}

// The folder with pictures.
var folder = Path.Combine(Path.GetTempPath(), "outer-wilds-shelf-" + Environment.ProcessId);
Directory.CreateDirectory(folder);
try
{
    foreach (var n in new[] { "000", "001" }) File.WriteAllBytes(Path.Combine(folder, n + ".png"), new byte[70]);
    File.WriteAllText(Path.Combine(folder, "index.json"), "{}");
    var shelf = new Shelf(folder, "1 game", said.Add);
    void Put(Shelf to, string pic) => to.Add(pic, f => f.Write(new byte[] { 9, 9 }, 0, 2));
    Put(shelf, "photo:CAMP:a");
    Put(shelf, "photo:CAMP:a");
    var all = new[] { "photo:CAMP:a", "body:HOME", "photo:BAD", "photo:LATE" };
    Same("one picture, one file", shelf.State(all).pics.Count, 1);
    Same("nothing of another profile", shelf.State(new[] { "body:HOME" }).pics.Count, 0);
    try { shelf.Add("photo:HALF", f => { f.WriteByte(1); throw new IOException("full"); }); } catch (IOException) { }
    Check("half a file does not stay behind", Directory.GetFiles(folder, "*.new").Length == 0);
    try { shelf.Add("photo:BAD", _ => throw new IOException("full")); } catch (IOException) { }
    Check("a failed one is not listed and its place is free again", !shelf.Has("photo:BAD") && !shelf.Full);
    Put(shelf, "body:HOME");
    Check("full", shelf.Full);
    Put(shelf, "photo:LATE");
    Check("no new files: DroidDeck would not remove them", !shelf.Has("photo:LATE") && Directory.GetFiles(folder, "*.png").Length == 2);
    var again = new Shelf(folder, "1 game", said.Add);
    Check("kept for the next start", again.Has("body:HOME") && again.State(all).stamp == shelf.State(all).stamp);
    Check("another game version starts over", !new Shelf(folder, "2 game", said.Add).Has("body:HOME"));
}
finally { Directory.Delete(folder, true); }

// A part gives up after three failures in a row, not after three in all.
var worked = false;
said.Clear();
var part = new Part("test", () => { if (!worked) throw new InvalidOperationException("no"); }, said.Add);
part.Run(); part.Run(); worked = true; part.Run();
Same("recovers", part.State, "ok");
worked = false; part.Run(); part.Run(); part.Run(); part.Run();
Same("gives up", part.State, "off");
Same("and says so once", said.Count(s => s.Contains("is off")), 1);

// A long read in pieces.
var ran = new List<int>();
IEnumerable<string> Pieces(int bad) { for (var i = 0; i < 6; i++) { if (i == bad) throw new InvalidOperationException("piece"); ran.Add(i); yield return "piece " + i; } }
var frames = 1;
var slices = new Slices(0, () => Pieces(-1));
while (!slices.Step()) frames++;
Same("one piece per frame when there is no time", frames, 7);
Same("every piece once, in order", string.Join("", ran), "012345");
Check("says which was the longest", slices.Longest.StartsWith("piece "));
Check("all in one frame when there is", new Slices(10000, () => Pieces(-1)).Step());
slices.Step(); slices.Reset(); ran.Clear(); slices.Step();
Same("starts over after a reset", ran[0], 0);
var broken = new Slices(0, () => Pieces(2));
said.Clear();
var brokenPart = new Part("broken", () => broken.Step(), said.Add);
for (var i = 0; i < 40; i++) brokenPart.Run();
Same("a piece that always fails ends it, though the ones before it work", brokenPart.State, "off");
Same("with one line per try", said.Count, 5);

// What the plugin sends, over a real socket. `bun run check` holds these lines against src/protocol.ts.
var listener = new TcpListener(IPAddress.Loopback, 0);
listener.Start();
Environment.SetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN", "secret");
var topics = new[] { "hello", "status", "art", "log", "suit", "ship", "sky", "clock" };
var link = new CompanionLink(((IPEndPoint)listener.LocalEndpoint).Port, 1, topics);
link.Publish("hello", new Hello { mod = "0.1.3", game = "1.1.16.1372", unity = "2019.4.39f1", language = "ENGLISH" });
link.Publish("status", new Status { stage = "playing", parts = topics.Skip(3).Append("pictures").ToDictionary(t => t, _ => "ok"), slowest = { ["log"] = 1, ["ship"] = 2 } });
link.Publish("art", new Art { stamp = "1" });
link.Publish("log", log);
link.Publish("suit", new Suit { wearing = true, oxygen = .8, oxygenSeconds = 360, fuel = .5, health = 1 });
link.Publish("ship", new Ship { fuel = .9, oxygen = 1, damaged = { new Damage { name = "Landing Gear", repaired = .2 }, new Damage { name = "Main Hull", kind = "hull", repaired = .6 } } });
link.Publish("sky", new Sky { bodies = { new Place { id = "HOME", x = 8000, y = 1200 }, new Place { id = "ROCK", x = 8600, y = 1200, of = "HOME" } }, me = new Spot { x = 8010, y = 1210 }, ship = new Spot { x = 8100, y = 1300 } });
link.Publish("clock", new Clock { seconds = 312 });
using (var client = listener.AcceptTcpClient())
using (var from = new StreamReader(client.GetStream()))
{
    client.ReceiveTimeout = 5000;
    Same("the secret comes first", from.ReadLine(), "secret");
    var lines = new List<string>();
    foreach (var topic in topics)
    {
        var line = from.ReadLine()!;
        Check($"{topic} in its place", line.StartsWith($"{{\"t\":\"{topic}\""));
        lines.Add(System.Text.RegularExpressions.Regex.Replace(line, "\"session\":\"[^\"]*\"", "\"session\":\"mod\""));
    }
    File.WriteAllLines(args[0], lines);
}

Console.WriteLine(failed == 0 ? "game side: all checks passed" : $"game side: {failed} failed");
return failed == 0 ? 0 : 1;
