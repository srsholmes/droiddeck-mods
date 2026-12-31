namespace CultOfTheLambCompanion;

// The topics of ../../src/protocol.ts, field for field. A null field is left out of the message.
#nullable enable

public sealed class Hello { public string? exporter, game, unity; }

public sealed class Status
{
    public string stage = "title"; // title, playing, stopped
    public int? load;
    public Dictionary<string, string> parts = new(); // part to waiting, ok, off
    public Dictionary<string, double> slowest = new();
    public string? error;
}

public sealed class Cult
{
    public int load, day;
    public string? name, phase, season;
    public double time;
    public double? faith, food, health, warmth;
    public int? beds;
}

public sealed class Trait { public string? name, text, pic; public bool good; }

public sealed class Follower
{
    public int id;
    public string? name, away, role, task, pic;
    public int? level, age;
    public bool? old, child, disciple, married;
    public List<string> troubles = new();
    public double? food, rest, health, loyalty;
    public List<Trait>? traits;
}

public sealed class Flock { public int load; public List<Follower> list = new(); }

public sealed class Thing { public string? id, name, kind, pic; public int count; }

public sealed class Stores { public int load; public List<Thing> list = new(); }

public sealed class Gear { public string? name, text, pic; public int? level; public double? charge; }

public sealed class Card { public string? id, name, text, pic; }

public sealed class Player
{
    public string who = "lamb"; // lamb, goat
    public int red, redMax;
    public int? spirit, spiritMax, blue, black, fire, ice;
    public double? fervour;
    public Gear? weapon, curse, relic;
    public List<Card> cards = new();
}

public sealed class Crusade
{
    public bool active;
    public int load;
    public string? place;
    public List<Player>? players;
}

public sealed class Node
{
    public int x, y;
    public double[] at = new double[2];
    public string? kind, pic;
    public string state = "later"; // done, here, next, later
    public List<int> to = new();
}

public sealed class Map { public int load; public List<Node> nodes = new(); }

public sealed class Art { public string stamp = ""; public Dictionary<string, string> pics = new(); }
