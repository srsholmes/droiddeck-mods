using System.Reflection;
using Terraria.GameContent.UI.ResourceSets;

namespace TerrariaCompanion;

#nullable enable

/// <summary>
/// The style that draws life and mana. The game keeps the style itself apart from the name it saves (_activeSetConfigKey), and only the first
/// is changed here, so the player's choice stays in the settings file. The breath bar and the effects are drawn elsewhere and stay.
/// </summary>
static class Bars
{
    public static readonly object None = new Nothing();
    static readonly FieldInfo active = typeof(PlayerResourceSetsManager).GetField("_activeSet", BindingFlags.Instance | BindingFlags.NonPublic)
        ?? throw new MissingFieldException("PlayerResourceSetsManager", "_activeSet");

    public static object Get(PlayerResourceSetsManager styles) => active.GetValue(styles) ?? throw new InvalidOperationException("no style for life and mana yet");
    public static void Set(PlayerResourceSetsManager styles, object style) => active.SetValue(styles, style);

    sealed class Nothing : IPlayerResourcesDisplaySet
    {
        public string NameKey => "Default";
        public string ConfigKey => "Default";
        public void Draw() { }
        public void TryToHover() { }
    }
}
