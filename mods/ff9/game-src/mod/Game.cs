// Finds the game's classes by name, so a changed or missing member costs one topic, never the game.
// The members read here follow Companion.cs of ff9-recomp-android (GPL-3.0) and Memoria's source (MIT).
using System;
using System.Collections;
using System.Collections.Generic;
using System.Reflection;
using System.Text;

namespace FF9Companion
{
    static class Game
    {
        const BindingFlags All = BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static | BindingFlags.FlattenHierarchy;
        static readonly object[] NoArgs = new object[0];

        static readonly Dictionary<string, Type> types = new Dictionary<string, Type>();
        static readonly Dictionary<Type, Dictionary<string, MemberInfo>> members = new Dictionary<Type, Dictionary<string, MemberInfo>>();

        static readonly Dictionary<string, ulong> flags = new Dictionary<string, ulong>();

        public static Type T(string name)
        {
            Type type;
            if (!types.TryGetValue(name, out type)) types[name] = type = Type.GetType(name + ", Assembly-CSharp", false);
            if (type == null) throw new TypeLoadException("The game has no class " + name);
            return type;
        }

        static MemberInfo Find(Type type, string name)
        {
            Dictionary<string, MemberInfo> known;
            if (!members.TryGetValue(type, out known)) members[type] = known = new Dictionary<string, MemberInfo>();
            MemberInfo member;
            if (known.TryGetValue(name, out member)) return member;
            member = type.GetField(name, All);
            if (member == null) member = type.GetProperty(name, All);
            if (member == null)
                foreach (MethodInfo method in type.GetMethods(All)) if (method.Name == name) { member = method; break; }
            known[name] = member;
            return member;
        }

        static MemberInfo Need(Type type, string name)
        {
            MemberInfo member = Find(type, name);
            if (member == null) throw new MissingMemberException(type.FullName, name);
            return member;
        }

        static object Read(Type type, object target, string name)
        {
            MemberInfo member = Need(type, name);
            FieldInfo field = member as FieldInfo;
            return field != null ? field.GetValue(target) : ((PropertyInfo)member).GetValue(target, null);
        }

        /// <summary>A field or property of an object.</summary>
        public static object Get(object target, string name)
        {
            if (target == null) throw new NullReferenceException("No object to read " + name + " from");
            return Read(target.GetType(), target, name);
        }

        public static object Static(string type, string name) { return Read(T(type), null, name); }

        static void Write(Type type, object target, string name, object value)
        {
            MemberInfo member = Need(type, name);
            FieldInfo field = member as FieldInfo;
            if (field != null) field.SetValue(target, value);
            else ((PropertyInfo)member).SetValue(target, value, null);
        }

        public static void Set(object target, string name, object value)
        {
            if (target == null) throw new NullReferenceException("No object to write " + name + " to");
            Write(target.GetType(), target, name, value);
        }

        public static void SetStatic(string type, string name, object value) { Write(T(type), null, name, value); }

        /// <summary>A static method that has one overload in the game (all the ones used here do).</summary>
        public static object Call(string type, string method, params object[] args) { return ((MethodInfo)Need(T(type), method)).Invoke(null, args); }

        public static object CallOn(object target, string method, params object[] args) { return ((MethodInfo)Need(target.GetType(), method)).Invoke(target, args); }

        /// <summary>
        /// The live object of a PersistenSingleton, or null. Reads the field: the Instance property would create a missing one.
        /// </summary>
        public static object Singleton(string type)
        {
            FieldInfo field = T(type).BaseType.GetField("instance", BindingFlags.NonPublic | BindingFlags.Static);
            UnityEngine.Object found = field == null ? null : field.GetValue(null) as UnityEngine.Object;
            return found == null ? null : found;
        }

        public static int Int(object value) { return Convert.ToInt32(value); }
        public static bool Bool(object value) { return Convert.ToBoolean(value); }
        public static object EnumOf(string type, int value) { return Enum.ToObject(T(type), value); }

        /// <summary>A flags value by name, 0 when this build does not have the name.</summary>
        public static ulong Flag(string type, string name)
        {
            string key = type + "." + name;
            ulong flag;
            if (flags.TryGetValue(key, out flag)) return flag;
            Type t = T(type);
            return flags[key] = Enum.IsDefined(t, name) ? Convert.ToUInt64(Enum.Parse(t, name)) : 0;
        }

        /// <summary>A name as the player sees it: the game's text tags ([FEED=1], {W123H4}) and control characters removed.</summary>
        public static string Clean(object text)
        {
            string s = text as string;
            if (s == null) return "";
            StringBuilder sb = new StringBuilder(s.Length);
            int depth = 0;
            foreach (char c in s)
            {
                if (c == '[' || c == '{') depth++;
                else if ((c == ']' || c == '}') && depth > 0) depth--;
                else if (depth == 0 && c >= ' ') sb.Append(c);
            }
            return sb.ToString().Trim();
        }

        /// <summary>Names from the list that this build of the game does not have. Never reads a value, so it is safe at any time.</summary>
        public static List<string> Missing(string[] names)
        {
            List<string> missing = new List<string>();
            foreach (string name in names)
            {
                int bar = name.IndexOf('|');
                try { if (Find(T(name.Substring(0, bar)), name.Substring(bar + 1)) == null) missing.Add(name); }
                catch (Exception) { missing.Add(name); }
            }
            return missing;
        }
    }

    /// <summary>
    /// Every class member each topic reads. The self-test at start and game-src/check both use these lists:
    /// add a member here when a reader starts using it.
    /// </summary>
    static class Names
    {
        const string Text = "Assets.Sources.Scripts.UI.Common.FF9TextTool";
        const string Ui = "Assets.Sources.Scripts.UI.Common.FF9UIDataTool";

        public static readonly string[] Common =
        {
            "FF9StateSystem|mode", "FF9StateSystem|Common", "CommonState|FF9", "Memoria.Assets.Localization|CurrentSymbol",
        };

        public static readonly string[] Party =
        {
            "FF9StateGlobal|party", "FF9StateGlobal|item", "PARTY_DATA|member", "FF9ITEM|id", "FF9ITEM|count",
            "PLAYER|Name", "PLAYER|Index", "PLAYER|level", "PLAYER|trance", "PLAYER|equip", "PLAYER|info", "PLAYER_INFO|serial_no",
            "Memoria.Data.CharacterEquipment|get_Item",
            "ff9item|_FF9Item_Data", "FF9ITEM_DATA|ability", "FF9ITEM_DATA|equip", "FF9ITEM_DATA|type", "FF9ITEM_DATA|shape", "FF9ITEM_DATA|color", "FF9ITEM_DATA|price",
            "ff9feqp|GetCharacterEquipMask",
            "FF9.ff9abil|FF9Abil_HasAp", "FF9.ff9abil|FF9Abil_GetIndex", "FF9.ff9abil|FF9Abil_GetAp", "FF9.ff9abil|FF9Abil_GetMax", "FF9.ff9abil|FF9Abil_IsMaster",
            "FF9.ff9abil|IsAbilityActive", "FF9.ff9abil|GetActiveAbilityFromAbilityId", "FF9.ff9abil|GetSupportAbilityFromAbilityId",
            Text + "|ItemName", Text + "|ActionAbilityName", Text + "|SupportAbilityName", Ui + "|AvatarSpriteName",
        };

        public static readonly string[] Battle =
        {
            "FF9StateSystem|Battle", "BattleStateSystem|FF9Battle", "FF9StateBattleSystem|btl_phase", "FF9StateBattleSystem|btl_scene",
            "FF9StateBattleSystem|EnumerateBattleUnits", "BTL_SCENE|Info", "BTL_SCENE|nameIdentifier", "BTL_SCENE_INFO|Runaway", "BTL_SCENE_INFO|NoMagical", "BTL_SCENE_INFO|ReverseAttack", "BattleStateSystem|battleMapIndex", "ff9|w_friendlyBattles", "FF9StateBattleSystem|cur_cmd",
            "UIManager|Battle", "BattleHUD|ReadyQueue", "BattleHUD|InputFinishList",
            "Memoria.BattleUnit|Id", "Memoria.BattleUnit|IsPlayer", "Memoria.BattleUnit|IsTargetable", "Memoria.BattleUnit|IsDisappear", "Memoria.BattleUnit|Name",
            "Memoria.BattleUnit|Level", "Memoria.BattleUnit|Will", "Memoria.BattleUnit|CurrentHp", "Memoria.BattleUnit|MaximumHp", "Memoria.BattleUnit|CurrentMp",
            "Memoria.BattleUnit|Strength", "Memoria.BattleUnit|Magic", "Memoria.BattleUnit|WeaponPower", "Memoria.BattleUnit|Dexterity", "Memoria.BattleUnit|Row", "Memoria.BattleUnit|HasLongRangeWeapon", "Memoria.BattleUnit|Data", "BTL_DATA|weapon", "Memoria.Data.ItemAttack|Ref", "Memoria.BattleUnit|PhysicalDefence", "Memoria.BattleUnit|MagicDefence",
            "Memoria.BattleUnit|IsLevitate", "Memoria.BattleUnit|IsZombie", "Memoria.BattleUnit|IsHealingRod",
            "Memoria.BattleUnit|HasTrance", "Memoria.BattleUnit|Trance", "Memoria.BattleUnit|Player", "Memoria.BattleUnit|Enemy",
            "Memoria.BattleUnit|WeakElement", "Memoria.BattleUnit|AbsorbElement", "Memoria.BattleUnit|GuardElement", "Memoria.BattleUnit|HalfElement", "Memoria.BattleUnit|WeaponElement",
            "Memoria.BattleUnit|ResistStatus", "Memoria.BattleUnit|CurrentStatus", "Memoria.BattleUnit|PermanentStatus",
            "Memoria.BattleEnemy|StealableItems", "Memoria.BattleEnemy|StealableItemRates",
            "PLAYER|PresetId", "PLAYER|mpCostFactor", "battle|GARNET_SUMMON_FLAG", "PLAYER|saExtended", "FF9StateGlobal|GetPlayer",
            "Memoria.Database.CharacterCommands|CommandSets", "Memoria.Data.CharacterCommandSet|Regular",
            "FF9.ff9abil|_FF9Abil_PaData", "Memoria.Data.CharacterAbility|Id", "Memoria.Data.CharacterAbility|IsPassive", "FF9.ff9abil|GetActionAbility",
            "AA_DATA|Ref", "AA_DATA|MP", "AA_DATA|Info", "AA_DATA|Category", "AA_DATA|Type", "BTL_REF|ScriptId", "BTL_REF|Power", "BTL_REF|Elements", "BTL_REF|Rate", "BattleCommandInfo|DefaultAlly", "BattleCommandInfo|Target",
            "FF9BattleDB|MagicSwordData", "Memoria.Data.BattleMagicSwordSet|Supporter", "Memoria.Data.BattleMagicSwordSet|Beneficiary", "Memoria.Data.BattleMagicSwordSet|BaseAbilities",
            "Memoria.Data.BattleMagicSwordSet|UnlockedAbilities", "Memoria.Data.BattleMagicSwordSet|SupporterBlockingStatus", "Memoria.Data.BattleMagicSwordSet|BeneficiaryBlockingStatus",
            "Memoria.Configuration+Hacks|StealingAlwaysWorks", Text + "|CardName",
        };

        public static readonly string[] Turn = { "UIManager|Battle", "BattleHUD|CurrentPlayerIndex" };

        /// <summary>The question for the ones that stay is not here: it has two names, see Boosters.Question.</summary>
        public static readonly string[] Boosters =
        {
            "FF9StateSystem|Settings", "FF9StateSystem|Battle", "BattleStateSystem|FF9Battle", "BattleStateSystem|isNoBoosterMap", "FF9StateBattleSystem|btl_escape_fade",
            "SettingsState|IsBoosterButtonActive", "SettingsState|CallBoosterButtonFuntion", "SettingsState|FastForwardGameSpeed", "SettingsState|IsRapidEncounter", "SettingsState|IsFriendlyBattleOnly",
            "UIManager|State", "UIManager|Booster", "UIManager|Input", "UIManager|IsPlayerControlEnable", "UIManager|IsWarningDialogEnable",
            "BoosterSlider|SetBoosterHudIcon", "BoosterSlider|SetBoosterButton", "UIKeyTrigger|TurboKey", "Memoria.Configuration+Control|TurboDialog",
            "MBG|IsNull", "MBG|Instance", "MBG|IsFinishedForDisableBooster", "EventHUD|CurrentHUD", "Assets.Scripts.Common.SceneDirector|IsBattleScene",
        };

        public static readonly string[] Art =
        {
            "UIManager|State", "UIManager|IsLoading", "Assets.Scripts.Common.SceneDirector|IsFading",
            Ui + "|IconAtlas", Ui + "|FaceAtlas", Ui + "|GrayAtlas", Ui + "|BlueAtlas", Ui + "|QuadMistImageAtlas", Ui + "|QuadMistCardAtlas",
            "UIAtlas|GetSprite", "UIAtlas|texture", "UISpriteData|x", "UISpriteData|y", "UISpriteData|width", "UISpriteData|height", "UISpriteData|texture",
        };
    }
}
