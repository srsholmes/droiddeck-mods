// The game's classes that Companion.dll reads, with the same names and shapes and a made-up party and fight.
using System;
using System.Collections.Generic;
using Memoria.Data;
using UnityEngine;

public class PersistenSingleton<T> : MonoBehaviour where T : MonoBehaviour { private static T instance; public static void Set(T t) => instance = t; }
public class UIManager : PersistenSingleton<UIManager> { public static BattleHUD Battle { get; } = new(); public static UIKeyTrigger Input { get; } = new(); public BoosterSlider Booster = new(); public bool IsPlayerControlEnable = true, IsWarningDialogEnable; public enum UIState { FieldHUD, MainMenu, Title, WorldHUD, BattleHUD } public UIState State { get; set; } public bool IsLoading { get; set; } }
namespace Assets.Scripts.Common { public class SceneDirector : PersistenSingleton<SceneDirector> { public static bool IsBattleScene() => Application.loadedLevelName == "BattleMap"; public bool IsFading { get; set; } } }
public class BattleHUD { public List<int> ReadyQueue { get; } = new(); public List<int> InputFinishList { get; } = new(); public int CurrentPlayerIndex { get; set; } = -1; }
public static class battle { public static int GARNET_SUMMON_FLAG; }
public class CMD_DATA { }
public class BTL_DATA { public ItemAttack weapon; }
namespace Memoria.Data { public class ItemAttack { public BTL_REF Ref = new(); } }
public class FF9StateSystem : PersistenSingleton<FF9StateSystem>
{
    public byte mode;
    public static CommonState Common { get; } = new();
    public static BattleStateSystem Battle { get; } = new();
    public static SettingsState Settings { get; } = new();
}
public class CommonState { public FF9StateGlobal FF9 = new(); }
// The boosters. Calls are written down, so the test sees what the companion asked for.
public enum BoosterType { BattleAssistance, HighSpeedMode, Rotation, Attack9999, NoRandomEncounter, Perspective, Help, MasterSkill, LvMax, GilMax, None }
public class SettingsState
{
    public static List<string> Calls = new();
    public static bool IsRapidEncounter, Broken;
    public static int IsFriendlyBattleOnly;
    public static int FastForwardGameSpeed => 3;
    public bool[] IsBoosterButtonActive = { false, false, true, false, false, false, false, false };
    public void CallBoosterButtonFuntion(BoosterType buttonType, bool setActive = true)
    {
        if (Broken) throw new InvalidOperationException("booster broken on purpose");
        Calls.Add($"{buttonType} {setActive}");
        IsBoosterButtonActive[(int)buttonType] = setActive;
    }
}
public class BoosterSlider
{
    public void SetBoosterHudIcon(BoosterType type, bool isActive) => SettingsState.Calls.Add($"icon {type} {isActive}");
    public void SetBoosterButton(BoosterType type, bool isActive) => SettingsState.Calls.Add($"button {type} {isActive}");
    public void ShowWaringDialog(BoosterType type, Action callback = null) => SettingsState.Calls.Add($"question {type}");
}
public class UIKeyTrigger { private bool TurboKey; public bool Turbo => TurboKey; }
public enum MinigameHUD { None, Chanbara }
public static class EventHUD { public static MinigameHUD CurrentHUD { get; set; } }
public class MBG { public static MBG Film; public static bool IsNull => Film == null; public static MBG Instance => Film; public bool IsFinishedForDisableBooster() => false; }
public class BattleStateSystem { public bool Boss; public bool isNoBoosterMap() => Boss; public int battleMapIndex; public FF9StateBattleSystem FF9Battle = new(); }
public class FF9StateGlobal
{
    public PARTY_DATA party = new();
    public List<FF9ITEM> item = new();
    public Dictionary<CharacterId, PLAYER> player = new();
    public PLAYER GetPlayer(CharacterId id) => player.GetValueOrDefault(id);
}
public class PARTY_DATA { public PLAYER[] member = new PLAYER[4]; }
public class FF9ITEM { public RegularItem id; public byte count; }
public class PLAYER
{
    public string Name { get; set; }
    public CharacterId Index { get; set; }
    public CharacterPresetId PresetId { get; set; }
    public byte level, trance, mpCostFactor = 100;
    public PLAYER_INFO info = new();
    public CharacterEquipment equip = new();
    public Dictionary<int, int> ap = new();
    public HashSet<SupportAbility> saExtended = new();
}
public class PLAYER_INFO { public CharacterSerialNumber serial_no; }
public class FF9ITEM_DATA { public int[] ability; public ulong equip; public ItemType type; public int shape, color; public uint price; }
public static class ff9item { public static Dictionary<RegularItem, FF9ITEM_DATA> _FF9Item_Data = new(); }
public static class ff9feqp { public static ulong GetCharacterEquipMask(PLAYER p) => 1ul << (11 - (int)p.Index); }
public class AA_DATA { public byte Category, Type; public BattleCommandInfo Info = new(); public BTL_REF Ref = new(); public int MP; }
public class BattleCommandInfo { public bool DefaultAlly; public TargetType Target; }
public static class ff9 { public static HashSet<ushort> w_friendlyBattles = new(); }
public static class FF9BattleDB { public static Dictionary<int, BattleMagicSwordSet> MagicSwordData = new(); }
// An EffectElement up to Memoria 2026-10-31, an ElementSet since v2026.11.09. object, so one run covers both.
public class BTL_REF { public int ScriptId, Power, Rate; public object Elements; }
public class BTL_SCENE { public BTL_SCENE_INFO Info = new(); public string nameIdentifier; }
public class BTL_SCENE_INFO { public bool Runaway, NoMagical, ReverseAttack; }
public class FF9StateBattleSystem
{
    public byte btl_phase;
    public sbyte btl_escape_fade = 32;
    public BTL_SCENE btl_scene = new();
    public CMD_DATA cur_cmd { get; set; }
    public List<Memoria.BattleUnit> units = new();
    public IEnumerable<Memoria.BattleUnit> EnumerateBattleUnits() => units;
}
public static class AssetManager { public static AssetFolder[] FolderHighToLow = { new() { FolderPath = "DroidDeckCompanion/" }, new() { FolderPath = "MoguriMain/" }, new() { FolderPath = "" } }; public class AssetFolder { public string FolderPath; } }
public class UISpriteData { public string name; public int x, y, width, height; public Texture texture; }
public class UIAtlas : MonoBehaviour { public Texture texture { get; set; } public Dictionary<string, UISpriteData> sprites = new(); public UISpriteData GetSprite(string n) => sprites.GetValueOrDefault(n); }

namespace Memoria.Data
{
    public enum CharacterId { Zidane, Vivi, Garnet, Steiner, Freya, Beatrix = 11 }
    public enum CharacterPresetId { Zidane, Vivi, Garnet, Steiner, Freya }
    public enum CharacterSerialNumber { A, B, C }
    public enum RegularItem { Dagger = 1, IceStaff = 58, LeatherHat = 112, Potion = 236, NoItem = 255 }
    [Flags] public enum ItemType : byte { Weapon = 128, Armlet = 64, Helmet = 32, Armor = 16, Accessory = 8, Item = 4, Gem = 2, Usable = 1 }
    public enum SupportAbility { MasterThief = 24, Healer, Bandit = 41 }
    public enum BattleAbilityId { Fire = 25, Blizzard = 29, Bio = 38, Comet = 42, Doomsday = 48, FireSword = 50, BlizzardSword = 56, BioSword = 75, ThunderSlash = 149 }
    public enum TargetType : byte { SingleAny, SingleEnemy = 2, ManyAny, AllEnemy = 8, Everyone = 12 }
    public class BattleMagicSwordSet { public CharacterId Supporter, Beneficiary; public int[] BaseAbilities, UnlockedAbilities; public BattleStatus SupporterBlockingStatus, BeneficiaryBlockingStatus; }
    public enum BattleCommandId { None, Attack, Steal }
    public enum TetraMasterCardId { Goblin, Fang }
    [Flags] public enum BattleStatus : uint { Petrify = 1, Silence = 8, Blind = 16, EasyKill = 128, Confuse = 1024, Berserk = 2048, Stop = 4096, Poison = 65536, Sleep = 131072, Slow = 1048576, Heat = 16777216, Mini = 268435456 }
    [Flags] public enum EffectElement : byte { None = 0, Fire = 1, Cold = 2, Thunder = 4, Holy = 64, Dark = 128 }
    public enum ElementToken { Fire, Cold }
    public class ElementSet : HashSet<ElementToken> { public EffectElement ToEffectElement() { EffectElement e = 0; foreach (var t in this) e |= (EffectElement)(1 << (int)t); return e; } }
    public class CharacterEquipment { public RegularItem[] a = { RegularItem.NoItem, RegularItem.NoItem, RegularItem.NoItem, RegularItem.NoItem, RegularItem.NoItem }; public RegularItem this[int i] { get => a[i]; set => a[i] = value; } }
    public class CharacterAbility { public int Id; public bool IsPassive => Id >= 192; public int Ap; }
    public class CharacterCommandSet { public BattleCommandId[] Regular; }
}
namespace Memoria.Database { public static class CharacterCommands { public static Dictionary<CharacterPresetId, CharacterCommandSet> CommandSets = new(); } }
namespace Memoria.Assets { public static class Localization { public static string CurrentSymbol { get; set; } = "US"; } }
namespace FF9
{
    public static class ff9abil
    {
        public static Dictionary<CharacterPresetId, CharacterAbility[]> _FF9Abil_PaData = new();
        public static Dictionary<int, AA_DATA> actions = new();
        static CharacterAbility Of(PLAYER p, int id) => Array.Find(_FF9Abil_PaData[p.PresetId], a => a.Id == id);
        public static bool FF9Abil_HasAp(PLAYER p) => true;
        public static int FF9Abil_GetIndex(PLAYER p, int id) => Array.FindIndex(_FF9Abil_PaData[p.PresetId], a => a.Id == id);
        public static int FF9Abil_GetAp(PLAYER p, int id) => p.ap.GetValueOrDefault(id);
        public static int FF9Abil_GetMax(PLAYER p, int id) => Of(p, id)?.Ap ?? 0;
        public static bool FF9Abil_IsMaster(PLAYER p, int id) => Of(p, id) != null && FF9Abil_GetAp(p, id) >= FF9Abil_GetMax(p, id);
        public static bool IsAbilityActive(int id) => id < 192;
        public static BattleAbilityId GetActiveAbilityFromAbilityId(int id) => (BattleAbilityId)id;
        public static SupportAbility GetSupportAbilityFromAbilityId(int id) => (SupportAbility)(id - 192);
        public static AA_DATA GetActionAbility(int id) => actions[id];
    }
}
namespace Assets.Sources.Scripts.UI.Common
{
    public static class FF9TextTool
    {
        public static int SlowMs, Asked;
        public static Action OnItem;
        public static string ItemName(RegularItem i)
        {
            Asked++;
            if (SlowMs > 0) System.Threading.Thread.Sleep(SlowMs);
            OnItem?.Invoke();
            return "[FEED=1]" + i;
        }
        public static string ActionAbilityName(BattleAbilityId i) => i.ToString();
        public static string SupportAbilityName(SupportAbility i) => i + " \"quoted\"";
        public static string CardName(TetraMasterCardId i) => i.ToString();
    }
    public static class FF9UIDataTool
    {
        public static string AvatarSpriteName(CharacterSerialNumber n) => "face0" + (int)n;
        public static UIAtlas IconAtlas { get; set; }
        public static UIAtlas FaceAtlas { get; set; }
        public static UIAtlas GrayAtlas { get; set; }
        public static UIAtlas BlueAtlas { get; set; }
        public static UIAtlas QuadMistImageAtlas { get; set; }
        public static UIAtlas QuadMistCardAtlas { get; set; }
    }
}
namespace Memoria
{
    public class Configuration { public static class Control { public static bool TurboDialog { get; set; } } public static class Hacks { public static int StealingAlwaysWorks { get; set; } } }
    public class BattleEnemy { public RegularItem[] StealableItems { get; set; } public ushort[] StealableItemRates { get; set; } }
    public class BattleUnit
    {
        public bool Broken;
        public ushort Id { get; set; }
        public bool IsPlayer => player != null;
        public PLAYER player;
        public PLAYER Player => player;
        public bool IsTargetable { get; set; } = true;
        public bool IsDisappear { get; set; }
        public string Name { get; set; }
        public byte Level { get; set; }
        public byte Will { get; set; } = 20;
        public byte Strength { get; set; } = 21;
        public byte Magic { get; set; } = 24;
        public int WeaponPower { get; set; } = 12;
        public byte Dexterity { get; set; } = 30;
        public byte Row { get; set; }
        public bool HasLongRangeWeapon { get; set; }
        public bool IsLevitate { get; set; }
        public bool IsZombie { get; set; }
        public bool IsHealingRod { get; set; }
        public BTL_DATA Data { get; } = new();
        public int PhysicalDefence { get; set; } = 10;
        public int MagicDefence { get; set; } = 11;
        public uint CurrentHp { get; set; } = 100;
        public uint MaximumHp { get; set; } = 200;
        public uint CurrentMp => Broken ? throw new InvalidOperationException("broken on purpose") : 40u;
        public bool HasTrance { get; set; } = true;
        public byte Trance { get; set; } = 90;
        public BattleEnemy Enemy { get; set; }
        public EffectElement WeakElement { get; set; }
        public EffectElement AbsorbElement { get; set; }
        public EffectElement GuardElement { get; set; }
        public EffectElement HalfElement { get; set; }
        public EffectElement WeaponElement { get; set; }
        public BattleStatus ResistStatus { get; set; }
        public BattleStatus CurrentStatus { get; set; }
        public BattleStatus PermanentStatus { get; set; }
    }
}
