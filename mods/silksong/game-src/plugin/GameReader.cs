using GlobalEnums;
using TeamCherry.Localization;
using UnityEngine;

namespace SilksongCompanion;

#nullable enable

/// <summary>
/// Copies what the page needs out of the running game. This class only reads. It stays away from what looks like a read and is not:
/// CollectableItemManager.GetCollectedItems and QuestManager.GetAcceptedQuests fill caches the game's own screens use, and GameMap.SetupMap
/// and TryOpenQuickMap change the map, see MapReader. (Learned from SilksongAndroid's notes on its second screen.)
/// </summary>
static class GameReader
{
    public static readonly string[] HornetFields = { "health", "maxHealth", "healthBlue", "silk", "geo", "ShellShards", "atBench", "HeroCorpseScene", "HeroCorpseMoneyPool", "HeroDeathScenePos", "HeroDeathSceneSize" };
    public static readonly string[] HereFields = Array.Empty<string>();
    public static readonly string[] MapFields = { "mapAllRooms", "hasQuill", "scenesMapped" };
    public static readonly string[] CrestFields = { "CurrentCrestID", "UnlockedExtraBlueSlot", "UnlockedExtraYellowSlot" };

    /// <summary>Null at the title screen and while the game starts. PlayerData exists there too, but belongs to nobody.</summary>
    public static GameManager? Playing()
    {
        var gm = GameManager.UnsafeInstance;
        if (gm == null || gm.playerData == null || gm.hero_ctrl == null) return null;
        return gm.GameState is GameState.INACTIVE or GameState.MAIN_MENU or GameState.PRIMER ? null : gm;
    }

    static double Round(double v) => Math.Round(v, 2);

    static string Text(LocalisedString words) => words.IsEmpty ? "" : Rules.Plain(words.ToString());

    public static Hornet Hornet(GameManager gm)
    {
        var d = gm.playerData;
        return new Hornet
        {
            health = Math.Max(0, d.Number("health")), maxHealth = d.CurrentMaxHealth, blue = d.Number("healthBlue"), silk = d.Number("silk"), silkMax = d.CurrentSilkMax,
            rosaries = d.Number("geo"), shards = d.Number("ShellShards"), resting = d.Flag("atBench"), cocoon = MapReader.Cocoon(gm),
        };
    }

    // Crest and tools.
    static string Kind(ToolItemType type) => type switch { ToolItemType.Red => "red", ToolItemType.Blue => "blue", ToolItemType.Yellow => "yellow", _ => "skill" };

    static readonly (string Id, string Flag, ToolItemType Type)[] Extra = { ("Defend1", "UnlockedExtraBlueSlot", ToolItemType.Blue), ("Explore1", "UnlockedExtraYellowSlot", ToolItemType.Yellow) };

    public static Crest? Crest(GameManager gm, long load)
    {
        var d = gm.playerData;
        var worn = ToolItemManager.GetCrestByName(d.Text("CurrentCrestID"));
        if (worn == null) return null;
        var crest = new Crest { load = load, name = Text(worn.DisplayName), text = Text(worn.Description), pic = "crest:" + worn.name };
        if (worn.CrestSprite != null)
        {
            var box = worn.CrestSprite.bounds;
            (crest.x, crest.y, crest.w, crest.h) = (Round(box.center.x), Round(box.center.y), Round(box.size.x), Round(box.size.y));
        }
        var saved = d.ToolEquips.GetData(worn.name).Slots;
        var slots = worn.Slots ?? Array.Empty<ToolCrest.SlotInfo>();
        for (var i = 0; i < slots.Length; i++)
        {
            var kept = saved != null && i < saved.Count ? saved[i] : default;
            crest.slots.Add(new Slot
            {
                x = Round(slots[i].Position.x), y = Round(slots[i].Position.y), kind = Kind(slots[i].Type), locked = slots[i].IsLocked && !kept.IsUnlocked,
                tool = string.IsNullOrEmpty(kept.EquippedTool) ? null : kept.EquippedTool,
            });
        }
        foreach (var (id, flag, type) in Extra)
        {
            if (!d.Flag(flag)) continue;
            var tool = d.ExtraToolEquips.GetData(id).EquippedTool;
            crest.slots.Add(new Slot { kind = Kind(type), extra = true, tool = string.IsNullOrEmpty(tool) ? null : tool });
        }
        // Once everything was taken from Hornet, the game shows no tools either.
        foreach (var tool in MapReader.Bare(gm) ? Array.Empty<ToolItem>() : ToolItemManager.GetAllTools())
        {
            if (tool == null || !tool.IsUnlockedNotHidden) continue;
            var limited = tool.DisplayAmountText; // where the game shows a number too
            crest.tools.Add(new Tool
            {
                id = tool.name, name = Text(tool.DisplayName), text = Text(tool.Description), kind = Kind(tool.Type), pic = ToolKey(tool),
                left = limited ? Math.Max(0, tool.SavedData.AmountLeft) : null, most = limited ? ToolItemManager.GetToolStorageAmount(tool) : null,
            });
        }
        return crest;
    }

    /// <summary>By its picture: a tool can change how it looks.</summary>
    static string ToolKey(ToolItem tool) => tool.InventorySpriteBase == null ? "" : "tool:" + tool.InventorySpriteBase.name;

    public static void CrestStamp(GameManager gm, Stamp stamp)
    {
        var d = gm.playerData;
        stamp.Add((int)Language.CurrentLanguage());
        stamp.Add(MapReader.Bare(gm));
        var worn = ToolItemManager.GetCrestByName(d.Text("CurrentCrestID"));
        stamp.Add(worn == null || worn.CrestSprite == null ? 0 : worn.CrestSprite.GetInstanceID());
        if (d.ToolEquips.GetData(d.Text("CurrentCrestID")).Slots is { } slots)
            foreach (var slot in slots) { stamp.Add(slot.EquippedTool); stamp.Add(slot.IsUnlocked); }
        foreach (var (id, _, _) in Extra) stamp.Add(d.ExtraToolEquips.GetData(id).EquippedTool);
        foreach (var tool in ToolItemManager.GetAllTools())
        {
            if (tool == null) continue;
            var data = tool.SavedData;
            stamp.Add(tool.IsUnlockedNotHidden);
            stamp.Add(tool.DisplayAmountText ? ToolItemManager.GetToolStorageAmount(tool) : -1);
            stamp.Add(data.AmountLeft);
            stamp.Add(tool.InventorySpriteBase == null ? 0 : tool.InventorySpriteBase.GetInstanceID());
        }
    }

    // Tasks.
    /// <summary>What the player took on, in the game's own order. One that was not taken on is never sent.</summary>
    static IEnumerable<BasicQuestBase> Accepted() => QuestManager.GetAllQuests().Where(q => q != null && q.IsAccepted && !q.IsHidden);

    public static Tasks Tasks(GameManager gm, long load)
    {
        var tasks = new Tasks { load = load };
        foreach (var quest in Accepted())
        {
            var full = quest as FullQuestBase;
            var type = quest.QuestType;
            var done = full != null && full.IsCompleted;
            var task = new Wish
            {
                id = quest.name, name = Text(quest.DisplayName), text = Rules.Plain(quest.GetDescription(BasicQuestBase.ReadSource.Inventory)), done = done, main = quest is MainQuest && !done,
                ready = Ready(full), type = type == null ? "" : Rules.Plain(type.DisplayName), pic = type == null || type.Icon == null ? "" : "task:" + type.Icon.name,
                color = type == null || type.TextColor.a < 0.1f || type.TextColor.maxColorComponent < 0.1f ? "#E8DCD0" : "#" + ColorUtility.ToHtmlStringRGB(type.TextColor),
            };
            // The game shows a count only for some, and hides the total of others.
            if (full != null && !done && full.ListCounterType != FullQuestBase.ListCounterTypes.None)
                foreach (var (target, count) in full.TargetsAndCounters)
                    if (target.Count > 0) task.steps.Add(Rules.Step(TargetName(target, count), count, target.Count, full.HideMax, target.Counter is QuestTargetCurrency));
            // The steps of a main task are tasks of their own, which the game lists below it.
            if (quest is MainQuest main && !done && !main.IsAnyAltTargetsComplete)
                foreach (var part in main.SubQuests ?? Array.Empty<SubQuest>())
                    if (part != null && part.GetCurrent() is { } now) task.steps.Add(Rules.Step(Text(now.DisplayName), now.IsCompleted ? 1 : 0, 1, false));
            tasks.list.Add(task);
        }
        return tasks;
    }

    /// <summary>Only for what the game counts in its own list. It also calls a task complete that asks for nothing it counts, like going somewhere.</summary>
    static bool Ready(FullQuestBase? quest) => quest != null && !quest.IsCompleted && MapReader.Private<FullQuestBase.ListCounterTypes>(quest, "listCounterType") != FullQuestBase.ListCounterTypes.None && quest.TargetsAndCounters.Any(t => t.target.Count > 0) && quest.CanComplete;

    /// <summary>The name of a thing the player has none of yet may be news to them. Counters without a name of their own complain in the game's log when asked.</summary>
    static string TargetName(FullQuestBase.QuestTarget target, int count) =>
        !target.ItemName.IsEmpty ? Text(target.ItemName) : target.Counter == null || count == 0 || !HasName(target.Counter.GetType()) ? "" : Rules.Plain(target.Counter.GetPopupName());

    static readonly Dictionary<Type, bool> named = new();

    static bool HasName(Type counter)
    {
        if (!named.TryGetValue(counter, out var has)) named[counter] = has = counter.GetMethod("GetPopupName", Type.EmptyTypes)?.DeclaringType != typeof(SavedItem);
        return has;
    }

    public static void TasksStamp(GameManager gm, Stamp stamp)
    {
        stamp.Add((int)Language.CurrentLanguage());
        foreach (var quest in Accepted())
        {
            stamp.Add(quest.name);
            if (quest is not FullQuestBase full) continue;
            stamp.Add(full.IsCompleted);
            stamp.Add(full.CanComplete);
            foreach (var count in full.Counters) stamp.Add(count);
            if (quest is MainQuest { SubQuests: { } parts }) foreach (var part in parts) if (part != null) { stamp.Add(part.GetCurrent().name); stamp.Add(part.GetCurrent().IsCompleted); }
        }
    }

    /// <summary>How a tool looks empty, full or switched. Where that cannot be read, Need asks for a look once it is there.</summary>
    static Sprite?[] Looks(ToolItem tool)
    {
        var names = tool switch
        {
            ToolItemStates => new[] { "fullState", "usableEmptyState", "emptyState" },
            ToolItemToggleState => new[] { "offState", "onState" },
            ToolItemCycleState => new[] { "states" },
            ToolItemLerpStates => new[] { "fullState", "states", "emptyState" },
            _ => Array.Empty<string>(),
        };
        try
        {
            return names.Select(n => MapReader.Private<object>(tool, n)).SelectMany(s => s is Array all ? all.Cast<object>() : new[] { s })
                .Where(s => s != null).Select(s => (Sprite?)MapReader.Private<Sprite>(s, "InventorySprite")).ToArray();
        }
        catch (Exception) { return Array.Empty<Sprite?>(); }
    }

    /// <summary>Without them the page draws its own. A display that has changed must not cost all the other pictures.</summary>
    static (string, tk2dBaseSprite?)[] HudIcons()
    {
        try { return Hud.Icons().ToArray(); }
        catch (Exception) { return Array.Empty<(string, tk2dBaseSprite?)>(); }
    }

    // Pictures. What matters most comes first, in case the sheets fill up; then area by area, because the page only loads the sheets it draws from.
    public static IEnumerable<Picture> Pictures(GameManager gm)
    {
        var found = new Dictionary<string, Picture>();
        void Add(int rank, string key, Sprite? sprite, Color? tint = null, bool tight = false)
        {
            if (sprite != null && sprite.texture != null && !found.ContainsKey(key)) found[key] = new Picture(key, sprite, tint ?? Color.white, rank, Tight: tight);
        }
        MapReader.Pictures(gm, (area, key, sprite, tint) => Add(2 + area, key, sprite, tint, true), (key, sprite) => Add(0, key, sprite));
        foreach (var (key, icon) in HudIcons().Append(("ui:hornet", MapReader.Compass(gm))))
            if (icon != null && icon.GetCurrentSpriteDef() is { } shape && shape.Valid) found[key] = new Picture(key, null, Color.white, 0, shape);
        foreach (var crest in ToolItemManager.GetAllCrests()) if (crest != null) Add(1, "crest:" + crest.name, crest.CrestSprite);
        foreach (var tool in ToolItemManager.GetAllTools()) if (tool != null)
            {
                Add(1, ToolKey(tool), tool.InventorySpriteBase);
                foreach (var look in Looks(tool)) if (look != null) Add(1, "tool:" + look.name, look);
            }
        foreach (var quest in QuestManager.GetAllQuests())
            if (quest != null && quest.QuestType is { } type && type != null && type.Icon != null) Add(1, "task:" + type.Icon.name, type.Icon);
        foreach (var list in Resources.FindObjectsOfTypeAll<SaveSlotBackgrounds>())
            foreach (MapZone zone in Enum.GetValues(typeof(MapZone))) Add(1000, "area:" + zone, list.GetBackground(zone)?.BackgroundImage);
        return found.Values;
    }
}
