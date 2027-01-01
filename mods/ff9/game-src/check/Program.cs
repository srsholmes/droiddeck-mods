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
void Expect(bool ok, string what, bool quiet = false)
{
    if (ok && quiet) return;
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
    Expect(new[] { "ShowWaringDialog", "ShowWarningDialog" }.Sum(n => game.Members("BoosterSlider", n).Methods) == 1, "the game's own question exists under one of its two names");
    foreach (var (type, value) in new[] { ("BattleAssistance", 0), ("HighSpeedMode", 1), ("Attack9999", 3), ("NoRandomEncounter", 4), ("MasterSkill", 7), ("LvMax", 8), ("GilMax", 9) })
        Expect(game.EnumValue("BoosterType", type) == value, $"BoosterType.{type} is {value}");
    Expect(Open("Memoria.Prime")!.Members("Memoria.Prime.GameLoopManager", "add_Update").Methods == 1, "Memoria's frame event exists");
}
else Console.WriteLine($"skip the game's own libraries: {managed} not found");

// A copy of the package, so the log and pictures of the test stay out of it.
var folder = Copy();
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
    UIManager screen = new() { State = UIManager.UIState.FieldHUD };
    PersistenSingleton<UIManager>.Set(screen);
    Run(10, 25);
    int walked = Texture2D.Reads;
    screen.State = UIManager.UIState.MainMenu;
    Run(25, 60);
    Expect(walked == 0 && Texture2D.Reads == 6, "pictures wait for a menu, then come one texture at a time");
    Application.loadedLevelName = "BattleMap";
    PersistentMode(2);
    Run(60, 64);
    Thread.Sleep(2500);
}
List<string> Got(string topic) { lock (lines) return lines.Where(l => Topic(l) == topic).ToList(); }

// DroidDeck is gone: the game must not be read for nobody. The link may need a moment to notice.
listener.Stop();
Thread.Sleep(5000);
FF9TextTool.Asked = 0;
Run(66, 68);
Expect(FF9TextTool.Asked == 0, "nothing is read while DroidDeck is away");
listener.Start();
Expect(Got("beat").Count > 0, "a heartbeat fills the silence");
Expect(Got("party").Count == 1, "an unchanged party is sent once");
Expect(Got("party")[0].Contains("MasterThief \\\"quoted\\\"") && !Got("party")[0].Contains("FEED"), "names are escaped and free of text tags");
var fight = JsonDocument.Parse(Got("battle").Last()).RootElement;
Expect(fight.GetProperty("enemies")[0].GetProperty("steals").GetArrayLength() == 4, "all four steal slots are sent");
var moves = fight.GetProperty("party")[1].GetProperty("moves").EnumerateArray().ToList();
Expect(moves.Any(m => m.GetProperty("elements")[0].GetString() == "Fire"), "elements read as EffectElement (Memoria up to 2026-10-31)");
Expect(moves.Any(m => m.GetProperty("elements")[0].GetString() == "Ice" && m.GetProperty("from").GetString() == "IceStaff"), "elements read as ElementSet (Memoria v2026.11.09 and newer), and lent by gear");
Expect(fight.GetProperty("party").EnumerateArray().All(p => p.GetProperty("canAct").GetBoolean()), "healthy people can act");
Expect(moves[0].GetProperty("kind").GetString() == "spell" && !moves[1].TryGetProperty("kind", out _), "only a move with a known damage rule says which");
Expect(!fight.GetProperty("party")[0].GetProperty("ready").GetBoolean() && fight.GetProperty("party")[1].GetProperty("ready").GetBoolean(), "ready means a full gauge and no command given yet");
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
    var replay = Enumerable.Range(0, 8).Select(_ => reader.ReadLine()!).ToList();
    Expect(replay[0] == "secret" && replay.Skip(1).Select(Topic).SequenceEqual(["hello", "status", "art", "party", "battle", "turn", "boosters"]), "a new connection gets everything again, in order");
    Thread.Sleep(200);
    _ = Task.Run(() => { try { while (reader.ReadLine() is { } line) lock (lines) lines.Add(line); } catch (IOException) { } });
    FakeGame.Mage!.CurrentStatus = BattleStatus.Silence;
    FakeGame.Fighter!.CurrentStatus = BattleStatus.Stop;
    ItemAttack Weapon(int rule) => new() { Ref = { ScriptId = rule } };
    (FakeGame.Fighter.Data.weapon, FakeGame.Mage.Data.weapon) = (Weapon(3), Weapon(4));
    FakeGame.Mage.HasLongRangeWeapon = true;
    foreach (var foe in FakeGame.Foes) foe.Row = 2;
    Run(68, 69);
    var hurt = JsonDocument.Parse(Got("battle").Last()).RootElement.GetProperty("party");
    Expect(!hurt[0].GetProperty("canAct").GetBoolean() && hurt[0].GetProperty("up").GetBoolean(), "someone stopped cannot act, but is not knocked out");
    Expect(hurt[1].GetProperty("canAct").GetBoolean() && hurt[1].GetProperty("moves").GetArrayLength() == 0, "a silenced mage has no spells to suggest");

    string Turn() => JsonDocument.Parse(Got("turn").Last()).RootElement.TryGetProperty("who", out var who) ? who.ToString() : "nobody";
    Expect(Turn() == "nobody", "no command menu open: nobody's turn");
    UIManager.Battle.CurrentPlayerIndex = 1;
    Run(69, 69.3f);
    Expect(Turn() == "1", "an open command menu is Vivi's turn, known within a third of a second");
    UIManager.Battle.CurrentPlayerIndex = 0;
    Run(69.3f, 69.6f);
    Expect(Turn() == "0", "the turn moves on with the menu");
    UIManager.Battle.CurrentPlayerIndex = -1;
    Run(69.6f, 70);
    Expect(Turn() == "nobody", "and ends when the menu closes");
    UIManager.Battle.CurrentPlayerIndex = 0;

    string Blow(JsonElement who) => $"{(who.TryGetProperty("blow", out var blow) ? blow : "none")} x {who.GetProperty("weaponPower")}{(who.GetProperty("far").GetBoolean() ? " far" : "")}";
    Expect(Blow(fight.GetProperty("party")[0]) == "none x 12", "no blow without a weapon rule");
    Expect(Blow(hurt[0]) == "25 x 12 far", $"a knife: strength with speed, and short from the back row ({Blow(hurt[0])})");
    Expect(Blow(hurt[1]) == "22 x 12", $"a rod: strength with magic, and long enough ({Blow(hurt[1])})");

    // A summon hides the enemies, one of them first; then the fight loses one for good.
    JsonElement[] Foes() => JsonDocument.Parse(Got("battle").Last()).RootElement.GetProperty("enemies").EnumerateArray().ToArray();
    var game = FF9StateSystem.Battle.FF9Battle;
    FakeGame.Mage!.CurrentStatus = 0;
    game.btl_scene.Info.NoMagical = true;
    game.cur_cmd = new();
    FakeGame.Foes[0].IsDisappear = true;
    Run(70, 71);
    Expect(Foes().Length == 2, "an enemy hidden by a move stays on the page");
    FakeGame.Foes[1].IsTargetable = false;
    Run(71, 72);
    Expect(Foes().Length == 2, "also when all of them are hidden");
    game.cur_cmd = null;
    Run(72, 73);
    Expect(Foes().Length == 2, "and until one can be seen again");
    FakeGame.Foes[1].IsTargetable = true;
    Run(73, 74);
    Expect(Foes().Length == 1 && Foes()[0].GetProperty("name").GetString() == "Mu", "one that stays away after the move is gone");
    Expect(JsonDocument.Parse(Got("battle").Last()).RootElement.GetProperty("party")[1].GetProperty("moves").GetArrayLength() == 0, "no spells where the fight forbids magic");
    FakeGame.Foes[1].CurrentHp = 0;
    Run(74, 75);
    Expect(Foes().Length == 0, "a beaten enemy is gone");

    // The next fight: same numbers, other enemies. One that was never in sight is not given away.
    PersistentMode(1);
    Application.loadedLevelName = "FieldMap";
    Run(75, 76);
    Expect(Got("battle").Last().Contains("\"active\":false"), "leaving the fight clears it");
    Expect(Turn() == "nobody", "and the turn with it");
    FakeGame.Foes[1].CurrentHp = 100;
    game.cur_cmd = new();
    PersistentMode(2);
    Application.loadedLevelName = "BattleMap";
    Run(76, 77);
    Expect(Foes().Length == 1, "an enemy hidden since the start is not shown");
    FakeGame.Foes[0].IsDisappear = false;
    game.cur_cmd = null;

    // What a move costs: half with the right gear, four times while Dagger cannot concentrate.
    game.btl_scene.Info.NoMagical = false;
    FF9StateSystem.Common.FF9.party.member[2].mpCostFactor = 50;
    FF9.ff9abil.actions[25].Type = 4;
    battle.GARNET_SUMMON_FLAG = 1;
    (FakeGame.Fighter.Data.weapon, FakeGame.Mage.Data.weapon) = (Weapon(5), Weapon(7));
    FakeGame.Fighter.Row = 1;
    Run(77, 78);
    var armed = JsonDocument.Parse(Got("battle").Last()).RootElement.GetProperty("party");
    Expect(Blow(armed[0]) == "10 x 12", $"a fork: half their strength, from the front row ({Blow(armed[0])})");
    Expect(Blow(armed[1]) == "21 x 23", $"a level weapon adds the level ({Blow(armed[1])})");
    int[] costs = JsonDocument.Parse(Got("battle").Last()).RootElement.GetProperty("party")[1].GetProperty("moves").EnumerateArray().Select(m => m.GetProperty("mp").GetInt32()).ToArray();
    Expect(costs.SequenceEqual([12, 3]), $"MP as the game's menu charges it ({string.Join(", ", costs)})");

    // What the advice needs to know about both sides, and about the place.
    float clock = 78;
    JsonElement Now() { Run(clock += 1, clock + 0.9f); return JsonDocument.Parse(Got("battle").Last()).RootElement; }
    string Names(JsonElement b, int who) => string.Join(", ", b.GetProperty("party")[who].GetProperty("moves").EnumerateArray().Select(m => m.GetProperty("name").GetString()));
    bool Is(JsonElement on, string name) => on.GetProperty(name).GetBoolean();
    var plain = Now();
    Expect(!Is(plain, "friendly") && !Is(plain.GetProperty("enemies")[0], "flies") && !Is(plain.GetProperty("enemies")[0], "undead") && !Is(plain.GetProperty("party")[1], "healing"), "nothing special in an ordinary fight");
    Expect(!plain.GetProperty("party")[0].TryGetProperty("reversedPower", out _), "weapons count as they are");
    Expect(Names(plain, 1) == "Fire, Blizzard", $"no Bio before it is learned, no Comet, which has a rule of its own, and no Doomsday, which hits the party too ({Names(plain, 1)})");
    Expect(Names(plain, 2) == "ThunderSlash, FireSword, BlizzardSword", $"Steiner has the magic swords of the spells Vivi knows or wears ({Names(plain, 2)})");
    // Moves with a condition: what Darkside takes from its user, and the level LV4 Holy needs.
    var (slash, knight) = (FF9.ff9abil.actions[149], FakeGame.Knight!);
    FF9.ff9abil.actions[149] = new() { Ref = { ScriptId = 32, Power = 14, Elements = EffectElement.Dark } };
    (knight.CurrentHp, knight.MaximumHp) = (399, 3189);
    var dark = Now().GetProperty("party")[2].GetProperty("moves")[0];
    Expect(dark.GetProperty("hp").GetInt32() == 398 && !dark.TryGetProperty("levels", out _), "Darkside costs an eighth of the full HP");
    knight.CurrentHp = 398;
    Expect(Names(Now(), 2) == "FireSword, BlizzardSword", "no Darkside for someone it would knock out");
    FF9.ff9abil.actions[149] = new() { Ref = { ScriptId = 23, Power = 34, Rate = 4, Elements = EffectElement.Holy } };
    var holy = Now().GetProperty("party")[2].GetProperty("moves")[0];
    Expect(holy.GetProperty("levels").GetInt32() == 4 && !holy.TryGetProperty("hp", out _), "LV4 Holy says which levels it hits");
    (FF9.ff9abil.actions[149], knight.CurrentHp, knight.MaximumHp) = (slash, 100, 200);
    FF9StateSystem.Common.FF9.party.member[2].ap[38] = 40;
    FakeGame.Foes[0].IsLevitate = FakeGame.Foes[0].IsZombie = true;
    FakeGame.Fighter.IsHealingRod = true;
    FF9StateSystem.Common.FF9.party.member[2].saExtended.Add(SupportAbility.Healer);
    game.btl_scene.Info.ReverseAttack = true;
    ff9.w_friendlyBattles.Add(192);
    FF9StateSystem.Battle.battleMapIndex = 192;
    var special = Now();
    Expect(Names(special, 1) == "Fire, Blizzard, Bio" && Names(special, 2).EndsWith("BioSword"), "a known attack without an element is sent, for both");
    Expect(special.GetProperty("party")[1].GetProperty("moves")[2].GetProperty("elements").GetArrayLength() == 0, "with an empty list of elements");
    Expect(Is(special.GetProperty("enemies")[0], "flies") && Is(special.GetProperty("enemies")[0], "undead"), "an enemy that flies, and is undead");
    Expect(Is(special.GetProperty("party")[0], "healing") && Is(special.GetProperty("party")[1], "healing") && !Is(special.GetProperty("party")[2], "healing"), "the Healing Rod and the Healer ability turn Attack into healing");
    Expect(special.GetProperty("party")[0].GetProperty("reversedPower").GetInt32() == 48 && special.GetProperty("party")[1].GetProperty("reversedPower").GetInt32() == 37, "Ipsen's Castle: 60 less the power, with the level where that counts");
    Expect(Is(special, "friendly"), "a friendly monster");
    FakeGame.Fighter.WeaponPower = 71;
    foreach (var bad in new[] { BattleStatus.Silence, BattleStatus.Heat, BattleStatus.Mini })
    {
        FakeGame.Mage.CurrentStatus = bad;
        Expect(Names(Now(), 2) == "ThunderSlash", $"no magic swords while Vivi has {bad}");
    }
    FakeGame.Mage.CurrentStatus = 0;
    foreach (var bad in new[] { BattleStatus.Silence, BattleStatus.Mini })
    {
        FakeGame.Knight!.CurrentStatus = bad;
        Expect(Names(Now(), 2) == "ThunderSlash", $"nor while Steiner has {bad}");
    }
    FakeGame.Knight!.CurrentStatus = 0;
    var units = game.units.ToList();
    game.units.Remove(FakeGame.Mage);
    var without = Now();
    Expect(Names(without, 1) == "ThunderSlash" && without.GetProperty("party")[0].GetProperty("reversedPower").GetInt32() == 1, "nor without Vivi; and a strong weapon is worth one point there");
    game.units = units;

    // A slow device: every item name takes longer than a frame's share, so each gets a frame of its own.
    PersistentMode(1);
    Application.loadedLevelName = "FieldMap";
    Run(88, 89);
    FF9TextTool.SlowMs = 4;
    int most = 0, before = Got("party").Count;
    FF9StateSystem.Common.FF9.party.member[0].level++;
    for (float t = 89; t < 91; t += 0.02f)
    {
        FF9TextTool.Asked = 0;
        Time.realtimeSinceStartup = t;
        GameLoopManager.Frame();
        most = Math.Max(most, FF9TextTool.Asked);
    }
    Thread.Sleep(100);
    Expect(most == 1, $"slow reads are spread over frames ({most} at once)");
    Expect(Got("party").Count == before + 1, "and still arrive whole, once");

    // The bag changes, and then the screen, between two frames of one read.
    var bag = FF9StateSystem.Common.FF9.item;
    var had = bag.ToList();
    FF9TextTool.OnItem = bag.Clear;
    FF9StateSystem.Common.FF9.party.member[0].level++;
    Run(91, 92);
    bag.AddRange(had);
    before = Got("party").Count;
    FF9StateSystem.Common.FF9.party.member[0].level++;
    FF9TextTool.OnItem = () => Application.loadedLevelName = "Title";
    Run(92, 93);
    Expect(Got("party").Count == before && !Log().Contains("party error"), "a read is dropped when its screen is gone, without an error");
    FF9TextTool.OnItem = null;
    FF9TextTool.SlowMs = 0;
    Expect(Log().Contains("slowest read so far") && Log().Contains("average") && Log().Contains("reads: slowest"), "the log tells a one-off from a habit");

    // The boosters, asked for by the page.
    PersistentMode(1);
    Application.loadedLevelName = "FieldMap";
    var ui = new UIManager { State = UIManager.UIState.FieldHUD };
    PersistenSingleton<UIManager>.Set(ui);
    Thread.Sleep(2200); // the link listens from its next beat on
    float at = 93;
    string Boosted() { var b = JsonDocument.Parse(Got("boosters").Last()).RootElement; return string.Join(" ", b.GetProperty("on").EnumerateArray()) + " | " + string.Join(" ", b.GetProperty("can").EnumerateArray()); }
    string Tap(string command)
    {
        SettingsState.Calls.Clear();
        if (command.Length > 0) client.Client.Send(System.Text.Encoding.UTF8.GetBytes($"{{\"c\":\"{command.Split(' ', 2)[0]}\",\"v\":1,\"id\":1,\"args\":{command.Split(' ', 2)[1]}}}\n"));
        Thread.Sleep(100);
        Run(at, at += 0.7f);
        return string.Join(", ", SettingsState.Calls);
    }
    string Boost(string name, bool on = true) => Tap($"boost {{\"name\":\"{name}\",\"on\":{(on ? "true" : "false")}}}");
    string Ask(string name) => Tap($"ask {{\"name\":\"{name}\"}}");
    void Same(string want, string got, string what) => Expect(want == got, want == got ? what : $"{what}: \"{got}\" instead of \"{want}\"");

    Tap("");
    Same(" | speed assist damage calm rapid friendly ragtime abilities level gil", Boosted(), "nothing is on by itself; no dialog booster while Memoria's setting is off");
    Same("HighSpeedMode True, icon HighSpeedMode True, button HighSpeedMode True", Boost("speed"), "speed, with the game's own icon and panel");
    Same("", Boost("speed"), "asking again does nothing");
    Same("HighSpeedMode False, icon HighSpeedMode False, button HighSpeedMode False", Boost("speed", false), "and off");
    Boost("rapid");
    Expect(SettingsState.IsRapidEncounter && Boosted().StartsWith("rapid |"), "constant fights");
    Same("NoRandomEncounter True, icon NoRandomEncounter True, button NoRandomEncounter True", Boost("calm"), "no fights");
    Expect(!SettingsState.IsRapidEncounter && Boosted().StartsWith("calm |"), "ends constant fights");
    Same("NoRandomEncounter False, icon NoRandomEncounter False, button NoRandomEncounter False", Boost("rapid"), "and the other way round");
    Boost("rapid", false);
    Boost("friendly");
    Expect(SettingsState.IsFriendlyBattleOnly == 1, "friendly monsters only");
    Boost("ragtime");
    Expect(SettingsState.IsFriendlyBattleOnly == 2 && Boosted().StartsWith("ragtime |"), "Ragtime Mouse only, in its place");
    Boost("ragtime", false);
    Expect(SettingsState.IsFriendlyBattleOnly == 0, "all monsters again");
    Boost("dialog");
    Expect(!UIManager.Input.Turbo, "no quick dialogs while Memoria's setting is off");
    Memoria.Configuration.Control.TurboDialog = true;
    Boost("dialog");
    Expect(UIManager.Input.Turbo && Boosted().StartsWith("dialog |"), "quick dialogs");
    Boost("dialog", false);

    foreach (var (name, type) in new[] { ("abilities", "MasterSkill"), ("level", "LvMax"), ("gil", "GilMax") })
    {
        Same($"question {type}", Ask(name), $"{name}: the game asks, nothing else happens");
        Same("", Boost(name), $"{name}: cannot be switched on without the question");
    }
    ui.IsPlayerControlEnable = false;
    Same("", Ask("gil"), "no question during a conversation");
    Expect(!Boosted().Contains("gil"), "and the page knows");
    ui.IsPlayerControlEnable = true;
    EventHUD.CurrentHUD = MinigameHUD.Chanbara;
    Same("", Ask("level"), "nor in a small game");
    EventHUD.CurrentHUD = MinigameHUD.None;
    FF9StateSystem.Settings.IsBoosterButtonActive[7] = true;
    Same("", Ask("abilities"), "no second question while it is on");
    Expect(Boosted().StartsWith("abilities |"), "the page sees what was switched in the game");
    Same("MasterSkill False, icon MasterSkill False", Boost("abilities", false), "that one can be switched off");

    Boost("speed");
    MBG.Film = new();
    Same("", Boost("speed", false), "no switching during a film");
    Same("speed | ", Boosted(), "and the page knows, also what is still on");
    MBG.Film = null!;
    ui.State = UIManager.UIState.Title;
    Same("", Boost("damage"), "nothing on the title screen");
    Same("speed | ", Boosted(), "where it is still on too");
    ui.State = UIManager.UIState.FieldHUD;
    Boost("speed", false);
    ui.State = UIManager.UIState.MainMenu;
    Same("", Boost("calm"), "random fights stay as they are in a menu");
    ui.State = UIManager.UIState.BattleHUD;
    PersistentMode(2);
    Application.loadedLevelName = "BattleMap";
    FF9StateSystem.Battle.Boss = true;
    Same("", Boost("assist"), "no help where the game forbids it");
    FF9StateSystem.Battle.Boss = false;
    FF9StateSystem.Battle.FF9Battle.btl_escape_fade = 30;
    Same("", Boost("assist"), "nor while the party runs away");
    FF9StateSystem.Battle.FF9Battle.btl_escape_fade = 32;
    Expect(Boost("assist").StartsWith("BattleAssistance True"), "help in an ordinary fight");
    Tap("boost {\"name\":\"everything\",\"on\":true}");
    Expect(Boosted().StartsWith("assist |"), "an unknown name changes nothing");
    SettingsState.Broken = true;
    for (int i = 0; i < 4; i++) Boost("speed");
    Expect(Got("boosters").Last().Contains("\"state\":\"ok\"") && Log().Contains("boosters error 1 of 3"), "a switch that fails is written down");
    SettingsState.Broken = false;
    Boost("assist", false);
    Expect(!FF9StateSystem.Settings.IsBoosterButtonActive.Where((_, i) => i != 2).Any(b => b), "everything is off again");

    PersistentMode(2);
    Application.loadedLevelName = "BattleMap";
    FakeGame.Fighter!.Broken = true;
    Run(at, at += 4);
    Expect(GameLoopManager.Listeners == 1 && Log().Contains("battle error 3 of 3") && !Log().Contains("battle error 4"), "a broken topic stops alone after three errors");
    typeof(PersistenSingleton<FF9StateSystem>).GetField("instance", BindingFlags.NonPublic | BindingFlags.Static)!.SetValue(null, new FF9StateSystem());
    FF9StateSystem.Common.FF9 = null!;
    Memoria.Assets.Localization.CurrentSymbol = null!;
    Run(at, at += 5);
    Expect(GameLoopManager.Listeners == 1, "a game without state does not throw into Memoria's frame");
    GameLoopManager.End();
}

// A handler that fails every time has to leave by itself. The loader's delegate is swapped for one that throws.
var loaderType = AppDomain.CurrentDomain.GetAssemblies().First(a => a.GetName().Name == "Memoria.Scripts.DroidDeckCompanion").GetType("DroidDeckCompanion.Loader")!;
var realField = loaderType.GetField("real", BindingFlags.NonPublic | BindingFlags.Static)!;
realField.SetValue(null, Delegate.CreateDelegate(realField.FieldType, typeof(FakeGame).GetMethod(nameof(FakeGame.Throw))!));
var loaderStop = (Delegate)loaderType.GetField("stop", BindingFlags.NonPublic | BindingFlags.Static)!.GetValue(null)!;
Expect(loaderStop.Method.Name == "Stop", "the loader can close the connection when it gives up");
for (int i = 0; i < 5; i++) GameLoopManager.Frame();
Expect(GameLoopManager.Listeners == 0, "after three errors in a row the loader unsubscribes, and nothing escaped");

// The same again from other copies of the package: another path loads a fresh DLL, as a new start of the game does.
Type Fresh(string at) => Assembly.LoadFile($"{at}/{RealPath}").GetType("FF9Companion.Entry")!;
object Field(object on, string name) => on.GetType().GetField(name, BindingFlags.NonPublic | BindingFlags.Instance)!.GetValue(on)!;

// When a texture may be read back, which stops the game for a frame.
{
    var assembly = Fresh(Copy()).Assembly;
    var (paceType, momentType) = (assembly.GetType("FF9Companion.Pace")!, assembly.GetType("FF9Companion.Moment")!);
    // The reads of a minute that starts at second 100, asked 20 times a second.
    List<double> Reads(Func<double, string> momentAt)
    {
        var pace = Activator.CreateInstance(paceType, 100.0)!;
        var at = new List<double>();
        for (int i = 0; i < 1200; i++)
        {
            double now = 100 + i * 0.05;
            if (!(bool)paceType.GetMethod("May")!.Invoke(pace, [Enum.Parse(momentType, momentAt(now)), now])!) continue;
            paceType.GetMethod("Took")!.Invoke(pace, [now]);
            at.Add(now);
        }
        return at;
    }
    double Closest(List<double> at) => at.Zip(at.Skip(1), (a, b) => b - a).Min();
    Expect(Reads(_ => "Fight").Count == 0, "never in a fight");
    var walking = Reads(_ => "Playing");
    Expect(walking.Count == 3 && walking[0] > 115 && Closest(walking) >= 19.9, "while walking: not at once, and 20 s apart");
    var menu = Reads(_ => "Still");
    Expect(menu[0] == 100 && Closest(menu) >= 1.49, "on the title screen or in a menu: at once, and 1.5 s apart");
    var fades = Reads(t => t % 10 < 1 ? "Hidden" : "Playing");
    Expect(fades.All(t => t % 10 < 1.01) && fades.Count >= 18, $"fades are used, and then walking is left alone ({fades.Count} in a minute)");
    Expect(Reads(t => t < 130 ? "Fight" : "Still")[0] >= 130, "a long fight does not wear it down");
}

// Pictures: only some exist in the fake game, on six textures.
{
    const int Textures = 6;
    var at = Copy();
    var type = Fresh(at).Assembly.GetType("FF9Companion.ArtExporter")!;
    var logType = type.Assembly.GetType("CompanionKit.LinkLog")!;
    var momentType = type.Assembly.GetType("FF9Companion.Moment")!;
    double clock = 0;
    var readAt = new List<double>();
    object New() => Activator.CreateInstance(type, at, "mods", Delegate.CreateDelegate(logType, typeof(FakeGame).GetMethod(nameof(FakeGame.Note))!), clock)!;
    void Frame(object art, string moment)
    {
        int before = Texture2D.Reads;
        clock += 0.05;
        type.GetMethod("Next")!.Invoke(art, [Enum.Parse(momentType, moment), clock]);
        if (Texture2D.Reads > before) readAt.Add(clock);
        Expect(Texture2D.Reads <= before + 1, "two textures in one frame", quiet: true);
        Thread.Sleep(1);
    }
    bool Done(object art) => (bool)type.GetProperty("Finished")!.GetValue(art)!;
    JsonElement Json(object art) => JsonDocument.Parse((string)type.GetMethod("Json")!.Invoke(art, null)!).RootElement;
    JsonElement Export(Func<int, string> moment)
    {
        readAt.Clear();
        var art = New();
        for (int i = 0; i < 20000 && !Done(art); i++) Frame(art, moment(i));
        lock (FakeGame.Notes)
        {
            Expect(Done(art) && !FakeGame.Notes.Any(n => n.Contains("skipped") || n.Contains("could not")), "every picture was tried");
            FakeGame.Notes.Clear();
        }
        return Json(art);
    }
    string[] Ready(JsonElement a) => a.GetProperty("ready").EnumerateArray().Select(f => f.GetString()!).ToArray();

    // Every third frame a fight, so also between the copy and the read back of a texture.
    var first = Export(i => i % 3 == 0 ? "Fight" : "Still");
    Expect(first.GetProperty("total").GetInt32() == 20 && !Ready(first).Contains("paint1.png"), "a missing picture is counted as missing");
    Expect(readAt.Count == Textures, $"one read back for each texture, whatever interrupts it ({readAt.Count})");
    Expect(readAt.Zip(readAt.Skip(1), (a, b) => b - a).Min() >= 1.49, "and never two close together");
    Expect(RenderTexture.Open == 0, "no graphics memory is kept");

    // blue.png is cut from x 10, y 6 of a texture whose red is x * 4 and green y * 4, counted from the top.
    var (width, height, pixels) = Decode(File.ReadAllBytes($"{at}/art/blue.png"));
    bool right = width == 200 && height == 170;
    for (int y = 0; y < height && right; y++)
        for (int x = 0; x < width; x++)
            if (pixels[y * width + x] != ((byte)((x + 10) * 4), (byte)((y + 6) * 4), (byte)80, (byte)255)) right = false;
    Expect(right, "the picture has the right part, the right way up, in the right colours");

    var kept = File.GetLastWriteTimeUtc($"{at}/art/items.png");
    Resources.Known["EmbeddedAsset/UI/Sprites/title_image_01"] = Resources.Known["EmbeddedAsset/UI/Sprites/title_image_00"];
    var second = Export(_ => "Still");
    Expect(Ready(second).Contains("paint1.png") && Ready(second).Length == Ready(first).Length + 1 && Ready(second).Distinct().Count() == Ready(second).Length, "the next start copies what was missing");
    Expect(readAt.Count == 1 && second.GetProperty("total").GetInt32() == 20 && File.GetLastWriteTimeUtc($"{at}/art/items.png") == kept, "and leaves the finished pictures alone");
    Expect(second.GetProperty("sheets").GetArrayLength() == first.GetProperty("sheets").GetArrayLength(), "each sheet is listed once");
    Export(_ => "Still");
    Expect(readAt.Count == 0, "later starts read nothing back");

    // The game is closed halfway. What was finished counts.
    at = Copy();
    readAt.Clear();
    var half = New();
    for (int i = 0; i < 20000 && readAt.Count < 3; i++) Frame(half, "Hidden");
    for (int i = 0; i < 20; i++) { Frame(half, "Fight"); Thread.Sleep(10); }
    var done = Ready(Json(half)).Length;
    var rest = Export(_ => "Hidden");
    Expect(done > 0 && readAt.Count == Textures + 1 - FinishedTextures(half) && Ready(rest).Length == Ready(second).Length, $"a start that was cut short is not repeated ({readAt.Count} left)");
    int FinishedTextures(object art) => new[] { "stone.png", "blue.png", "items.png", "faces.png", "cards.png", "paint0.png", "paint1.png" }.Count(Ready(Json(art)).Contains);

    // Or while the list itself was written.
    var index = $"{at}/art/index.txt";
    var text = File.ReadAllText(index);
    foreach (var length in new[] { 0, text.Length - 5, text.IndexOf("file|") + 7, text.IndexOf("sheet|") + 9 })
    {
        File.WriteAllText(index, text[..length]);
        Expect(Ready(Export(_ => "Hidden")).Length == Ready(second).Length, $"a list cut short at {length} costs time, not pictures");
    }

    // Other mods: everything is made again, so the page must not take the old pictures from its cache.
    File.WriteAllText(index, text.Replace("mods", "other mods"));
    File.SetLastWriteTimeUtc(index, new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc));
    long Stamp(object art) => long.Parse(Json(art).GetProperty("stamp").GetString()!);
    Expect(Stamp(New()) > new DateTime(2026, 6, 1).Ticks / TimeSpan.TicksPerSecond, "after a change of mods the pictures get a new address at once");

    // One sheet the game cannot give.
    at = Copy();
    var faces = Assets.Sources.Scripts.UI.Common.FF9UIDataTool.FaceAtlas.sprites;
    Assets.Sources.Scripts.UI.Common.FF9UIDataTool.FaceAtlas.sprites = null!;
    var most = New();
    for (int i = 0; i < 20000 && !Done(most); i++) Frame(most, "Still");
    Assets.Sources.Scripts.UI.Common.FF9UIDataTool.FaceAtlas.sprites = faces;
    lock (FakeGame.Notes) { Expect(FakeGame.Notes.Count(n => n.Contains("skipped")) == 1, "a sheet that fails is written down"); FakeGame.Notes.Clear(); }
    Expect(Ready(Json(most)).Length == Ready(second).Length - 1 && !Ready(Json(most)).Contains("faces.png"), "and costs only itself");
}

// A game version without something every topic needs.
{
    var at = Copy();
    var entry = Fresh(at);
    ((string[])entry.Assembly.GetType("FF9Companion.Names")!.GetField("Common")!.GetValue(null)!)[0] = "FF9StateSystem|renamed";
    entry.GetMethod("Start")!.Invoke(null, [at]);
    using var client = Accept();
    var reader = new StreamReader(client.GetStream());
    var got = Enumerable.Range(0, 3).Select(_ => reader.ReadLine()!).ToList();
    Expect(Topic(got[2]) == "status" && got[2].Contains("\"party\":\"off\"") && got[2].Contains("renamed"), "an unknown game version tells the page why nothing is read");
    entry.GetMethod("Stop")!.Invoke(null, null);
    Expect(reader.ReadToEnd() is not null, "Stop closes the connection");
}

// DroidDeck closes a connection whose first line is not its token. That must not fill the log.
{
    var type = Fresh(Copy()).Assembly.GetType("CompanionKit.CompanionLink35")!;
    var logType = type.Assembly.GetType("CompanionKit.LinkLog")!;
    var link = Activator.CreateInstance(type, 27462, 1, "wrong", new[] { "hello" }, Delegate.CreateDelegate(logType, typeof(FakeGame).GetMethod(nameof(FakeGame.Note))!))!;
    var tries = new List<long>();
    var publish = type.GetMethod("Publish")!;
    for (int i = 0; i < 4; i++)
    {
        Accept().Close();
        tries.Add(Environment.TickCount64);
        for (int n = 0; n < 5; n++) { publish.Invoke(link, ["hello", $"{{\"n\":{i * 10 + n}}}"]); Thread.Sleep(20); }
    }
    type.GetMethod("Close")!.Invoke(link, null);
    Expect(tries[3] - tries[2] > 3000, "a refused connection is tried less and less often");
    lock (FakeGame.Notes) Expect(FakeGame.Notes.Count == 2 && FakeGame.Notes[1].StartsWith("cannot stay connected"), $"and written down once ({string.Join(" | ", FakeGame.Notes)})");
}

Console.WriteLine(failures == 0 ? "all good" : $"{failures} failed\n{Log()}");
return failures == 0 ? 0 : 1;

// Our own PNGs only: 8 bits, no interlace, rows without a filter.
(int Width, int Height, (byte, byte, byte, byte)[] Pixels) Decode(byte[] png)
{
    int Number(int at) => png[at] << 24 | png[at + 1] << 16 | png[at + 2] << 8 | png[at + 3];
    int width = Number(16), height = Number(20), size = png[25] == 6 ? 4 : 3;
    var packed = new MemoryStream();
    for (int at = 8; at < png.Length; at += Number(at) + 12)
        if (System.Text.Encoding.ASCII.GetString(png, at + 4, 4) == "IDAT") packed.Write(png, at + 8, Number(at));
    packed.Position = 0;
    var raw = new MemoryStream();
    new System.IO.Compression.ZLibStream(packed, System.IO.Compression.CompressionMode.Decompress).CopyTo(raw);
    var bytes = raw.ToArray();
    var pixels = new (byte, byte, byte, byte)[width * height];
    for (int y = 0; y < height; y++)
    {
        int row = y * (width * size + 1);
        if (bytes[row] != 0) throw new NotSupportedException("filter " + bytes[row]);
        for (int x = 0; x < width; x++)
        {
            int at = row + 1 + x * size;
            pixels[y * width + x] = (bytes[at], bytes[at + 1], bytes[at + 2], size == 4 ? bytes[at + 3] : (byte)255);
        }
    }
    return (width, height, pixels);
}
string Copy()
{
    var to = Directory.CreateTempSubdirectory("ff9-check").FullName;
    foreach (var file in Directory.GetFiles(package, "*", SearchOption.AllDirectories))
    {
        var at = Path.Combine(to, Path.GetRelativePath(package, file));
        Directory.CreateDirectory(Path.GetDirectoryName(at)!);
        File.Copy(file, at);
    }
    return to;
}
TcpClient Accept()
{
    var task = listener.AcceptTcpClientAsync();
    if (!task.Wait(8000)) throw new TimeoutException("the companion did not connect\n" + Log());
    return task.Result;
}
void Run(float from, float to)
{
    for (float t = from; t < to; t += 0.05f) { Time.realtimeSinceStartup = t; GameLoopManager.Frame(); Thread.Sleep(1); }
    Thread.Sleep(100);
}
void PersistentMode(byte mode) => FakeGame.System.mode = mode;
string Topic(string line) => JsonDocument.Parse(line).RootElement.GetProperty("t").GetString()!;

static class FakeGame
{
    public static readonly FF9StateSystem System = new();
    public static BattleUnit? Fighter, Mage, Knight;
    public static BattleUnit[] Foes = [];
    public static readonly List<string> Notes = [];
    public static void Note(string text) { lock (Notes) Notes.Add(text); }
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
        FF9.ff9abil._FF9Abil_PaData[CharacterPresetId.Vivi] = [new() { Id = 25, Ap = 25 }, new() { Id = 29, Ap = 30 }, new() { Id = 38, Ap = 40 }, new() { Id = 42, Ap = 55 }, new() { Id = 48, Ap = 150 }];
        FF9.ff9abil.actions[25] = new() { MP = 6, Category = 2, Ref = { ScriptId = 9, Power = 14, Elements = EffectElement.Fire } };
        FF9.ff9abil.actions[29] = new() { MP = 6, Category = 2, Ref = { Power = 14, Elements = new ElementSet { ElementToken.Cold } } };
        FF9.ff9abil.actions[38] = new() { MP = 18, Category = 19, Ref = { ScriptId = 9, Power = 42, Elements = EffectElement.None } };
        FF9.ff9abil.actions[42] = new() { MP = 16, Category = 22, Ref = { ScriptId = 18, Power = 56, Elements = EffectElement.None } };
        FF9.ff9abil.actions[48] = new() { MP = 72, Category = 18, Info = { Target = TargetType.Everyone }, Ref = { ScriptId = 9, Power = 112, Elements = EffectElement.Dark } };
        // Steiner's own list in Memoria's Steiner.csv: sword arts only, not one magic sword.
        FF9.ff9abil._FF9Abil_PaData[CharacterPresetId.Steiner] = [.. Enumerable.Range(141, 12).Select(id => new CharacterAbility { Id = id, Ap = 30 })];
        for (int id = 141; id <= 152; id++) FF9.ff9abil.actions[id] = new() { Ref = { Elements = EffectElement.None } };
        FF9.ff9abil.actions[149] = new() { MP = 24, Category = 12, Ref = { ScriptId = 20, Power = 19, Elements = EffectElement.Thunder } };
        AA_DATA Sword(int power, int mp, EffectElement element) => new() { MP = mp, Category = 2, Info = { Target = TargetType.SingleEnemy }, Ref = { ScriptId = 63, Power = power, Elements = element } };
        FF9.ff9abil.actions[50] = Sword(5, 6, EffectElement.Fire);
        FF9.ff9abil.actions[56] = Sword(5, 6, EffectElement.Cold);
        FF9.ff9abil.actions[75] = Sword(20, 20, EffectElement.None);
        FF9BattleDB.MagicSwordData[0] = new()
        {
            Supporter = CharacterId.Vivi, Beneficiary = CharacterId.Steiner, BaseAbilities = [25, 29, 38], UnlockedAbilities = [50, 56, 75],
            SupporterBlockingStatus = BattleStatus.Silence | BattleStatus.Confuse | BattleStatus.Berserk | BattleStatus.Sleep | BattleStatus.Heat | BattleStatus.Mini,
            BeneficiaryBlockingStatus = BattleStatus.Sleep | BattleStatus.Mini,
        };
        CharacterCommands.CommandSets[CharacterPresetId.Steiner] = new() { Regular = [BattleCommandId.Attack] };
        CharacterCommands.CommandSets[CharacterPresetId.Zidane] = new() { Regular = [BattleCommandId.Attack, BattleCommandId.Steal] };
        CharacterCommands.CommandSets[CharacterPresetId.Vivi] = new() { Regular = [BattleCommandId.Attack] };

        PLAYER zidane = new() { Name = "Zidane", level = 12, ap = { [192 + 24] = 10 }, saExtended = { SupportAbility.Bandit } };
        zidane.equip[0] = RegularItem.Dagger;
        PLAYER vivi = new() { Name = "Vivi", Index = CharacterId.Vivi, PresetId = CharacterPresetId.Vivi, info = { serial_no = CharacterSerialNumber.C }, level = 11, ap = { [25] = 25, [38] = 12, [42] = 55, [48] = 150 } };
        vivi.equip[0] = RegularItem.IceStaff;
        var state = FF9StateSystem.Common.FF9;
        state.party.member[0] = zidane;
        state.party.member[2] = vivi;
        PLAYER steiner = new() { Name = "Steiner", Index = CharacterId.Steiner, PresetId = CharacterPresetId.Steiner, level = 11, ap = { [149] = 30 } };
        state.party.member[3] = steiner;
        state.item.Add(new() { id = RegularItem.LeatherHat, count = 1 });
        state.item.Add(new() { id = RegularItem.Potion, count = 9 });

        var battle = FF9StateSystem.Battle.FF9Battle;
        battle.btl_phase = 4;
        battle.btl_scene.nameIdentifier = "BSC_TEST";
        battle.btl_scene.Info.Runaway = true;
        Fighter = new() { player = zidane, Id = 1, Name = "Zidane", Level = 12 };
        UIManager.Battle.ReadyQueue.AddRange([0, 1]);
        UIManager.Battle.InputFinishList.Add(0);
        Foes =
        [
            new() { Id = 16, Name = "Fang", Level = 5, WeakElement = EffectElement.Cold, ResistStatus = BattleStatus.Stop,
                Enemy = new() { StealableItems = [RegularItem.Potion, RegularItem.LeatherHat, RegularItem.NoItem, RegularItem.NoItem], StealableItemRates = [256, 64, 16, 1] } },
            new() { Id = 32, Name = "Mu", Level = 4, Enemy = new() { StealableItems = [RegularItem.Potion, RegularItem.NoItem, RegularItem.NoItem, RegularItem.NoItem], StealableItemRates = [256, 64, 16, 1] } },
        ];
        battle.units = [Fighter, Mage = new() { player = vivi, Id = 2, Name = "Vivi", Level = 11 }, Knight = new() { player = steiner, Id = 4, Name = "Steiner", Level = 11 }, .. Foes];

        UIAtlas Atlas(params string[] names)
        {
            UIAtlas atlas = new() { texture = new Texture { width = 256, height = 256, Data = new Color32[256 * 256] } };
            for (int y = 0; y < 256; y++) for (int x = 0; x < 256; x++) atlas.texture.Data[(255 - y) * 256 + x] = new Color32 { r = (byte)(x * 4), g = (byte)(y * 4), b = 80, a = 255 };
            for (int i = 0; i < names.Length; i++) atlas.sprites[names[i]] = new() { name = names[i], x = i % 8 * 32, y = i / 8 * 32, width = 24, height = 30 };
            return atlas;
        }
        FF9UIDataTool.GrayAtlas = Atlas("dialog_bg", "dialog_frame_timer", "dialog_frame_info");
        FF9UIDataTool.BlueAtlas = Atlas("dialog_bg");
        FF9UIDataTool.BlueAtlas.sprites["dialog_bg"] = new() { name = "dialog_bg", x = 10, y = 6, width = 200, height = 170 };
        FF9UIDataTool.IconAtlas = Atlas("cursor_hand_choice", "icon_world_map", "icon_equip_1", "ap_bar_complete_star", "item01_00", "item10_05", "item14_09", "item22_08");
        FF9UIDataTool.FaceAtlas = Atlas("face00", "face01", "face02");
        FF9UIDataTool.QuadMistImageAtlas = Atlas("something_else");
        FF9UIDataTool.QuadMistCardAtlas = Atlas("card_00", "card_01");
        Resources.Known["EmbeddedAsset/UI/Sprites/title_image_00"] = new() { texture = new Texture2D(40, 30, TextureFormat.ARGB32, false) { Data = new Color32[1200] }, textureRect = new Rect(0, 0, 40, 30) };
    }
}
