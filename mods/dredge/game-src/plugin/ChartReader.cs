using UnityEngine;
using UnityEngine.UI;

namespace DredgeCompanion;

#nullable enable

/// <summary>
/// The chart as the game's own map window draws it. The window is never opened: its pieces lie ready in the scene, and we read where.
/// All places are in the units of that window, from its middle, y upwards.
/// </summary>
static class ChartReader
{
    static float scale;

    static MapWindow Window => GameManager.Instance.UI.MapWindow as MapWindow ?? throw new MissingMemberException("no MapWindow");

    /// <summary>The sum of MapWindow.GetMapPositionFromWorldPosition.</summary>
    public static Spot OnChart(float x, float z)
    {
        if (scale == 0) scale = Private<MapWindow, float>.Read(Window, "mapViewRectWidth") / 2000f / .95f;
        return new Spot { x = Rules.Round(x * scale), y = Rules.Round(z * scale) };
    }

    static T At<T>(float x, float z, T mark) where T : Spot
    {
        var spot = OnChart(x, z);
        (mark.x, mark.y) = (spot.x, spot.y);
        return mark;
    }

    /// <summary>The drawings of the boat and of the player's stamps, by the names the page asks for.</summary>
    public static void Pictures(Dictionary<string, Sprite> wanted)
    {
        var boats = Private<MapWindow, Sprite[]>.Read(Window, "boatSprites");
        for (var i = 0; i < boats.Length && i < 16; i++) wanted["boat:" + i] = boats[i];
        var stamps = Private<MapWindow, MapStampConfig>.Read(Window, "config").stampSprites;
        for (var i = 0; i < stamps.Count; i++) wanted["stamp:" + i] = stamps[i];
    }

    public static IEnumerable<string> Chart(Dictionary<string, Sprite> wanted, Action<Chart> done)
    {
        var window = Window;
        var sheet = Private<MapWindow, RectTransform>.Read(window, "mapContents");
        var chart = new Chart
        {
            w = sheet.rect.width,
            h = sheet.rect.height,
            cols = Private<MapWindow, int>.Read(window, "horizontalSectors"),
            rows = Private<MapWindow, int>.Read(window, "verticalSectors"),
        };
        Pictures(wanted);
        yield return "the sheet";
        foreach (var image in sheet.GetComponentsInChildren<Image>(true))
        {
            if (image == null || image.sprite == null || !Shown(image.transform, sheet)) continue;
            var parent = image.transform.parent;
            var (x, y, w, h) = Place(image.rectTransform, sheet);
            if (Under(parent, "DockCircles", sheet)) chart.piers.Add(new Spot { x = x, y = y });
            else if (Under(parent, "Landmasses", sheet))
            {
                var pic = "land:" + image.sprite.name;
                wanted[pic] = image.sprite;
                chart.land.Add(new Land { pic = pic, x = x, y = y, w = w, h = h });
            }
            yield return "a piece of land";
        }
        if (chart.land.Count == 0) throw new MissingMemberException("no land on the chart");
        foreach (var label in sheet.GetComponentsInChildren<ZoneLabel>(true))
        {
            var text = Private<ZoneLabel, UnityEngine.Localization.Components.LocalizeStringEvent>.Read(label, "localizedStringEvent");
            if (Shown(label.transform, sheet) && text != null && Words.Get(text.StringReference) is { } name) chart.areas.Add(Named(name, label.transform, sheet));
            yield return "a zone's name";
        }
        foreach (var label in sheet.GetComponentsInChildren<DockLabel>(true))
        {
            // The game writes a dock's name only once you were there.
            var dock = Private<DockLabel, DockData>.Read(label, "dockData");
            if (dock != null && Shown(label.transform, sheet) && GameManager.Instance.SaveData.GetBoolVariable("has-visited-dock-" + dock.Id) && Words.Get(dock.DockNameKey) is { } name)
                chart.docks.Add(Named(name, label.transform, sheet));
            yield return "a dock's name";
        }
        done(chart);
    }

    static Label Named(string name, Transform at, RectTransform sheet)
    {
        var place = (RectTransform)at;
        var (x, y, w, _) = Place(place, sheet);
        // The text starts where the game's does, whichever way it is written.
        return place.pivot.x < .3f ? new Label { name = name, x = Rules.Round(x - w / 2), y = y, side = "right" }
            : place.pivot.x > .7f ? new Label { name = name, x = Rules.Round(x + w / 2), y = y, side = "left" }
            : new Label { name = name, x = x, y = y };
    }

    /// <summary>Middle and size on the sheet, whatever part of it the game's window last looked at.</summary>
    static (double X, double Y, double W, double H) Place(RectTransform piece, RectTransform sheet)
    {
        Vector2 a = sheet.InverseTransformPoint(piece.TransformPoint(piece.rect.min)), b = sheet.InverseTransformPoint(piece.TransformPoint(piece.rect.max));
        var middle = (a + b) / 2 - sheet.rect.center;
        return (Rules.Round(middle.x), Rules.Round(middle.y), Rules.Round(Math.Abs(b.x - a.x)), Rules.Round(Math.Abs(b.y - a.y)));
    }

    static bool Under(Transform? at, string name, Transform top)
    {
        for (; at != null && at != top; at = at.parent) if (at.name == name) return true;
        return false;
    }

    /// <summary>
    /// Whether the player would see it. The window sorts out add-ons and found places only when it is opened, so what those two
    /// scripts are going to do is worked out here: otherwise a place nobody found yet would show.
    /// </summary>
    static bool Shown(Transform? at, Transform top)
    {
        for (; at != null && at != top; at = at.parent)
        {
            var ruled = false;
            if (at.parent != null)
                foreach (var either in at.parent.GetComponents<BoolObjectEnabler>())
                {
                    var found = GameManager.Instance.SaveData.GetBoolVariable(Private<BoolObjectEnabler, string>.Read(either, "boolKey"));
                    var (yes, no) = (Private<BoolObjectEnabler, GameObject>.Read(either, "trueObject"), Private<BoolObjectEnabler, GameObject>.Read(either, "falseObject"));
                    if (at.gameObject != yes && at.gameObject != no) continue;
                    ruled = true;
                    if (at.gameObject == yes != found) return false;
                }
            if (!ruled && !at.gameObject.activeSelf) return false;
            foreach (var addOn in at.GetComponents<EntitlementDependantObject>())
                if (!GameManager.Instance.EntitlementManager.GetHasEntitlement(Private<EntitlementDependantObject, Entitlement>.Read(addOn, "entitlement"))) return false;
        }
        return true;
    }

    /// <summary>What the player and the game put on the chart. The game's own marks go out as a place only: their names tell the story.</summary>
    public static IEnumerable<string> Marks(Dictionary<string, Sprite> wanted, Action<Marks> done)
    {
        var game = GameManager.Instance;
        var save = game.SaveData;
        var marks = new Marks();
        foreach (var kept in save.mapMarkers.ToArray())
        {
            var mark = game.DataLoader.allMapMarkers.Find(m => m.name == kept.id);
            if (mark != null) (mark.mapMarkerType == MapMarkerType.IRONHAVEN_WRECK ? marks.wrecks : marks.crosses).Add(OnChart(mark.x, mark.z));
            yield return "a mark";
        }
        var materialPot = Private<MapWindow, SpatialItemData>.Read(Window, "materialPotData");
        foreach (var pot in save.serializedCrabPotPOIs.ToArray()) marks.pots.Add(At(pot.x, pot.z, new Pot { material = materialPot != null && pot.deployableItemId == materialPot.id }));
        yield return "the pots";
        if (game.OozePatchManager != null)
            foreach (var patch in game.OozePatchManager.GetAllActiveOozePatches().ToArray())
                if (patch != null) marks.ooze.Add(OnChart(patch.transform.position.x, patch.transform.position.z));
        yield return "the ooze";
        var colors = Private<MapWindow, MapStampConfig>.Read(Window, "config").stampColors;
        foreach (var stamp in save.mapStamps.ToArray())
            marks.stamps.Add(At(stamp.x, stamp.z, new Stamp
            {
                kind = stamp.stampType,
                color = stamp.stampType >= 0 && stamp.stampType < colors.Count ? "#" + ColorUtility.ToHtmlStringRGB(game.LanguageManager.GetColor(colors[stamp.stampType])) : null,
            }));
        yield return "the stamps";
        foreach (var id in save.harvestPOIMapMarkers.ToArray())
        {
            if (game.HarvestPOIManager != null && game.HarvestPOIManager.harvestPOILookup.TryGetValue(id, out var spot) && spot != null)
            {
                var mark = At(spot.transform.position.x, spot.transform.position.z, new FishSpot());
                var catches = spot.Harvestable?.GetFirstHarvestableItem();
                if (catches != null && GameReader.Caught(catches))
                {
                    mark.name = Words.Get(catches.itemNameKey);
                    mark.pic = "item:" + catches.id;
                    if (catches.sprite != null) wanted[mark.pic] = catches.sprite;
                }
                marks.spots.Add(mark);
            }
            yield return "a fishing spot";
        }
        done(marks);
    }
}
