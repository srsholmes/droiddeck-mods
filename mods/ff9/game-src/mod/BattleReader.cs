using System;
using System.Collections;
using System.Collections.Generic;
using CompanionKit;

namespace FF9Companion
{
    /// <summary>The "battle" topic: what Scan would tell, what is left to steal, and what the party could use.</summary>
    static class BattleReader
    {
        const string Unit = "Memoria.BattleUnit";
        const string Status = "Memoria.Data.BattleStatus";
        const int PhaseEnter = 2, PhaseMenuOff = 5;
        const int MonsterCards = 55, Beatrix = 11;

        static readonly string[] Elements = { "Fire", "Ice", "Thunder", "Earth", "Water", "Wind", "Holy", "Shadow" };

        // Worth trying first. { the game's name, the name on the page }
        static readonly string[,] Ailments =
        {
            { "Slow", "Slow" }, { "Stop", "Stop" }, { "Sleep", "Sleep" }, { "Petrify", "Petrify" }, { "Confuse", "Confuse" }, { "Blind", "Darkness" },
            { "Silence", "Silence" }, { "Poison", "Poison" }, { "Mini", "Mini" }, { "Berserk", "Berserk" },
        };

        // Memoria's CannotAct, Sleep and Jump, and the two that take the choice away.
        static readonly string[] Helpless = { "Petrify", "Venom", "Stop", "Freeze", "Sleep", "Jump", "Death", "Confuse", "Berserk" };
        const int MagicCategory = 2; // AA_DATA.Category: Silence blocks it

        static Dictionary<string, int> cards;
        static string cardsLanguage;

        public static string Read(string language)
        {
            object battle = Game.Get(Game.Static("FF9StateSystem", "Battle"), "FF9Battle");
            int phase = Game.Int(Game.Get(battle, "btl_phase"));
            if (phase < PhaseEnter || phase > PhaseMenuOff) return Inactive;

            object scene = Game.Get(battle, "btl_scene");
            JsonText json = new JsonText().Open()
                .Add("active", true)
                .Add("scene", (string)Game.Get(scene, "nameIdentifier") ?? "")
                .Add("canFlee", Game.Bool(Game.Get(Game.Get(scene, "Info"), "Runaway")))
                .Add("alwaysSteal", Game.Int(Game.Static("Memoria.Configuration+Hacks", "StealingAlwaysWorks")));

            List<object> party = new List<object>(), enemies = new List<object>();
            foreach (object unit in (IEnumerable)Game.CallOn(battle, "EnumerateBattleUnits"))
            {
                if (Game.Bool(Game.Get(unit, "IsPlayer"))) party.Add(unit);
                else if (Game.Bool(Game.Get(unit, "IsTargetable")) && !Game.Bool(Game.Get(unit, "IsDisappear")) && Number(unit, "CurrentHp") > 0) enemies.Add(unit);
            }
            json.List("enemies");
            foreach (object unit in enemies) Enemy(json, unit, language);
            json.EndList().List("party");
            foreach (object unit in party) Fighter(json, unit);
            return json.EndList().Close().ToString();
        }

        public const string Inactive = "{\"active\":false}";

        static long Number(object unit, string name) { return Convert.ToInt64(Game.Get(unit, name)); }

        static List<string> ElementNames(object flags)
        {
            // An EffectElement in Memoria up to 2026-11; newer builds keep some as an ElementSet, a set of element numbers.
            if (!(flags is IConvertible)) flags = Game.CallOn(flags, "ToEffectElement");
            int bits = Convert.ToInt32(flags);
            List<string> names = new List<string>();
            for (int i = 0; i < Elements.Length; i++) if ((bits & (1 << i)) != 0) names.Add(Elements[i]);
            return names;
        }

        static ulong Statuses(object unit) { return Convert.ToUInt64(Game.Get(unit, "CurrentStatus")) | Convert.ToUInt64(Game.Get(unit, "PermanentStatus")); }

        static void Enemy(JsonText json, object unit, string language)
        {
            string name = Game.Clean(Game.Get(unit, "Name"));
            ulong statuses = Statuses(unit);
            json.Open()
                .Add("id", Number(unit, "Id"))
                .Add("name", name)
                .Add("level", Number(unit, "Level"))
                .Add("hp", Number(unit, "CurrentHp"))
                .Add("maxHp", Number(unit, "MaximumHp"))
                .Add("easyKill", (statuses & Game.Flag(Status, "EasyKill")) != 0)
                .Add("weak", ElementNames(Game.Get(unit, "WeakElement")))
                .Add("absorbs", ElementNames(Game.Get(unit, "AbsorbElement")))
                .Add("immune", ElementNames(Game.Get(unit, "GuardElement")))
                .Add("halves", ElementNames(Game.Get(unit, "HalfElement")));

            ulong resist = Convert.ToUInt64(Game.Get(unit, "ResistStatus")) | statuses;
            json.List("lands");
            for (int i = 0; i < Ailments.GetLength(0); i++)
            {
                ulong bit = Game.Flag(Status, Ailments[i, 0]);
                if (bit != 0 && (resist & bit) == 0) json.Add(null, Ailments[i, 1]);
            }
            json.EndList();

            int card = CardOf(name, language);
            if (card >= 0) json.Add("card", card);
            else
            {
                object beatrix = Game.CallOn(PartyReader.State, "GetPlayer", Game.EnumOf("Memoria.Data.CharacterId", Beatrix));
                if (beatrix != null && Game.Clean(Game.Get(beatrix, "Name")) == name)
                    json.Add("face", (string)Game.Call("Assets.Sources.Scripts.UI.Common.FF9UIDataTool", "AvatarSpriteName", Game.Get(Game.Get(beatrix, "info"), "serial_no")));
            }
            Steals(json, Game.Get(unit, "Enemy"));
            json.Close();
        }

        /// <summary>
        /// All four slots, also the empty ones: an emptied slot still takes its roll before the ones below it.
        /// </summary>
        static void Steals(JsonText json, object enemy)
        {
            Array items = (Array)Game.Get(enemy, "StealableItems"), rates = (Array)Game.Get(enemy, "StealableItemRates");
            List<object> party = PartyReader.Members();
            json.List("steals");
            for (int slot = 0; slot < items.Length; slot++)
            {
                json.Open().Add("rate", Convert.ToInt32(rates.GetValue(slot)));
                object item = items.GetValue(slot);
                if (PartyReader.IsItem(item))
                {
                    object data = PartyReader.Items[item];
                    json.Add("name", PartyReader.ItemName(item)).Add("icon", PartyReader.Icon(data)).Add("price", Convert.ToInt64(Game.Get(data, "price")));
                    List<string> teaches = new List<string>();
                    ulong wearers = Convert.ToUInt64(Game.Get(data, "equip"));
                    foreach (object player in party)
                    {
                        if ((wearers & Convert.ToUInt64(Game.Call("ff9feqp", "GetCharacterEquipMask", player))) == 0) continue;
                        foreach (int id in PartyReader.Teaches(player, data))
                        {
                            string ability = PartyReader.AbilityName(id);
                            if (!PartyReader.Knows(player, id) && !teaches.Contains(ability)) teaches.Add(ability);
                        }
                    }
                    json.Add("teaches", teaches);
                }
                json.Close();
            }
            json.EndList();
        }

        static void Fighter(JsonText json, object unit)
        {
            object player = Game.Get(unit, "Player");
            bool up = Number(unit, "CurrentHp") > 0, helpless = false;
            ulong statuses = Statuses(unit);
            foreach (string name in Helpless) if ((statuses & Game.Flag(Status, name)) != 0) helpless = true;
            bool silenced = (statuses & Game.Flag(Status, "Silence")) != 0;
            json.Open()
                .Add("id", Game.Int(Game.Get(player, "Index")))
                .Add("name", Game.Clean(Game.Get(unit, "Name")))
                .Add("face", (string)Game.Call("Assets.Sources.Scripts.UI.Common.FF9UIDataTool", "AvatarSpriteName", Game.Get(Game.Get(player, "info"), "serial_no")))
                .Add("level", Number(unit, "Level"))
                .Add("spirit", Number(unit, "Will"))
                .Add("up", up)
                .Add("canAct", up && !helpless)
                .Add("mp", Number(unit, "CurrentMp"));
            if (Game.Bool(Game.Get(unit, "HasTrance"))) json.Add("trance", Number(unit, "Trance"));

            if (CanSteal(player))
            {
                bool bandit = false, master = false;
                foreach (object support in (IEnumerable)Game.Get(player, "saExtended"))
                {
                    string name = support.ToString();
                    if (name == "Bandit") bandit = true;
                    else if (name == "MasterThief") master = true;
                }
                json.Open("thief").Add("bandit", bandit).Add("masterThief", master).Close();
            }

            List<object> gear = PartyReader.Gear(player);
            json.List("moves");
            List<string> weapon = ElementNames(Game.Get(unit, "WeaponElement"));
            if (weapon.Count > 0 && PartyReader.IsItem(gear[0]))
                json.Open().Add("name", PartyReader.ItemName(gear[0])).Add("weapon", true).Add("elements", weapon).Add("power", 0).Add("mp", 0)
                    .Add("icon", PartyReader.Icon(PartyReader.Items[gear[0]])).Close();
            IDictionary all = (IDictionary)Game.Static("FF9.ff9abil", "_FF9Abil_PaData");
            object preset = Game.Get(player, "PresetId");
            if (all.Contains(preset)) foreach (object ability in (Array)all[preset]) Move(json, player, gear, ability, silenced);
            json.EndList().Close();
        }

        static bool CanSteal(object player)
        {
            IDictionary sets = (IDictionary)Game.Static("Memoria.Database.CharacterCommands", "CommandSets");
            object preset = Game.Get(player, "PresetId");
            if (!sets.Contains(preset)) return false;
            foreach (object command in (Array)Game.Get(sets[preset], "Regular")) if (command.ToString() == "Steal") return true;
            return false;
        }

        /// <summary>An elemental attack this player can use now: learned, or lent by something they wear.</summary>
        static void Move(JsonText json, object player, List<object> gear, object ability, bool silenced)
        {
            if (Game.Bool(Game.Get(ability, "IsPassive"))) return;
            int id = Game.Int(Game.Get(ability, "Id"));
            if (id == 0) return;
            object action = Game.Call("FF9.ff9abil", "GetActionAbility", id), effect = Game.Get(action, "Ref");
            if (silenced && (Game.Int(Game.Get(action, "Category")) & MagicCategory) != 0) return;
            int power = Game.Int(Game.Get(effect, "Power"));
            List<string> elements = ElementNames(Game.Get(effect, "Elements"));
            if (power <= 0 || elements.Count == 0 || Game.Bool(Game.Get(Game.Get(action, "Info"), "DefaultAlly"))) return;

            object from = null;
            if (!PartyReader.Knows(player, id))
            {
                foreach (object item in gear)
                    if (from == null && PartyReader.IsItem(item) && Array.IndexOf((int[])Game.Get(PartyReader.Items[item], "ability"), id) >= 0) from = item;
                if (from == null) return;
            }
            json.Open().Add("name", PartyReader.AbilityName(id)).Add("elements", elements).Add("power", power).Add("mp", Game.Int(Game.Get(action, "MP")));
            if (from != null) json.Add("from", PartyReader.ItemName(from)).Add("icon", PartyReader.Icon(PartyReader.Items[from]));
            json.Close();
        }

        /// <summary>The monster's Tetra Master card, found by its name in the player's own language, or -1.</summary>
        static int CardOf(string enemy, string language)
        {
            if (cards == null || cardsLanguage != language)
            {
                Dictionary<string, int> found = new Dictionary<string, int>();
                for (int i = 0; i < MonsterCards; i++)
                {
                    string name = Game.Clean(Game.Call("Assets.Sources.Scripts.UI.Common.FF9TextTool", "CardName", Game.EnumOf("Memoria.Data.TetraMasterCardId", i)));
                    if (name.Length > 0) found[name] = i;
                }
                cards = found;
                cardsLanguage = language;
            }
            int card;
            return cards.TryGetValue(enemy, out card) ? card : -1;
        }
    }
}
