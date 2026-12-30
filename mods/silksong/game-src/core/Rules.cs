using System.Text.RegularExpressions;

namespace SilksongCompanion;

#nullable enable

public enum RoomLook { None, Rough, Full }

/// <summary>The game's own rules, worked out from plain values so they can be tested without the game.</summary>
public static class Rules
{
    /// <summary>One axis of a position on the map. Null when the room has no size yet, as between two rooms.</summary>
    public static double? OnMap(double roomCentre, double roomSize, double at, double sceneSize)
    {
        if (!(sceneSize > 0) || !Finite(roomCentre, roomSize, at, sceneSize)) return null;
        var part = Math.Min(1, Math.Max(0, at / sceneSize));
        return Math.Round(roomCentre - roomSize / 2 + part * roomSize, 2);
    }

    /// <summary>The game's text without its markup. Empty for a text that does not exist: the game then answers "!!sheet/key!!" or "#!#key#!#".</summary>
    public static string Plain(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return "";
        var plain = Regex.Replace(Regex.Replace(text, "(<br ?/?>|\\s)+", " "), "<[^>]*>", "").Trim();
        return Marked(plain, "!!") || Marked(plain, "#!#") ? "" : plain;
    }

    static bool Marked(string text, string mark) => text.StartsWith(mark, StringComparison.Ordinal) && text.EndsWith(mark, StringComparison.Ordinal);

    public static bool Finite(params double[] all) => all.All(v => !double.IsNaN(v) && !double.IsInfinity(v));

    /// <summary>How a room on a bought map is drawn. start is how the map comes from the mapmaker: 0 without it, 1 roughly, 2 drawn in.</summary>
    /// <param name="known">The player's own map has it: visited, then written down with the Quill.</param>
    public static RoomLook RoomLook(int start, bool known) => known || start == 2 ? SilksongCompanion.RoomLook.Full : start == 1 ? SilksongCompanion.RoomLook.Rough : SilksongCompanion.RoomLook.None;

    /// <summary>A wish that counts: what it has, never more than it needs. need stays out when the game keeps the total to itself.</summary>
    public static Step Step(string name, int have, int need, bool hideTotal, bool money = false) =>
        new() { name = name.Length == 0 ? null : name, have = Math.Max(0, Math.Min(have, need)), need = hideTotal ? null : need, money = money ? true : null };
}
