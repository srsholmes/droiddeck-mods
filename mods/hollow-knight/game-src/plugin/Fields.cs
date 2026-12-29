using System.Reflection;

namespace HollowKnightCompanion;

#nullable enable

/// <summary>Reads the game's save data by field name, so a renamed field turns off one topic and not the plugin.</summary>
static class Fields
{
    static readonly Dictionary<string, FieldInfo?> Known = new();

    static FieldInfo? Find(string name)
    {
        if (!Known.TryGetValue(name, out var field)) Known[name] = field = typeof(PlayerData).GetField(name, BindingFlags.Public | BindingFlags.Instance);
        return field;
    }

    public static string? Missing(IEnumerable<string> names)
    {
        var missing = names.Where(n => Find(n) == null).ToArray();
        return missing.Length == 0 ? null : "this game version has no " + string.Join(", ", missing.Take(5));
    }

    static object? Get(PlayerData data, string name) => (Find(name) ?? throw new MissingFieldException("PlayerData", name)).GetValue(data);

    public static bool Flag(this PlayerData data, string name) => (bool)Get(data, name)!;
    public static int Number(this PlayerData data, string name) => (int)Get(data, name)!;
    public static string Text(this PlayerData data, string name) => Get(data, name) as string ?? "";
    public static List<string> Names(this PlayerData data, string name) => Get(data, name) as List<string> ?? new();
    public static List<int> Numbers(this PlayerData data, string name) => Get(data, name) as List<int> ?? new();
    public static UnityEngine.Vector3 Point(this PlayerData data, string name) => (UnityEngine.Vector3)Get(data, name)!;
    public static List<UnityEngine.Vector3> Points(this PlayerData data, string name) => Get(data, name) as List<UnityEngine.Vector3> ?? new();

    /// <summary>Adds all these fields to a stamp, lists with everything in them.</summary>
    public static void AddTo(Stamp stamp, PlayerData data, string[] names)
    {
        foreach (var name in names)
        {
            switch (Get(data, name))
            {
                case null: stamp.Add(0); break;
                case bool v: stamp.Add(v); break;
                case int v: stamp.Add(v); break;
                case float v: stamp.Add(v); break;
                case string v: stamp.Add(v); break;
                case UnityEngine.Vector3 v: Add(stamp, v); break;
                case List<string> list: stamp.Add(list.Count); foreach (var v in list) stamp.Add(v); break;
                case List<int> list: stamp.Add(list.Count); foreach (var v in list) stamp.Add(v); break;
                case List<UnityEngine.Vector3> list: stamp.Add(list.Count); foreach (var v in list) Add(stamp, v); break;
                case BossSequenceDoor.Completion v: stamp.Add(v.completed); break;
                case var v: throw new NotSupportedException($"{name} is a {v.GetType().Name}");
            }
        }
    }

    static void Add(Stamp stamp, UnityEngine.Vector3 v)
    {
        stamp.Add(v.x);
        stamp.Add(v.y);
    }

    /// <summary>A private number of the game's map: the size of the room it uses for the compass.</summary>
    public static float Private(GameMap map, string name) =>
        (float)(typeof(GameMap).GetField(name, BindingFlags.NonPublic | BindingFlags.Instance) ?? throw new MissingFieldException("GameMap", name)).GetValue(map);
}
