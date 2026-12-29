using System.Runtime.CompilerServices;
using Terraria;
using Terraria.DataStructures;
using Terraria.GameContent;
using Terraria.GameContent.Events;
using Terraria.ID;
using Terraria.WorldBuilding;

namespace TerrariaCompanion;

#nullable enable

/// <summary>
/// This class reads the game and never writes. Every method stands alone: if a game update removes something one of them needs, only that one fails.
/// Game methods called here were read first and change nothing.
/// </summary>
static class Reader
{
    const int CopperCoin = 71, PlatinumCoin = 74, VoidBag = 4131, ClosedVoidBag = 5325;

    [MethodImpl(MethodImplOptions.NoInlining)]
    public static string GameVersion()
    {
        try { return Main.versionNumber.TrimStart('v'); }
        catch (Exception) { return "unknown"; }
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    public static bool Playing() => !Main.gameMenu && Main.LocalPlayer is { active: true } && Main.maxTilesX > 0;

    [MethodImpl(MethodImplOptions.NoInlining)]
    public static bool Multiplayer() => Main.netMode != 0;

    static double Tiles(float pixels) => Math.Round(pixels / 16.0, 1);

    public static object Me()
    {
        var p = Main.LocalPlayer;
        var center = p.Center;
        var me = new Me
        {
            life = Math.Max(0, p.statLife), lifeMax = p.statLifeMax2, mana = Math.Max(0, p.statMana), manaMax = p.statManaMax2, defense = Math.Max(0, (int)p.statDefense),
            dead = p.dead, respawn = p.dead ? (p.respawnTimer + 59) / 60 : null, x = Tiles(center.X), y = Tiles(center.Y),
            underground = center.Y / 16 > Main.worldSurface, biome = Biome(p), painting = Painting(p),
        };
        for (var i = 0; i < p.buffType.Length; i++)
        {
            int id = p.buffType[i], time = p.buffTime[i];
            if (id <= 0 || time <= 0) continue;
            me.buffs.Add(new Buff { id = id, name = Lang.GetBuffName(id), bad = Rules.Harmful(id, Main.debuff[id]), seconds = Main.buffNoTimeDisplay[id] ? null : (time + 59) / 60 });
        }
        if (p.showLastDeath) me.death = new Place { x = Tiles(p.lastDeathPostion.X), y = Tiles(p.lastDeathPostion.Y) };
        return me;
    }

    static string Biome(Player p)
    {
        if (p.ZoneTowerSolar || p.ZoneTowerVortex || p.ZoneTowerNebula || p.ZoneTowerStardust) return "pillar";
        if (p.ZoneDungeon) return "dungeon";
        if (p.ZoneLihzhardTemple) return "temple";
        if (p.ZoneUnderworldHeight) return "hell";
        if (p.ZoneShimmer) return "aether";
        if (p.ZoneMeteor) return "meteor";
        if (p.ZoneSkyHeight) return "sky";
        if (p.ZoneGlowshroom) return "mushroom";
        if (p.ZoneCorrupt) return "corruption";
        if (p.ZoneCrimson) return "crimson";
        if (p.ZoneHallow) return "hallow";
        if (p.ZoneHive) return "hive";
        if (p.ZoneJungle) return "jungle";
        if (p.ZoneSnow) return "snow";
        if (p.ZoneBeach) return "beach";
        if (p.ZoneDesert || p.ZoneUndergroundDesert) return "desert";
        if (p.ZoneGranite) return "granite";
        if (p.ZoneMarble) return "marble";
        if (p.ZoneGraveyard) return "graveyard";
        return p.Center.Y / 16 <= Main.worldSurface ? "forest" : p.ZoneRockLayerHeight ? "caverns" : "underground";
    }

    /// <summary>Main.DrawMapFullscreenBackground's choice, with the player's place instead of the camera's.</summary>
    static int Painting(Player p)
    {
        int x = (int)(p.Center.X / 16), y = (int)(p.Center.Y / 16);
        var tile = WorldGen.InWorld(x, y, 10) ? Main.tile[x, y] : null;
        int wall = tile?.wall ?? 0;
        bool desert = p.ZoneDesert, snow = p.ZoneSnow;
        int n;
        if (y > Main.maxTilesY - 232) n = 2;
        else if (p.ZoneDungeon) n = 4;
        else if (wall == 87) n = 13;
        else if (y > Main.worldSurface)
            n = wall is 86 or 108 ? 15 : wall is 180 or 184 ? 16 : wall is 178 or 183 ? 17 : wall is 62 or 263 ? 18
                : p.ZoneGlowshroom ? 20
                : p.ZoneCorrupt ? (desert ? 39 : snow ? 33 : 22)
                : p.ZoneCrimson ? (desert ? 40 : snow ? 34 : 23)
                : p.ZoneHallow ? (desert ? 41 : snow ? 35 : 21)
                : snow ? 3 : p.ZoneJungle ? 12 : desert ? 14 : p.ZoneRockLayerHeight ? 31 : 1;
        else if (p.ZoneGlowshroom) n = 19;
        else
            n = p.ZoneSkyHeight ? 32
                : p.ZoneCorrupt ? (desert ? 36 : 5)
                : p.ZoneCrimson ? (desert ? 37 : 6)
                : p.ZoneHallow ? (desert ? 38 : 7)
                : x < 380 || x > Main.maxTilesX - 380 ? 10
                : snow ? 11 : p.ZoneJungle ? 8 : desert ? 9 : Main.bloodMoon ? 25 : p.ZoneGraveyard ? 26 : 0;
        return n + 1; // the files count from 1
    }

    public static object World()
    {
        var p = Main.LocalPlayer;
        var minutes = Rules.Minutes(Main.dayTime, Main.time);
        var watch = Math.Max(0, Math.Min(3, p.accWatch));
        var world = new World
        {
            name = Main.worldName, w = Main.maxTilesX, h = Main.maxTilesY, surface = Math.Round(Main.worldSurface), rock = Math.Round(Main.rockLayer),
            day = Main.dayTime, watch = watch, moon = Math.Max(0, Main.moonPhase) % 8, hard = Main.hardMode,
            minutes = Main.netMode == 0 ? minutes : Rules.ByWatch(minutes, watch),
            home = new Place { x = Main.spawnTileX, y = Main.spawnTileY },
        };
        if (p.SpawnX >= 0 && p.SpawnY >= 0) world.bed = new Place { x = p.SpawnX, y = p.SpawnY };
        void On(bool on, string name) { if (on) world.events.Add(name); }
        On(Main.bloodMoon, "blood-moon");
        On(Main.eclipse, "eclipse");
        On(Main.slimeRain, "slime-rain");
        On(Main.pumpkinMoon, "pumpkin-moon");
        On(Main.snowMoon, "frost-moon");
        var army = Main.invasionType switch { 1 => "goblins", 2 => "frost-legion", 3 => "pirates", 4 => "martians", _ => null };
        if (army != null && Main.invasionSize > 0)
        {
            world.events.Add(army);
            world.invasionLeft = Rules.InvasionLeft(Main.invasionSize, Main.invasionSizeStart);
        }
        On(BirthdayParty.PartyIsUp, "party");
        On(LanternNight.LanternsUp, "lantern-night");
        On(Main.raining, "rain");
        On(Sandstorm.Happening, "sandstorm");
        return world;
    }

    /// <summary>Animated items have their pictures one above the other in one file.</summary>
    public static int? Frames(int item) => Main.itemAnimations[item] is { FrameCount: > 1 } a ? a.FrameCount : null;

    static string Kind(Item i)
    {
        if (i.pick > 0 || i.axe > 0 || i.hammer > 0) return "tool";
        if (i.healLife > 0) return "heal";
        if (i.healMana > 0) return "mana";
        if (i.ammo > 0 && !i.notAmmo) return "ammo";
        if (i.damage > 0 && i.useStyle > 0) return "weapon";
        if ((i.headSlot >= 0 || i.bodySlot >= 0 || i.legSlot >= 0) && !i.vanity && i.defense > 0) return "armor";
        if (i.accessory) return "accessory";
        if (i.consumable && i.buffType > 0) return "potion";
        return i.createTile >= 0 || i.createWall >= 0 ? "block" : "other";
    }

    public static object Bag()
    {
        var p = Main.LocalPlayer;
        var bag = new Bag { selected = p.selectedItem, potionWait = p.potionDelay > 0 ? (p.potionDelay + 59) / 60 : null };
        for (var s = 0; s < 58; s++)
        {
            var i = p.inventory[s];
            if (i == null || i.type <= 0 || i.stack <= 0) { if (s < 50) bag.free++; continue; }
            if (i.type is >= CopperCoin and <= PlatinumCoin)
            {
                bag.coins += i.stack * (long)Math.Pow(100, i.type - CopperCoin);
                if (s >= 50 && s < 54) continue;
            }
            bag.best.pick = Math.Max(bag.best.pick, i.pick);
            bag.best.axe = Math.Max(bag.best.axe, i.axe * 5);
            bag.best.hammer = Math.Max(bag.best.hammer, i.hammer);
            var slot = new Slot { s = s, id = i.type, f = Frames(i.type), n = i.Name, c = i.stack, r = i.rare, k = Kind(i), fav = i.favorited ? true : null };
            if (i.healLife > 0 || i.healMana > 0) slot.gives = i.healLife > 0 ? i.healLife : i.healMana;
            if (i.useAmmo > 0) slot.ammo = AmmoFor(p, i.useAmmo);
            bag.slots.Add(slot);
        }
        bag.best.head = p.armor[0]?.defense ?? 0;
        bag.best.body = p.armor[1]?.defense ?? 0;
        bag.best.legs = p.armor[2]?.defense ?? 0;
        return bag;
    }

    /// <summary>The game looks through the four ammo slots first, then the rest.</summary>
    static Ammo AmmoFor(Player p, int kind)
    {
        var ammo = new Ammo();
        for (var turn = 0; turn < 58; turn++)
        {
            var i = p.inventory[(turn + 54) % 58];
            if (i == null || i.stack <= 0 || i.ammo != kind) continue;
            ammo.c += i.stack;
            if (ammo.id == null) (ammo.id, ammo.f, ammo.n) = (i.type, Frames(i.type), i.Name);
        }
        return ammo;
    }

    /// <summary>What the player could craft with: the same places the game looks in, without its lists, which it writes to.</summary>
    public static Reach Reach()
    {
        var p = Main.LocalPlayer;
        var reach = new Reach { Snow = p.ZoneSnow, Graveyard = p.ZoneGraveyard, TorchFavor = p.unlockedBiomeTorches, Mechdusa = SpecialSeedFeatures.Mechdusa };
        void AddAll(Item[]? items, int most)
        {
            for (var i = 0; items != null && i < items.Length && i < most; i++)
                if (items[i] is { type: > 0, stack: > 0 } item) reach.Add(item.type, item.stack);
        }
        AddAll(p.inventory, 58);
        var used = new HashSet<Chest>();
        void AddChest(Chest? chest) { if (chest != null && used.Add(chest)) AddAll(chest.item, chest.maxItems); }
        if (p.chest != -1) AddChest(p.GetCurrentContainer());
        for (var i = 0; i < 58; i++) if (p.inventory[i] is { type: VoidBag, stack: > 0 }) { AddChest(p.bank4); break; }

        var area = WorldUtils.ClampToWorld(TileReachCheckSettings.Simple.GetTileRegion(p, p.ateArtisanBread ? 4 : 0));
        for (var x = area.Left; x <= area.Right; x++)
            for (var y = area.Top; y <= area.Bottom; y++)
            {
                var tile = Main.tile[x, y];
                if (tile == null) continue;
                if (tile.active())
                {
                    AddStation(reach.Stations, tile.type);
                    if (TileID.Sets.CountsAsWaterForCrafting[tile.type]) reach.Water = true;
                }
                if (tile.liquid <= 200) continue;
                var liquid = tile.liquidType();
                if (liquid == 0) reach.Water = true;
                else if (liquid == 1) reach.Lava = true;
                else if (liquid == 2) reach.Honey = true;
            }
        if (Player.Settings.CraftFromNearbyChests) AddBanks(p, AddChest);
        // A server tells us only about chests that were opened, so its nearby chests stay out.
        if (Player.Settings.CraftFromNearbyChests && Main.netMode == 0)
        {
            const float range = 600f;
            foreach (var chest in Main.chest)
            {
                if (chest == null) continue;
                float dx = chest.x * 16 + 16 - p.position.X, dy = chest.y * 16 + 16 - p.position.Y;
                if (dx * dx + dy * dy <= range * range && !chest.IsLockedOrInUse()) AddChest(chest);
            }
        }
        return reach;
    }

    /// <summary>The player's own stores near by, as NearbyChests.GetBanksInRangeOf finds them: furniture, and the flying ones.</summary>
    static void AddBanks(Player p, Action<Chest?> add)
    {
        const int range = 600 / 16 + 2;
        int left = (int)(p.Center.X / 16) - range, top = (int)(p.Center.Y / 16) - range, right = left + 2 * range, bottom = top + 2 * range;
        var near = new bool[5];
        for (var x = left; x <= right; x++)
            for (var y = top; y <= bottom; y++)
                if (WorldGen.InWorld(x, y, 0) && Main.tile[x, y] is { } tile) near[Rules.Bank(tile.type)] = true;
        foreach (var flying in Main.projectile)
        {
            if (flying == null || !flying.active || !flying.TryGetContainerIndex(out var container) || container is > -2 or < -5) continue;
            // The point of it that is closest to the player.
            float x = Math.Max(flying.position.X, Math.Min(p.Center.X, flying.position.X + flying.width)), y = Math.Max(flying.position.Y, Math.Min(p.Center.Y, flying.position.Y + flying.height));
            int tileX = (int)(x / 16), tileY = (int)(y / 16);
            if (tileX >= left && tileX <= right && tileY >= top && tileY <= bottom) near[-container - 1] = true;
        }
        if (near[1]) add(p.bank);
        if (near[2]) add(p.bank2);
        if (near[3]) add(p.bank3);
        if (near[4] && !p.inventory.Take(58).Any(i => i is { type: ClosedVoidBag, stack: > 0 })) add(p.bank4);
    }

    static void AddStation(HashSet<int> stations, int type)
    {
        if (!stations.Add(type) || Recipe.TileCountsAs[type] is not { } also) return;
        foreach (var other in also) AddStation(stations, other);
    }

    public static Dictionary<int, int[]> Groups() => RecipeGroup.recipeGroups.ToDictionary(g => g.Key, g => g.Value.ValidItems.ToArray());

    /// <summary>All recipes as plain rows, once: they do not change while the game runs.</summary>
    public static List<Row> Rows()
    {
        Recipes.Frames = Frames;
        var rows = new List<Row>();
        foreach (var r in Main.recipe)
        {
            if (r == null || r.createItem == null || r.createItem.type <= 0) break;
            var i = r.createItem;
            static int? Some(int n) => n > 0 ? n : null;
            var kind = Kind(i);
            var row = new Row
            {
                Station = r.requiredTile, Water = r.needWater, Honey = r.needHoney, Lava = r.needLava, Snow = r.needSnowBiome, Graveyard = r.needGraveyardBiome,
                TorchFavor = r.needTorchGodsFavor, Mechdusa = r.needMechdusa,
                Makes = new Makeable
                {
                    id = i.type, f = Frames(i.type), n = i.Name, r = i.rare, k = kind, c = i.stack, pick = Some(i.pick), axe = Some(i.axe * 5), hammer = Some(i.hammer),
                    damage = Some(i.damage), defense = Some(i.defense), gives = Some(i.healLife > 0 ? i.healLife : i.healMana),
                    place = kind != "armor" ? null : i.headSlot >= 0 ? "head" : i.bodySlot >= 0 ? "body" : "legs",
                },
            };
            foreach (var need in r.requiredItemQuickLookup)
            {
                if (need.itemIdOrRecipeGroup == 0) break;
                row.Needs.Add(new Need { id = need.itemIdOrRecipeGroup, c = need.stack, n = need.IsRecipeGroup ? need.RecipeGroup.GetText() : Lang.GetItemNameValue(need.itemIdOrRecipeGroup) });
            }
            rows.Add(row);
        }
        if (rows.Count == 0) throw new InvalidOperationException("no recipes found");
        return rows;
    }

    // Old Man, Travelling Merchant, Skeleton Merchant: they do not live in rooms.
    static bool Visitor(int type) => type is 37 or 368 or 453;

    public static object Town()
    {
        var town = new Town();
        foreach (var n in Main.npc)
        {
            if (n == null || !n.active || !n.townNPC || n.type == 37) continue;
            var head = TownNPCProfiles.GetHeadIndexSafe(n);
            if (head <= 0) continue;
            var person = new Person { type = n.type, head = head, name = n.GivenOrTypeName, role = Lang.GetNPCNameValue(n.type), homeless = n.homeless && !Visitor(n.type) };
            int x = (int)(n.Center.X / 16), y = (int)(n.Center.Y / 16);
            if (WorldGen.InWorld(x, y, 1) && Main.Map.IsRevealed(x, y)) (person.x, person.y) = (x, y);
            town.people.Add(person);
        }
        for (var type = 0; type < Main.townNPCCanSpawn.Length; type++)
        {
            if (!Main.townNPCCanSpawn[type] || Visitor(type) || NPCID.Sets.IsTownPet[type] || town.people.Any(p => p.type == type)) continue;
            town.waiting.Add(new Waiting { type = type, role = Lang.GetNPCNameValue(type), head = Math.Max(0, NPC.TypeToDefaultHeadIndex(type)) });
        }
        return town;
    }

    static readonly Fought fought = new();

    public static object Bosses()
    {
        foreach (var n in Main.npc) if (n is { active: true }) fought.See(Main.worldID, n.type);
        var state = new Bosses { crimson = WorldGen.crimson };
        void Boss(string id, bool beaten, params int[] npcs)
        {
            if (beaten) state.beaten.Add(id);
            if (beaten || npcs.Any(Met)) state.met.Add(id);
        }
        Boss("king-slime", NPC.downedSlimeKing, NPCID.KingSlime);
        Boss("eye", NPC.downedBoss1, NPCID.EyeofCthulhu);
        Boss("evil", NPC.downedBoss2, NPCID.EaterofWorldsHead, NPCID.BrainofCthulhu);
        Boss("queen-bee", NPC.downedQueenBee, NPCID.QueenBee);
        Boss("deerclops", NPC.downedDeerclops, NPCID.Deerclops);
        Boss("skeletron", NPC.downedBoss3, NPCID.SkeletronHead);
        Boss("wall", Main.hardMode, NPCID.WallofFlesh);
        Boss("queen-slime", NPC.downedQueenSlime, NPCID.QueenSlimeBoss);
        Boss("destroyer", NPC.downedMechBoss1, NPCID.TheDestroyer);
        Boss("twins", NPC.downedMechBoss2, NPCID.Retinazer, NPCID.Spazmatism);
        Boss("prime", NPC.downedMechBoss3, NPCID.SkeletronPrime);
        Boss("plantera", NPC.downedPlantBoss, NPCID.Plantera);
        Boss("golem", NPC.downedGolemBoss, NPCID.Golem);
        Boss("empress", NPC.downedEmpressOfLight, NPCID.HallowBoss);
        Boss("fishron", NPC.downedFishron, NPCID.DukeFishron);
        Boss("cultist", NPC.downedAncientCultist, NPCID.CultistBoss);
        Boss("moon-lord", NPC.downedMoonlord, NPCID.MoonLordCore);
        return state;
    }

    static bool Met(int npc)
    {
        if (fought.Has(Main.worldID, npc)) return true;
        if (!ContentSamples.NpcBestiaryCreditIdsByNpcNetIds.TryGetValue(npc, out var id)) return false;
        return Main.BestiaryTracker.Kills.GetKillCount(id) > 0;
    }
}
