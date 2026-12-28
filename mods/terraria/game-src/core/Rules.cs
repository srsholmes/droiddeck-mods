namespace TerrariaCompanion;

#nullable enable

/// <summary>Small rules of the game, from plain values so they can be tested without it.</summary>
public static class Rules
{
    /// <summary>The game's clock. Day starts at 4:30 with time 0 and lasts 54,000 ticks; night starts at 19:30.</summary>
    public static int Minutes(bool day, double time) => (int)(((day ? time : time + 54000) / 60 + 4 * 60 + 30) % (24 * 60));

    /// <summary>On a server: only what the best watch shows. Null without one.</summary>
    public static int? ByWatch(int minutes, int watch) => watch switch
    {
        <= 0 => null,
        1 => minutes / 60 * 60,
        2 => minutes / 30 * 30,
        _ => minutes,
    };

    /// <summary>The player's own store a piece of furniture opens, 1 to 4: piggy bank, safe, defender's forge, void vault. 0 for anything else.</summary>
    public static int Bank(int tile) => tile switch { 29 => 1, 97 => 2, 463 => 3, 491 => 4, _ => 0 };

    /// <summary>
    /// The game flags some helpful effects as debuffs too, so that they cannot be clicked away: Werewolf, Merfolk, Paladin's Shield, Cozy Fire,
    /// Heart Lamp, Happy!, Banner, Peace Candle, Star in a Bottle, The Bast Defense, Cerebral Mindtrick.
    /// </summary>
    public static bool Harmful(int buff, bool debuff) => debuff && buff is not (28 or 34 or 43 or 87 or 89 or 146 or 147 or 157 or 158 or 215 or 321);

    public static int InvasionLeft(int left, int start) => start <= 0 ? 0 : Math.Max(0, Math.Min(100, (int)Math.Ceiling(100.0 * left / start)));
}

/// <summary>Who was in a world while the player was there. The game itself only remembers bosses that were killed. Kept until the game closes.</summary>
public sealed class Fought
{
    readonly HashSet<(int World, int Npc)> seen = new();

    public void See(int world, int npc) => seen.Add((world, npc));

    public bool Has(int world, int npc) => seen.Contains((world, npc));
}
