using GlobalEnums;
using GlobalSettings;
using System.Reflection;
using TeamCherry.Localization;
using UnityEngine;

namespace SilksongCompanion;

#nullable enable

/// <summary>
/// Works out what the game's own map would show, without opening or changing it. The game itself only brings its map up to date when the
/// player opens it, so what is switched on there now says nothing. The rules follow GameMap.SetupMap and EnableUnlockedAreas; the plain
/// parts of them are in core/Rules.cs.
/// </summary>
static class MapReader
{
    /// <summary>A picture on the map in one of its looks. The game often gives all looks of a room the same name, so they are numbered.</summary>
    /// <param name="Number">0 rough, 1 drawn in, from 2 on the game's other choices.</param>
    record struct Look(Sprite Sprite, Color Color, int Number);

    sealed class Zone
    {
        public MapZone Id;
        public LocalisedString Name;
    }

    /// <summary>Rooms that are bought together.</summary>
    sealed class Sheet
    {
        public Zone Zone = null!;
        public string Flag = "";
        public Transform At = null!;
    }

    sealed class MapRoom
    {
        public string Scene = "";
        public Sheet Sheet = null!;
        /// <summary>An island has a map of its own, shown only while the player is on it.</summary>
        public GameMapIsolatedSceneGroup? Island;
        public Transform At = null!;
        public GameMapScene? Drawn;
        public SpriteRenderer? Renderer;
        public GameMapScene? Follows;
        /// <summary>The picture before the game changed it: it empties the drawing of a room that is not known.</summary>
        public Look First;
        public Sprite? Full;
        public bool Vague;
        public PlayerDataTest? HideIf;
        public (Sprite? Sprite, PlayerDataTest If)[] OtherSprites = Array.Empty<(Sprite?, PlayerDataTest)>();
        public (Color Color, PlayerDataTest If)[] OtherColors = Array.Empty<(Color, PlayerDataTest)>();
    }

    /// <summary>What the game would let the player see right now.</summary>
    record struct View(MapRoom? Current, GameMapIsolatedSceneGroup? Island, bool Nothing, bool OnlySlab, bool OnlyAbyss);

    static GameMap? map;
    static readonly List<Sheet> sheets = new();
    static readonly List<MapRoom> rooms = new();
    static readonly Dictionary<string, MapRoom> byScene = new();
    static readonly Dictionary<GameMapScene, MapRoom> byDrawn = new();

    static readonly Dictionary<(Type, string), FieldInfo> fields = new();

    public static T Private<T>(object from, string name)
    {
        var type = from.GetType();
        if (!fields.TryGetValue((type, name), out var field))
        {
            // A private field is only found on the class that has it, not on one derived from it.
            for (var at = type; at != null && field == null; at = at.BaseType) field = at.GetField(name, BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.DeclaredOnly);
            fields[(type, name)] = field ?? throw new MissingFieldException(type.Name, name);
        }
        return (T)field.GetValue(from);
    }

    /// <summary>The game makes one map and keeps it. False while there is none.</summary>
    static bool Ready(GameManager gm)
    {
        if (gm.gameMap == null) return false;
        if (map == gm.gameMap) return true;
        map = null;
        sheets.Clear();
        rooms.Clear();
        byScene.Clear();
        byDrawn.Clear();
        var zones = Private<Array>(gm.gameMap, "mapZoneInfo");
        for (var i = 0; i < zones.Length; i++)
        {
            var zone = new Zone { Id = (MapZone)i, Name = Private<LocalisedString>(zones.GetValue(i), "NameOverride") };
            foreach (var info in Private<Array>(zones.GetValue(i), "Parents") ?? Array.Empty<object>())
            {
                var parent = Private<GameObject>(info, "Parent");
                if (parent == null) continue;
                var sheet = new Sheet { Zone = zone, Flag = Private<string>(info, "PlayerDataBool") ?? "", At = parent.transform };
                sheets.Add(sheet);
                foreach (Transform child in parent.transform)
                {
                    var island = child.GetComponent<GameMapIsolatedSceneGroup>();
                    if (island == null) Add(sheet, child, null);
                    else foreach (Transform inner in child) Add(sheet, inner, island);
                }
            }
        }
        map = gm.gameMap;
        return true;
    }

    static void Add(Sheet sheet, Transform at, GameMapIsolatedSceneGroup? island)
    {
        var room = new MapRoom { Scene = at.name, Sheet = sheet, At = at, Island = island, Drawn = at.GetComponent<GameMapScene>(), Renderer = at.GetComponent<SpriteRenderer>() };
        if (room.Drawn != null)
        {
            room.Follows = Private<GameMapScene>(room.Drawn, "mappedParent");
            room.Full = Private<Sprite>(room.Drawn, "fullSprite");
            room.Vague = Private<bool>(room.Drawn, "unmappedNoBounds");
            room.HideIf = Private<PlayerDataTest>(room.Drawn, "hideCondition");
            room.OtherSprites = Choices<Sprite?>(room.Drawn, "altFullSprites", "Sprite");
            room.OtherColors = Choices<Color>(room.Drawn, "altColors", "Color");
            if (room.Renderer != null) room.First = First(room.Drawn, room.Renderer);
            byDrawn[room.Drawn] = room;
        }
        rooms.Add(room);
        if (!byScene.ContainsKey(room.Scene)) byScene[room.Scene] = room;
    }

    static (T, PlayerDataTest)[] Choices<T>(GameMapScene from, string list, string value) =>
        (Private<Array>(from, list) ?? Array.Empty<object>()).Cast<object>().Select(c => (Private<T>(c, value), Private<PlayerDataTest>(c, "Condition"))).ToArray();

    static bool Owned(PlayerData d, Sheet sheet) => sheet.Flag.Length > 0 && (d.Flag("mapAllRooms") || d.Flag(sheet.Flag));

    /// <summary>The name the map has for the room the player is in. Two places in the game share one drawing.</summary>
    static string Scene(GameManager gm)
    {
        var other = Private<string>(map!, "overriddenSceneName");
        if (!string.IsNullOrEmpty(other)) return other;
        if (MazeController.NewestInstance is { } maze && maze != null && !maze.IsCapScene) return "DustMazeCompassMarker";
        var scene = gm.sceneName ?? "";
        if (scene != "Bay_Submersible") return scene;
        return (gm.playerData.BaySubEnteredFromScene ?? FastTravelScenes.GetSceneName(gm.playerData.BaySubmersibleLocation)) + "_sub";
    }

    /// <summary>The Slab takes everything away, tools and other maps too.</summary>
    public static bool Bare(GameManager gm) => gm.hero_ctrl != null && gm.hero_ctrl.Config != null && gm.hero_ctrl.Config.ForceBareInventory;

    static View Now(GameManager gm)
    {
        byScene.TryGetValue(Scene(gm), out var current);
        var island = current is { Island: not null, Drawn: not null } && Owned(gm.playerData, current.Sheet) ? current.Island : null;
        return new View(current, island, map!.IsLostInAbyssPreMap(), Bare(gm), map.IsLostInAbyssPostMap());
    }

    static bool Shown(PlayerData d, View view, MapRoom room) =>
        !view.Nothing && room.Island == view.Island && Owned(d, room.Sheet) && (view.Island != null || (!view.OnlySlab || room.Sheet.Zone.Id == MapZone.THE_SLAB) && (!view.OnlyAbyss || room.Sheet.Zone.Id == MapZone.ABYSS));

    static bool Known(PlayerData d, HashSet<string> mapped, MapRoom room, int depth = 0)
    {
        if (d.Flag("mapAllRooms") || mapped.Contains(room.Scene) || room.Drawn != null && room.Drawn.IsOtherMapped(mapped)) return true;
        return depth < 4 && room.Follows != null && byDrawn.TryGetValue(room.Follows, out var parent) && (room.Follows.InitialState == GameMapScene.States.Full || Known(d, mapped, parent, depth + 1));
    }

    static Look First(GameMapScene drawn, SpriteRenderer renderer)
    {
        var kept = Private<bool>(drawn, "checkedSprite");
        var color = kept ? Private<Color>(drawn, "initialColor") : renderer.color;
        color.a = 1;
        return new Look(kept ? Private<Sprite>(drawn, "initialSprite") : renderer.sprite, color, 0);
    }

    /// <summary>The first choice whose condition holds, as the game does it.</summary>
    static Look FullLook(MapRoom room)
    {
        var look = room.First with { Number = 1 };
        if (room.Drawn!.InitialState == GameMapScene.States.Rough && room.Full != null) look = look with { Sprite = room.Full };
        for (var i = 0; i < room.OtherSprites.Length; i++) if (room.OtherSprites[i].If.IsFulfilled) { look = look with { Sprite = room.OtherSprites[i].Sprite!, Number = 2 + i }; break; }
        foreach (var (color, when) in room.OtherColors) if (when.IsFulfilled) { look = look with { Color = color }; break; }
        return look;
    }

    static Look RoughLook(MapRoom room) => room.Full != null ? room.First : room.First with { Color = Color.grey };

    static string Hex(Color color) => ColorUtility.ToHtmlStringRGB(color);
    static string Key(MapRoom room, Look look) => $"room:{room.Sheet.At.name}/{room.Scene}/{look.Number}/{Hex(look.Color)}";
    static double Round(double v) => Math.Round(v, 2);

    /// <summary>From a room's own units to the map's. The map's own scale changes while it opens, so it is left out.</summary>
    static Matrix4x4 ToMap(Transform at)
    {
        var all = Matrix4x4.identity;
        for (var t = at; t != null && t != map!.transform; t = t.parent) all = Matrix4x4.TRS(t.localPosition, t.localRotation, t.localScale) * all;
        return all;
    }

    static (double X, double Y, double W, double H) Box(Transform at, Bounds bounds)
    {
        var to = ToMap(at);
        Vector3 middle = to.MultiplyPoint3x4(bounds.center), size = to.MultiplyVector(bounds.size);
        return (middle.x, middle.y, Math.Abs(size.x), Math.Abs(size.y));
    }

    static readonly Dictionary<int, Bounds> drawn = new();

    static Bounds Drawn(Sprite sprite)
    {
        if (!drawn.TryGetValue(sprite.GetInstanceID(), out var box)) drawn[sprite.GetInstanceID()] = box = ArtCopier.Box(sprite);
        return box;
    }

    /// <summary>A place in a room, on the map. Follows GameMap.GetMapPosition: the whole room is the whole drawing.</summary>
    static (double? X, double? Y) Spot(PlayerData d, MapRoom room, Vector2 at, Vector2 scene)
    {
        // Some rooms the game only marks by their middle until they are drawn in.
        var vague = room.Vague && !Known(d, d.Names("scenesMapped"), room);
        var sprite = vague || room.Drawn == null || room.Renderer == null ? null : room.Drawn.InitialState == GameMapScene.States.Rough && room.Full != null ? room.Full : room.First.Sprite;
        var (x, y, w, h) = Box(room.At, sprite == null ? default : new Bounds(Vector3.zero, sprite.bounds.size));
        return (Rules.OnMap(x, w, at.x, scene.x), Rules.OnMap(y, h, at.y, scene.y));
    }

    static string Named(Zone zone)
    {
        if (!zone.Name.IsEmpty && Rules.Plain(zone.Name.ToString()) is { Length: > 0 } own) return own;
        return Language.Has(zone.Id.ToString(), "Map Zones") ? Rules.Plain(Language.Get(zone.Id.ToString(), "Map Zones")) : "";
    }

    static string Named(MapRoom room) =>
        room.Island != null && !room.Island.AreaNameOverride.IsEmpty && Rules.Plain(room.Island.AreaNameOverride.ToString()) is { Length: > 0 } own ? own : Named(room.Sheet.Zone);

    static string? OrNull(string text) => text.Length == 0 ? null : text;

    public static Here? Here(GameManager gm)
    {
        if (gm.sm == null) return null; // between two rooms
        var here = new Here { scene = gm.sceneName, zone = gm.sm.mapZone.ToString(), area = OrNull(Named(new Zone { Id = gm.sm.mapZone })) };
        var compass = Gameplay.CompassTool;
        here.compass = compass != null && compass.IsEquipped;
        if (!Ready(gm)) return here;
        var view = Now(gm);
        if (view.Current is not { } room || view.Nothing) return here;
        (here.zone, here.area, here.mappable) = (room.Sheet.Zone.Id.ToString(), OrNull(Named(room)) ?? here.area, true);
        var size = gm.tilemap;
        if (size != null && Shown(gm.playerData, view, room)) (here.x, here.y) = Spot(gm.playerData, room, gm.hero_ctrl.transform.position, new Vector2(size.width, size.height));
        return here;
    }

    /// <summary>Null when none is out there. Without a place when the game's map would not show one.</summary>
    public static Cocoon? Cocoon(GameManager gm)
    {
        var d = gm.playerData;
        var scene = d.Text("HeroCorpseScene");
        if (scene.Length == 0) return null;
        var cocoon = new Cocoon { rosaries = Math.Max(0, d.Number("HeroCorpseMoneyPool")) };
        if (!Ready(gm) || !byScene.TryGetValue(scene, out var room)) return cocoon;
        cocoon.area = OrNull(Named(room));
        if (Shown(d, Now(gm), room)) (cocoon.x, cocoon.y) = Spot(d, room, d.HeroDeathScenePos, d.HeroDeathSceneSize);
        return cocoon;
    }

    /// <summary>One example per kind of the player's own markers.</summary>
    static GameObject[] MarkerKinds() => Private<GameObject[]>(map!, "mapMarkerTemplates") ?? Array.Empty<GameObject>();

    static IEnumerable<(int Kind, Vector2 At)> Markers(PlayerData d, View view)
    {
        if (view.OnlySlab || view.Nothing) yield break;
        var lists = d.GetPlacedMarkers(view.Island == null ? null : view.Island.name);
        for (var i = 0; lists != null && i < lists.Length; i++)
            if (lists[i]?.List is { } list) foreach (var at in list) yield return (i, at);
    }

    /// <summary>Rooms the player has not mapped are left out here, not on the page. The game's own pins are left out altogether.</summary>
    public static MapState? State(GameManager gm)
    {
        if (!Ready(gm)) return null;
        var d = gm.playerData;
        var view = Now(gm);
        var mapped = d.Names("scenesMapped");
        var state = new MapState { hasMap = d.HasAnyMap, quill = d.Flag("hasQuill") };
        foreach (var room in rooms)
        {
            if (!Shown(d, view, room)) continue;
            var zone = room.Sheet.Zone.Id.ToString();
            if (!state.zones.Contains(zone))
            {
                state.zones.Add(zone);
                state.labels.Add(new Label { zone = zone, name = Named(room) });
            }
            if (room.Drawn == null || room.Renderer == null || room.HideIf is { IsDefined: true, IsFulfilled: true }) continue;
            var look = Rules.RoomLook((int)room.Drawn.InitialState, !view.OnlySlab && state.quill && Known(d, mapped, room));
            if (look == RoomLook.None) continue;
            var picture = look == RoomLook.Full ? FullLook(room) : RoughLook(room);
            if (picture.Sprite == null) continue;
            var (x, y, w, h) = Box(room.At, Drawn(picture.Sprite));
            if (!Rules.Finite(x, y, w, h)) continue;
            state.rooms.Add(new Room { id = room.Sheet.At.name + "/" + room.Scene, zone = zone, pic = Key(room, picture), color = "#" + Hex(picture.Color), x = Round(x), y = Round(y), w = Round(w), h = Round(h), full = look == RoomLook.Full });
        }
        var kinds = MarkerKinds();
        foreach (var (kind, at) in Markers(d, view))
        {
            var home = kind < kinds.Length && kinds[kind] != null ? kinds[kind].transform.parent : null;
            var place = home == null ? (Vector3)at : ToMap(home).MultiplyPoint3x4(at);
            state.pins.Add(new Pin { kind = "marker_" + kind, x = Round(place.x), y = Round(place.y) });
        }
        return state;
    }

    /// <summary>Everything the map is made of. Conditions in it may ask for any field of the save, so it is also read again in every new room.</summary>
    public static void Stamp(GameManager gm, Stamp stamp)
    {
        stamp.Add((int)Language.CurrentLanguage());
        stamp.Add(gm.sceneName);
        if (!Ready(gm)) return;
        var d = gm.playerData;
        var view = Now(gm);
        stamp.Add(map!.GetInstanceID());
        stamp.Add(view.Current?.Scene);
        stamp.Add(view.Nothing);
        stamp.Add(view.OnlySlab);
        stamp.Add(view.OnlyAbyss);
        foreach (var sheet in sheets)
        {
            stamp.Add(Owned(d, sheet));
            Vector3 at = sheet.At.localPosition, scale = sheet.At.localScale;
            stamp.Add(at.x); stamp.Add(at.y); stamp.Add(scale.x); stamp.Add(scale.y);
        }
        foreach (var (kind, at) in Markers(d, view)) { stamp.Add(kind); stamp.Add(at.x); stamp.Add(at.y); }
    }

    /// <summary>Every look of every room, known or not: the sheets are made once. The page only ever draws what State names.</summary>
    public static void Pictures(GameManager gm, Action<int, string, Sprite?, Color> room, Action<string, Sprite?> icon)
    {
        if (!Ready(gm)) return;
        foreach (var r in rooms)
        {
            if (r.Drawn == null || r.Renderer == null) continue;
            var first = r.First;
            void Add(Look look) { if (look.Sprite != null) room(sheets.IndexOf(r.Sheet), Key(r, look), look.Sprite, look.Color); }
            if (r.Drawn.InitialState == GameMapScene.States.Rough) Add(RoughLook(r));
            var sprites = r.OtherSprites.Select(o => o.Sprite).Prepend(r.Drawn.InitialState == GameMapScene.States.Rough && r.Full != null ? r.Full : first.Sprite).ToArray();
            var colors = r.OtherColors.Select(o => o.Color).Append(first.Color).ToArray();
            for (var i = 0; i < sprites.Length; i++) foreach (var color in colors) if (sprites[i] is { } sprite) Add(new Look(sprite, color, 1 + i));
        }
        var kinds = MarkerKinds();
        for (var i = 0; i < kinds.Length; i++) icon("pin:marker_" + i, Face(kinds[i]));
        icon("ui:cocoon", Face(Private<ShadeMarkerArrow>(map!, "shadeMarker") is { } cocoon && cocoon != null ? cocoon.gameObject : null));
    }

    public static tk2dBaseSprite? Compass(GameManager gm) => Ready(gm) && Private<GameObject>(map!, "compassIcon") is { } icon && icon != null ? icon.GetComponent<tk2dBaseSprite>() : null;

    static Sprite? Face(GameObject? icon) => icon == null ? null : icon.GetComponentsInChildren<SpriteRenderer>(true).Select(r => r.sprite).FirstOrDefault(s => s != null);
}
