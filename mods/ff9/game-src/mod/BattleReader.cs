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
        const int MonsterCards = 55, CardStep = 4, Beatrix = 11;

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
        const int SummonType = 4; // AA_DATA.Type
        const int EveryoneTarget = 12; // TargetType: the own party too
        // How Memoria works out the damage, by the number of its battle script. Others follow rules of their own.
        const int SpellScript = 9, SwordMagicScript = 63, SummonScript = 85;
        const int LevelScript = 23; // LV4 Holy: its rate is the number the enemy's level has to divide by
        const int DarksideScript = 32, DarksideShare = 8; // costs an eighth of the person's full HP

        static Dictionary<string, int> cards;
        static string cardsLanguage;

        // The enemies of this fight that could be aimed at so far.
        static readonly List<long> met = new List<long>();

        // Who stands at which place in the game's list of fighters, as far as this fight was read.
        static readonly Dictionary<int, int> people = new Dictionary<int, int>();

        /// <summary>Call outside fights: the next one has other enemies under the same numbers.</summary>
        public static void Forget() { met.Clear(); people.Clear(); }

        /// <summary>Whose command menu is open: "who" is missing while the game asks nobody.</summary>
        public static string Turn()
        {
            object hud = Game.Static("UIManager", "Battle");
            int who;
            if (hud == null || !people.TryGetValue(Game.Int(Game.Get(hud, "CurrentPlayerIndex")), out who)) return NoTurn;
            return "{\"who\":" + who + "}";
        }

        /// <summary>Every yield is a place where the game may draw a frame before the rest is read.</summary>
        public static IEnumerable Read(JsonText json, string language)
        {
            object battle = Game.Get(Game.Static("FF9StateSystem", "Battle"), "FF9Battle");
            int phase = Game.Int(Game.Get(battle, "btl_phase"));
            if (phase < PhaseEnter || phase > PhaseMenuOff) { json.Open().Add("active", false).Close(); yield break; }

            object scene = Game.Get(battle, "btl_scene"), info = Game.Get(scene, "Info");
            string name = (string)Game.Get(scene, "nameIdentifier");
            json.Open().Add("active", true);
            if (!string.IsNullOrEmpty(name)) json.Add("scene", name);
            json.Add("canFlee", Game.Bool(Game.Get(info, "Runaway")))
                .Add("friendly", Friendly())
                .Add("alwaysSteal", Game.Int(Game.Static("Memoria.Configuration+Hacks", "StealingAlwaysWorks")));

            List<object> party = new List<object>(), enemies = Enemies(battle, party);
            yield return null;
            foreach (object pause in Cards(language)) yield return pause;
            json.List("enemies");
            foreach (object unit in enemies)
                foreach (object pause in Enemy(json, unit)) yield return pause;
            json.EndList().List("party");
            bool noMagic = Game.Bool(Game.Get(info, "NoMagical")), reversed = Game.Bool(Game.Get(info, "ReverseAttack"));
            foreach (object unit in party)
                foreach (object pause in Fighter(json, unit, noMagic, reversed, enemies, party)) yield return pause;
            json.EndList().Close();
        }

        /// <summary>The meetings on the world map that ask for an item, as Memoria's IsFriendlyBattle tells them apart.</summary>
        static bool Friendly()
        {
            object fight = Game.Get(Game.Static("FF9StateSystem", "Battle"), "battleMapIndex");
            return Game.Bool(Game.CallOn(Game.Static("ff9", "w_friendlyBattles"), "Contains", Convert.ToUInt16(fight)));
        }

        /// <summary>
        /// Those alive that can be aimed at. A summon or a jump hides them while it plays: whoever was there before still
        /// counts until the move is over, or as long as nobody else is left.
        /// </summary>
        static List<object> Enemies(object battle, List<object> party)
        {
            List<object> alive = new List<object>(), enemies = new List<object>();
            bool anyInSight = false;
            foreach (object unit in (IEnumerable)Game.CallOn(battle, "EnumerateBattleUnits"))
            {
                if (Game.Bool(Game.Get(unit, "IsPlayer"))) { party.Add(unit); continue; }
                if (Number(unit, "CurrentHp") <= 0) continue;
                alive.Add(unit);
                anyInSight |= InSight(unit);
            }
            bool moving = Game.Get(battle, "cur_cmd") != null;
            foreach (object unit in alive)
            {
                long id = Number(unit, "Id");
                bool known = met.Contains(id);
                if (InSight(unit)) { if (!known) met.Add(id); }
                else if (!known) continue;
                else if (anyInSight && !moving) { met.Remove(id); continue; }
                enemies.Add(unit);
            }
            return enemies;
        }

        static bool InSight(object unit) { return Game.Bool(Game.Get(unit, "IsTargetable")) && !Game.Bool(Game.Get(unit, "IsDisappear")); }

        public const string Inactive = "{\"active\":false}", NoTurn = "{}";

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

        static IEnumerable Enemy(JsonText json, object unit)
        {
            string name = Game.Clean(Game.Get(unit, "Name"));
            ulong statuses = Statuses(unit);
            json.Open()
                .Add("id", Number(unit, "Id"))
                .Add("name", name)
                .Add("level", Number(unit, "Level"))
                .Add("hp", Number(unit, "CurrentHp"))
                .Add("maxHp", Number(unit, "MaximumHp"))
                .Add("defence", Number(unit, "PhysicalDefence"))
                .Add("magicDefence", Number(unit, "MagicDefence"))
                .Add("flies", Game.Bool(Game.Get(unit, "IsLevitate")))
                .Add("undead", Game.Bool(Game.Get(unit, "IsZombie")))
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
            yield return null;

            int card;
            if (cards.TryGetValue(name, out card)) json.Add("card", card);
            else
            {
                object beatrix = Game.CallOn(PartyReader.State, "GetPlayer", Game.EnumOf("Memoria.Data.CharacterId", Beatrix));
                if (beatrix != null && Game.Clean(Game.Get(beatrix, "Name")) == name)
                    json.Add("face", (string)Game.Call("Assets.Sources.Scripts.UI.Common.FF9UIDataTool", "AvatarSpriteName", Game.Get(Game.Get(beatrix, "info"), "serial_no")));
            }
            foreach (object pause in Steals(json, Game.Get(unit, "Enemy"))) yield return pause;
            json.Close();
        }

        /// <summary>
        /// All four slots, also the empty ones: an emptied slot still takes its roll before the ones below it.
        /// </summary>
        static IEnumerable Steals(JsonText json, object enemy)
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
                yield return null;
            }
            json.EndList();
        }

        static IEnumerable Fighter(JsonText json, object unit, bool noMagic, bool reversed, List<object> enemies, List<object> party)
        {
            object player = Game.Get(unit, "Player");
            bool up = Number(unit, "CurrentHp") > 0, helpless = false;
            ulong statuses = Statuses(unit);
            foreach (string name in Helpless) if ((statuses & Game.Flag(Status, name)) != 0) helpless = true;
            bool silenced = noMagic || (statuses & Game.Flag(Status, "Silence")) != 0;
            int id = Game.Int(Game.Get(player, "Index")), place = Place((int)Number(unit, "Id"));
            people[place] = id;
            json.Open()
                .Add("id", id)
                .Add("name", Game.Clean(Game.Get(unit, "Name")))
                .Add("face", (string)Game.Call("Assets.Sources.Scripts.UI.Common.FF9UIDataTool", "AvatarSpriteName", Game.Get(Game.Get(player, "info"), "serial_no")))
                .Add("level", Number(unit, "Level"))
                .Add("spirit", Number(unit, "Will"))
                .Add("up", up)
                .Add("canAct", up && !helpless)
                .Add("mp", Number(unit, "CurrentMp"))
                .Add("strength", Number(unit, "Strength"))
                .Add("magic", Number(unit, "Magic"));
            Weapon(json, unit, reversed, enemies);
            json.Add("healing", Healing(unit, player));
            object hud = Game.Static("UIManager", "Battle");
            if (hud != null) json.Add("ready", Ready(hud, place));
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

            yield return null;
            List<object> gear = PartyReader.Gear(player);
            json.List("moves");
            List<string> weapon = ElementNames(Game.Get(unit, "WeaponElement"));
            if (weapon.Count > 0 && PartyReader.IsItem(gear[0]))
                json.Open().Add("name", PartyReader.ItemName(gear[0])).Add("weapon", true).Add("elements", weapon).Add("power", 0).Add("mp", 0)
                    .Add("icon", PartyReader.Icon(PartyReader.Items[gear[0]])).Close();
            IDictionary all = (IDictionary)Game.Static("FF9.ff9abil", "_FF9Abil_PaData");
            object preset = Game.Get(player, "PresetId");
            if (all.Contains(preset)) foreach (object ability in (Array)all[preset]) { Move(json, unit, player, gear, ability, silenced); yield return null; }
            foreach (object pause in MagicSwords(json, unit, player, party, silenced)) yield return pause;
            json.EndList().Close();
        }

        /// <summary>
        /// Steiner's magic swords are not in his own list: the game derives them from what Vivi has learned or wears
        /// (BattleHUD.SetAbilityMagic), and some ailments of either of them block these moves alone.
        /// </summary>
        static IEnumerable MagicSwords(JsonText json, object unit, object player, List<object> party, bool silenced)
        {
            foreach (object set in ((IDictionary)Game.Static("FF9BattleDB", "MagicSwordData")).Values)
            {
                if (!Game.Get(player, "Index").Equals(Game.Get(set, "Beneficiary")) || Blocked(unit, set, "BeneficiaryBlockingStatus")) continue;
                foreach (object other in party)
                {
                    object helper = Game.Get(other, "Player");
                    if (!Game.Get(helper, "Index").Equals(Game.Get(set, "Supporter")) || Blocked(other, set, "SupporterBlockingStatus")) continue;
                    int[] taught = (int[])Game.Get(set, "BaseAbilities"), swords = (int[])Game.Get(set, "UnlockedAbilities");
                    List<object> gear = PartyReader.Gear(helper);
                    for (int i = 0; i < taught.Length && i < swords.Length; i++) { Move(json, unit, player, swords[i], helper, gear, taught[i], silenced); yield return null; }
                }
            }
        }

        static bool Blocked(object unit, object set, string by) { return (Statuses(unit) & Convert.ToUInt64(Game.Get(set, by))) != 0; }

        /// <summary>Attack gives HP to all but the undead: the Healing Rod and the Healer ability (AbilityFeatures.txt).</summary>
        static bool Healing(object unit, object player)
        {
            if (Game.Bool(Game.Get(unit, "IsHealingRod"))) return true;
            foreach (object support in (IEnumerable)Game.Get(player, "saExtended")) if (support.ToString() == "Healer") return true;
            return false;
        }

        /// <summary>
        /// What Attack is worked out from, by the weapon's rule (Memoria's 0001 to 0007 weapon scripts, without their random part),
        /// and whether the enemies are too far away for it: a short weapon does half from the back row.
        /// </summary>
        static void Weapon(JsonText json, object unit, bool reversed, List<object> enemies)
        {
            long strength = Number(unit, "Strength"), power = Number(unit, "WeaponPower");
            object weapon = Game.Get(Game.Get(unit, "Data"), "weapon");
            int rule = weapon == null ? 0 : Game.Int(Game.Get(Game.Get(weapon, "Ref"), "ScriptId"));
            if (rule == 7) power += Number(unit, "Level");
            json.Add("weaponPower", power);
            if (reversed) json.Add("reversedPower", Math.Max(1, 60 - power)); // PenaltyReverseAttack
            if (rule == 1 || rule == 6 || rule == 7) json.Add("blow", strength);
            else if (rule == 5) json.Add("blow", strength / 2); // anything up to their strength
            else if (rule >= 2 && rule <= 4) json.Add("blow", (strength + Number(unit, rule == 2 ? "Will" : rule == 3 ? "Dexterity" : "Magic")) / 2);
            json.Add("drains", rule == 6); // BloodSwordWeaponScript
            bool far = false;
            if (!Game.Bool(Game.Get(unit, "HasLongRangeWeapon")))
                foreach (object enemy in enemies) far |= Math.Abs(Number(enemy, "Row") - Number(unit, "Row")) > 1;
            json.Add("far", far);
        }

        static int Place(int unitBit)
        {
            int index = 0;
            while (index < 8 && 1 << index != unitBit) index++;
            return index;
        }

        /// <summary>Whether the game waits for this person's command: the gauge is full and nothing was chosen yet.</summary>
        static bool Ready(object hud, int index)
        {
            return ((IList)Game.Get(hud, "ReadyQueue")).Contains(index) && !((IList)Game.Get(hud, "InputFinishList")).Contains(index);
        }

        /// <summary>What it costs this person, as the game's own menu works it out.</summary>
        static int Cost(object player, object action)
        {
            int mp = Game.Int(Game.Get(action, "MP"));
            if ((Game.Int(Game.Get(action, "Type")) & SummonType) != 0 && Game.Int(Game.Static("battle", "GARNET_SUMMON_FLAG")) != 0) mp *= 4;
            return mp * Game.Int(Game.Get(player, "mpCostFactor")) / 100;
        }

        static string Kind(int script) { return script == SpellScript ? "spell" : script == SummonScript ? "summon" : script == SwordMagicScript ? "sword" : null; }

        static bool CanSteal(object player)
        {
            IDictionary sets = (IDictionary)Game.Static("Memoria.Database.CharacterCommands", "CommandSets");
            object preset = Game.Get(player, "PresetId");
            if (!sets.Contains(preset)) return false;
            foreach (object command in (Array)Game.Get(sets[preset], "Regular")) if (command.ToString() == "Steal") return true;
            return false;
        }

        /// <summary>An attack this player can use now: learned, or lent by something they wear.</summary>
        static void Move(JsonText json, object unit, object player, List<object> gear, object ability, bool silenced)
        {
            if (Game.Bool(Game.Get(ability, "IsPassive"))) return;
            int id = Game.Int(Game.Get(ability, "Id"));
            if (id != 0) Move(json, unit, player, id, player, gear, id, silenced);
        }

        /// <summary>The same for a move that comes with something else ("taught"), which "holder" has learned or wears in "gear".</summary>
        static void Move(JsonText json, object unit, object player, int id, object holder, List<object> gear, int taught, bool silenced)
        {
            object action = Game.Call("FF9.ff9abil", "GetActionAbility", id), effect = Game.Get(action, "Ref");
            if (silenced && (Game.Int(Game.Get(action, "Category")) & MagicCategory) != 0) return;
            int power = Game.Int(Game.Get(effect, "Power"));
            List<string> elements = ElementNames(Game.Get(effect, "Elements"));
            int script = Game.Int(Game.Get(effect, "ScriptId"));
            string kind = Kind(script);
            object info = Game.Get(action, "Info");
            // Without an element only the ones whose damage is known are attacks for certain.
            if (power <= 0 || (elements.Count == 0 && kind == null) || Game.Bool(Game.Get(info, "DefaultAlly")) || Game.Int(Game.Get(info, "Target")) == EveryoneTarget) return;

            long hp = script == DarksideScript ? Number(unit, "MaximumHp") / DarksideShare : 0;
            if (hp > 0 && Number(unit, "CurrentHp") <= hp) return;

            object from = null;
            if (!PartyReader.Knows(holder, taught))
            {
                foreach (object item in gear)
                    if (from == null && PartyReader.IsItem(item) && Array.IndexOf((int[])Game.Get(PartyReader.Items[item], "ability"), taught) >= 0) from = item;
                if (from == null) return;
            }
            json.Open().Add("name", PartyReader.AbilityName(id)).Add("elements", elements).Add("power", power).Add("mp", Cost(player, action));
            if (kind != null) json.Add("kind", kind);
            if (hp > 0) json.Add("hp", hp);
            if (script == LevelScript) json.Add("levels", Game.Int(Game.Get(effect, "Rate")));
            if (from != null) json.Add("from", PartyReader.ItemName(from)).Add("icon", PartyReader.Icon(PartyReader.Items[from]));
            json.Close();
        }

        /// <summary>The monsters' Tetra Master cards by name, in the player's own language.</summary>
        static IEnumerable Cards(string language)
        {
            if (cards != null && cardsLanguage == language) yield break;
            Dictionary<string, int> found = new Dictionary<string, int>();
            for (int i = 0; i < MonsterCards; i++)
            {
                string name = Game.Clean(Game.Call("Assets.Sources.Scripts.UI.Common.FF9TextTool", "CardName", Game.EnumOf("Memoria.Data.TetraMasterCardId", i)));
                if (name.Length > 0) found[name] = i;
                if (i % CardStep == 0) yield return null;
            }
            cards = found;
            cardsLanguage = language;
        }
    }
}
