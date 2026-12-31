using Lamb.UI.Assets;
using MapManager = Map.MapManager;
using NodeType = Map.NodeType;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace CultOfTheLambCompanion;

#nullable enable

/// <summary>
/// Copies what the page needs out of the running game. This class only reads, on the game's own thread. Of the game's own code it
/// calls only what was read and found to change nothing. It stays away from what looks like a read and is not:
/// FollowerBrain.GetOrCreateBrain, WorshipperData.Instance, ObjectivesData.CheckComplete, WarmthBar.WarmthNormalized.
/// </summary>
static class GameReader
{
    public static Action<string> Say = _ => { };

    static double? Share(string what, double value) => Rules.Share(what, value, Say);

    static DataManager Data => DataManager.Instance;

    // Whether a save is open.

    /// <summary>title: no save is open, or the game is still building the world from it.</summary>
    public static string Stage()
    {
        // Loaded stays true when the player goes back to the title. Before it was ever true, DataManager.Instance would make new data.
        if (!SaveAndLoad.Loaded || SceneManager.GetActiveScene().name == Title || Data == null)
        {
            opened = false;
            return "title";
        }
        var players = PlayerFarming.players;
        // Between two places there are no players for a moment: that is not the title.
        if (players != null && players.Count > 0 && players[0] != null) opened = true;
        return opened ? "playing" : "title";
    }

    const string Title = "Main Menu";
    static bool opened;

    /// <summary>Another save is open.</summary>
    public static void Forget()
    {
        NewLanguage(force: true); // a trait's title can hold the cult's name
        shown.Clear();
        pictures.Clear();
        changes++;
    }

    // Pictures: every reader says which ones its part of the page draws.

    static readonly string[] First = { "crusade", "map", "faces", "stores", "traits" };
    static readonly Dictionary<string, List<string>> shown = new();
    static readonly Dictionary<string, Wanted> pictures = new();
    static List<Wanted> wanted = new();
    static int changes, listed = -1;

    static string Picture(string name, Func<Sprite?> sprite)
    {
        if (!pictures.ContainsKey(name)) pictures[name] = new Wanted(name, sprite);
        return name;
    }

    static void Shown(string topic, List<string> now)
    {
        if (shown.TryGetValue(topic, out var was) && was.SequenceEqual(now)) return;
        shown[topic] = now;
        changes++;
    }

    /// <summary>All of them, what matters most now first.</summary>
    public static IReadOnlyList<Wanted> Wanted(out bool changed)
    {
        changed = listed != changes;
        if (!changed) return wanted;
        listed = changes;
        wanted = First.SelectMany(t => shown.TryGetValue(t, out var names) ? names : new()).Distinct().Where(pictures.ContainsKey).Select(n => pictures[n]).ToList();
        return wanted;
    }

    // The cult.

    public static Cult? Cult(int load)
    {
        var data = Data;
        if (data == null) return null;
        var cult = new Cult
        {
            load = load, name = Rules.OrNull(Rules.Plain(data.CultName)), day = TimeManager.CurrentDay, phase = Phase(TimeManager.CurrentPhase),
            time = Share("time", TimeManager.CurrentDayProgress) ?? 0,
        };
        if (cult.phase == null) return null;
        if (data.ShowCultFaith) cult.faith = Share("faith", CultFaithManager.CultFaithNormalised);
        if (data.ShowCultHunger) cult.food = Share("food", HungerBar.HungerNormalized);
        if (data.ShowCultIllness) cult.health = Share("health", IllnessBar.IllnessNormalized);
        if (data.ShowCultWarmth) cult.warmth = Warmth();
        if (data.SeasonsActive) cult.season = SeasonsManager.CurrentSeason == SeasonsManager.Season.Winter ? "winter" : "spring";
        cult.beds = StructureManager.GetTotalHomesCount();
        return cult;
    }

    /// <summary>
    /// As WarmthBar.WarmthNormalized, except that this does not empty and refill the list of buildings the game shares between its own
    /// readers. Null: the furnace is not here, for example during a crusade.
    /// </summary>
    static double? Warmth()
    {
        if (FollowerBrainStats.IsWarmthRitual || FollowerBrainStats.LockedWarmth) return 1;
        var furnace = Interaction_DLCFurnace.Instance;
        var data = furnace == null || furnace.Structure == null ? null : furnace.Structure.Brain?.Data;
        return data == null || data.MaxFuel <= 0 ? null : Share("warmth", (double)data.Fuel / data.MaxFuel);
    }

    static string? Phase(DayPhase phase) => phase switch
    {
        DayPhase.Dawn => "dawn", DayPhase.Morning => "morning", DayPhase.Afternoon => "afternoon", DayPhase.Dusk => "dusk", DayPhase.Night => "night", _ => null,
    };

    // The stores.

    /// <summary>What was there last time, so that a word is only looked up once in a language.</summary>
    static readonly Dictionary<int, string> itemNames = new();
    static string language = "";

    /// <summary>The game keeps its words in the language of the moment. Another one: all are asked for again.</summary>
    static void NewLanguage(bool force = false)
    {
        var now = I2.Loc.LocalizationManager.CurrentLanguage ?? "";
        if (now == language && !force) return;
        language = now;
        itemNames.Clear();
        traits.Clear();
    }

    public static Stores? Stores(int load)
    {
        var items = Data?.items;
        if (items == null) return null;
        NewLanguage();
        var stores = new Stores { load = load };
        foreach (var item in items)
        {
            if (item == null || item.quantity <= 0) continue;
            var type = (InventoryItem.ITEM_TYPE)item.type;
            if (!Enum.IsDefined(typeof(InventoryItem.ITEM_TYPE), type)) continue;
            if (!itemNames.TryGetValue(item.type, out var name)) itemNames[item.type] = name = Rules.Plain(InventoryItem.LocalizedName(type));
            if (name.Length == 0) continue;
            stores.list.Add(new Thing { id = type.ToString(), name = name, count = item.quantity, kind = kinds.TryGetValue(type, out var kind) ? kind : kinds[type] = Kind(type), pic = Picture("item:" + type, () => Icons == null ? null : Icons.GetImage(type)) });
        }
        Shown("stores", stores.list.Select(i => i.pic!).ToList());
        return stores;
    }

    static readonly Dictionary<InventoryItem.ITEM_TYPE, string> kinds = new();

    static string Kind(InventoryItem.ITEM_TYPE type)
    {
        if (type is InventoryItem.ITEM_TYPE.BLACK_GOLD or InventoryItem.ITEM_TYPE.GOLD_NUGGET or InventoryItem.ITEM_TYPE.GOLD_REFINED) return "money";
        if (InventoryItem.AllSeeds.Contains(type)) return "seed";
        if (InventoryItem.IsGiftOrNecklace(type)) return "gift";
        if (InventoryItem.AllFoods.Contains(type) || InventoryItem.IsFish(type) || InventoryItem.IsMeat(type)) return "food";
        return InventoryItem.GetItemCategory(type) is InventoryItem.ITEM_CATEGORIES.LOGS or InventoryItem.ITEM_CATEGORIES.STONES ? "material" : "other";
    }

    static InventoryIconMapping? icons;

    /// <summary>The game's list of item pictures. It has no name to ask for it by, so it is looked for once among what is loaded.</summary>
    static InventoryIconMapping? Icons => icons != null ? icons : icons = Drawings.Loaded<InventoryIconMapping>().FirstOrDefault();

    // The flock.

    static readonly Dictionary<FollowerTrait.TraitType, Trait> traits = new();

    /// <summary>Follower by follower, so that a big flock is spread over some frames.</summary>
    public static IEnumerable<string> Flock(int load, Action<Flock> whole)
    {
        var flock = new Flock { load = load };
        NewLanguage();
        var infos = Data.Followers.ToArray(); // a copy: the game may add one between two frames
        yield return "listing the followers";
        foreach (var info in infos)
        {
            if (info == null) continue;
            flock.list.Add(Follower(info));
            yield return "a follower";
        }
        // As the page lists them: a big flock can need more pictures than there is room for.
        var sorted = flock.list.OrderByDescending(f => f.away == null && f.troubles.Count > 0).ToList();
        Shown("faces", sorted.Select(f => f.pic!).ToList());
        Shown("traits", sorted.SelectMany(f => f.traits ?? new()).Select(t => t.pic!).Distinct().ToList());
        whole(flock);
        yield return "the whole flock";
    }

    static Follower Follower(FollowerInfo info)
    {
        var brain = Brain(info.ID);
        var away = Away(info.ID);
        var level = Math.Max(1, info.XPLevel);
        return new Follower
        {
            id = info.ID, name = Rules.Plain(info.Name), level = level, age = Math.Max(0, info.Age), old = Yes(info.CursedState == Thought.OldAge), child = Yes(info.CursedState == Thought.Child),
            disciple = Yes(info.IsDisciple), married = Yes(info.MarriedToLeader), away = away,
            role = Rules.OrNull(Rules.Plain(FollowerRoleInfo.GetLocalizedName(info.FollowerRole))),
            task = brain == null || away != null ? null : brain.CurrentTaskType.ToString(),
            troubles = Rules.Troubles(new Body
            {
                Curse = info.CursedState.ToString(), Exhausted = info.Exhaustion > 0, Satiation = info.Satiation, Starvation = info.Starvation, Rest = info.Rest, Illness = info.Illness,
                NoBed = info.DwellingID == Dwelling.NO_HOME, Drunk = info.Drunk > 0,
            }),
            food = Share("a follower's food", info.Satiation / FollowerInfo.MAX_SATIATION), rest = Share("a follower's rest", info.Rest / FollowerInfo.MAX_REST),
            health = Share("a follower's health", 1 - info.Illness / FollowerInfo.MAX_ILLNESS), loyalty = Share("a follower's loyalty", info.Adoration / FollowerInfo.MAX_ADORATION),
            // The game never tells that somebody is a spy before the player finds out.
            traits = info.Traits?.Where(t => t != FollowerTrait.TraitType.Spy).Select(t => Trait(t, brain)).ToList(), pic = Face(info),
        };
    }

    static string Face(FollowerInfo info)
    {
        var name = Drawings.FaceName(info);
        if (!pictures.ContainsKey(name)) pictures[name] = new Wanted(name, null, way => Drawings.Face(info, way));
        return name;
    }

    static bool? Yes(bool yes) => yes ? true : null;

    /// <summary>The game makes these itself; asking for one with GetOrCreateBrain could make a new one.</summary>
    static FollowerBrain? Brain(int id)
    {
        foreach (var brain in FollowerBrain.AllBrains)
            if (brain?.Info != null && brain.Info.ID == id) return brain;
        return null;
    }

    static string? Away(int id)
    {
        var data = Data;
        if (data.Followers_Imprisoned_IDs.Contains(id)) return "prison";
        if (data.Followers_OnMissionary_IDs.Contains(id)) return "mission";
        if (data.Followers_Demons_IDs.Contains(id)) return "demon";
        return data.Followers_LeftInTheDungeon_IDs.Contains(id) ? "dungeon" : null;
    }

    static Trait Trait(FollowerTrait.TraitType type, FollowerBrain? brain)
    {
        // This text counts the days this follower has left. Without a brain the game would write the number everyone starts with.
        if (type == FollowerTrait.TraitType.Mutated)
            return new Trait
            {
                name = Rules.Plain(FollowerTrait.GetLocalizedTitle(type)), text = brain == null ? null : Rules.OrNull(Rules.Plain(FollowerTrait.GetLocalizedDescription(type, brain))),
                good = FollowerTrait.IsPositiveTrait(type), pic = Picture("trait:" + type, () => FollowerTrait.GetIcon(type)),
            };
        if (!traits.TryGetValue(type, out var trait))
            traits[type] = trait = new Trait
            {
                name = Rules.Plain(FollowerTrait.GetLocalizedTitle(type)), text = Rules.OrNull(Rules.Plain(FollowerTrait.GetLocalizedDescription(type))),
                good = FollowerTrait.IsPositiveTrait(type), pic = Picture("trait:" + type, () => FollowerTrait.GetIcon(type)),
            };
        return trait;
    }

    // The crusade.

    /// <summary>For the game, None counts as a dungeon too. It is the moment between two places.</summary>
    public static bool Crusading => PlayerFarming.Location != FollowerLocation.None && GameManager.IsDungeon(PlayerFarming.Location);

    public static Crusade? Crusade(int load)
    {
        if (PlayerFarming.Location == FollowerLocation.None) return null; // between two places: as it was
        if (!Crusading)
        {
            Shown("crusade", new()); // their pictures make room
            return new Crusade { load = load };
        }
        var players = PlayerFarming.players?.Where(p => p != null && p.health != null).Select(Player).ToList();
        if (players == null || players.Count == 0) return null; // between two rooms
        Shown("crusade", players.SelectMany(p => new[] { p.weapon?.pic, p.curse?.pic, p.relic?.pic }.Concat(p.cards.Select(c => c.pic))).Where(p => p != null).Select(p => p!).ToList());
        return new Crusade { active = true, load = load, place = Rules.OrNull(Rules.Plain(LocationName())), players = players };
    }

    static string LocationName() => string.IsNullOrEmpty(GameManager.DungeonNameTerm) ? "" : I2.Loc.LocalizationManager.GetTranslation(GameManager.DungeonNameTerm) ?? "";

    static Player Player(PlayerFarming from)
    {
        var hp = from.health;
        var player = new Player
        {
            who = from.isLamb ? "lamb" : "goat", red = Math.Max(0, (int)Math.Ceiling(hp.HP)), redMax = Math.Max(0, (int)Math.Ceiling(hp.totalHP)),
            spirit = Rules.Extra(hp.SpiritHearts), spiritMax = Rules.Extra(hp.TotalSpiritHearts), blue = Rules.Extra(hp.BlueHearts), black = Rules.Extra(hp.BlackHearts),
            fire = Rules.Extra(hp.FireHearts), ice = Rules.Extra(hp.IceHearts),
            weapon = Gear("weapon", from.currentWeapon, from.currentWeaponLevel), curse = Gear("curse", from.currentCurse, from.currentCurseLevel), relic = Relic(from),
        };
        // Not from.playerSpells: that one sets the spells up when they are not yet.
        var spells = from.GetComponent<PlayerSpells>();
        var ammo = spells == null ? null : spells.faithAmmo;
        if (ammo != null && ammo.Total > 0) player.fervour = Share("fervour", ammo.Ammo / ammo.Total);
        foreach (var card in from.RunTrinkets ?? new())
        {
            if (card == null) continue;
            player.cards.Add(new Card
            {
                id = card.CardType.ToString(), name = Rules.Plain(TarotCards.LocalisedName(card.CardType, card.UpgradeIndex)),
                text = Rules.OrNull(Rules.Plain(TarotCards.LocalisedDescription(card.CardType, card.UpgradeIndex, from))), pic = Card(card.CardType),
            });
        }
        return player;
    }

    static string Card(TarotCards.Card card)
    {
        var name = "card:" + card;
        if (!pictures.ContainsKey(name)) pictures[name] = new Wanted(name, null, way => Drawings.Card(card, way));
        return name;
    }

    static Gear? Gear(string what, EquipmentType type, int level)
    {
        if (type is EquipmentType.None or EquipmentType.Invalid) return null;
        var data = EquipmentManager.GetEquipmentData(type);
        if (data == null) return null;
        return new Gear { name = Rules.Plain(data.GetLocalisedTitle()), text = Rules.OrNull(Rules.Plain(data.GetLocalisedDescription())), level = level > 0 ? level : null, pic = Picture(what + ":" + type, () => data.UISprite) };
    }

    static Gear? Relic(PlayerFarming from)
    {
        var type = from.currentRelicType;
        if (type == RelicType.None) return null;
        var data = EquipmentManager.GetRelicData(type);
        if (data == null) return null;
        return new Gear
        {
            name = Rules.Plain(RelicData.GetTitleLocalisation(type)), text = Rules.OrNull(Rules.Plain(RelicData.GetDescriptionLocalisation(type))), pic = Picture("relic:" + type, () => data.UISprite),
            charge = Charge(from.GetComponent<PlayerRelic>()),
        };
    }

    /// <summary>A full one holds the largest number there is.</summary>
    static double? Charge(PlayerRelic? relic)
    {
        if (relic == null || relic.CurrentRelic == null || relic.RequiredChargeAmount <= 0) return null;
        return relic.IsFullyCharged ? 1 : Share("the relic's charge", relic.ChargedAmount / relic.RequiredChargeAmount);
    }

    // The crusade's map.

    /// <summary>Null: between two places.</summary>
    public static Map? Map(int load)
    {
        if (PlayerFarming.Location == FollowerLocation.None) return null;
        var manager = Crusading ? MapManager.Instance : null;
        var map = manager == null || !manager.MapGenerated ? null : manager.CurrentMap;
        var state = new Map { load = load };
        if (map?.nodes == null)
        {
            Shown("map", new());
            return state;
        }
        // Under this fleece the game puts a question mark on every place.
        var blind = Data.PlayerFleece == (int)PlayerFleeceManager.FleeceType.BlindFaith;
        // The game does not draw those without a kind.
        var raw = map.nodes.Where(n => n != null && n.point != null && n.nodeType != NodeType.None).Select(n => new RawNode
        {
            X = n.point.x, Y = n.point.y, AtX = n.position.x, AtY = n.position.y, Kind = n.nodeType.ToString(), Pic = n.blueprint == null ? null : Picture($"node:{n.nodeType}:{n.DungeonLocation}", () => n.blueprint.GetSprite(n.DungeonLocation)), Hidden = n.Hidden || blind,
            To = (n.outgoing ?? new()).Where(p => p != null).Select(p => (p.x, p.y)).ToList(),
        }).ToList();
        state.nodes = Rules.Masked(raw, (map.path ?? new()).Where(p => p != null).Select(p => (p.x, p.y)).ToList());
        Shown("map", state.nodes.Select(n => n.pic).Where(p => p != null).Select(p => p!).Distinct().ToList());
        return state;
    }
}
