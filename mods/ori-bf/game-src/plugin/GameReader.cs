using System;
using System.Collections.Generic;
using System.Text;
using CompanionKit;
using Game;
using UnityEngine;

namespace OriCompanion
{
    /// <summary>
    /// Reads the running game, one small piece per call, on the game's thread. It sets nothing and calls only methods of the
    /// game that look something up. The map's rules (which icon shows) are the game's own.
    /// </summary>
    public sealed class GameReader
    {
        /// <summary>The build this was made with: the identity of its Assembly-CSharp.dll.</summary>
        public const string KnownStamp = "715acb83c1ba", KnownBuild = "1096284";
        public static string Stamp() { return typeof(GameController).Module.ModuleVersionId.ToString("N").Substring(0, 12); }

        /// <summary>Far above anything the game has. A longer list is cut and said in the log.</summary>
        const int MaxRooms = 2000, MaxCorners = 400, MaxIcons = 2000;

        sealed class AreaState
        {
            public string Id, Outline, Rooms, Icons;
            /// <summary>For each icon the first one that stands for the same thing, itself mostly.</summary>
            public int[] Same;
        }

        readonly CompanionLink35 link;
        readonly LinkLog log;
        readonly HashSet<string> told = new HashSet<string>();
        AreaState[] areas;
        int worldAt, roomsAt, iconsAt, treeAt;
        bool roomsRead, iconsRead, numbersRead, haveRead, goalRead, treeRead;
        readonly List<string> treeSkills = new List<string>();
        static readonly AbilityType[] AllAbilities = (AbilityType[])Enum.GetValues(typeof(AbilityType));

        public GameReader(CompanionLink35 link, LinkLog log) { this.link = link; this.log = log; }

        // ---- where the game is

        public static string Doing()
        {
            GameController game = GameController.Instance;
            GameStateMachine machine = GameStateMachine.Instance;
            if (game == null || machine == null || machine.IsInExtendedTitleScreen()) return "title";
            if (game.IsLoadingGame) return "loading";
            if (machine.CurrentState != GameStateMachine.State.Game || Characters.Sein == null || GameWorld.Instance == null) return "scene";
            return "play";
        }

        public void Place(string doing)
        {
            JsonText json = new JsonText().Open().Add("doing", doing);
            if (doing == "play")
            {
                RuntimeGameWorldArea current = GameWorld.Instance.CurrentArea;
                if (current != null)
                {
                    json.Add("area", current.Area.AreaIdentifier);
                    // Without an area this may be a spot where the game parks Ori while it loads.
                    Vector3 at = Characters.Sein.Position;
                    json.Add("x", Tenths(at.x)).Add("y", Tenths(at.y));
                }
                SeinSoulFlame soul = Characters.Sein.SoulFlame;
                if (soul != null && soul.SoulFlameExists)
                    json.Add("soulX", Tenths(soul.SoulFlamePosition.x)).Add("soulY", Tenths(soul.SoulFlamePosition.y));
            }
            link.Publish("place", json.Close().ToString());
        }

        /// <summary>Everything has to be read again: another save may have been loaded.</summary>
        public void StartOver()
        {
            roomsRead = iconsRead = numbersRead = haveRead = goalRead = false;
            roomsAt = iconsAt = 0;
            link.Publish("icons", "{\"areas\":[]}"); // they can take longest, and the old ones would look real
        }

        public bool Complete(Part[] parts) { return Missing(parts).Length == 0; }

        /// <summary>The names of the parts that have not read everything yet.</summary>
        public string Missing(Part[] parts)
        {
            bool[] done = { areas != null && worldAt >= areas.Length, roomsRead, iconsRead, numbersRead, haveRead, goalRead, treeRead };
            string missing = "";
            for (int i = 0; i < done.Length; i++) if (!done[i] && parts[i].State != "off") missing += (missing.Length > 0 ? ", " : "") + parts[i].Name;
            return missing;
        }

        // ---- the map

        /// <summary>The outline of one area per call; the message goes out after the last.</summary>
        public void World()
        {
            List<RuntimeGameWorldArea> all = GameWorld.Instance.RuntimeAreas;
            if (areas == null)
            {
                areas = new AreaState[all.Count];
                for (int i = 0; i < all.Count; i++) areas[i] = new AreaState { Id = all[i].Area.AreaIdentifier };
                return;
            }
            if (worldAt >= areas.Length) return;
            GameWorldArea area = all[worldAt].Area;
            Rect box = area.BoundingRect;
            JsonText json = new JsonText().Open().Add("id", area.AreaIdentifier);
            string name = Text(area.AreaName);
            if (name != null) json.Add("name", name);
            json.List("box").Add(null, Tenths(box.xMin)).Add(null, Tenths(box.yMin)).Add(null, Tenths(box.xMax)).Add(null, Tenths(box.yMax)).EndList();
            json.List("rooms");
            CageStructureTool cage = area.CageStructureTool;
            Matrix4x4 toWorld = cage.transform.localToWorldMatrix;
            int rooms = Limit(cage.Faces.Count, MaxRooms, "rooms of " + area.AreaIdentifier);
            for (int i = 0; i < rooms; i++)
            {
                List<int> corners = cage.Faces[i].Vertices;
                json.List(null);
                int count = Limit(corners.Count, MaxCorners, "corners of a room of " + area.AreaIdentifier);
                for (int j = 0; j < count; j++)
                {
                    CageStructureTool.Vertex corner = cage.VertexByIndex(corners[j]);
                    if (corner == null) continue;
                    Vector3 at = toWorld.MultiplyPoint(corner.Position);
                    json.Add(null, Tenths(at.x)).Add(null, Tenths(at.y));
                }
                json.EndList();
            }
            areas[worldAt].Outline = json.EndList().Close().ToString();
            areas[worldAt].Same = Twins(area.Icons);
            if (++worldAt == areas.Length) Send("world", delegate(AreaState a) { return a.Outline; });
        }

        /// <summary>The game's data has some things twice. Taking one leaves the other on the list, so they count as one.</summary>
        static int[] Twins(List<GameWorldArea.WorldMapIcon> icons)
        {
            int[] same = new int[icons.Count];
            for (int i = 0; i < same.Length; i++)
            {
                same[i] = i;
                for (int j = 0; j < i; j++)
                    if (icons[i].Guid.Equals(icons[j].Guid) || (icons[i].Icon == icons[j].Icon && (icons[i].Position - icons[j].Position).sqrMagnitude < 1))
                    {
                        same[i] = same[j];
                        break;
                    }
            }
            return same;
        }

        /// <summary>One area per call; the message goes out when one of them has changed.</summary>
        public void Rooms()
        {
            if (areas == null) return;
            RuntimeGameWorldArea area = GameWorld.Instance.RuntimeAreas[roomsAt];
            AreaState state = areas[roomsAt];
            List<CageStructureTool.Face> faces = area.Area.CageStructureTool.Faces;
            int count = Math.Min(faces.Count, MaxRooms);
            StringBuilder digits = new StringBuilder(count);
            for (int i = 0; i < count; i++) digits.Append((char)('0' + (int)area.GetFaceState(faces[i].ID)));
            JsonText json = new JsonText().Open().Add("id", state.Id).Add("rooms", digits.ToString()).Add("done", area.CompletionPercentage);
            Condition condition = area.Area.VisitableCondition;
            if (condition != null && !condition.Validate(null)) json.Add("shut", true);
            state.Rooms = json.Close().ToString();
            roomsAt = (roomsAt + 1) % areas.Length;
            if (roomsAt == 0) roomsRead = true;
            if (roomsRead) Send("seen", delegate(AreaState a) { return a.Rooms; });
        }

        public void Icons()
        {
            if (areas == null || worldAt < areas.Length) return;
            AreaMapUI map = AreaMapUI.Instance;
            if (map == null || map.DebugNavigation == null) return; // made a moment after the save is loaded
            RuntimeGameWorldArea area = GameWorld.Instance.RuntimeAreas[iconsAt];
            AreaState state = areas[iconsAt];
            List<GameWorldArea.WorldMapIcon> first = area.Area.Icons;
            int count = Limit(Math.Min(first.Count, area.Icons.Count), MaxIcons, "icons of " + state.Id);
            bool[] taken = new bool[count], shown = new bool[count];
            for (int i = 0; i < count; i++)
            {
                RuntimeWorldMapIcon icon = area.Icons[i];
                int to = state.Same[i];
                if (icon.Icon == WorldMapIconType.Invisible) taken[to] = true;
                else if (icon.IsVisible(map)) shown[to] = true;
            }
            JsonText json = new JsonText().Open().Add("id", state.Id).List("list");
            for (int i = 0; i < count; i++)
            {
                if (state.Same[i] != i || first[i].Icon == WorldMapIconType.Invisible) continue;
                // A door that was opened is another kind now; something taken keeps the kind it had.
                WorldMapIconType kind = taken[i] ? first[i].Icon : area.Icons[i].Icon;
                json.List(null).Add(null, (long)kind).Add(null, Tenths(first[i].Position.x)).Add(null, Tenths(first[i].Position.y))
                    .Add(null, (taken[i] ? 1 : 0) + (shown[i] && !taken[i] ? 2 : 0)).EndList();
            }
            state.Icons = json.EndList().Close().ToString();
            iconsAt = (iconsAt + 1) % areas.Length;
            if (iconsAt == 0) iconsRead = true;
            if (iconsRead) Send("icons", delegate(AreaState a) { return a.Icons; });
        }

        delegate string Piece(AreaState area);

        void Send(string topic, Piece piece)
        {
            string[] all = new string[areas.Length];
            for (int i = 0; i < all.Length; i++) all[i] = piece(areas[i]);
            link.Publish(topic, "{\"areas\":[" + string.Join(",", all) + "]}");
        }

        public void Goal()
        {
            JsonText json = new JsonText().Open();
            string text = Text(GameWorld.Instance.ObjectiveText);
            if (text != null) json.Add("text", text);
            json.List("at");
            for (int i = 0; i < Objectives.All.Count; i++)
            {
                Vector2 at = Objectives.All[i].Position;
                json.List(null).Add(null, Tenths(at.x)).Add(null, Tenths(at.y)).EndList();
            }
            link.Publish("goal", json.EndList().Close().ToString());
            goalRead = true;
        }

        // ---- Ori

        public void Numbers()
        {
            SeinCharacter sein = Characters.Sein;
            JsonText json = new JsonText().Open();
            json.Add("health", (long)Math.Ceiling(sein.Mortality.Health.Amount)).Add("maxHealth", sein.Mortality.Health.MaxHealth);
            json.Add("energy", (long)Math.Floor(sein.Energy.Current * 10 + 0.01)).Add("maxEnergy", Tenths(sein.Energy.Max));
            json.Add("keystones", sein.Inventory.Keystones).Add("mapstones", sein.Inventory.MapStones);
            json.Add("points", sein.Level.SkillPoints).Add("cells", sein.Inventory.SkillPointsCollected);
            json.Add("level", sein.Level.Current).Add("xp", sein.Level.Experience).Add("xpNext", sein.Level.ExperienceForNextLevel);
            if (SeinDeathCounter.Instance != null) json.Add("deaths", SeinDeathCounter.Count);
            if (GameController.Instance.Timer != null) json.Add("minutes", GameController.Instance.Timer.TotalMinutes);
            json.Add("done", GameWorld.Instance.CompletionPercentage);
            if (DifficultyController.Instance != null) json.Add("hard", DifficultyController.Instance.Difficulty == DifficultyMode.Hard);
            link.Publish("ori", json.Close().ToString());
            numbersRead = true;
        }

        public void Have()
        {
            PlayerAbilities abilities = Characters.Sein.PlayerAbilities;
            JsonText json = new JsonText().Open().List("abilities");
            foreach (AbilityType ability in AllAbilities) if (abilities.HasAbility(ability)) json.Add(null, (long)ability);
            json.EndList().List("moves");
            InventoryManager inventory = InventoryManager.Instance;
            // The screen with their names is made a moment after the save is loaded.
            InventoryAbilityItem[] named = inventory == null ? new InventoryAbilityItem[0] : inventory.GetComponentsInChildren<InventoryAbilityItem>(true);
            foreach (InventoryAbilityItem item in named)
            {
                if (!abilities.HasAbility(item.Ability)) continue;
                string name = Text(item.AbilityName), text = Text(item.AbilityDescription);
                if (name == null) continue;
                json.Open().Add("id", (long)item.Ability).Add("name", name);
                if (text != null) json.Add("text", text);
                json.Close();
            }
            json.EndList().List("story");
            if (Sein.World.Keys.GinsoTree) json.Add(null, "waterVein");
            if (Sein.World.Keys.ForlornRuins) json.Add(null, "gumonSeal");
            if (Sein.World.Keys.MountHoru) json.Add(null, "sunstone");
            if (Sein.World.Events.WaterPurified) json.Add(null, "waterPurified");
            if (Sein.World.Events.WindRestored) json.Add(null, "windRestored");
            if (Sein.World.Events.WarmthReturned) json.Add(null, "warmthReturned");
            json.EndList().List("wells");
            if (TeleporterController.Instance != null)
                foreach (GameMapTeleporter well in TeleporterController.Instance.Teleporters)
                {
                    if (!well.Activated) continue;
                    json.Open().Add("id", well.Identifier);
                    string name = Text(well.Name);
                    if (name != null) json.Add("name", name);
                    json.List("at").Add(null, Tenths(well.WorldPosition.x)).Add(null, Tenths(well.WorldPosition.y)).EndList().Close();
                }
            link.Publish("have", json.EndList().Close().ToString());
            haveRead = inventory != null;
        }

        /// <summary>One skill per call. The names and texts are the game's, in the player's language.</summary>
        public void Tree()
        {
            if (treeRead) return;
            SkillTreeManager tree = SkillTreeManager.Instance;
            if (tree == null) return; // made a moment after the save is loaded
            SkillTreeLaneLogic[] lanes = { tree.EnergyLane, tree.UtilityLane, tree.CombatLane };
            int at = treeAt, lane = 0;
            while (lane < lanes.Length && at >= lanes[lane].Skills.Count) at -= lanes[lane++].Skills.Count;
            if (lane < lanes.Length)
            {
                SkillItem item = lanes[lane].Skills[at];
                string text = Text(item.DescriptionMessageProvider);
                JsonText json = new JsonText().Open().Add("id", (long)item.Ability).Add("name", Text(item.NameMessageProvider) ?? item.Ability.ToString());
                if (text != null) json.Add("text", text);
                json.Add("cost", item.RequiredSkillPoints).Add("hard", item.RequiredHardSkillPoints).List("needs");
                foreach (AbilityType need in item.RequiredAbilities) json.Add(null, (long)need);
                foreach (SkillItem need in item.RequiredItems) json.Add(null, (long)need.Ability);
                treeSkills.Add(json.EndList().Close().ToString());
                treeAt++;
                return;
            }
            string[] kinds = { "energy", "utility", "combat" };
            StringBuilder all = new StringBuilder("{\"lanes\":[");
            int from = 0;
            for (int i = 0; i < lanes.Length; i++)
            {
                int count = lanes[i].Skills.Count;
                all.Append(i > 0 ? "," : "").Append("{\"kind\":\"").Append(kinds[i]).Append("\",\"skills\":[")
                    .Append(string.Join(",", treeSkills.GetRange(from, count).ToArray())).Append("]}");
                from += count;
            }
            link.Publish("tree", all.Append("]}").ToString());
            treeRead = true;
        }

        // ---- small things

        static long Tenths(float value) { return (long)Math.Round(value * 10.0); }

        static string Text(MessageProvider provider)
        {
            if (provider == null) return null;
            string text = provider.ToString();
            return string.IsNullOrEmpty(text) || text.StartsWith("_Empty_") ? null : text;
        }

        int Limit(int count, int max, string what)
        {
            if (count <= max) return count;
            if (told.Add(what)) log("cut: " + count + " " + what + ", only the first " + max + " are used");
            return max;
        }
    }
}
