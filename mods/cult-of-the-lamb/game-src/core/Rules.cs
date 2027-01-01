using System.Text;

namespace CultOfTheLambCompanion;

#nullable enable

/// <summary>What the game holds about how a follower feels, in its own units: 0 to 100, except starvation, 0 to 75.</summary>
public struct Body
{
    /// <summary>The game's name for the one big trouble a follower can have at a time: "Dissenter", "Ill", "BecomeStarving" ...</summary>
    public string Curse;
    public float Satiation, Starvation, Rest, Illness;
    public bool Drunk, NoBed, Exhausted;
}

/// <summary>A place on the crusade's map as the game holds it.</summary>
public sealed class RawNode
{
    public int X, Y;
    public double AtX, AtY;
    public string Kind = "";
    public string? Pic;
    public bool Hidden;
    public List<(int X, int Y)> To = new();
}

/// <summary>What may leave the game, and in which words. Nothing here needs the game, so all of it is tested.</summary>
public static class Rules
{
    /// <summary>FollowerInfo.HUNGER_THRESHOLD and TIRED_THRESHOLD: from here on the game itself counts it as a need.</summary>
    const float Hungry = 30, Tired = 20;

    static readonly Dictionary<string, string> Curses = new()
    {
        ["Dissenter"] = "dissenting", ["BecomeStarving"] = "starving", ["Ill"] = "ill", ["Injured"] = "injured", ["Freezing"] = "freezing",
        ["Aflame"] = "burning", ["Overheating"] = "overheating", ["Soaking"] = "soaked",
    };

    /// <summary>The worst first, in the words of TROUBLES in protocol.ts.</summary>
    public static List<string> Troubles(Body body)
    {
        var found = new List<string>();
        if (body.Curse != null && Curses.TryGetValue(body.Curse, out var curse)) found.Add(curse);
        var starving = found.Contains("starving");
        if (!starving && body.Starvation > 0) { starving = true; found.Add("starving"); }
        if (body.Exhausted) found.Add("exhausted");
        if (!starving && body.Satiation <= Hungry) found.Add("hungry");
        if (body.Rest <= Tired) found.Add("tired");
        if (body.NoBed) found.Add("homeless");
        if (body.Drunk) found.Add("drunk");
        return found;
    }

    /// <summary>A share, 0 to 1. Null, with one line in our log, when the number makes no sense.</summary>
    public static double? Share(string what, double value, Action<string> say)
    {
        if (value >= -.05 && value <= 1.5) return Math.Round(Math.Min(1, Math.Max(0, value)), 2);
        say($"left out {what}: {value}");
        return null;
    }

    /// <summary>
    /// The crusade's map as the game shows it. What stands under a question mark there leaves the game without its kind and its
    /// picture, so nothing of it can reach the page. Once the player has been there, it is known.
    /// </summary>
    /// <param name="path">The places the player went through, in order; the last is where they are.</param>
    public static List<Node> Masked(IReadOnlyList<RawNode> all, IReadOnlyList<(int X, int Y)> path)
    {
        var number = new Dictionary<(int, int), int>();
        for (var i = 0; i < all.Count; i++) number[(all[i].X, all[i].Y)] = i;
        var been = new HashSet<(int, int)>(path);
        (int X, int Y)? here = path.Count > 0 ? path[path.Count - 1] : null;
        var next = new HashSet<(int, int)>();
        if (here is { } at && number.TryGetValue(at, out var now)) next.UnionWith(all[now].To);
        return all.Select(raw =>
        {
            var place = (raw.X, raw.Y);
            var known = !raw.Hidden || been.Contains(place);
            return new Node
            {
                x = raw.X, y = raw.Y, at = new[] { Math.Round(raw.AtX, 2), Math.Round(raw.AtY, 2) },
                kind = known ? raw.Kind : null, pic = known ? raw.Pic : null,
                state = place == here ? "here" : been.Contains(place) ? "done" : next.Contains(place) ? "next" : "later",
                to = raw.To.Where(number.ContainsKey).Select(to => number[to]).ToList(),
            };
        }).ToList();
    }

    /// <summary>The game's texts carry marks for its own font: colours, sizes, pictures. The page wants the words.
    /// A red or blue heart stands for the word ("Gain an extra [heart]"), so it stays as a sign. Other pictures only go with a word.</summary>
    public static string Plain(string? text)
    {
        if (string.IsNullOrEmpty(text)) return "";
        var words = new StringBuilder(text!.Length);
        for (var i = 0; i < text.Length; i++)
        {
            var c = text[i];
            if (c == '<')
            {
                var end = text.IndexOf('>', i);
                if (end < 0) { words.Append(c); continue; }
                if (string.Compare(text, i, "<br", 0, 3, StringComparison.OrdinalIgnoreCase) == 0) words.Append(' ');
                else words.Append(Heart(text.Substring(i, end - i)));
                i = end;
            }
            else if (char.IsWhiteSpace(c)) words.Append(' ');
            else if (c < '\uE000' || c > '\uF8FF') words.Append(c); // its icons are letters of the private area
        }
        return string.Join(" ", words.ToString().Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries));
    }

    static string Heart(string mark) => mark switch
    {
        "<sprite name=\"icon_RedHeart\"" or "<sprite name=\"icon_UIHeart\"" or "<sprite name=\"icon_heart\"" => "\u2665",
        "<sprite name=\"icon_HalfRedHeart\"" or "<sprite name=\"icon_heart_half\"" => "\u00BD \u2665",
        "<sprite name=\"icon_BlueHeart\"" or "<sprite name=\"icon_blueheart\"" or "<sprite name=\"icon_UIHeartBlue\"" => "\U0001F499",
        "<sprite name=\"icon_HalfBlueHeart\"" or "<sprite name=\"icon_blueheart_half\"" or "<sprite name=\"icon_UIHeartBlueHalf\"" => "\u00BD \U0001F499",
        _ => "",
    };

    public static string? OrNull(string text) => text.Length == 0 ? null : text;

    /// <summary>Hearts in halves. Null for none, so that the page draws no row of them.</summary>
    public static int? Extra(float hearts) => hearts > 0 && hearts < 1000 ? (int)Math.Ceiling(hearts) : null;

    /// <summary>What the page may say about a failure: the part and the kind of error.</summary>
    public static string ForThePage(string text)
    {
        const string kind = "Exception";
        var end = text.IndexOf(kind, StringComparison.Ordinal);
        if (end >= 0) return text.Substring(0, end + kind.Length);
        return text.Length > 120 ? text.Substring(0, 120) : text;
    }

    /// <summary>Mixes one more value into a fingerprint.</summary>
    public static int Mix(int print, int more) => unchecked(print * 31 + more);

    /// <summary>The same for the same text in every run, which string.GetHashCode does not promise.</summary>
    public static int Print(string? text)
    {
        var print = 17;
        if (text != null) foreach (var c in text) print = Mix(print, c);
        return print;
    }
}
