using TeamCherry.Localization;
using UnityEngine;

namespace HollowKnightCompanion;

#nullable enable

/// <summary>
/// Copies what the page needs out of the running game. This class only reads: it calls no game method that changes something, which rules out
/// GameMap.SetupMap, PlayerData.CountGameCompletion and the "instance" properties that create what is missing.
/// </summary>
sealed class GameReader
{
    public static readonly string[] KnightFields = { "health", "maxHealth", "healthBlue", "MPCharge", "maxMP", "MPReserve", "MPReserveMax", "geo", "atBench", "shadeScene", "shadeMapZone", "shadeMapPos", "geoPool" };
    public static readonly string[] HereFields = { "equippedCharm_2" };
    public static readonly string[] MapFields = Rules.Areas.Select(a => a.Owned)
        .Concat(new[] { "bench", "stag_station", "tram", "spa", "blue_health", "dream_tree", "black_egg", "backer_ghost", "sly" }.Select(Rules.PinFlag))
        .Concat(new[] { "hasQuill", "mapAllRooms", "scenesMapped", "scenesVisited", "scenesEncounteredBench", "scenesEncounteredCocoon", "scenesEncounteredDreamPlant", "scenesEncounteredDreamPlantC",
            "scenesGrubRescued", "legEaterLeft", "hasPinGrub", "hasPinGuardian", "lurienDefeated", "monomonDefeated", "hegemolDefeated", "dreamGateScene", "dreamgateMapPos",
            "placedMarkers_b", "placedMarkers_r", "placedMarkers_y", "placedMarkers_w" }).Distinct().ToArray();
    public static readonly string[] CharmFields = new[] { "charmSlots", "charmSlotsFilled", "overcharmed", "equippedCharms", "royalCharmState", "grimmChildLevel", "brokenCharm_23", "brokenCharm_24", "brokenCharm_25",
            "fragileHealth_unbreakable", "fragileGreed_unbreakable", "fragileStrength_unbreakable" }
        .Concat(Enumerable.Range(1, Rules.CharmCount).SelectMany(i => new[] { "gotCharm_" + i, "charmCost_" + i })).ToArray();
    static readonly (string Flag, string Zone)[] Visited =
    {
        ("visitedDirtmouth", "TOWN"), ("visitedCrossroads", "CROSSROADS"), ("visitedGreenpath", "GREEN_PATH"), ("visitedFungus", "WASTES"), ("visitedRuins", "CITY"), ("visitedFogCanyon", "FOG_CANYON"),
        ("visitedMines", "MINES"), ("visitedRestingGrounds", "RESTING_GROUNDS"), ("visitedDeepnest", "DEEPNEST"), ("visitedWaterways", "WATERWAYS"), ("visitedAbyss", "ABYSS"), ("visitedOutskirts", "OUTSKIRTS"),
        ("visitedRoyalGardens", "ROYAL_GARDENS"), ("visitedCliffs", "CLIFFS"),
    };
    public static readonly string[] FindsFields = Rules.CompletionFields().Concat(Rules.PieceFields).Concat(Visited.Select(v => v.Flag))
        .Concat(new[] { "scenesGrubRescued", "grubsCollected", "grubRewards", "heartPieces", "vesselFragments", "ore", "metNailsmith", "scenesVisited" }).ToArray();

    /// <summary>Null at the title screen and while the game starts. PlayerData exists there too, but belongs to nobody.</summary>
    public static GameManager? Playing()
    {
        var gm = GameManager.UnsafeInstance;
        if (gm == null || gm.playerData == null || gm.hero_ctrl == null) return null;
        var state = (int)gm.gameState;
        return state is 0 or 1 or 8 ? null : gm; // INACTIVE, MAIN_MENU, PRIMER
    }

    public static Knight Knight(GameManager gm)
    {
        var d = gm.playerData;
        var knight = new Knight
        {
            health = d.Number("health"), maxHealth = d.Number("maxHealth"), blue = d.Number("healthBlue"), soul = d.Number("MPCharge"), soulMax = d.Number("maxMP"),
            reserve = d.Number("MPReserve"), reserveMax = d.Number("MPReserveMax"), geo = d.Number("geo"), resting = d.Flag("atBench"),
        };
        var scene = d.Text("shadeScene");
        if (scene.Length > 0 && scene != "None")
        {
            knight.shade = new Shade { geo = d.Number("geoPool"), area = AreaName(d.Text("shadeMapZone")) };
            (knight.shade.x, knight.shade.y) = OnMap(d.Point("shadeMapPos"));
        }
        return knight;
    }

    /// <summary>The game writes 0,0 or -10000 for "nowhere".</summary>
    static (double?, double?) OnMap(Vector3 p) => p.x < -9000 || (p.x == 0 && p.y == 0) ? (null, null) : (Round(p.x), Round(p.y));
    static double Round(double v) => Math.Round(v, 2);

    static string? AreaName(string? zone)
    {
        if (string.IsNullOrEmpty(zone) || !Language.Has(zone, "Map Zones")) return null;
        var name = Rules.Plain(Language.Get(zone, "Map Zones"));
        return name.Length == 0 ? null : name;
    }

    static GameMap? Map(GameManager gm) => gm.gameMap == null ? null : gm.gameMap.GetComponent<GameMap>();

    static GameObject? Area(GameMap map, string field) => typeof(GameMap).GetField(field)?.GetValue(map) as GameObject;

    static Transform? Child(Transform parent, string name)
    {
        for (var i = 0; i < parent.childCount; i++) if (parent.GetChild(i).name == name) return parent.GetChild(i);
        return null;
    }

    public static Here? Here(GameManager gm)
    {
        if (gm.sm == null) return null; // between two rooms
        var map = Map(gm);
        var inside = map != null && map.inRoom;
        var place = gm.GetCurrentMapZone();
        var zone = inside ? map!.doorMapZone : place;
        var scene = inside ? map!.doorScene : gm.sceneName;
        var area = Rules.MapArea(zone);
        var here = new Here { zone = area ?? zone, area = AreaName(place), scene = scene, compass = gm.playerData.Flag("equippedCharm_2"), mappable = area != null };
        if (map == null || area == null) return here;
        var parent = Area(map, Rules.Areas.First(a => a.Zone == area).Field);
        var room = parent == null ? null : Child(parent.transform, scene);
        var picture = room == null ? null : room.GetComponent<SpriteRenderer>();
        if (picture == null || picture.sprite == null) return here;
        var size = picture.sprite.bounds.size;
        var centre = parent!.transform.localPosition + room!.localPosition;
        var hero = gm.hero_ctrl.transform.position;
        here.x = Rules.OnMap(centre.x, size.x, inside ? map.doorX : hero.x, inside ? map.doorOriginOffsetX : Fields.Private(map, "originOffsetX"), inside ? map.doorSceneWidth : Fields.Private(map, "sceneWidth"));
        here.y = Rules.OnMap(centre.y, size.y, inside ? map.doorY : hero.y, inside ? map.doorOriginOffsetY : Fields.Private(map, "originOffsetY"), inside ? map.doorSceneHeight : Fields.Private(map, "sceneHeight"));
        return here;
    }

    /// <summary>What the game's own map would show now. Rooms the player has not mapped are left out here, not on the page.</summary>
    public static MapState? MapState(GameManager gm)
    {
        var map = Map(gm);
        if (map == null) return null;
        var d = gm.playerData;
        HashSet<string> Set(string name) => new(d.Names(name));
        HashSet<string> mapped = Set("scenesMapped"), visited = Set("scenesVisited"), benches = Set("scenesEncounteredBench"), cocoons = Set("scenesEncounteredCocoon"),
            trees = Set("scenesEncounteredDreamPlant"), treesDone = Set("scenesEncounteredDreamPlantC"), rescued = Set("scenesGrubRescued");
        bool all = d.Flag("mapAllRooms"), quill = d.Flag("hasQuill"), grubs = d.Flag("hasPinGrub"), dreamers = d.Flag("hasPinGuardian");
        var state = new MapState { hasMap = d.Flag("hasMap"), quill = quill };
        void Add(string kind, Vector3 at) => state.pins.Add(new Pin { kind = kind, x = Round(at.x), y = Round(at.y) });

        foreach (var (field, owned, zone) in Rules.Areas)
        {
            var area = Area(map, field);
            if (area == null) throw new MissingFieldException("GameMap", field);
            if (!state.hasMap || !d.Flag(owned)) continue;
            state.zones.Add(zone);
            var at = area.transform.localPosition;
            for (var i = 0; i < area.transform.childCount; i++)
            {
                var child = area.transform.GetChild(i);
                var place = at + child.localPosition;
                if (child.name.StartsWith("Area Name", StringComparison.Ordinal))
                {
                    if (state.labels.All(l => l.zone != zone)) state.labels.Add(new Label { zone = zone, name = AreaName(zone) ?? "" });
                    continue;
                }
                if (child.name == "Grub Pins")
                {
                    if (!grubs) continue;
                    for (var g = 0; g < child.childCount; g++)
                    {
                        var pin = child.GetChild(g);
                        var count = pin.name == "Ruins2_11" ? GrubsInTower(gm) : rescued.Contains(pin.name) ? 1 : 0;
                        if (count < (pin.name == "Ruins2_11" ? 3 : 1)) Add("grub", place + pin.localPosition);
                    }
                    continue;
                }
                var picture = child.GetComponent<SpriteRenderer>();
                if (picture == null || picture.sprite == null) continue;
                var rough = child.GetComponent<RoughMapRoom>();
                var known = all || mapped.Contains(child.name);
                if (!Rules.RoomShown(true, rough != null, child.gameObject.activeSelf, known, quill || all)) continue;
                var full = rough == null || known;
                var sprite = full && rough != null && rough.fullSprite != null ? rough.fullSprite : picture.sprite;
                var size = sprite.bounds.size;
                state.rooms.Add(new Room
                {
                    id = child.name, zone = zone, pic = RoomKey(child.name, zone, full), color = "#" + ColorUtility.ToHtmlStringRGB(picture.color),
                    x = Round(place.x), y = Round(place.y), w = Round(size.x * child.localScale.x), h = Round(size.y * child.localScale.y), full = full,
                });
                for (var p = 0; p < child.childCount; p++)
                {
                    var pin = child.GetChild(p);
                    var kind = Rules.PinKind(pin.name);
                    if (kind == null || !d.Flag(Rules.PinFlag(kind))) continue;
                    var seen = kind switch
                    {
                        "bench" => benches.Contains(child.name),
                        "blue_health" => cocoons.Contains(child.name),
                        "dream_tree" => trees.Contains(child.name) && !treesDone.Contains(child.name),
                        "leg_eater" => visited.Contains(child.name) && !d.Flag("legEaterLeft"),
                        _ => visited.Contains(child.name),
                    };
                    if (seen) Add(kind, place + pin.localPosition);
                }
            }
        }
        if (!state.hasMap) return state;
        if (dreamers && map.dreamerPins != null)
        {
            foreach (var (name, done) in new[] { ("Pin_Watcher", "lurienDefeated"), ("Pin_Teacher", "monomonDefeated"), ("Pin_Beast", "hegemolDefeated") })
            {
                var pin = d.Flag(done) ? null : Child(map.dreamerPins.transform, name);
                if (pin != null) Add(name.Substring(4).ToLowerInvariant(), map.dreamerPins.transform.localPosition + pin.localPosition);
            }
        }
        foreach (var colour in new[] { "b", "r", "y", "w" }) foreach (var p in d.Points("placedMarkers_" + colour)) Add("marker_" + colour, p);
        var gate = d.Point("dreamgateMapPos");
        if (d.Text("dreamGateScene").Length > 0 && OnMap(gate).Item1 != null) Add("dream_gate", gate);
        return state;
    }

    // What the three big topics are made of besides their fields of PlayerData.
    public static void MapStamp(GameManager gm, Stamp stamp)
    {
        var map = Map(gm);
        stamp.Add(map == null ? 0 : map.GetInstanceID());
        stamp.Add((int)Language.CurrentLanguage());
        stamp.Add(GrubsInTower(gm));
    }

    public static void CharmsStamp(GameManager gm, Stamp stamp)
    {
        stamp.Add(CharmIconList.Instance != null);
        stamp.Add((int)Language.CurrentLanguage());
    }

    public static void FindsStamp(GameManager gm, Stamp stamp)
    {
        stamp.Add(GrubsInTower(gm));
        stamp.Add(Items(gm).Count(i => i.Id is "Heart Piece" or "Vessel Fragment"));
    }

    public static string RoomKey(string room, string zone, bool full) => (full ? "room:" : "rough:") + zone + "/" + room;

    /// <summary>One room in the City holds three grubs; the game keeps them apart in its scene data.</summary>
    static int GrubsInTower(GameManager gm) => Items(gm).Count(i => i.Scene == "Ruins2_11" && i.Id.StartsWith("Grub Bottle", StringComparison.Ordinal));

    static IEnumerable<(string Scene, string Id)> Items(GameManager gm) =>
        gm.sceneData == null || gm.sceneData.persistentBoolItems == null ? Enumerable.Empty<(string, string)>()
            : gm.sceneData.persistentBoolItems.Where(i => i.activated && i.id != null && i.sceneName != null).Select(i => (i.sceneName, i.id));

    public static Charms Charms(GameManager gm, long load)
    {
        var d = gm.playerData;
        var charms = new Charms { load = load, slots = d.Number("charmSlots"), used = d.Number("charmSlotsFilled"), over = d.Flag("overcharmed"), equipped = new List<int>(d.Numbers("equippedCharms")) };
        int royal = d.Number("royalCharmState"), grimm = d.Number("grimmChildLevel");
        for (var id = 1; id <= Rules.CharmCount; id++)
        {
            if (!d.Flag("gotCharm_" + id)) continue;
            var fragile = id is 23 or 24 or 25;
            var broken = fragile && d.Flag("brokenCharm_" + id);
            var strong = fragile && d.Flag(id == 23 ? "fragileHealth_unbreakable" : id == 24 ? "fragileGreed_unbreakable" : "fragileStrength_unbreakable");
            var keys = Rules.CharmKeys(id, broken, strong, royal, grimm);
            charms.owned.Add(new Charm { id = id, cost = d.Number("charmCost_" + id), broken = broken, name = Words("CHARM_NAME_" + id, keys), text = Words("CHARM_DESC_" + id, keys), pic = CharmKey(id, royal), half = Rules.IsHalf(id, royal) ? true : null });
        }
        return charms;
    }

    /// <summary>The picture the game shows for a charm now, under the name the art sheets use.</summary>
    static string CharmKey(int id, int royal)
    {
        if (id == 36) return "charm:" + Rules.RoyalPicture(royal);
        var sprite = CharmIconList.Instance == null ? null : CharmIconList.Instance.GetSprite(id);
        return sprite == null ? "" : "charm:" + sprite.name;
    }

    static string Words(string key, string[] endings)
    {
        foreach (var ending in endings) if (Language.Has(key + ending, "UI")) return Rules.Plain(Language.Get(key + ending, "UI"));
        return "";
    }

    public static Finds Finds(GameManager gm, long load)
    {
        var d = gm.playerData;
        var groups = Rules.Completion(d.Flag, d.Number, name => ((BossSequenceDoor.Completion)typeof(PlayerData).GetField(name).GetValue(d)).completed);
        var (shards, vessels) = Rules.Pieces(d.Flag, Items(gm));
        var grubs = new List<string>(d.Names("scenesGrubRescued").Where(s => s != "Ruins2_11").Distinct());
        for (var i = GrubsInTower(gm); i > 0; i--) grubs.Add("Ruins2_11:" + i);
        grubs.Sort(StringComparer.Ordinal);
        return new Finds
        {
            load = load,
            groups = groups, percent = groups.Sum(g => g.got), grubs = grubs, shards = shards, vessels = vessels, visited = Visited.Where(v => d.Flag(v.Flag)).Select(v => v.Zone).ToList(),
            shardPieces = d.Number("heartPieces"), vesselPieces = d.Number("vesselFragments"), grubGifts = Math.Max(0, d.Number("grubsCollected") - d.Number("grubRewards")),
            ore = d.Number("ore"), nail = d.Number("nailSmithUpgrades"), nailsmith = d.Flag("metNailsmith"), grubfather = d.Names("scenesVisited").Contains("Crossroads_38"),
        };
    }

    /// <summary>Every picture worth copying that is loaded now. What matters most comes first, in case the sheets fill up; the page only loads the sheets it draws from.</summary>
    public static IEnumerable<Picture> Pictures(GameManager gm)
    {
        var found = new Dictionary<string, Picture>();
        void Add(int rank, string key, Sprite? sprite, Color? tint = null)
        {
            if (sprite != null && sprite.texture != null && !found.ContainsKey(key)) found[key] = new Picture(key, sprite, tint ?? Color.white, rank);
        }
        var map = Map(gm);
        if (map != null)
        {
            foreach (var (field, _, zone) in Rules.Areas)
            {
                var area = Area(map, field);
                if (area == null) continue;
                foreach (Transform child in area.transform)
                {
                    var picture = child.GetComponent<SpriteRenderer>();
                    if (picture == null) continue;
                    var rough = child.GetComponent<RoughMapRoom>();
                    Add(2, RoomKey(child.name, zone, true), rough == null ? picture.sprite : rough.fullSprite, picture.color);
                    if (rough != null && picture.sprite != rough.fullSprite) Add(2, RoomKey(child.name, zone, false), picture.sprite, picture.color);
                    foreach (Transform pin in child)
                    {
                        var kind = Rules.PinKind(pin.name);
                        var icon = kind == null ? null : pin.GetComponent<SpriteRenderer>();
                        if (icon != null) Add(0, "pin:" + kind, icon.sprite);
                    }
                }
            }
            if (map.dreamerPins != null)
                foreach (Transform pin in map.dreamerPins.transform)
                    if (pin.name.StartsWith("Pin_", StringComparison.Ordinal) && pin.GetComponent<SpriteRenderer>() is { } face) Add(0, "pin:" + pin.name.Substring(4).ToLowerInvariant(), face.sprite);
            foreach (var (colour, markers) in new[] { ("b", map.mapMarkersBlue), ("r", map.mapMarkersRed), ("y", map.mapMarkersYellow), ("w", map.mapMarkersWhite) })
                if (markers is { Length: > 0 } && markers[0] != null && markers[0].GetComponent<SpriteRenderer>() is { } icon) Add(0, "pin:marker_" + colour, icon.sprite);
        }
        var charms = CharmIconList.Instance;
        if (charms != null)
            foreach (var sprite in (charms.spriteList ?? Array.Empty<Sprite>()).Concat(new[] { charms.unbreakableHeart, charms.unbreakableGreed, charms.unbreakableStrength, charms.grimmchildLevel1, charms.grimmchildLevel2, charms.grimmchildLevel3, charms.grimmchildLevel4, charms.nymmCharm }))
                if (sprite != null) Add(1, "charm:" + sprite.name, sprite);
        foreach (var list in Resources.FindObjectsOfTypeAll<SaveSlotBackgrounds>())
            foreach (var area in list.areaBackgrounds ?? Array.Empty<AreaBackground>()) if (area != null) Add(3, "area:" + area.areaName, area.backgroundImage);
        foreach (var sprite in Resources.FindObjectsOfTypeAll<Sprite>()) if (Ornaments.TryGetValue(sprite.name, out var key)) Add(0, key, sprite);
        foreach (var (key, portrait) in JournalReader.Portraits()) Add(4, key, portrait);
        return found.Values;
    }

    /// <summary>The game's name for a picture, and ours. A missing one is drawn plainly by the page.</summary>
    static readonly Dictionary<string, string> Ornaments = new()
    {
        ["select_game_HUD_0001_health"] = "ui:mask", ["select_game_HUD_0002_health_frame"] = "ui:mask_empty", ["HP_UI_040004"] = "ui:mask_large", ["Inventory_soul_vessel_full"] = "ui:vessel",
        ["InventoryCoin"] = "ui:geo", ["Map_Knight_Pin_Compass"] = "ui:knight", ["Shade_Pin"] = "ui:shade", ["pin_grub_location"] = "pin:grub", ["Dream_Gate_Pin_0000_3"] = "pin:dream_gate",
        ["charm_UI__0000_charm_cost_02_lit"] = "ui:notch", ["charm_UI__0001_charm_cost_02_unlit"] = "ui:notch_empty", ["Charm_Notch"] = "ui:notch_large", ["Shop_Menu_top0008"] = "ui:fleur",
        ["charm_white_left"] = "charm:charm_white_left", ["charm_white_right"] = "charm:charm_white_right", ["charm_white_full"] = "charm:charm_white_full", ["charm_black"] = "charm:charm_black",
        ["Map_pin_selector0001"] = "ui:star", ["soul_orb_glow0000"] = "ui:soul", ["inv_item__0009_ore"] = "ui:ore", ["achievement_fleur0005"] = "ui:fleur_side", ["inv_item__0004_quill"] = "ui:quill",
    };
}
