namespace TerrariaCompanion;

// The topics of ../../src/protocol.ts, field for field. A null field is left out of the message.
#nullable enable
#pragma warning disable CS0649

public sealed class Hello { public string mod = ""; public string? game; public bool? files; }

public sealed class Status
{
    public string stage = "title";
    public bool multiplayer;
    public Dictionary<string, string> parts = new();
    public double slowestMs;
    public double? slowestMapMs;
    public string[]? hidden; // map, health: not drawn by the game now
    public string? error;
}

public sealed class Place { public double x, y; }

public sealed class Buff { public int id; public string name = ""; public int? seconds; public bool bad; }

public sealed class Me
{
    public int life, lifeMax, mana, manaMax, defense, painting = 1;
    public int? respawn;
    public bool dead, underground;
    public double x, y;
    public string biome = "forest";
    public List<Buff> buffs = new();
    public Place? death;
}

public sealed class World
{
    public string name = "";
    public int w, h, watch, moon;
    public int? minutes, invasionLeft;
    public double surface, rock;
    public bool day, hard;
    public List<string> events = new();
    public Place home = new();
    public Place? bed;
}

public sealed class MapState { public int size, columns; public Dictionary<string, int> pieces = new(); }

public sealed class Ammo { public int c; public int? id, f; public string? n; }

public sealed class Slot
{
    public int s, id, c, r;
    public string n = "", k = "other";
    public bool? fav;
    public Ammo? ammo;
    public int? f, gives;
}

public sealed class Best { public int pick, axe, hammer, head, body, legs; }

public sealed class Bag
{
    public List<Slot> slots = new();
    public int selected, free;
    public long coins;
    public int? potionWait;
    public Best best = new();
}

public sealed class Need { public int id, c, have; public int? f; public string n = ""; }

public sealed class Makeable
{
    public int id, r, c, times;
    public string n = "", k = "other";
    public int? f, pick, axe, hammer, damage, defense, gives;
    public string? place;
    public List<Need> needs = new();
}

public sealed class Craft { public int total; public List<Makeable> items = new(); }

public sealed class Person { public int type, head; public string name = "", role = ""; public bool homeless; public double? x, y; }
public sealed class Waiting { public int type, head; public string role = ""; }
public sealed class Town { public List<Person> people = new(); public List<Waiting> waiting = new(); }

public sealed class Bosses { public List<string> beaten = new(), met = new(); public bool crimson; }
