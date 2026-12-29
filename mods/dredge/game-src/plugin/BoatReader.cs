using UnityEngine;

namespace DredgeCompanion;

#nullable enable

/// <summary>What is on board: the hold and the net, the pursuits, and the pages of the encyclopedia the player has filled.</summary>
static class BoatReader
{
    static GameManager Game => GameManager.Instance;

    public static IEnumerable<string> Hold(Dictionary<string, Sprite> wanted, Action<Hold> done)
    {
        var hold = new Hold();
        var save = Game.SaveData;
        foreach (var piece in Crate("hold", save.Inventory, wanted, hold)) yield return piece;
        if (save.EquippedTrawlNetInstance() is not null && save.GetGridByKey(save.GetCurrentTrawlNetGridKey()) is { } net)
            foreach (var piece in Crate("net", net, wanted, hold)) yield return piece;
        done(hold);
    }

    static IEnumerable<string> Crate(string kind, SerializableGrid grid, Dictionary<string, Sprite> wanted, Hold hold)
    {
        if (grid?.Grid == null || grid.GridConfiguration == null) throw new InvalidOperationException(kind + " is not laid out yet");
        var crate = new Crate { kind = kind };
        for (var y = 0; y < grid.Grid.GetLength(1); y++)
        {
            var row = "";
            for (var x = 0; x < grid.Grid.GetLength(0); x++)
            {
                var cell = grid.Grid[x, y];
                row += cell == null || cell.IsHidden || cell.acceptedItemType == ItemType.NONE ? '.' : cell.underlaySpatialItemInstance?.id == "dmg" ? 'x' : '-';
            }
            crate.cells.Add(row);
        }
        yield return "the cells of the " + kind;
        foreach (var item in grid.spatialItems.ToArray())
        {
            var data = item?.GetItemData<SpatialItemData>();
            if (item is null || data == null) { Words.Say("an item in the " + kind + " is unknown to the game"); continue; }
            var packed = new Packed
            {
                pic = "item:" + data.id,
                name = Words.Get(data.itemNameKey),
                kind = data.itemType.HasFlag(ItemType.EQUIPMENT) ? "gear" : data.itemSubtype.HasFlag(ItemSubtype.FISH) ? "fish" : "other",
                turn = item.z,
                cells = Rules.Cells(data.dimensions.Select(d => (d.x, d.y)), item.x, item.y, item.z),
                broken = item.GetIsOnDamagedCell() ? true : null,
            };
            if (data.sprite != null) wanted[packed.pic] = data.sprite;
            if (data.canBeSoldByPlayer && packed.kind != "gear")
            {
                // The encyclopedia says "???" until one was sold; so do we.
                if (Game.SaveData.GetItemTransactionById(data.id)?.sold > 0) packed.worth = (double)Game.ItemManager.GetItemValue(item, ItemManager.BuySellMode.SELL);
                else packed.unsold = true;
            }
            if (item is FishItemInstance fish && data is FishItemData kindOfFish)
            {
                packed.fresh = Rules.Freshness(fish.freshness, Game.GameConfigData.MaxFreshness, fish.isInfected);
                packed.size = Game.ItemManager.GetFormattedFishSizeString(fish.size, kindOfFish);
                packed.trophy = fish.IsTrophySize() ? true : null;
            }
            else if (data.damageMode == DamageMode.DURABILITY && item.GetItemData<DeployableItemData>() is { MaxDurabilityDays: > 0 } tool)
                packed.wear = Rules.Round(Mathf.Clamp01(item.durability / tool.MaxDurabilityDays), .05);
            crate.items.Add(packed);
            yield return "an item";
        }
        hold.grids.Add(crate);
    }

    /// <summary>The journal, by the rules of its own window (QuestDetailWindow.ShowQuestData). That window also clears the "new" dots, so it is not called.</summary>
    public static IEnumerable<string> Quests(Action<Quests> done)
    {
        var journal = Game.UI.JournalWindow as JournalWindow ?? throw new MissingMemberException("no JournalWindow");
        var quests = new Quests { parts = Game.ResearchHelper.TotalPartCount };
        foreach (var entry in Private<JournalWindow, List<QuestEntryUI>>.Read(journal, "questUIEntries").ToArray())
        {
            var data = entry == null ? null : entry.QuestData;
            var state = data == null ? null : Game.QuestManager.GetQuestEntryById(data.name);
            if (data != null && state != null && (state.state == QuestState.STARTED || state.state == QuestState.COMPLETED) && Words.Get(data.titleKey) is { } name)
            {
                var quest = new Quest { name = name, done = state.state == QuestState.COMPLETED, summary = Words.Get(data.summaryKey) };
                if (!quest.done) quest.now = Words.Get(Game.QuestManager.GetQuestStepDataByStepId(state.activeStepId)?.shortActiveKey);
                Steps(data, quest);
                yield return "a pursuit";
                foreach (var part in data.subquests ?? new()) { if (part != null) Steps(part, quest); yield return "part of a pursuit"; }
                quests.list.Add(quest);
            }
            yield return "a line of the journal";
        }
        foreach (var book in Game.SaveData.GetResearchableItemInstances(false))
        {
            if (!book.isActive || book.IsResearchComplete) continue;
            if (Words.Get(book.GetItemData<ItemData>()?.itemNameKey) is { } name) quests.book = new Book { name = name, progress = Rules.Round(Mathf.Clamp01(book.progress), .01) };
        }
        done(quests);
    }

    static void Steps(QuestData data, Quest quest)
    {
        var manager = Game.QuestManager;
        var state = manager.GetQuestEntryById(data.name);
        if (state == null || state.state == QuestState.UNAVAILABLE) return;
        void Add(UnityEngine.Localization.LocalizedString? key, bool complete) { if (Words.Get(key) is { } text) quest.lines.Add(new Line { text = text, done = complete }); }
        foreach (var id in state.completedStepIds)
            if (manager.GetQuestStepDataByStepId(id) is { } step && step != null && !step.hiddenWhenComplete && (step.hideIfThisStepIsComplete == null || !manager.GetIsQuestStepCompleted(step.hideIfThisStepIsComplete.name)))
                Add(step.completedKey, true);
        if (state.state == QuestState.STARTED)
        {
            if (manager.GetQuestStepDataByStepId(state.activeStepId) is { } step && step != null && !step.hiddenWhenActive) Add(step.longActiveKey, false);
        }
        else if (state.state == QuestState.COMPLETED && state.resolutionIndex > 0 && state.resolutionIndex < (data.resolutionKeys?.Length ?? 0)) Add(data.resolutionKeys![state.resolutionIndex], true);
    }

    /// <summary>
    /// What the game's GetDepthString says. That one also looks up a limit the fish does not have, and stops with an error when
    /// what is stored there means nothing (Blue Mackerel).
    /// </summary>
    static string? Depth(HarvestableItemData fish)
    {
        var bands = Game.GameConfigData.DepthBands;
        Vector2 from = default, to = default;
        if ((fish.HasMinDepth && !bands.TryGetValue(fish.MinDepth, out from)) || (fish.HasMaxDepth && !bands.TryGetValue(fish.MaxDepth, out to))) return null;
        string Say(float metres) => Game.ItemManager.GetFormattedDepthString(metres);
        return fish.HasMinDepth ? fish.HasMaxDepth ? Say(from.x) + " - " + Say(to.y) : Say(from.x) + " +" : fish.HasMaxDepth ? "0 - " + Say(to.y) : null;
    }

    /// <summary>Only fish the player has caught. Nothing tells how many there are.</summary>
    public static IEnumerable<string> Fish(Dictionary<string, Sprite> wanted, Action<Fishes> done)
    {
        var fishes = new Fishes();
        var here = GameReader.Here();
        var caught = Game.SaveData.caughtFishCounts.Where(c => c.Value > 0).Select(c => c.Key).ToArray();
        yield return "the list of catches";
        foreach (var id in caught)
        {
            var fish = Game.ItemManager.GetItemDataById<FishItemData>(id);
            if (fish != null && Words.Get(fish.itemNameKey) is { } name)
            {
                var (water, tint) = GameReader.Water(fish.harvestableType);
                var record = Game.SaveData.GetLargestFishRecordById(id);
                var page = new Fish
                {
                    pic = "item:" + id,
                    name = name,
                    text = Words.Get(fish.itemDescriptionKey),
                    zone = GameReader.Zone(fish.zonesFoundIn),
                    water = fish.harvestableType is HarvestableType.NONE or HarvestableType.CRAB ? null : water,
                    depth = Depth(fish),
                    tint = tint,
                    day = fish.Day,
                    night = fish.Night,
                    odd = fish.IsAberration ? true : null,
                    here = (fish.zonesFoundIn & here) != 0 ? true : null,
                    count = Game.SaveData.GetCaughtCountById(id),
                    largest = record > 0 ? Game.ItemManager.GetFormattedFishSizeString(record, fish) : null,
                    trophy = record > Game.GameConfigData.TrophyMaxSize ? true : null,
                };
                if (fish.canBeCaughtByRod) page.gear.Add("rod");
                if (fish.canBeCaughtByPot) page.gear.Add("pot");
                if (fish.canBeCaughtByNet) page.gear.Add("net");
                if (fish.sprite != null) wanted[page.pic] = fish.sprite;
                fishes.list.Add(page);
            }
            yield return "a fish";
        }
        done(fishes);
    }
}
