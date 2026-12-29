namespace SilksongCompanion;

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
    public string[]? hidden; // health, money: not drawn by the game now
    public string? error;
    public Save? save; // the open one
}

public sealed class Save
{
    public int slot, played; // played: minutes, when it was opened
    public long load;
}

public sealed class Cocoon
{
    public int rosaries;
    public string? area;
    public double? x, y;
}

public sealed class Hornet
{
    public int health, maxHealth, blue, silk, silkMax, rosaries, shards;
    public bool resting;
    public Cocoon? cocoon;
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

public sealed class Slot
{
    public double x, y; // from the middle of the crest, y up
    public string kind = ""; // red, blue, yellow, skill
    public bool locked;
    public bool? extra;
    public string? tool;
}

public sealed class Tool
{
    public string id = "", name = "", text = "", kind = "", pic = "";
    public int? left, most;
}

public sealed class Crest
{
    public long load; // Save.load of the save this belongs to
    public string name = "", text = "", pic = "";
    public double? x, y, w, h;
    public List<Slot> slots = new();
    public List<Tool> tools = new();
}

public sealed class Step
{
    public string? name;
    public int have;
    public int? need;
    public bool? money;
}

public sealed class Wish
{
    public string id = "", name = "", type = "", color = "", text = "", pic = "";
    public bool main, done, ready;
    public List<Step> steps = new();
}

public sealed class Tasks
{
    public long load; // as in Crest
    public List<Wish> list = new();
}
