namespace HollowKnightCompanion;

#nullable enable

/// <summary>The game's own rules, worked out from plain values so they can be tested without the game.</summary>
public static class Rules
{
    /// <summary>GameMap's field for an area, the PlayerData flag that says its map is owned, and the zone it stands for.</summary>
    public static readonly (string Field, string Owned, string Zone)[] Areas =
    {
        ("areaDirtmouth", "hasMap", "TOWN"), ("areaCrossroads", "mapCrossroads", "CROSSROADS"), ("areaGreenpath", "mapGreenpath", "GREEN_PATH"),
        ("areaFungalWastes", "mapFungalWastes", "WASTES"), ("areaCity", "mapCity", "CITY"), ("areaFogCanyon", "mapFogCanyon", "FOG_CANYON"),
        ("areaCrystalPeak", "mapMines", "MINES"), ("areaRestingGrounds", "mapRestingGrounds", "RESTING_GROUNDS"), ("areaDeepnest", "mapDeepnest", "DEEPNEST"),
        ("areaWaterways", "mapWaterways", "WATERWAYS"), ("areaAncientBasin", "mapAbyss", "ABYSS"), ("areaKingdomsEdge", "mapOutskirts", "OUTSKIRTS"),
        ("areaQueensGardens", "mapRoyalGardens", "ROYAL_GARDENS"), ("areaCliffs", "mapCliffs", "CLIFFS"),
    };

    /// <summary>The map area a place belongs to, or null where the game has no map.</summary>
    public static string? MapArea(string? zone) => zone switch
    {
        "ABYSS" => "ABYSS",
        "CITY" or "KINGS_STATION" or "SOUL_SOCIETY" or "LURIENS_TOWER" => "CITY",
        "CLIFFS" => "CLIFFS",
        "CROSSROADS" or "SHAMAN_TEMPLE" => "CROSSROADS",
        "MINES" => "MINES",
        "DEEPNEST" or "BEASTS_DEN" => "DEEPNEST",
        "FOG_CANYON" or "MONOMON_ARCHIVE" => "FOG_CANYON",
        "WASTES" or "QUEENS_STATION" => "WASTES",
        "GREEN_PATH" => "GREEN_PATH",
        "OUTSKIRTS" or "HIVE" or "COLOSSEUM" => "OUTSKIRTS",
        "ROYAL_GARDENS" => "ROYAL_GARDENS",
        "RESTING_GROUNDS" => "RESTING_GROUNDS",
        "TOWN" or "KINGS_PASS" => "TOWN",
        "WATERWAYS" or "GODSEEKER_WASTE" => "WATERWAYS",
        _ => null,
    };

    /// <summary>One axis of a position on the map. Null when the room has no size yet, as between two rooms.</summary>
    public static double? OnMap(double roomCentre, double roomSize, double at, double offset, double sceneSize)
    {
        if (!(sceneSize > 0)) return null;
        var part = Math.Min(1, Math.Max(0, (at + offset) / sceneSize));
        return Math.Round(roomCentre - roomSize / 2 + part * roomSize, 2);
    }

    /// <summary>
    /// A room is on the map when it is part of the bought drawing, or drawn in with the Quill. Two rooms (Mines_20, Ruins1_31) have a
    /// rough drawing the game keeps switched off until they are mapped.
    /// </summary>
    public static bool RoomShown(bool areaOwned, bool onRoughMap, bool switchedOn, bool mapped, bool quill) => areaOwned && ((onRoughMap && switchedOn) || (mapped && quill));

    /// <summary>A pin's kind from its name in the map: "pin_stag_station (7)" is stag_station.</summary>
    public static string? PinKind(string name)
    {
        if (!name.StartsWith("pin_", StringComparison.OrdinalIgnoreCase)) return null;
        var cut = name.IndexOf(" (", StringComparison.Ordinal);
        return (cut < 0 ? name : name[..cut])[4..].Trim().ToLowerInvariant().Replace(' ', '_');
    }

    /// <summary>The PlayerData flag that says this kind of pin was bought.</summary>
    public static string PinFlag(string kind) => kind switch
    {
        "bench" => "hasPinBench",
        "stag_station" => "hasPinStag",
        "tram" => "hasPinTram",
        "spa" => "hasPinSpa",
        "blue_health" => "hasPinCocoon",
        "dream_tree" => "hasPinDreamPlant",
        "black_egg" => "hasPinBlackEgg",
        "backer_ghost" => "hasPinGhost",
        _ => "hasPinShop",
    };

    static readonly (string Group, string Field, double Points)[] Flags = Table(
        ("bosses", "killedFalseKnight hornet1Defeated hornetOutskirtsDefeated killedMantisLord killedMageLord killedDungDefender killedBlackKnight killedInfectedKnight killedMimicSpider killedMegaJellyfish killedTraitorLord killedJarCollector killedBigFly killedMawlek killedHiveKnight", 1),
        ("colosseum", "colosseumBronzeCompleted colosseumSilverCompleted colosseumGoldCompleted", 1),
        ("warriors", "killedGhostAladar killedGhostHu killedGhostXero killedGhostMarkoth killedGhostNoEyes killedGhostMarmu killedGhostGalien", 1),
        ("arts", "hasCyclone hasDashSlash hasUpwardSlash", 1),
        ("abilities", "hasDash hasWalljump hasDoubleJump hasAcidArmour hasSuperDash hasShadowDash hasKingsBrand", 2),
        ("dreamers", "lurienDefeated hegemolDefeated monomonDefeated", 1),
        ("dreamnail", "hasDreamNail dreamNailUpgraded mothDeparted", 1),
        ("grimm", "killedGrimm", 1),
        ("godhome", "hasGodfinder", 1));

    static readonly string[] Pantheons = { "bossDoorStateTier1", "bossDoorStateTier2", "bossDoorStateTier3", "bossDoorStateTier4" };
    public const int CharmCount = 40;

    static (string, string, double)[] Table(params (string Group, string Fields, double Points)[] rows) =>
        rows.SelectMany(r => r.Fields.Split(' ').Select(f => (r.Group, f, r.Points))).ToArray();

    /// <summary>
    /// The game gives charm 36 with its first half (the white fragments set gotCharm_36 at once), but counts it only when both are joined.
    /// </summary>
    static bool Counts(int charm, Func<string, bool> flag, Func<string, int> number) => charm == 36 ? number("royalCharmState") > 2 : flag("gotCharm_" + charm);

    /// <summary>Every field the completion count needs, to test for before the first read.</summary>
    public static IEnumerable<string> CompletionFields() => Flags.Select(f => f.Field).Concat(Pantheons)
        .Concat(new[] { "fireballLevel", "quakeLevel", "screamLevel", "nailSmithUpgrades", "maxHealthBase", "MPReserveMax", "killedNightmareGrimm", "destroyedNightmareLantern", "royalCharmState" })
        .Concat(Enumerable.Range(1, CharmCount).Where(i => i != 36).Select(i => "gotCharm_" + i));

    /// <summary>
    /// The game's completion percentage (112 at most), counted without asking the game: its own method writes to the save data.
    /// </summary>
    /// <param name="pantheon">Whether the pantheon with this field name is completed.</param>
    public static List<Group> Completion(Func<string, bool> flag, Func<string, int> number, Func<string, bool> pantheon)
    {
        var groups = new List<Group>();
        void Add(string id, double got, double of) => groups.Add(new Group { id = id, got = got, of = of });
        foreach (var g in Flags.GroupBy(f => f.Group))
        {
            double got = g.Where(f => flag(f.Field)).Sum(f => f.Points), of = g.Sum(f => f.Points);
            if (g.Key == "grimm") { of++; if (flag("killedNightmareGrimm") || flag("destroyedNightmareLantern")) got++; }
            if (g.Key == "godhome") { of += Pantheons.Length; got += Pantheons.Count(pantheon); }
            Add(g.Key, got, of);
        }
        Add("charms", Enumerable.Range(1, CharmCount).Count(i => Counts(i, flag, number)), CharmCount);
        Add("spells", number("fireballLevel") + number("quakeLevel") + number("screamLevel"), 6);
        Add("nail", number("nailSmithUpgrades"), 4);
        Add("masks", number("maxHealthBase") - 5, 4);
        Add("vessels", number("MPReserveMax") / 33, 3);
        return groups;
    }

    static readonly string[] SlyShards = { "slyShellFrag1", "slyShellFrag2", "slyShellFrag3", "slyShellFrag4" };
    static readonly string[] SlyVessels = { "slyVesselFrag1", "slyVesselFrag2" };

    /// <summary>What was found, as the ids of src/data/things.ts: a room name, or shop:n and seer for bought and given ones.</summary>
    public static (List<string> Shards, List<string> Vessels) Pieces(Func<string, bool> flag, IEnumerable<(string Scene, string Id)> taken)
    {
        var shards = new List<string>();
        var vessels = new List<string>();
        foreach (var (scene, id) in taken)
        {
            if (id == "Heart Piece") shards.Add(scene);
            else if (id == "Vessel Fragment") vessels.Add(scene);
        }
        if (flag("vesselFragStagNest") && !vessels.Contains("Cliffs_03")) vessels.Add("Cliffs_03");
        for (var i = 0; i < SlyShards.Length; i++) if (flag(SlyShards[i])) shards.Add("sly:" + (i + 1));
        for (var i = 0; i < SlyVessels.Length; i++) if (flag(SlyVessels[i])) vessels.Add("sly:" + (i + 1));
        if (flag("dreamReward7")) shards.Add("seer");
        if (flag("dreamReward5")) vessels.Add("seer");
        shards.Sort(StringComparer.Ordinal);
        vessels.Sort(StringComparer.Ordinal);
        return (shards, vessels);
    }

    public static readonly string[] PieceFields = SlyShards.Concat(SlyVessels).Concat(new[] { "vesselFragStagNest", "dreamReward5", "dreamReward7" }).ToArray();

    /// <summary>The endings the game's language file uses for a charm that changed, first match wins.</summary>
    public static string[] CharmKeys(int id, bool broken, bool unbreakable, int royalState, int grimmLevel)
    {
        if (id is 23 or 24 or 25) return broken ? new[] { "_BRK", "_BROKEN", "" } : unbreakable ? new[] { "_G", "" } : new[] { "" };
        if (id == 36) return new[] { royalState >= 4 ? "_C" : royalState == 3 ? "_B" : "_A", "" };
        if (id == 40) return grimmLevel >= 5 ? new[] { "_N", "" } : new[] { "" };
        return new[] { "" };
    }

    /// <summary>Charm 36 is one of two halves until both are joined. The game does not let a half be worn.</summary>
    public static bool IsHalf(int id, int royalState) => id == 36 && royalState < 3;

    /// <summary>The game's picture for charm 36: the Queen's half, the King's half, Kingsoul, Void Heart. Its list of charm pictures has a wrong one.</summary>
    public static string RoyalPicture(int royalState) => royalState switch { <= 1 => "charm_white_left", 2 => "charm_white_right", 3 => "charm_white_full", _ => "charm_black" };

    /// <summary>What the Hunter's Journal tells of a creature. left: how many more must be beaten for the hunter's note.</summary>
    public enum Page { Nothing, Creature, WithNote }

    public static Page Written(bool beaten, int left) => !beaten ? Page.Nothing : left > 0 ? Page.Creature : Page.WithNote;

    /// <summary>The game's text without its markup.</summary>
    public static string Plain(string text) =>
        System.Text.RegularExpressions.Regex.Replace(System.Text.RegularExpressions.Regex.Replace(text, "(<br ?/?>|\\s)+", " "), "<[^>]*>", "").Trim();
}
