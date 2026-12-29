// Both links against a stand-in for DroidDeck, what the page may ask for (args: a line of the page kit), then Part and ModLog. Ends with an error at the first thing that is wrong.
#nullable enable
using System.Net;
using System.Net.Sockets;
using CompanionKit;
using Newtonsoft.Json.Linq;

Environment.SetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN", "secret");
string[] order = ["hello", "status", "bag"];

void Same<T>(T want, T got, string what)
{
    if (!Equals(want, got)) throw new Exception($"{what}: wanted {want}, got {got}");
}
void Until(Func<bool> check, string what, int ms = 15000)
{
    for (var end = Environment.TickCount64 + ms; !check(); Thread.Sleep(10))
        if (Environment.TickCount64 > end) throw new Exception($"never happened: {what}");
}

void Link(string name, Func<int, Action<string>, (Action<string, object> Publish, Func<bool> Connected, Action Close)> make)
{
    var deck = new Deck();
    var said = new List<string>();
    var link = make(deck.Port, text => { lock (said) said.Add(text); throw new Exception("a log that fails must not end the link"); });

    // Published in another order before and after the connection: all there, "hello" first, null left out.
    link.Publish("bag", new { items = new[] { 1, 2 } });
    link.Publish("hello", new { game = "a \"b\" é", none = (string?)null });
    Until(() => deck.Has("hello") && deck.Has("bag"), $"{name}: first topics");
    Same("secret", deck.Lines()[0], $"{name}: token first");
    var hello = JObject.Parse(deck.Newest("hello"));
    Same("""{"t":"hello","v":3,"session":"S","seq":0,"game":"a \"b\" é"}""", Plain(hello), $"{name}: a line");
    Until(() => link.Connected(), $"{name}: knows it is connected");

    // The same again is not sent; an empty state is a line too.
    var before = deck.Count("bag");
    link.Publish("bag", new { items = new[] { 1, 2 } });
    link.Publish("status", new { });
    Until(() => deck.Has("status"), $"{name}: an empty topic");
    Same(before, deck.Count("bag"), $"{name}: no line without a change");
    Until(() => deck.Has("beat"), $"{name}: a beat when nothing happens");

    // From two threads at once: seq rises in the order the lines arrive, and the last state is the one that counts.
    var threads = new[] { "status", "bag" }.Select(t => new Thread(() => { for (var i = 0; i <= 300; i++) link.Publish(t, new { i }); })).ToList();
    threads.ForEach(t => t.Start());
    threads.ForEach(t => t.Join());
    Until(() => deck.Newest("status").Contains("\"i\":300") && deck.Newest("bag").Contains("\"i\":300"), $"{name}: the last state");
    var sent = deck.Lines().Skip(1).Select(JObject.Parse).ToList();
    // CompanionLink35 numbers a state when it is published, so there it rises within a topic only.
    foreach (var lines in name == "CompanionLink" ? [sent] : sent.GroupBy(l => (string)l["t"]!).Select(g => g.ToList()))
        Same(true, lines.Zip(lines.Skip(1)).All(p => (long)p.First["seq"]! < (long)p.Second["seq"]!), $"{name}: seq rises");

    // A new connection gets the latest of everything, in order.
    var had = deck.Lines().Count;
    deck.HangUp();
    link.Publish("status", new { i = 301 });
    Until(() => deck.Lines().Count >= had + 4, $"{name}: connects again");
    var replay = deck.Lines().Skip(had).ToList();
    Same("secret hello status bag", string.Join(" ", replay.Take(4).Select(l => l == "secret" ? l : (string)JObject.Parse(l)["t"]!)), $"{name}: replay");
    Same(301, (int)JObject.Parse(replay[2])["i"]!, $"{name}: replays the latest");

    var threw = false;
    try { link.Publish("other", new { }); } catch (ArgumentException) { threw = true; }
    Same(true, threw, $"{name}: a topic it does not know");

    link.Close();
    Until(() => !link.Connected(), $"{name}: closes");
    var connections = deck.Connections;
    Thread.Sleep(1500);
    Same(connections, deck.Connections, $"{name}: stays closed");

    // Hung up on at once, as with a wrong token: tried again, but said only once.
    var strict = new Deck { Refuse = true };
    said.Clear();
    var refused = make(strict.Port, text => { lock (said) said.Add(text); });
    refused.Publish("hello", new { });
    Until(() => strict.Connections >= 3, $"{name}: keeps trying");
    refused.Close();
    lock (said) Same(true, said.Count <= 3, $"{name}: a short log, got {string.Join(" | ", said)}");
    Console.WriteLine($"ok {name}");
}
static string Plain(JObject line) { line["session"] = "S"; line["seq"] = 0; return line.ToString(Newtonsoft.Json.Formatting.None); }

Link("CompanionLink", (port, log) =>
{
    var link = new CompanionLink(port, 3, log, order);
    return (link.Publish, () => link.Connected, link.Close);
});
Link("CompanionLink35", (port, log) =>
{
    var link = new CompanionLink35(port, 3, "secret", order, new LinkLog(log));
    var how = Newtonsoft.Json.JsonSerializer.Create(new() { NullValueHandling = Newtonsoft.Json.NullValueHandling.Ignore });
    return ((topic, state) => link.Publish(topic, JObject.FromObject(state, how).ToString(Newtonsoft.Json.Formatting.None)), () => link.Connected, link.Close);
});

// The page asks an old Unity game for something. Only for a mod that said what may be asked.
{
    var deck = new Deck();
    var link = new CompanionLink35(deck.Port, 3, null!, order, null!);
    link.Publish("hello", "{}");
    const string Fast = @"boost {""name"":""speed"",""on"":true}", Slow = @"boost {""name"":""speed"",""on"":false}";
    string Line(string command, int v = 3) => $$"""{"c":"{{command.Split(' ', 2)[0]}}","v":{{v}},"id":7,"args":{{command.Split(' ', 2)[1]}}}""";
    string Next(int ms = 1500)
    {
        for (var until = Environment.TickCount64 + ms; Environment.TickCount64 < until; Thread.Sleep(10)) if (link.NextCommand() is { } c) return c;
        return "none";
    }

    Until(() => deck.Has("hello"), "commands: connected");
    deck.Say(Line(Fast));
    Until(() => deck.Has("beat"), "commands: a link that takes none goes on as before");
    Same("none", Next(200), "commands: not asked for, not heard");
    deck.HangUp();
    Until(() => deck.Connections == 2 && link.Connected, "commands: a new connection");

    link.AllowCommands(Fast, Slow); // also when the link is up already
    Thread.Sleep(2200);
    foreach (var junk in new[] { "", "{", "null", "\0\u00ff", Line(Fast, 2), Line(@"boost {""name"":""gil"",""on"":true}"), Line(@"hide {""name"":""speed"",""on"":true}"), Line(Fast) + "x", new string('y', 200_000) }) deck.Say(junk);
    deck.Say(args[1][..20], end: "");
    Thread.Sleep(100);
    deck.Say(args[1][20..], end: "\r\n");
    deck.Say(Line(Slow));
    Same($"{Fast}|{Slow}|none", $"{Next()}|{Next()}|{Next(200)}", "commands: the page kit's own line in two pieces, then another, in order, and no junk");

    for (var i = 0; i < 50; i++) deck.Say(Line(Fast));
    Thread.Sleep(300);
    var held = 0;
    while (link.NextCommand() != null) held++;
    Same(16, held, "commands: a flood is cut short");

    deck.Say(Line(Fast));
    Thread.Sleep(300);
    var before = deck.Connections;
    deck.HangUp();
    Until(() => deck.Connections > before && link.Connected, "commands: connects again");
    Same("none", Next(200), "commands: nothing is left over from the old link");
    Thread.Sleep(2200);
    deck.Say(Line(Slow));
    Same(Slow, Next(), "commands: heard on the new link");
    link.Close();
    Same(null, link.NextCommand(), "commands: nothing after closing");
    Console.WriteLine("ok commands");
}

// The page says what to hide. Only for a mod that asked for it.
{
    var deck = new Deck();
    var link = new CompanionLink(deck.Port, 3, order);
    link.Publish("hello", new { });
    string Now() => string.Join(" ", link.Hidden);
    void Hide(params string[] parts) => deck.Say("{\"c\":\"hide\",\"v\":3,\"id\":12,\"args\":{\"parts\":[" + string.Join(",", parts.Select(p => $"\"{p}\"")) + "]}}");

    Until(() => deck.Has("hello"), "hide: connected");
    Hide("health");
    Until(() => deck.Has("beat"), "hide: a link that takes no commands goes on as before");
    Same("", Now(), "hide: not asked for, not heard");
    deck.HangUp();
    Until(() => deck.Connections == 2 && link.Connected, "hide: a new connection");

    link.AllowHiding("health", "geo", "map"); // also when the link is up already
    Same("", Now(), "hide: nothing before the page speaks");
    Hide("geo", "health", "geo");
    Until(() => Now() == "health geo", "hide: two parts, in the mod's own order");
    var same = link.Hidden;

    // None of these is a choice, so the last one stands.
    foreach (var junk in new[]
    {
        "", "hello", "{", "[]", "null", new string('[', 900), "\0\u00ff", @"{""c"":""hide""}", @"{""c"":""hide"",""v"":3,""id"":1,""args"":[]}",
        @"{""c"":""hide"",""v"":3,""id"":1,""args"":{""parts"":""map""}}", @"{""c"":""hide"",""v"":3,""id"":1,""args"":{""parts"":[7,null]}}",
        @"{""c"":""hide"",""v"":2,""id"":1,""args"":{""parts"":[""map""]}}", @"{""c"":""show"",""v"":3,""id"":1,""args"":{""parts"":[""map""]}}",
        @"{""c"":""hide"",""v"":99999999999,""id"":1,""args"":{""parts"":[""map""]}}",
    }) deck.Say(junk);
    Hide("map", new string('x', 1000)); // too long
    deck.Say(new string('y', 200_000)); // far too long, and what follows still counts
    Hide("geo", "health");
    Thread.Sleep(300);
    Same(true, ReferenceEquals(same, link.Hidden), "hide: junk changes nothing, and neither does the same choice again");
    Hide("map", "save.exe", "Geo", "geo health", "");
    Until(() => Now() == "map", "hide: only words it knows");
    Hide();
    Until(() => Now() == "", "hide: show everything");
    deck.Say(args[0][..20], end: "");
    Thread.Sleep(100);
    deck.Say(args[0][20..], end: "\r\n");
    Until(() => Now() == "health geo", "hide: the page kit's own line, in two pieces");

    // The link drops: everything back at once, and the next connection starts with nothing hidden.
    var before = deck.Connections;
    deck.HangUp();
    Until(() => Now() == "", "hide: shown again when the link drops", 1500);
    Until(() => deck.Connections > before && link.Connected, "hide: connects again");
    Same("", Now(), "hide: a new link has no choice yet");
    Hide("geo");
    Until(() => Now() == "geo", "hide: heard on the new link");
    before = deck.Connections;
    deck.End();
    Until(() => Now() == "", "hide: shown again when DroidDeck closes in order", 1500);
    Until(() => deck.Connections > before && link.Connected, "hide: and again");

    // Silence. The page repeats itself, so a choice that is repeated stays.
    Same(15000, link.ForgetMs, "hide: 15 seconds");
    link.ForgetMs = 1000;
    for (var i = 0; i < 6; i++)
    {
        Hide("geo");
        Thread.Sleep(300);
        Same("geo", Now(), "hide: repeated, so it stays");
    }
    Until(() => Now() == "", "hide: forgotten after silence", 1500);
    Same(true, link.Connected, "hide: forgotten while the link is up");
    Hide("health");
    Until(() => Now() == "health", "hide: heard again after silence");
    link.Close();
    Same("", Now(), "hide: nothing after closing");
    Console.WriteLine("ok hide");
}

var json = new JsonText().Open().Add("a", "x\"\n").Add("n", 3).Add("b", true).Add("l", new[] { "1", "2" }).Open("o").Add("c", -1).Close().Close().ToString();
Same("""{"a":"x\"\u000a","n":3,"b":true,"l":["1","2"],"o":{"c":-1}}""", json, "JsonText");

var log = new List<string>();
var part = new Part("bag", log.Add);
void Fail() => part.Run(() => throw new Exception("outside", new MissingFieldException("Item.pick")));
Same("waiting", part.State, "a new part");
Fail(); Fail(); part.Run(() => { }); Fail(); Fail();
Same("ok", part.State, "two failures in a row");
Fail();
Same("off", part.State, "three failures in a row");
Same("bag is off: MissingFieldException: Item.pick", log[^1], "the reason");
part.Run(() => throw new Exception("must not run"));
Same(5, log.Count, "an off part does nothing");
var other = new Part("map", log.Add);
Same("off", Part.Both(part, other), "both, one off");
other.Off("no map");
Same("map is off: no map", log[^1], "turned off");
var runs = 0;
var own = new Part("own", () => runs++, log.Add);
own.Run();
Same("ok 1", $"{own.State} {runs}", "work of its own");
Part? quits = null;
quits = new Part("quits", () => { runs++; quits!.Off("no use"); }, log.Add);
quits.Run();
quits.Run();
Same("off 2 quits is off: no use", $"{quits.State} {runs} {log[^1]}", "turned off by its own work");
Console.WriteLine("ok Part");

var file = Path.GetTempFileName();
new ModLog(file).Line("old");
var modLog = new ModLog(file, maxLines: 2);
for (var i = 1; i <= 3; i++) modLog.Line($"line {i}");
new ModLog(file, fresh: false).Line("more");
Same("line 1,line 2,more", string.Join(",", File.ReadAllLines(file).Select(l => l[20..])), "ModLog");
new ModLog("/no/such/folder/log").Line("does not throw");
File.Delete(file);
Console.WriteLine("ok ModLog");

/// <summary>The stand-in for DroidDeck.</summary>
sealed class Deck
{
    readonly TcpListener listener = new(IPAddress.Loopback, 0);
    readonly List<string> lines = [];
    TcpClient? client;
    public bool Refuse;
    public volatile int Connections;
    public int Port => ((IPEndPoint)listener.LocalEndpoint).Port;

    public Deck()
    {
        listener.Start();
        new Thread(() =>
        {
            while (true)
            {
                var next = listener.AcceptTcpClient();
                Connections++;
                if (Refuse) { next.Client.LingerState = new(true, 0); next.Close(); continue; }
                client = next;
                new Thread(() => Read(next)) { IsBackground = true }.Start();
            }
        }) { IsBackground = true }.Start();
    }
    void Read(TcpClient from)
    {
        try
        {
            using var reader = new StreamReader(from.GetStream());
            while (reader.ReadLine() is { } line) lock (lines) lines.Add(line);
        }
        catch (IOException) { }
        catch (ObjectDisposedException) { }
    }
    public void Say(string text, string end = "\n") => client!.Client.Send(System.Text.Encoding.UTF8.GetBytes(text + end));
    public void End() => client!.Close();
    public void HangUp() { client!.Client.LingerState = new(true, 0); client.Close(); }
    public List<string> Lines() { lock (lines) return [.. lines]; }
    IEnumerable<string> Of(string topic) => Lines().Where(l => l.StartsWith($"{{\"t\":\"{topic}\""));
    public bool Has(string topic) => Of(topic).Any();
    public int Count(string topic) => Of(topic).Count();
    public string Newest(string topic) => Of(topic).LastOrDefault() ?? "";
}
