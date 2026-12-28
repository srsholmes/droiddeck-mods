namespace DredgeCompanion;

#nullable enable

// The fields are the messages of src/protocol.ts, which says what each means. A null field is left out.
public sealed class Hello { public string exporter = ""; public string? game, unity; }

public sealed class Status
{
    public string stage = "title";
    public Dictionary<string, string> parts = new();
    public Dictionary<string, double> slowest = new();
    public string? error;
}

public sealed class Art { public string stamp = ""; public Dictionary<string, string> pics = new(); }

public sealed class Now
{
    public double time, dawn, dusk, calm;
    public int day, hull, damage;
    public double money;
    public bool h12;
    public string? place;
    public bool? docked;
}

public sealed class Chart
{
    public double w, h;
    public int cols, rows;
    public List<Land> land = new();
    public List<Label> areas = new(), docks = new();
    public List<Spot> piers = new();
}
public sealed class Land { public string pic = ""; public double x, y, w, h; }
public sealed class Label { public string name = "", side = "middle"; public double x, y; }
public class Spot { public double x, y; }

public sealed class Boat { public double x, y; public int heading; }

public sealed class Marks
{
    public List<Pot> pots = new();
    public List<Spot> crosses = new(), wrecks = new(), ooze = new();
    public List<Stamp> stamps = new();
    public List<FishSpot> spots = new();
}
public sealed class Pot : Spot { public bool material; }
public sealed class Stamp : Spot { public int kind; public string? color; }
public sealed class FishSpot : Spot { public string? name, pic; }

public sealed class Hold { public List<Crate> grids = new(); }
public sealed class Crate
{
    public string kind = "";
    /// <summary>One text per row: '.' no cell, '-' a cell, 'x' a broken one.</summary>
    public List<string> cells = new();
    public List<Packed> items = new();
}
public sealed class Packed
{
    public string pic = "", kind = "other";
    public string? name, size, fresh;
    public List<int[]> cells = new();
    public int turn;
    public double? worth;
    public bool? unsold, trophy, broken;
    public double? wear;
}

public sealed class Quests { public List<Quest> list = new(); public Book? book; public int? parts; }
public sealed class Quest { public string name = ""; public string? summary, now; public bool done; public List<Line> lines = new(); }
public sealed class Line { public string text = ""; public bool done; }
public sealed class Book { public string name = ""; public double progress; }

public sealed class Fishes { public List<Fish> list = new(); }
public sealed class Fish
{
    public string pic = "", name = "";
    public string? text, zone, water, depth, largest, tint;
    public bool day, night;
    public bool? odd, trophy, here;
    public List<string> gear = new();
    public int count;
}
