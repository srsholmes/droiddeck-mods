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

    /// <summary>A private number of the game's map: the size of the room it uses for the compass.</summary>
    public static float Private(GameMap map, string name) =>
        (float)(typeof(GameMap).GetField(name, BindingFlags.NonPublic | BindingFlags.Instance) ?? throw new MissingFieldException("GameMap", name)).GetValue(map);
}
