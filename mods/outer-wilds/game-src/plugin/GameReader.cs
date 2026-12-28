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
        state.state = damage.IsDestroyed() ? "lost" : "ok";
        state.reactor = damage.IsReactorCritical();
        state.noPower = damage.IsElectricalFailed();
        foreach (var hull in hulls)
            if (hull != null && hull.isDamaged) state.damaged.Add(new Damage { kind = "hull", name = UITextLibrary.GetString(hull.hullName), repaired = Rules.Share("hull repair", hull.integrity, Say) });
        foreach (var part in components)
            if (part != null && part.isDamaged) state.damaged.Add(new Damage { name = UITextLibrary.GetString(part.componentName), repaired = Rules.Share("repair", part.repairFraction, Say) });
        return state;
    }

    public static Clock Clock() => new() { seconds = TimeLoop.IsTimeFlowing() && TimeLoop.GetSecondsElapsed() is >= 0 and < 100000 and var s ? Math.Floor(s) : null };

    /// <param name="shown">Ids of the planets that may be on the live map now.</param>
    public static Sky? Sky(ICollection<string> shown)
    {
        var sun = Locator.GetSunTransform();
        if (sun == null) return null;
        var middle = sun.position; // the world moves around the player, so everything is measured from the sun
        var sky = new Sky();
        foreach (var id in shown)
        {
            var found = Locator.GetAstroObject(AstroObject.StringIDToAstroObjectName(id));
            if (found == null || At(id, found.transform, middle) is not { } at) continue;
            string? of = null;
            var around = found.GetPrimaryBody();
            if (around != null) of = shown.FirstOrDefault(other => other != id && AstroObject.StringIDToAstroObjectName(other) == around.GetAstroObjectName());
            sky.bodies.Add(new Place { id = id, x = at.X, y = at.Y, of = of });
        }
        if (!HiddenPlaces.Player() && Locator.GetPlayerTransform() is { } player && player != null && At("the player", player, middle) is { } me) sky.me = new Spot { x = me.X, y = me.Y };
        if (!HiddenPlaces.Ship() && Locator.GetShipTransform() is { } ship && ship != null && At("the ship", ship, middle) is { } it) sky.ship = new Spot { x = it.X, y = it.Y };
        return sky;
    }

    static (double X, double Y)? At(string what, Transform thing, Vector3 middle)
    {
        var from = thing.position - middle;
        return Rules.OnMap(what, from.x, from.z, Edge, Say);
    }

    /// <summary>One planet of the log's planet page: its picture, and whether the game keeps it off the page until it is found.</summary>
    public sealed class Planet { public string Id = ""; public bool Secret; public Sprite? Sprite; }

    /// <summary>The planet page inside the ship's computer. Private in the game, so by name. Once per scene.</summary>
    public static List<Planet> Planets()
    {
        var ship = Locator.GetShipTransform();
        if (ship == null) return new();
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
                found.Add(new Planet { Id = id, Secret = Private(planet, "_invisibleWhenHidden") is not false, Sprite = image != null ? image.sprite : null });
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
