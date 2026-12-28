namespace OuterWildsCompanion;

#nullable enable

/// <summary>
/// SPOILERS in this one file: the game's own names for places where its map shows no marker, so neither do we.
/// The page only learns "not on the map right now".
/// </summary>
static class HiddenPlaces
{
    public static bool Player() => PlayerState.InBrambleDimension() || PlayerState.OnQuantumMoon() || PlayerState.InCloakingField() || PlayerState.InDreamWorld();

    public static bool Ship()
    {
        var moon = Locator.GetQuantumMoon();
        var cloak = Locator.GetCloakFieldController();
        return moon != null && moon.IsShipInside() || cloak != null && cloak.isShipInsideCloak || PlayerState.IsInsideShip() && Player();
    }
}
