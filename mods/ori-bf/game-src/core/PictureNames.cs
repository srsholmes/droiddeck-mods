using System.Collections.Generic;

namespace OriCompanion
{
    /// <summary>Which of the game's pictures the page uses, by their names in the game.</summary>
    public static class PictureNames
    {
        public const string Assets = "resources.assets";

        /// <summary>The game's name for an area, and its painted map. src/data/areas.ts has the same areas.</summary>
        public static readonly KeyValuePair<string, string>[] Maps =
        {
            Pair("sunkenGlades", "sunkenGladesLowerAreaMap"), Pair("hollowGrove", "sunkenGladesUpperAreaMap"),
            Pair("moonGrotto", "moonGrottoAreaMap"), Pair("ginsoTree", "ginsoTreeAreaMap"), Pair("thornfeltSwamp", "swampAreaMap"),
            Pair("valleyOfTheWind", "sunkenGladesWestAreaMap"), Pair("mistyWoods", "mistyWoodsAreaMapC"), Pair("forlornRuins", "forlornRuinsAreaMap"),
            Pair("sorrowPass", "valleyOfTheWindAreaMap"), Pair("mangrove", "mangroveAreaMap"), Pair("mountHoru", "horuAreaMap"),
        };
        public const int LongestMap = 4096, LongestIcon = 160;

        /// <summary>Everything else, in one file.</summary>
        public static readonly string[] Art = (
            "worldMapPlayerMarker keystoneIcon mapstonePickupIcon collectableMapstoneIcon mapstoneIcon healthUpgradeIcon energyUpgradeIcon abilityPointIcon experienceIcon "
            + "breakableWallIcon breakableWallBrokenIcon breakableGroundIcon breakableGroundBrokenIcon 2slotDoorIcon 4slotDoorIcon keystoneDoorOpen "
            + "energyGate energyGateOpen energyDoorIconTwo energyDoorIconFour energyDoorIconSix energyDoorIconEight energyDoorIconTen energyDoorIconTwelve "
            + "skillPedestalIcon teleporterIcon soulFlameIcon "
            + "inventorySpiritFlameIcon inventoryWallJumpIcon inventoryChargeFlameIcon inventoryDoubleJumpIcon inventoryBashIcon inventoryStompIcon "
            + "inventoryGlideIcon inventoryClimbIcon inventoryChargeJumpIcon inventoryDashIcon inventoryGrenadeIcon "
            + "inventoryWaterCleansedIcon inventoryWindRestoredIcon sunStoneA deathIconB timeIcon "
            + "collectionIconA collectionIconB collectionIconC collectionIconD collectionIconE collectionIconF collectionIconG collectionIconH collectionIconJ "
            + "collectionIconK speedIconA speedIconB speedIconCLarge speedIconD speedIconF speedIconG speedIconGrenadeUpgrade speedIconH "
            + "speedIconJ speedIconK utilityIconA utilityIconAirDash utilityIconB utilityIconC utilityIconChargeDash utilityIconD utilityIconE "
            + "utilityIconF utilityIconG utilityIconH").Split(' ');

        static KeyValuePair<string, string> Pair(string area, string picture) { return new KeyValuePair<string, string>(area, picture); }
    }
}
