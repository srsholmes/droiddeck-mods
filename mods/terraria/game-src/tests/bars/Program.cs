// The game's own style switch for life and mana, with two styles of ours in it, as they need no pictures. It draws nothing here.
using System.Reflection;
using Terraria.GameContent.UI.ResourceSets;
using Terraria.IO;
using TerrariaCompanion;

var failed = 0;
void Same(string what, string got, string want)
{
    if (got == want) return;
    failed++;
    Console.WriteLine($"FAILED: {what}: got {got}, want {want}");
}

var drawn = "";
var styles = new PlayerResourceSetsManager();
var settings = new Preferences(args[0], false, false);
styles.BindTo(settings);
var all = (Dictionary<string, IPlayerResourcesDisplaySet>)typeof(PlayerResourceSetsManager).GetField("_sets", BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(styles)!;
void Load() { foreach (var name in new[] { "New", "Default" }) all[name] = new Style(name, () => drawn = name); }
void Pick(string name)
{
    typeof(PlayerResourceSetsManager).GetField("_activeSetConfigKey", BindingFlags.Instance | BindingFlags.NonPublic)!.SetValue(styles, name);
    styles.SetActiveFromLoadedConfigKey();
}
string Drawn() { drawn = "nothing"; styles.Draw(); styles.TryToHoverOverResources(); return drawn; }
string Saved() { settings.Save(); var now = new Preferences(args[0], false, false); now.Load(); return now.Get("PlayerResourcesSet", "missing"); }

Load();
Pick("Default");
var may = true;
var cover = new Cover<object>("bars", () => may, () => Bars.None, () => Bars.Get(styles), style => Bars.Set(styles, style), false, Console.WriteLine);
Same("the player's style", Drawn(), "Default");
cover.Look(true, 0);
Same("hidden", Drawn() + cover.Hidden, "nothingTrue");
Same("saved meanwhile", Saved(), "Default");
Load();
styles.SetActiveFromLoadedConfigKey(); // what a change of resource packs does
cover.Look(true, 1);
Same("hidden again", Drawn(), "nothing");
may = false;
cover.Look(true, 2);
styles.CycleResourceSet();
Same("the options step from the real style", Drawn() + Saved(), "NewNew");
may = true;
cover.Look(true, 3);
Same("options closed", Drawn() + Saved(), "nothingNew");
cover.Look(false, 4);
Same("back", Drawn() + Saved(), "NewNew");
Console.WriteLine(failed == 0 ? "life and mana: all tests passed" : $"life and mana: {failed} failed");
return failed == 0 ? 0 : 1;

sealed class Style(string name, Action draw) : IPlayerResourcesDisplaySet
{
    public string NameKey => name;
    public string ConfigKey => name;
    public void Draw() => draw();
    public void TryToHover() => draw();
}
