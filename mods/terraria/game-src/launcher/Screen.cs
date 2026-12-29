using System.Runtime.CompilerServices;
using Terraria;

namespace TerrariaCompanion;

#nullable enable

/// <summary>
/// The parts of the game's own screen that the page shows too, hidden the way the game itself does it. Neither place is part of a save
/// or of the game's settings (seen in 1.4.6.2), and a new start of the game begins with the player's own again.
/// </summary>
static class Screen
{
    public const string Map = "map", Health = "health";

    /// <summary>
    /// What the game's Map Style key steps through: 0 off, 1 the small map, 2 a map over the whole screen. Exploring goes on. Main.mapEnabled
    /// is another thing: it is saved, and without it there would be no map to show on the page either. The player's key and the icons beside
    /// the bag still work, so a map that is called back that way stays.
    /// </summary>
    public static Cover<int> MapCover(Action<string> fail) => new("hiding the map", () => true, () => 0, () => Main.mapStyle, style => Main.mapStyle = style, true, fail);

    /// <summary>
    /// Life and mana are drawn by one of several styles; Bars.cs puts in one that draws nothing. Not while the game's options are open: there the
    /// player can step through the styles, which must start from the real one.
    /// </summary>
    public static Cover<object> HealthCover(Action<string> fail) => new("hiding life and mana", MayHideHealth, () => Bars.None, () => Bars.Get(Main.ResourceSetsManager), style => Bars.Set(Main.ResourceSetsManager, style), false, fail);

    static bool MayHideHealth() => !Main.gameMenu && !Main.ingameOptionsWindow;
}
