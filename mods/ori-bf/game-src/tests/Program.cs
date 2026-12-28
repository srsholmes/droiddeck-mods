// dotnet run -- [the game's oriDE_Data folder, to try the picture copier on the real files too] [a folder to put those pictures in]
// It writes what the plugin sent to fixtures/game-side.jsonl, where `companion check` holds it against src/protocol.ts.
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using CompanionKit;
using Game;
using OriCompanion;
using UnityEngine;

var failed = 0;
void Check(string what, bool ok) { if (!ok) { failed++; Console.WriteLine("FAILED: " + what); } }
void Same<T>(string what, T got, T want) => Check($"{what}: got {got}, want {want}", EqualityComparer<T>.Default.Equals(got, want));
static MessageProvider Says(string text) => new() { Says = text };

// ---- the reader against a made-up game, over a real socket
var listener = new TcpListener(IPAddress.Loopback, 0);
listener.Start();
var logged = new List<string>();
var link = new CompanionLink35(((IPEndPoint)listener.LocalEndpoint).Port, 1, "secret", ["place", "world", "tree", "seen", "icons", "goal", "ori", "have"], logged.Add);
using var client = listener.AcceptTcpClient();
client.ReceiveTimeout = 5000; // a message that never comes fails, instead of waiting for ever
var lines = new StreamReader(client.GetStream());
Same("token first", lines.ReadLine(), "secret");
// The order of topics is up to the link, so read until it has nothing more to say and keep the last of each.
var latest = new Dictionary<string, JsonElement>();
var sent = new Dictionary<string, JsonElement>();
void Settle()
{
    latest.Clear();
    for (; ; )
    {
        var line = JsonDocument.Parse(lines.ReadLine()!).RootElement;
        if (line.GetProperty("t").GetString() == "beat") return;
        latest[line.GetProperty("t").GetString()!] = sent[line.GetProperty("t").GetString()!] = line;
    }
}
JsonElement Next(string topic) => latest.TryGetValue(topic, out var line) ? line : throw new Exception($"no {topic}; log: {string.Join("; ", logged)}");

var reader = new GameReader(link, logged.Add);
Same("no game yet", GameReader.Doing(), "title");
GameController.Instance = new() { IsLoadingGame = true };
GameStateMachine.Instance = new() { CurrentState = GameStateMachine.State.TitleScreen };
Same("title", GameReader.Doing(), "title");
GameStateMachine.Instance.CurrentState = GameStateMachine.State.Game;
Same("loading", GameReader.Doing(), "loading");
GameController.Instance.IsLoadingGame = false;
Same("no Ori yet", GameReader.Doing(), "scene");

var cave = new GameWorldArea { AreaIdentifier = "cave", AreaName = Says("CAVE"), BoundingRect = new() { xMin = -10, yMin = -5, xMax = 10, yMax = 5 } };
cave.CageStructureTool.transform.localToWorldMatrix = new() { dx = 100 };
cave.CageStructureTool.Vertices.AddRange(new[] { (0f, 0f), (1f, 0f), (1f, 2.04f), (5f, 5f) }.Select(p => new CageStructureTool.Vertex { Position = new(p.Item1, p.Item2) }));
cave.CageStructureTool.Faces.Add(new() { ID = 7, Vertices = [0, 1, 2] });
cave.CageStructureTool.Faces.Add(new() { ID = 9, Vertices = [1, 3, 99] });
void Icon(WorldMapIconType kind, float x, int guid) => cave.Icons.Add(new() { Icon = kind, Position = new(x, 0), Guid = new(guid) });
Icon(WorldMapIconType.Keystone, 0, 1);
Icon(WorldMapIconType.Experience, 10, 2);
Icon(WorldMapIconType.Experience, 10.4f, 3); // the same orb again under another name
Icon(WorldMapIconType.KeystoneDoorFour, 20, 4);
Icon(WorldMapIconType.Invisible, 30, 5);
var live = new RuntimeGameWorldArea { Area = cave, CompletionPercentage = 42, States = { [7] = WorldMapAreaState.Visited } };
live.Icons.AddRange(cave.Icons.Select(i => new RuntimeWorldMapIcon { Icon = i.Icon }));
var woods = new RuntimeGameWorldArea { Area = new() { AreaIdentifier = "woods", VisitableCondition = new() } };
GameWorld.Instance = new() { RuntimeAreas = { live, woods }, CompletionPercentage = 21 };
Characters.Sein = new() { Position = new(101.26f, -3) };
Same("playing", GameReader.Doing(), "play");

reader.Place("play");
Settle();
var place = Next("place");
Check("outside every area nothing is said about where", !place.TryGetProperty("area", out _) && !place.TryGetProperty("x", out _));
GameWorld.Instance.CurrentArea = live;
Check("no soul link: left out", !place.TryGetProperty("soulX", out _));
Characters.Sein.SoulFlame = new() { SoulFlameExists = true, SoulFlamePosition = new(7, 8) };
reader.Place("play");
Settle();
place = Next("place");
Same("place", $"{place.GetProperty("area")} {place.GetProperty("x")} {place.GetProperty("y")}", "cave 1013 -30");
Same("soul link", $"{place.GetProperty("soulX")} {place.GetProperty("soulY")}", "70 80");

Part Make(string name, Action work) => new(name, work, logged.Add);
var parts = new[] { Make("map", reader.World), Make("rooms", reader.Rooms), Make("icons", reader.Icons), Make("numbers", reader.Numbers), Make("abilities", reader.Have), Make("goal", reader.Goal), Make("skill tree", reader.Tree) };
void Round() { foreach (var part in parts) part.Run(); }
for (var i = 0; i < 6; i++) Round();
Check("not complete while the game still makes its menus", !reader.Complete(parts));
Same("what is missing", reader.Missing(parts), "icons, abilities, skill tree");
Check("nothing failed: " + string.Join("; ", logged), parts.All(p => p.State == "ok"));

Settle();
var world = Next("world").GetProperty("areas");
Same("outline", world[0].GetRawText(), """{"id":"cave","name":"CAVE","box":[-100,-50,100,50],"rooms":[[1000,0,1010,0,1010,20],[1010,0,1050,50]]}""");
Same("seen", Next("seen").GetProperty("areas").GetRawText(), """[{"id":"cave","rooms":"20","done":42},{"id":"woods","rooms":"","done":0,"shut":true}]""");

AreaMapUI.Instance = new();
InventoryManager.Instance = new() { Inside = { new InventoryAbilityItem { Ability = AbilityType.Bash, AbilityName = Says("Bash"), AbilityDescription = Says("Hold \"[Bash]\"") }, new InventoryAbilityItem { Ability = AbilityType.WallJump, AbilityName = Says("Secret") } } };
TeleporterController.Instance = new() { Teleporters = { new() { Identifier = "a", Name = Says("Well A"), Activated = true, WorldPosition = new(1, 2) }, new() { Identifier = "b", Name = Says("Secret") } } };
SkillTreeManager.Instance = new();
var magnet = new SkillItem { Ability = AbilityType.Magnet, NameMessageProvider = Says("Magnet"), DescriptionMessageProvider = Says("_Empty_") };
SkillTreeManager.Instance.UtilityLane.Skills.AddRange([magnet, new() { Ability = AbilityType.MapMarkers, NameMessageProvider = Says("Markers"), DescriptionMessageProvider = Says("Shows things"), RequiredAbilities = { AbilityType.Bash }, RequiredItems = { magnet } }]);
Characters.Sein.PlayerAbilities.Got.UnionWith([AbilityType.Bash, AbilityType.Magnet]);
Characters.Sein.Mortality.Health = new() { Amount = 6.5f, MaxHealth = 12 };
Characters.Sein.Energy = new() { Current = 2.5f, Max = 3 };
live.Icons[0].Icon = WorldMapIconType.Invisible;
live.Icons[2].Shown = true;
live.Icons[3].Icon = WorldMapIconType.KeystoneDoorOpen;
Objectives.All.Add(new() { Position = new(5, 6) });
GameWorld.Instance.ObjectiveText = Says("Go on");
for (var i = 0; i < 6; i++) Round();
Settle();
Check("complete", reader.Complete(parts));
Same("icons: taken keeps its kind, twins are one, doors change", Next("icons").GetProperty("areas")[0].GetProperty("list").GetRawText(), "[[0,0,0,1],[17,100,0,2],[9,200,0,0]]");
Same("goal", Next("goal").GetProperty("text").GetString(), "Go on");
var ori = Next("ori");
Same("numbers", $"{ori.GetProperty("health")}/{ori.GetProperty("maxHealth")} {ori.GetProperty("energy")}/{ori.GetProperty("maxEnergy")} {ori.GetProperty("done")}", "7/12 25/30 21");
Check("no death counter: left out", !ori.TryGetProperty("deaths", out _));
link.Close();

// The messages again, in the order of topics, from a link of their own.
var second = new CompanionLink35(((IPEndPoint)listener.LocalEndpoint).Port, 1, "secret", ["world", "tree", "seen", "icons", "goal", "ori", "have"], null);
using var client2 = listener.AcceptTcpClient();
client2.ReceiveTimeout = 5000;
lines = new StreamReader(client2.GetStream());
Same("token first, again", lines.ReadLine(), "secret");
var again = new GameReader(second, logged.Add);
for (var i = 0; i < 3; i++) again.Tree();
again.Have();
Settle();
Same("tree", Next("tree").GetProperty("lanes").GetRawText(), """[{"kind":"energy","skills":[]},{"kind":"utility","skills":[{"id":10,"name":"Magnet","cost":1,"hard":2,"needs":[]},{"id":38,"name":"Markers","text":"Shows things","cost":1,"hard":2,"needs":[0,10]}]},{"kind":"combat","skills":[]}]""");
var have = Next("have").GetRawText();
Check("only what Ori has: " + have, have.Contains("\"abilities\":[0,10]") && have.Contains("Well A") && !have.Contains("Secret"));

// The save is changed: old numbers must not count as read.
again.StartOver();
Check("start over", !again.Complete(parts));

var seq = 0;
var fixture = sent.OrderBy(s => s.Key, StringComparer.Ordinal).Select(s => s.Value).Select(line =>
{
    var message = System.Text.Json.Nodes.JsonNode.Parse(line.GetRawText())!;
    (message["session"], message["seq"]) = ("game-side", ++seq);
    return message.ToJsonString(new() { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping });
});
File.WriteAllLines(Path.Combine(Path.GetDirectoryName(SourceOf())!, "../../fixtures/game-side.jsonl"), fixture);
static string SourceOf([System.Runtime.CompilerServices.CallerFilePath] string path = "") => path;

// Something that keeps failing turns off alone and does not hold up the rest.
Characters.Sein.Mortality = null!;
for (var i = 0; i < 4; i++) parts[3].Run();
Same("three failures", parts[3].State, "off");
second.Close();

// ---- the picture copier against made-up files
var folder = Directory.CreateTempSubdirectory("ori-bf-test").FullName;
try
{
    var assets = Path.Combine(folder, "x.assets");
    var data = Enumerable.Range(0, 400).Select(i => (byte)i).ToArray();
    File.WriteAllBytes(assets + ".resS", data);
    File.WriteAllBytes(assets, FakeAssets(("one", 16, 16, 12, 3, 8, 336), ("two", 8, 8, 10, 1, 350, 32)));
    var all = UnityFile.Find(assets, null, () => { });
    Same("found", string.Join(" ", all.Select(p => $"{p.Name}:{p.Width}x{p.Height}:{p.Format}:{p.At}+{p.Size}")), "one:16x16:12:8+336 two:8x8:10:350+32");
    Same("by name", UnityFile.Find(assets, ["two"], () => { }).Single().Name, "two");
    all[0].Shrink(8);
    Same("the smaller copy", $"{all[0].Width} {all[0].At} {all[0].Size}", "8 264 64");
    all[1].Shrink(8);
    var file = Path.Combine(folder, "out.bin");
    PictureFile.Write(file, folder, all, 5, () => { });
    Check("ready", PictureFile.Ready(file, 5) && !PictureFile.Ready(file, 6));
    var bytes = File.ReadAllBytes(file);
    Check("its bytes", bytes.Skip(24 + 2 * 64).Take(64).SequenceEqual(data.Skip(264).Take(64)) && bytes.Skip(24 + 2 * 64 + 64).SequenceEqual(data.Skip(350).Take(32)));
    all[1].At = 390;
    try { PictureFile.Write(file, folder, all, 5, () => { }); Check("a picture outside the file", false); } catch (InvalidDataException) { }
    Check("a file that was not finished is not ready", !PictureFile.Ready(file, 5));
    File.WriteAllBytes(file, []);
    Check("the empty file from the package is not ready", !PictureFile.Ready(file, 5));

    if (args.Length > 0)
    {
        var watch = System.Diagnostics.Stopwatch.StartNew();
        var wanted = PictureNames.Art.Concat(PictureNames.Maps.Select(m => m.Value)).ToHashSet();
        var real = UnityFile.Find(Path.Combine(args[0], PictureNames.Assets), wanted, () => { }).ToDictionary(p => p.Name);
        Check("the game has them all; missing: " + string.Join(" ", wanted.Except(real.Keys)), wanted.SetEquals(real.Keys));
        if (args.Length > 1) // write them, to look at the page with the real art
        {
            var stamp = 7u;
            var art = PictureNames.Art.Select(n => real[n]).ToList();
            art.ForEach(p => p.Shrink(PictureNames.LongestIcon));
            PictureFile.Write(Path.Combine(args[1], "art.bin"), args[0], art, stamp, () => { });
            foreach (var map in PictureNames.Maps)
            {
                real[map.Value].Shrink(PictureNames.LongestMap);
                PictureFile.Write(Path.Combine(args[1], $"map-{map.Key}.bin"), args[0], [real[map.Value]], stamp, () => { });
            }
        }
        Console.WriteLine($"the game's own files: {real.Count} pictures, {watch.ElapsedMilliseconds} ms");
    }
}
finally { Directory.Delete(folder, true); }

Console.WriteLine(failed == 0 ? "game side: all good" : failed + " failed");
return failed == 0 ? 0 : 1;

static byte[] FakeAssets(params (string name, int w, int h, int format, int mips, int at, int size)[] textures)
{
    byte[] Object((string name, int w, int h, int format, int mips, int at, int size) t)
    {
        var o = new BinaryWriter(new MemoryStream());
        void Text(string s) { o.Write(s.Length); o.Write(Encoding.ASCII.GetBytes(s)); while (o.BaseStream.Position % 4 != 0) o.Write((byte)0); }
        Text(t.name);
        foreach (var n in new[] { t.w, t.h, t.size, t.format, t.mips, 0, 1, 2, 1, 1, 0, 1, 0, 1, 0, t.at, t.size }) o.Write(n);
        Text("x.assets.resS");
        return ((MemoryStream)o.BaseStream).ToArray();
    }
    var objects = textures.Select(Object).ToList();
    var meta = new BinaryWriter(new MemoryStream());
    meta.Write(Encoding.ASCII.GetBytes("5.3.2f1\0"));
    meta.Write(5);
    meta.Write(false);
    meta.Write(2);
    meta.Write(28); meta.Write(new byte[16]);
    meta.Write(-1); meta.Write(new byte[32]);
    meta.Write(objects.Count);
    var from = 0;
    for (var i = 0; i < objects.Count; i++)
    {
        while ((meta.BaseStream.Position + 20) % 4 != 0) meta.Write((byte)0);
        meta.Write((long)i + 1); meta.Write(from); meta.Write(objects[i].Length); meta.Write(28); meta.Write((short)28); meta.Write((short)0); meta.Write((byte)0);
        from += objects[i].Length;
    }
    var head = ((MemoryStream)meta.BaseStream).ToArray();
    var file = new BinaryWriter(new MemoryStream());
    void Big(int n) => file.Write(IPAddress.HostToNetworkOrder(n));
    Big(head.Length); Big(20 + head.Length + from); Big(15); Big(20 + head.Length); file.Write(0);
    file.Write(head);
    objects.ForEach(file.Write);
    return ((MemoryStream)file.BaseStream).ToArray();
}
