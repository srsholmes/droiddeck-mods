// check <the game's Managed folder> <game/DroidDeckCompanion> [file for the recorded lines]
// 1. Both DLLs against the game's own libraries. 2. Both DLLs inside a small fake game, over a real socket.
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text.Json;
using Assets.Sources.Scripts.UI.Common;
using Memoria;
using Memoria.Data;
using Memoria.Database;
using Memoria.Prime;
using UnityEngine;

var (managed, package) = (args[0], Path.GetFullPath(args[1]));
int failures = 0;
void Expect(bool ok, string what)
{
    Console.WriteLine((ok ? "ok   " : "FAIL ") + what);
    if (!ok) failures++;
}

const string LoaderPath = "StreamingAssets/Scripts/Memoria.Scripts.DroidDeckCompanion.dll", RealPath = "companion/Companion.dll";
var open = new Dictionary<string, Library?>();
Library? Open(string name) => open.TryGetValue(name, out var l) ? l : open[name] = File.Exists($"{managed}/{name}.dll") ? new Library($"{managed}/{name}.dll") : null;

if (Directory.Exists(managed))
{
    using Library loader = new($"{package}/{LoaderPath}"), real = new($"{package}/{RealPath}");
    Expect(loader.References.Select(r => r.Name).SequenceEqual(["mscorlib"]), "the loader references mscorlib alone");
    Expect(loader.M.GetString(loader.M.GetAssemblyDefinition().Name) + ".dll" == Path.GetFileName(LoaderPath), "the loader's inner name is its file name, as Memoria assumes");
    foreach (var (name, dll) in new[] { ("loader", loader), ("companion", real) })
    {
        Expect(dll.Runtime == Open("mscorlib")!.Runtime, $"{name}: runtime {dll.Runtime}, same as the game");
        Expect(dll.References.All(r => Open(r.Name)?.Version == r.Version), $"{name}: references {string.Join(", ", dll.References.Select(r => r.Name + " " + r.Version))}");
        var missing = dll.Unresolved(Open).Distinct().ToList();
        Expect(missing.Count == 0, $"{name}: every outside class and member exists in the game {string.Join("; ", missing)}");
    }
    var game = Open("Assembly-CSharp")!;
    var names = Assembly.LoadFrom($"{package}/{RealPath}").GetType("FF9Companion.Names")!.GetFields(BindingFlags.Static | BindingFlags.Public).SelectMany(f => (string[])f.GetValue(null)!).Distinct().ToList();
    var bad = names.Where(n => n.Split('|') is var p && game.Members(p[0], p[1]) is var (data, methods) && data == 0 && methods != 1).ToList();
    Expect(bad.Count == 0, $"{names.Count} members read by name exist once in the installed game {string.Join(", ", bad)}");
    Expect(Open("Memoria.Prime")!.Members("Memoria.Prime.GameLoopManager", "add_Update").Methods == 1, "Memoria's frame event exists");
}
else Console.WriteLine($"skip the game's own libraries: {managed} not found");

// A copy of the package, so the log and pictures of the test stay out of it.
var folder = Directory.CreateTempSubdirectory("ff9-check").FullName;
foreach (var file in Directory.GetFiles(package, "*", SearchOption.AllDirectories))
{
    var to = Path.Combine(folder, Path.GetRelativePath(package, file));
    Directory.CreateDirectory(Path.GetDirectoryName(to)!);
    File.Copy(file, to);
}
var filesBefore = Directory.GetFiles(folder, "*", SearchOption.AllDirectories).Order().ToList();
string Log() => File.ReadAllText($"{folder}/companion/companion.log");

FakeGame.Fill();
Environment.SetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN", "secret");
var listener = new TcpListener(IPAddress.Loopback, 27462);
listener.Start();

// What Memoria's ScriptsLoader does with a mod's DLL.
foreach (var type in Assembly.LoadFile($"{folder}/{LoaderPath}").GetTypes()) type.GetCustomAttributes(false);
Expect(GameLoopManager.Listeners == 1, "the attribute subscribed once");
GameLoopManager.Frame();
Expect(Log().Contains("2/4 companion loaded"), "the first frame loaded the companion");

var lines = new List<string>();
using (var client = Accept())
{
    var reader = new StreamReader(client.GetStream());
    Expect(reader.ReadLine() == "secret", "the token is the first line");
    Expect(Topic(reader.ReadLine()!) == "hello", "hello comes next");
    _ = Task.Run(() => { try { while (reader.ReadLine() is { } line) lock (lines) lines.Add(line); } catch (IOException) { } });
    Thread.Sleep(200);
    Run(10, 60);
    Application.loadedLevelName = "BattleMap";
    PersistentMode(2);
    Run(60, 64);
    Thread.Sleep(2500);
}
List<string> Got(string topic) { lock (lines) return lines.Where(l => Topic(l) == topic).ToList(); }
Expect(Got("beat").Count > 0, "a heartbeat fills the silence");
Expect(Got("party").Count == 1, "an unchanged party is sent once");
Expect(Got("party")[0].Contains("MasterThief \\\"quoted\\\"") && !Got("party")[0].Contains("FEED"), "names are escaped and free of text tags");
var fight = JsonDocument.Parse(Got("battle").Last()).RootElement;
Expect(fight.GetProperty("enemies")[0].GetProperty("steals").GetArrayLength() == 4, "all four steal slots are sent");
Expect(fight.GetProperty("party")[1].GetProperty("moves")[0].GetProperty("from").GetString() == "IceStaff", "an ability lent by gear names the gear");
Expect(Got("art").Last().Contains("\"done\":true") && new FileInfo($"{folder}/art/items.png").Length > 1000, "pictures were copied");
Expect(Directory.GetFiles(folder, "*", SearchOption.AllDirectories).Order().SequenceEqual(filesBefore), "no file was created next to the shipped ones");
if (args.Length > 2)
{
    File.WriteAllLines(args[2], lines.Where(l => Topic(l) != "beat"));
    File.Copy($"{folder}/art/items.png", args[2] + ".png", true);
}

using (var client = Accept())
{
    var reader = new StreamReader(client.GetStream());
    var replay = Enumerable.Range(0, 6).Select(_ => reader.ReadLine()!).ToList();
    Expect(replay[0] == "secret" && replay.Skip(1).Select(Topic).SequenceEqual(["hello", "status", "art", "party", "battle"]), "a new connection gets everything again, in order");
    Thread.Sleep(200);
    FakeGame.Fighter!.Broken = true;
    Run(64, 70);
    Expect(GameLoopManager.Listeners == 1 && Log().Contains("battle error 3 of 3") && !Log().Contains("battle error 4"), "a broken topic stops alone after three errors");
    typeof(PersistenSingleton<FF9StateSystem>).GetField("instance", BindingFlags.NonPublic | BindingFlags.Static)!.SetValue(null, new FF9StateSystem());
    FF9StateSystem.Common.FF9 = null!;
    Memoria.Assets.Localization.CurrentSymbol = null!;
    Run(70, 75);
    Expect(GameLoopManager.Listeners == 1, "a game without state does not throw into Memoria's frame");
    GameLoopManager.End();
}

// A handler that fails every time has to leave by itself. The loader's delegate is swapped for one that throws.
var loaderType = AppDomain.CurrentDomain.GetAssemblies().First(a => a.GetName().Name == "Memoria.Scripts.DroidDeckCompanion").GetType("DroidDeckCompanion.Loader")!;
var realField = loaderType.GetField("real", BindingFlags.NonPublic | BindingFlags.Static)!;
realField.SetValue(null, Delegate.CreateDelegate(realField.FieldType, typeof(FakeGame).GetMethod(nameof(FakeGame.Throw))!));
for (int i = 0; i < 5; i++) GameLoopManager.Frame();
Expect(GameLoopManager.Listeners == 0, "after three errors in a row the loader unsubscribes, and nothing escaped");

Console.WriteLine(failures == 0 ? "all good" : $"{failures} failed\n{Log()}");
return failures == 0 ? 0 : 1;

TcpClient Accept()
{
    var task = listener.AcceptTcpClientAsync();
    if (!task.Wait(8000)) throw new TimeoutException("the companion did not connect\n" + Log());
    return task.Result;
}
void Run(float from, float to)
{
    for (float t = from; t < to; t += 0.25f) { Time.realtimeSinceStartup = t; GameLoopManager.Frame(); Thread.Sleep(5); }
    Thread.Sleep(100);
}
void PersistentMode(byte mode) => FakeGame.System.mode = mode;
string Topic(string line) => JsonDocument.Parse(line).RootElement.GetProperty("t").GetString()!;

static class FakeGame
{
    public static readonly FF9StateSystem System = new();
    public static BattleUnit? Fighter;
    public static void Throw() => throw new InvalidOperationException("thrown on purpose");

    public static void Fill()
    {
        PersistenSingleton<FF9StateSystem>.Set(System);
        PersistenSingleton<UIManager>.Set(new UIManager());
        System.mode = 1;
        Application.loadedLevelName = "FieldMap";

        var items = ff9item._FF9Item_Data;
        items[RegularItem.Dagger] = new() { ability = [192 + 24], equip = 1 << 11, type = ItemType.Weapon, shape = 1, price = 320 };
        items[RegularItem.IceStaff] = new() { ability = [29], equip = 1 << 10, type = ItemType.Weapon, shape = 10, color = 5, price = 980 };
        items[RegularItem.LeatherHat] = new() { ability = [25], equip = 1 << 10, type = ItemType.Helmet, shape = 14, color = 9, price = 150 };
        items[RegularItem.Potion] = new() { ability = [], type = ItemType.Item | ItemType.Usable, shape = 22, color = 8, price = 50 };
        FF9.ff9abil._FF9Abil_PaData[CharacterPresetId.Zidane] = [new() { Id = 192 + 24, Ap = 40 }];
        FF9.ff9abil._FF9Abil_PaData[CharacterPresetId.Vivi] = [new() { Id = 25, Ap = 25 }, new() { Id = 29, Ap = 30 }];
        FF9.ff9abil.actions[25] = new() { MP = 6, Ref = { Power = 14, Elements = 1 } };
        FF9.ff9abil.actions[29] = new() { MP = 6, Ref = { Power = 14, Elements = 2 } };
        CharacterCommands.CommandSets[CharacterPresetId.Zidane] = new() { Regular = [BattleCommandId.Attack, BattleCommandId.Steal] };
        CharacterCommands.CommandSets[CharacterPresetId.Vivi] = new() { Regular = [BattleCommandId.Attack] };

        PLAYER zidane = new() { Name = "Zidane", level = 12, ap = { [192 + 24] = 10 }, saExtended = { SupportAbility.Bandit } };
        zidane.equip[0] = RegularItem.Dagger;
        PLAYER vivi = new() { Name = "Vivi", Index = CharacterId.Vivi, PresetId = CharacterPresetId.Vivi, info = { serial_no = CharacterSerialNumber.C }, level = 11 };
        vivi.equip[0] = RegularItem.IceStaff;
        var state = FF9StateSystem.Common.FF9;
        state.party.member[0] = zidane;
        state.party.member[2] = vivi;
        state.item.Add(new() { id = RegularItem.LeatherHat, count = 1 });
        state.item.Add(new() { id = RegularItem.Potion, count = 9 });

        var battle = FF9StateSystem.Battle.FF9Battle;
        battle.btl_phase = 4;
        battle.btl_scene.nameIdentifier = "BSC_TEST";
        battle.btl_scene.Info.Runaway = true;
        Fighter = new() { player = zidane, Id = 1, Name = "Zidane", Level = 12 };
        battle.units =
        [
            Fighter, new() { player = vivi, Id = 2, Name = "Vivi", Level = 11 },
            new() { Id = 16, Name = "Fang", Level = 5, WeakElement = EffectElement.Cold, ResistStatus = BattleStatus.Stop,
                Enemy = new() { StealableItems = [RegularItem.Potion, RegularItem.LeatherHat, RegularItem.NoItem, RegularItem.NoItem], StealableItemRates = [256, 64, 16, 1] } },
        ];

        UIAtlas Atlas(params string[] names)
        {
            UIAtlas atlas = new() { texture = new Texture { width = 256, height = 256, Data = new Color32[256 * 256] } };
            for (int y = 0; y < 256; y++) for (int x = 0; x < 256; x++) atlas.texture.Data[(255 - y) * 256 + x] = new Color32 { r = (byte)(x * 4), g = (byte)(y * 4), b = 80, a = 255 };
            for (int i = 0; i < names.Length; i++) atlas.sprites[names[i]] = new() { name = names[i], x = i % 8 * 32, y = i / 8 * 32, width = 24, height = 30 };
            return atlas;
        }
        FF9UIDataTool.GrayAtlas = Atlas("dialog_bg", "dialog_frame_timer", "dialog_frame_info");
        FF9UIDataTool.BlueAtlas = Atlas("dialog_bg");
        FF9UIDataTool.IconAtlas = Atlas("cursor_hand_choice", "icon_world_map", "icon_equip_1", "ap_bar_complete_star", "item01_00", "item10_05", "item14_09", "item22_08");
        FF9UIDataTool.FaceAtlas = Atlas("face00", "face01", "face02");
        FF9UIDataTool.QuadMistImageAtlas = Atlas("something_else");
        FF9UIDataTool.QuadMistCardAtlas = Atlas("card_00", "card_01");
        Resources.Known["EmbeddedAsset/UI/Sprites/title_image_00"] = new() { texture = new Texture2D(40, 30, TextureFormat.ARGB32, false) { Data = new Color32[1200] }, textureRect = new Rect(0, 0, 40, 30) };
    }
}
