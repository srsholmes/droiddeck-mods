namespace OuterWildsCompanion;

#nullable enable

/// <summary>
/// SPOILERS in this one file: the game's own names for places where its map shows no marker, so neither do we.
/// The page only learns "not on the map right now".
/// </summary>
static class HiddenPlaces
{
    public static bool Player() => PlayerState.InBrambleDimension() || PlayerState.OnQuantumMoon() || PlayerState.InCloakingField() || PlayerState.InDreamWorld();

    /// <summary>Never on the live map, whatever the planet page says: finding them again is part of the game.</summary>
    public static bool Planet(string id) =>
        AstroObject.StringIDToAstroObjectName(id) is AstroObject.Name.QuantumMoon or AstroObject.Name.RingWorld or AstroObject.Name.DreamWorld or AstroObject.Name.Eye or AstroObject.Name.None;

    public static bool Ship()
    {
        // Left behind inside: where it really is would show how that place is built. The game's map only points at the way in.
        var detector = Locator.GetShipDetector();
        var fog = detector != null ? detector.GetComponent<FogWarpDetector>() : null;
        if (fog != null && fog.GetOuterFogWarpVolume() != null) return true;
        var moon = Locator.GetQuantumMoon();
        var cloak = Locator.GetCloakFieldController();
        return moon != null && moon.IsShipInside() || cloak != null && cloak.isShipInsideCloak || PlayerState.IsInsideShip() && Player();
    }
}
