using System.Text.RegularExpressions;

namespace DredgeCompanion;

#nullable enable

/// <summary>What the mod decides. Nothing here needs the game, so all of it is tested.</summary>
public static class Rules
{
    /// <summary>The cells an item lies on. The same sums as the game's SerializableGrid.GetCellsAffectedByObjectAtPosition; y grows downwards.</summary>
    /// <param name="turn">0, 90, 180 or 270, against the clock.</param>
    public static List<int[]> Cells(IEnumerable<(int X, int Y)> shape, int x, int y, int turn) => shape.Select(c => turn switch
    {
        90 => new[] { x + c.Y, y - c.X },
        180 => new[] { x - c.X, y - c.Y },
        270 => new[] { x - c.Y, y + c.X },
        _ => new[] { x + c.X, y + c.Y },
    }).ToList();

    /// <summary>The words the encyclopedia uses, by the game's own limits.</summary>
    public static string Freshness(double freshness, double most, bool infected) =>
        infected ? "infected" : freshness > most - 1 ? "fresh" : freshness < 1 ? "rotting" : "stale";

    /// <summary>The game's texts carry marks for its own screens: &lt;color&gt;, &lt;sprite&gt;, [b].</summary>
    public static string? Plain(string? text)
    {
        if (text == null) return null;
        var plain = Regex.Replace(Regex.Replace(text, @"<br\s*/?>", "\n"), "<[^<>]*>", "").Trim();
        return plain.Length == 0 || plain.StartsWith("No translation found") ? null : plain;
    }

    /// <summary>Half a unit of the chart: less is not seen, and the message would never stay the same.</summary>
    public static double Round(double value, double step = .5) => Math.Round(Math.Round(value / step) * step, 4);

    /// <summary>The minute the game's clock shows, as a share of the day: it cuts off what has begun and does not round.</summary>
    public static double Minute(double time) => Math.Round(Math.Floor(time * 1440) / 1440, 4);

    /// <summary>0 to 359, in steps of the game's sixteen drawings of the boat.</summary>
    public static int Heading(double degrees) => (int)(Math.Round(degrees / 22.5) % 16 * 22.5 + 360) % 360;

    /// <summary>Which of the sixteen drawings the game shows for a heading.</summary>
    public static int BoatPicture(int heading) => (int)Math.Round(heading / 22.5) % 16;

    /// <summary>Error texts can hold the game's inner names, which tell the story. The log has them, the page does not.</summary>
    public static string ForThePage(string text)
    {
        var kind = Regex.Match(text, @"^(.*?[A-Za-z.]+(?:Exception|Error))");
        return kind.Success ? kind.Groups[1].Value : text.Split('\n')[0];
    }
}
