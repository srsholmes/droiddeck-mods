using UnityEngine;

namespace DredgeCompanion;

#nullable enable

/// <summary>The small things, read whole in one turn. Reads only: nothing here calls into what the game does when a window opens.</summary>
static class GameReader
{
    static GameManager Game => GameManager.Instance;
    static EncyclopediaConfig? pages;
    static HarvestTypeTagConfig? tags;

    public static bool Playing() => Game != null && Game.IsPlaying && Game.SaveData != null && Game.Player != null && Game.UI != null;

    /// <summary>Another object after another save was loaded.</summary>
    public static object Save() => Game.SaveData;

    public static Now Now()
    {
        var player = Game.Player;
        var docked = player.IsDocked;
        return new Now
        {
            time = Rules.Minute(Game.Time.Time),
            day = Game.Time.Day + 1, // the game counts from 0 and writes from 1
            dawn = Rules.Round(Game.Time.DawnTime, .001),
            dusk = Rules.Round(Game.Time.DuskTime, .001),
            h12 = Game.SettingsSaveData.clockStyle == 0,
            calm = Rules.Round(Mathf.Clamp01(player.Sanity.CurrentSanity), .02),
            hull = Game.PlayerStats.DamageThreshold,
            damage = Game.SaveData.GetNumberOfDamagedSlots(),
            money = (double)Game.SaveData.Funds,
            docked = docked,
            place = docked && player.CurrentDock != null && player.CurrentDock.Data != null ? Words.Get(player.CurrentDock.Data.DockNameKey) : Zone(player.PlayerZoneDetector.GetCurrentZone()),
        };
    }

    public static ZoneEnum Here() => Game.Player.PlayerZoneDetector.GetCurrentZone();

    /// <summary>The encyclopedia's word for a zone. It has none for some mixes of zones, and the game would stop there too.</summary>
    public static string? Zone(ZoneEnum zone)
    {
        if (zone == ZoneEnum.NONE) return null;
        if (pages == null) pages = Resources.FindObjectsOfTypeAll<EncyclopediaConfig>().FirstOrDefault(); // Unity's own null: the game throws it away between two saves
        return pages != null && pages.zoneStrings.TryGetValue(zone, out var name) ? Words.Get(name) : null;
    }

    public static (string? Name, string? Color) Water(HarvestableType kind)
    {
        if (tags == null) tags = Resources.FindObjectsOfTypeAll<HarvestTypeTagConfig>().FirstOrDefault();
        if (tags == null) return (null, null);
        return (tags.stringLookup.TryGetValue(kind, out var key) ? Words.Get(key) : null, tags.colorLookup.TryGetValue(kind, out var color) ? "#" + ColorUtility.ToHtmlStringRGB(color) : null);
    }

    public static Boat Boat()
    {
        var at = Game.Player.transform;
        var spot = ChartReader.OnChart(at.position.x, at.position.z);
        return new Boat { x = spot.x, y = spot.y, heading = Rules.Heading(at.eulerAngles.y) };
    }

    /// <summary>What a player calls caught: at least one in the encyclopedia.</summary>
    public static bool Caught(ItemData item) => item != null && (item is FishItemData ? Game.SaveData.GetCaughtCountById(item.id) > 0 : Game.SaveData.historyOfItemsOwned != null && Game.SaveData.historyOfItemsOwned.Contains(item.id));
}
