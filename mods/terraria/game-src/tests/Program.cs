using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using CompanionKit;
using TerrariaCompanion;

var failed = 0;
void Check(string what, bool ok)
{
    if (ok) return;
    failed++;
    Console.WriteLine("FAILED: " + what);
}
void Same<T>(string what, T got, T want) => Check($"{what}: got {got}, want {want}", EqualityComparer<T>.Default.Equals(got, want));

// The clock.
Same("day begins", Rules.Minutes(true, 0), 4 * 60 + 30);
Same("noon", Rules.Minutes(true, 27000), 12 * 60);
Same("night begins", Rules.Minutes(false, 0), 19 * 60 + 30);
Same("midnight", Rules.Minutes(false, 16200), 0);
Same("just before day", Rules.Minutes(false, 32399), 4 * 60 + 29);
Same("no watch", Rules.ByWatch(805, 0), null);
Same("copper watch", Rules.ByWatch(805, 1), 780);
Same("silver watch", Rules.ByWatch(835, 2), 810);
Same("gold watch", Rules.ByWatch(805, 3), 805);
Same("invasion begins", Rules.InvasionLeft(80, 80), 100);
Same("the last one", Rules.InvasionLeft(1, 200), 1);
Same("size unknown", Rules.InvasionLeft(5, 0), 0);

// Effects: the game's flag is also set for helpful ones.
Same("a campfire and the like help", string.Join(" ", new[] { 28, 34, 43, 87, 89, 146, 147, 157, 158, 215, 321 }.Where(id => Rules.Harmful(id, true))), "");
Check("poison and darkness harm", Rules.Harmful(20, true) && Rules.Harmful(22, true));
Check("no flag, no harm", !Rules.Harmful(5, false));

// Bosses fought and not beaten, per world. Eye of Cthulhu 4.
var fought = new Fought();
Check("not fought yet", !fought.Has(1, 4));
fought.See(1, 4);
Check("fought once is remembered", fought.Has(1, 4));
Check("but not another boss, nor in another world", !fought.Has(1, 50) && !fought.Has(2, 4));

// Crafting. Wood 9, any wood = group 0 (9, 620), gel 23, torch 8, bench station 18.
const int anyWood = Row.GroupBase;
var groups = new Dictionary<int, int[]> { [0] = new[] { 9, 620 } };
Row Recipe(int id, string kind, int station, params (int Id, int Count)[] needs) => new()
{
    Station = station,
    Makes = new Makeable { id = id, n = "item " + id, k = kind, c = 1 },
    Needs = needs.Select(n => new Need { id = n.Id, c = n.Count, n = "need " + n.Id }).ToList(),
};
var rows = new[]
{
    Recipe(8, "block", -1, (23, 1), (anyWood, 1)), Recipe(36, "block", -1, (anyWood, 10)), Recipe(24, "weapon", 18, (9, 7)),
    Recipe(8, "block", -1, (999, 1)), Recipe(500, "other", -1),
};
rows[0].Makes.c = 3;
Reach At(params (int Id, int Count)[] items)
{
    var r = new Reach();
    foreach (var (id, count) in items) r.Add(id, count);
    return r;
}
Same("empty hands", Recipes.Craftable(rows, At(), groups).total, 0);
var mixed = Recipes.Craftable(rows, At((9, 6), (620, 5), (23, 2)), groups);
Same("a group counts all its members", string.Join(" ", mixed.items.Select(i => i.id + "x" + i.times)), "8x2 36x1");
Same("a group shows the member you have most of", mixed.items[0].needs[1].id, 9);
Same("and how many in all", mixed.items[0].needs[1].have, 11);
var bench = At((9, 5), (9, 9));
Same("no station, no sword", Recipes.Craftable(rows, bench, groups).items.Any(i => i.id == 24), false);
bench.Stations.Add(18);
Same("at a work bench, weapons first", Recipes.Craftable(rows, bench, groups).items[0].id, 24);
Same("two stacks add up", Recipes.Craftable(rows, bench, groups).items[0].times, 2);
Same("one line per thing", Recipes.Craftable(rows, At((23, 1), (9, 1), (999, 4)), groups).items.Single(i => i.id == 8).times, 4);
var wet = Recipe(126, "other", -1, (31, 1));
wet.Water = true;
Same("needs water", Recipes.Craftable(new[] { wet }, At((31, 1)), groups).total, 0);
var lake = At((31, 1));
lake.Water = true;
Same("beside water", Recipes.Craftable(new[] { wet }, lake, groups).total, 1);
Check("same place, same key", At((1, 2), (3, 4)).Key() == At((3, 4), (1, 2)).Key());
Check("one more item, another key", At((1, 2)).Key() != At((1, 3)).Key());
var many = Enumerable.Range(1, 400).Select(i => Recipe(i, "block", -1, (9, 1))).ToList();
var lots = Recipes.Craftable(many, At((9, 1)), groups);
Check("long lists are cut and say so", lots.total == 400 && lots.items.Count == Recipes.Most);

// Map pieces.
Same("a small world", Pieces.Order(4200, 1200, 0, 0).Count, 14);
Same("a large world uses every piece", Pieces.Order(8400, 2400, 0, 0).Count, Pieces.Columns * Pieces.Rows);
Same("the player's own piece first", Pieces.Order(8400, 2400, 1250, 700)[0], Pieces.Columns + 2);
Same("in the middle of a piece", string.Join(" ", Pieces.Near(8400, 2400, 900, 900, 200)), "15");
Same("at a corner, all four", Pieces.Near(8400, 2400, 600, 600, 200).OrderBy(n => n).Aggregate("", (s, n) => s + n + " "), "0 1 14 15 ");
var todo = Pieces.Order(8400, 2400, 1250, 700);
var drawn = new List<int>();
while (todo.Count > 0) drawn.Add(Pieces.First(todo, drawn.Count + 1, 16));
Same("the first pass draws every piece", drawn.Distinct().Count(), Pieces.Columns * Pieces.Rows);
Check("and the player's own one all along", Enumerable.Range(0, drawn.Count - 3).All(i => drawn.Skip(i).Take(4).Contains(16)));

// PNG, checked by unpacking it again.
var pixels = new byte[3 * 2 * 4];
for (var i = 0; i < pixels.Length; i++) pixels[i] = (byte)(i * 9);
var png = Png.Make(pixels, 3, 2);
Same("width", png[19], (byte)3);
var idat = System.Text.Encoding.ASCII.GetString(png).IndexOf("IDAT", StringComparison.Ordinal);
var length = png[idat - 4] << 24 | png[idat - 3] << 16 | png[idat - 2] << 8 | png[idat - 1];
using (var unpack = new DeflateStream(new MemoryStream(png, idat + 6, length - 6), CompressionMode.Decompress))
using (var plain = new MemoryStream())
{
    unpack.CopyTo(plain);
    Check("pixels survive", plain.ToArray().SequenceEqual(new byte[] { 0 }.Concat(pixels.Take(12)).Concat(new byte[] { 0 }).Concat(pixels.Skip(12))));
}

// A part gives up after three failures in a row, not before.
var said = new List<string>();
var part = new Part("bag", said.Add);
void Fail() => part.Run(() => throw new MissingFieldException("Item.pick"));
Fail(); Fail(); part.Run(() => { }); Fail(); Fail();
Same("two failures are forgiven", part.State, "ok");
Fail();
Same("three are not", part.State, "off");
Check("and it says why", said.Last().Contains("Item.pick"));

// Two steps of one topic, on two threads: the one that works must not hide the one that fails.
Part looks = new("craft", said.Add), works = new("craft", said.Add);
Same("nothing done yet", Part.Both(looks, works), "waiting");
for (var i = 0; i < 3; i++)
{
    looks.Run(() => { });
    Same("one step to go", Part.Both(looks, works), "waiting");
    works.Run(() => throw new MissingFieldException("Main.recipe"));
}
Same("the second step gave up", Part.Both(looks, works), "off");

// Furniture that opens the player's own stores.
Same("stores", string.Join(" ", new[] { 29, 97, 463, 491, 21, 0 }.Select(Rules.Bank)), "1 2 3 4 0 0");

// Hiding a part of the game's screen. The place is the number behind the game's Map Style key: 0 off, 1 small, 2 large.
{
    int style = 1, seen = 0, writes = 0;
    var allowed = true;
    Exception? broken = null;
    var told = new List<string>();
    Cover<int> New(bool yields) => new("hiding", () => allowed, () => 0, () => { seen++; return broken != null ? throw broken : style; }, to => { writes++; style = to; }, yields, told.Add);
    string Now(Cover<int> c) => $"{style} {(c.Hidden ? "hidden" : "shown")} {c.State}";

    var cover = New(true);
    for (var i = 0; i < 5; i++) cover.Look(false, i);
    cover.Show();
    Same("nobody asked: not even looked at", $"{seen} {writes} {Now(cover)}", "0 0 1 shown waiting");
    cover.Look(true, 0); cover.Look(true, 1);
    Same("hidden, written once", $"{writes} {Now(cover)}", "1 0 hidden ok");
    cover.Look(false, 2); cover.Look(false, 3);
    Same("and back", $"{writes} {Now(cover)}", "2 1 shown ok");
    style = 2;
    cover.Look(true, 4); cover.Show(); cover.Show();
    Same("what the player had comes back, not the usual", Now(cover), "2 shown ok");
    style = 0;
    cover.Look(true, 5);
    Same("the player had it off", Now(cover), "0 hidden ok");
    cover.Look(false, 6);
    Same("then it stays off", Now(cover), "0 shown ok");

    style = 1;
    cover.Look(true, 7);
    style = 1; // the player's own key
    cover.Look(true, 8); cover.Look(true, 9);
    Same("called back by the player's key: it stays", Now(cover), "1 shown ok");
    style = 2;
    cover.Look(true, 10);
    Same("and so does the next style", Now(cover), "2 shown ok");
    style = 0;
    cover.Look(true, 11);
    Same("switched off by the player", Now(cover), "0 hidden ok");
    cover.Look(false, 12);
    Same("is not ours to bring back", Now(cover), "0 shown ok");
    style = 1;
    cover.Look(true, 13);
    Same("the next time it is asked for", Now(cover), "0 hidden ok");
    cover.Show();

    var life = New(false);
    life.Look(true, 0);
    style = 5; // the game made its styles anew
    life.Look(true, 1);
    Same("covered again", Now(life), "0 hidden ok");
    allowed = false;
    life.Look(true, 2);
    Same("options open: the newest one is back", Now(life), "5 shown ok");
    allowed = true;
    life.Look(true, 3);
    Same("options closed", Now(life), "0 hidden ok");

    broken = new MissingFieldException("gone");
    life.Look(true, 4);
    broken = null;
    Check("a failure ends the hiding", !life.Hidden);
    seen = 0;
    life.Look(true, 5);
    Same("not again at once", seen, 0);
    style = 5;
    life.Look(true, 1000);
    Same("but soon", Now(life), "0 hidden ok");
    life.Show();
    allowed = true;
    Cover<int> fails = new("hiding", () => throw new MissingFieldException("gone"), () => 0, () => style, to => style = to, false, told.Add);
    for (var at = 0; at < 5000; at += 1000) fails.Look(true, at);
    Same("three failures turn it off, with the part on the screen", Now(fails), "5 shown off");
    var count = told.Count;
    fails.Look(true, 9000);
    Check("for good, and the log says why once", told.Count == count && told.Last().StartsWith("hiding is off: MissingFieldException"));

    var late = 0;
    Cover<int> later = new("hiding", () => late < 1 ? true : throw new Exception("no"), () => 0, () => style, to => style = to, false, told.Add);
    later.Look(true, 0);
    Same("works at first", Now(later), "0 hidden ok");
    late = 1;
    later.Look(true, 1);
    Same("a failure later brings the part back at once", Now(later), "5 shown ok");
}

// Real messages through the shared link: they become a fixture, so the page's own check reads them against src/protocol.ts.
var listener = new TcpListener(IPAddress.Loopback, 0);
listener.Start();
var link = new CompanionLink(((IPEndPoint)listener.LocalEndpoint).Port, 1, "hello", "status", "me", "world", "map", "bag", "craft", "town", "bosses");
var status = new Status { stage = "playing", slowestMs = 1, slowestMapMs = 30 };
foreach (var name in new[] { "me", "world", "map", "bag", "craft", "town", "bosses", "hiding" }) status.parts[name] = "ok";
status.hidden = new[] { "map" };
link.Publish("hello", new Hello { mod = "0.1.4", game = "1.4.6.2" });
link.Publish("status", status);
link.Publish("me", new Me { life = 80, lifeMax = 100, mana = 20, manaMax = 20, defense = 4, x = 2101.5, y = 301, buffs = { new Buff { id = 87, name = "Cozy Fire", bad = Rules.Harmful(87, true) }, new Buff { id = 20, name = "Poisoned", seconds = 7, bad = Rules.Harmful(20, true) } } });
link.Publish("world", new World { name = "Test world", w = 4200, h = 1200, surface = 320, rock = 460, day = true, minutes = 500, watch = 1, home = new Place { x = 2100, y = 300 } });
link.Publish("map", new MapState { size = Pieces.Size, columns = Pieces.Columns });
link.Publish("bag", new Bag { free = 48, coins = 1234, slots = { new Slot { s = 0, id = 3507, n = "Copper Shortsword", c = 1, k = "weapon", fav = true }, new Slot { s = 1, id = 39, n = "Wooden Bow", c = 1, k = "weapon", ammo = new Ammo() } } });
link.Publish("craft", Recipes.Craftable(rows, At((9, 6), (620, 5), (23, 2)), groups));
link.Publish("town", new Town { people = { new Person { type = 22, head = 1, name = "Andrew", role = "Guide", homeless = true, x = 2098, y = 300 } }, waiting = { new Waiting { type = 17, head = 2, role = "Merchant" } } });
link.Publish("bosses", new Bosses { met = { "eye" } });
using (var client = listener.AcceptTcpClient())
using (var reader = new StreamReader(client.GetStream()))
{
    var lines = Enumerable.Range(0, 9).Select(_ => reader.ReadLine()!).ToList();
    Check("hello comes first", lines[0].Contains("\"t\":\"hello\""));
    if (args.Length > 0) File.WriteAllLines(args[0], lines.Select(l => System.Text.RegularExpressions.Regex.Replace(l, "\"session\":\"[^\"]*\"", "\"session\":\"from-the-mod\"")));
}

Console.WriteLine(failed == 0 ? "game side: all tests passed" : $"game side: {failed} failed");
return failed == 0 ? 0 : 1;
