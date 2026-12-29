using System.Reflection;
using UnityEngine;

namespace SilksongCompanion;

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
    public static HashSet<string> Names(this PlayerData data, string name) => Get(data, name) as HashSet<string> ?? new();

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
                case Vector2 v: stamp.Add(v.x); stamp.Add(v.y); break;
                case HashSet<string> set: stamp.Add(set.Count); break; // rooms are only ever added
                case var v: throw new NotSupportedException($"{name} is a {v.GetType().Name}");
            }
        }
    }
}
