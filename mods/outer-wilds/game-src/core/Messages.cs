namespace OuterWildsCompanion;

#nullable enable

// What goes over the link. src/protocol.ts explains every field; null means unknown and is left out.

public sealed class Hello { public string? mod, game, unity, language; }

public sealed class Status
{
    public string stage = "title";
    public Dictionary<string, string> parts = new();
    /// <summary>The longest turn of each part on the game's own thread, ms.</summary>
    public Dictionary<string, double> slowest = new();
    public string? error;
}

public sealed class Log
{
    public List<Entry> entries = new();
    public List<Link> links = new();
    public List<Body> bodies = new();
    public string? moreText;
}

public sealed class Entry
{
    public string id = "", name = "", state = "heard", color = "";
    public double x, y, size = 1;
    public string? body, parent, pic;
    public bool unread, more;
    public int? order;
    public List<string> facts = new();
}

public sealed class Link { public string from = "", to = ""; public List<string> facts = new(); }

public sealed class Body { public string id = "", name = "", state = "heard"; public string? pic; public bool unread; }

public sealed class Sky
{
    public List<Place> bodies = new();
    public Spot? me, ship;
}

public class Spot { public double x, y; }
public sealed class Place : Spot { public string id = ""; public string? of; }

public sealed class Suit
{
    public bool wearing;
    public double? oxygen, oxygenSeconds, fuel, health;
    public bool leak, refilling;
}

public sealed class Ship
{
    public string state = "ok";
    public bool aboard, reactor, noPower;
    public double? fuel, oxygen;
    public List<Damage> damaged = new();
}

public sealed class Damage { public string name = "", kind = "part"; public double? repaired; }

public sealed class Clock { public double? seconds; }

public sealed class Art
{
    public string stamp = "";
    /// <summary>Picture name to file name inside the art folder.</summary>
    public Dictionary<string, string> pics = new();
}
