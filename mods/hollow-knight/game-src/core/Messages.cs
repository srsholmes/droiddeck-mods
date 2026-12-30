namespace HollowKnightCompanion;

// The topics of ../../src/protocol.ts, field for field. A null field is left out of the message.
#nullable enable
#pragma warning disable CS0649

public sealed class Hello
{
    public string? mod, game, unity, language;
}

public sealed class Status
{
    public string? stage; // title, playing
    public Dictionary<string, string> parts = new(); // part -> waiting, ok, off
    public double slowestMs;
    public double? slowestArtMs;
    public string[]? hidden; // health, geo: not drawn by the game now
    public string? error;
    public Save? save; // the open one
}

public sealed class Save
{
    public int slot, played; // played: minutes, when it was opened
    public long load;
}

public sealed class Shade
{
    public int geo;
    public string? area;
    public double? x, y;
}

public sealed class Knight
{
    public int health, maxHealth, blue, soul, soulMax, reserve, reserveMax, geo;
    public bool resting;
    public Shade? shade;
}

public sealed class Here
{
    public string? zone, area, scene;
    public double? x, y;
    public bool compass, mappable;
}

public sealed class Room
{
    public string id = "", zone = "", pic = "", color = "";
    public double x, y, w, h; // centre and size, map units, y up
    public bool full;
}

public sealed class Label
{
    public string zone = "", name = "";
}

public sealed class Pin
{
    public string kind = "";
    public double x, y;
}

public sealed class MapState
{
    public bool hasMap, quill;
    public List<string> zones = new();
    public List<Room> rooms = new();
    public List<Label> labels = new();
    public List<Pin> pins = new();
}

public sealed class Charm
{
    public int id, cost;
    public string name = "", text = "", pic = "";
    public bool broken;
    public bool? half;
}

public sealed class Charms
{
    public long load; // Save.load of the save this belongs to
    public int slots, used;
    public bool over;
    public List<int> equipped = new();
    public List<Charm> owned = new();
}

public sealed class Group
{
    public string id = "";
    public double got, of;
}

public sealed class Finds
{
    public long load;
    public double percent;
    public List<Group> groups = new();
    public List<string> grubs = new(), shards = new(), vessels = new(), visited = new();
    public int shardPieces, vesselPieces, grubGifts, ore, nail;
    public bool nailsmith, grubfather;
}

public sealed class Creature
{
    public string id = "", name = "", text = "", pic = "";
    public string? note; // only once it was earned
}

public sealed class Journal
{
    public long load; // Save.load of the save this belongs to
    public bool has; // the journal is carried
    public List<Creature> list = new();
}

public sealed class Kills
{
    public long load;
    public Dictionary<string, int> left = new();
}
