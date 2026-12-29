using System.Reflection;
using UnityEngine;
using UnityEngine.UI;

namespace OuterWildsCompanion;

#nullable enable

/// <summary>
/// Copies plain values out of the running game. Every game method called here was read first and only looks: no saving, no marking as read.
/// Do not call TimeLoop.IsTimeLoopEnabled (stops the game when it is asked too early), GetFact(..).MarkAsRead or anything named Reveal or Set.
/// </summary>
static class GameReader
{
    /// <summary>Further out than any planet, inside the edge the game itself uses for "left the solar system".</summary>
    const double Edge = 30000;
    public static Action<string> Say = _ => { };

    // Found once per loaded scene; the game throws all of it away after every loop.
    static Transform? shipSeen;
    static ShipResources? tanks;
    static ShipDamageController? damage;
    static ShipHull[] hulls = Array.Empty<ShipHull>();
    static ShipComponent[] components = Array.Empty<ShipComponent>();
    static Transform? playerSeen;
    static PlayerResources? body;

    public static string Stage() => LoadManager.GetCurrentScene() switch
    {
        OWScene.TitleScreen or OWScene.None or OWScene.Undefined => "title",
        OWScene.SolarSystem => Locator.GetShipLogManager() != null && Locator.GetPlayerTransform() != null && Locator.GetSunTransform() != null ? "playing" : "loading",
        _ => "elsewhere",
    };

    public static string Language() => TextTranslation.Get() is { } text && text != null ? text.GetLanguage().ToString() : "UNKNOWN";

    public static Suit? Suit()
    {
        var player = Locator.GetPlayerTransform();
        if (player == null) return null;
        if (!ReferenceEquals(player, playerSeen)) (playerSeen, body) = (player, player.GetComponent<PlayerResources>());
        if (body == null) throw new MissingMemberException("PlayerResources is not on the player");
        var on = PlayerState.IsWearingSuit();
        var seconds = body.GetOxygenInSeconds();
        return new Suit
        {
            wearing = on,
            health = Rules.Share("health", body.GetHealthFraction(), Say),
            oxygen = on ? Rules.Share("suit oxygen", body.GetOxygenFraction(), Say) : null,
            oxygenSeconds = on && seconds >= 0 && seconds < 36000 ? Math.Floor(seconds) : null,
            fuel = on ? Rules.Share("jetpack fuel", body.GetFuelFraction(), Say) : null,
            leak = on && body.IsSuitPunctured(),
            refilling = on && (body.IsRefueling() || body.IsRefillingOxygen()),
        };
    }

    public static Ship? Ship()
    {
        var ship = Locator.GetShipTransform();
        if (ship == null) return null;
        if (!ReferenceEquals(ship, shipSeen))
        {
            shipSeen = ship;
            tanks = ship.GetComponentInChildren<ShipResources>(true);
            damage = ship.GetComponentInChildren<ShipDamageController>(true);
            hulls = ship.GetComponentsInChildren<ShipHull>(true);
            components = ship.GetComponentsInChildren<ShipComponent>(true);
        }
        var state = new Ship { aboard = PlayerState.IsInsideShip() };
        if (tanks != null)
        {
            state.fuel = Rules.Share("ship fuel", tanks.GetFractionalFuel(), Say);
            state.oxygen = Rules.Share("ship oxygen", tanks.GetFractionalOxygen(), Say);
        }
        if (damage == null) throw new MissingMemberException("ShipDamageController is not on the ship");
        // Swallowed by the sun: the game only switches the ship off, its damage stays as it was.
        state.state = damage.IsDestroyed() || !ship.gameObject.activeInHierarchy ? "lost" : "ok";
        state.reactor = damage.IsReactorCritical();
        state.noPower = damage.IsElectricalFailed();
        foreach (var hull in hulls)
            if (hull != null && hull.isDamaged) state.damaged.Add(new Damage { kind = "hull", name = UITextLibrary.GetString(hull.hullName), repaired = Rules.Share("hull repair", hull.integrity, Say) });
        foreach (var part in components)
            if (part != null && part.isDamaged) state.damaged.Add(new Damage { name = UITextLibrary.GetString(part.componentName), repaired = Rules.Share("repair", part.repairFraction, Say) });
        return state;
    }

    /// <summary>Not TimeLoop.GetSecondsElapsed(): the game can set that back without telling the player.</summary>
    public static Clock Clock() => new() { seconds = TimeLoop.IsTimeFlowing() && Time.timeSinceLevelLoad is >= 0 and < 100000 and var s ? Math.Floor(s) : null };

    /// <summary>
    /// In pieces, see Slices. The world moves around the player, so everything is measured from the sun, and anew in every piece:
    /// the next one may be in another frame.
    /// </summary>
    /// <param name="shown">Ids of the planets that may be on the live map now.</param>
    /// <param name="done">Gets the whole. Not called where there is no sun.</param>
    public static IEnumerable<string> Sky(ICollection<string> shown, Action<Sky> done)
    {
        var sky = new Sky();
        foreach (var id in shown)
        {
            if (AddPlanet(sky, id, shown)) yield return "a planet";
            else yield break;
        }
        AddMe(sky);
        yield return "the player";
        AddShip(sky);
        yield return "the ship";
        if (Locator.GetSunTransform() != null) done(sky);
    }

    static bool AddPlanet(Sky sky, string id, ICollection<string> shown)
    {
        var sun = Locator.GetSunTransform();
        if (sun == null) return false;
        var found = Body(AstroObject.StringIDToAstroObjectName(id));
        if (found == null) { Say($"no {id} on the live map: the game does not know where it is"); return true; }
        // Not active: it is gone, and the game's map takes its marker away too.
        if (!found.gameObject.activeInHierarchy || At(id, found.transform, sun.position) is not { } at) return true;
        string? of = null;
        var around = found.GetPrimaryBody();
        if (around != null)
            foreach (var other in shown)
                if (other != id && AstroObject.StringIDToAstroObjectName(other) == around.GetAstroObjectName()) { of = other; break; }
        sky.bodies.Add(new Place { id = id, x = at.X, y = at.Y, of = of });
        return true;
    }

    /// <summary>The Locator does not know these two moons, only their planets do.</summary>
    static AstroObject? Body(AstroObject.Name name)
    {
        AstroObject.Name? planet = name switch { AstroObject.Name.TimberMoon => AstroObject.Name.TimberHearth, AstroObject.Name.VolcanicMoon => AstroObject.Name.BrittleHollow, _ => null };
        if (planet == null) return Locator.GetAstroObject(name);
        var around = Locator.GetAstroObject(planet.Value);
        var moon = around != null ? around.GetMoon() : null;
        return moon != null && moon.GetAstroObjectName() == name ? moon : null;
    }

    static void AddMe(Sky sky)
    {
        var (sun, player) = (Locator.GetSunTransform(), Locator.GetPlayerTransform());
        if (sun != null && player != null && !HiddenPlaces.Player() && At("the player", player, sun.position) is { } at) sky.me = new Spot { x = at.X, y = at.Y };
    }

    static void AddShip(Sky sky)
    {
        var (sun, ship) = (Locator.GetSunTransform(), Locator.GetShipTransform());
        if (sun != null && ship != null && Marked(ship) && !HiddenPlaces.Ship() && At("the ship", ship, sun.position) is { } at) sky.ship = new Spot { x = at.X, y = at.Y };
    }

    /// <summary>The game's map drops the ship's marker for good when the ship fails or vanishes. After a hull breach alone it stays.</summary>
    static bool Marked(Transform ship)
    {
        var state = ship.GetComponent<ShipDamageController>();
        return ship.gameObject.activeInHierarchy && !(state != null && state.IsSystemFailed());
    }

    static (double X, double Y)? At(string what, Transform thing, Vector3 middle)
    {
        var from = thing.position - middle;
        return Rules.OnMap(what, from.x, from.z, Edge, Say);
    }

    /// <summary>One planet of the log's planet page: its picture, and whether the game keeps it off the page until it is found.</summary>
    public sealed class Planet { public string Id = ""; public bool Secret; public Sprite? Sprite; }

    /// <summary>The planet page inside the ship's computer. Private in the game, so by name. Once per scene. Null: no ship yet, ask again.</summary>
    public static List<Planet>? Planets()
    {
        var ship = Locator.GetShipTransform();
        if (ship == null) return null;
        var computer = ship.GetComponentInChildren<ShipLogController>(true);
        if (computer == null) throw new MissingMemberException("ShipLogController is not in the ship");
        var page = Private(computer, "_mapMode") ?? throw new MissingFieldException("ShipLogController", "_mapMode");
        var found = new List<Planet>();
        foreach (var row in new[] { "_topRow", "_midRow", "_bottomRow" })
            foreach (var planet in Private(page, row) as ShipLogAstroObject[] ?? Array.Empty<ShipLogAstroObject>())
            {
                if (planet == null || Private(planet, "_id") is not string { Length: > 0 } id) continue;
                var picture = Private(planet, "_imageObj") as GameObject;
                var image = picture != null ? picture.GetComponent<Image>() : null;
                // Without a clear answer it counts as a secret.
                found.Add(new Planet { Id = id, Secret = HiddenPlaces.Planet(id) || Private(planet, "_invisibleWhenHidden") is not false, Sprite = image != null ? image.sprite : null });
            }
        return found;
    }

    static object? Private(object from, string name)
    {
        for (var type = from.GetType(); type != null; type = type.BaseType)
            if (type.GetField(name, BindingFlags.Instance | BindingFlags.NonPublic | BindingFlags.Public | BindingFlags.DeclaredOnly) is { } field) return field.GetValue(from);
        throw new MissingFieldException(from.GetType().Name, name);
    }

    public static string BodyName(string id) => AstroObject.AstroObjectNameToString(AstroObject.StringIDToAstroObjectName(id));
}
