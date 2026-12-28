// As much of Unity and of the game as GameReader.cs touches, with the same names. No code of the game: only the shapes.
using UnityEngine;

namespace UnityEngine
{
    public class Object { }
    public class Component : Object
    {
        Transform mine; public virtual Transform transform => mine ??= new();
        public List<Component> Inside = new();
        public T[] GetComponentsInChildren<T>(bool hidden) => Inside.OfType<T>().ToArray();
    }
    public class Transform : Component { public Matrix4x4 localToWorldMatrix; public override Transform transform => this; }
    public struct Vector2
    {
        public float x, y;
        public Vector2(float x, float y) { this.x = x; this.y = y; }
        public float sqrMagnitude => x * x + y * y;
        public static Vector2 operator -(Vector2 a, Vector2 b) => new(a.x - b.x, a.y - b.y);
    }
    public struct Vector3 { public float x, y, z; public Vector3(float x, float y) { this.x = x; this.y = y; z = 0; } }
    public struct Rect { public float xMin, yMin, xMax, yMax; }
    public struct Matrix4x4 { public float dx, dy; public Vector3 MultiplyPoint(Vector3 p) => new(p.x + dx, p.y + dy); }
}

public enum AbilityType { Bash = 0, ChargeFlame = 2, WallJump = 3, Magnet = 10, MapMarkers = 38 }
public enum WorldMapIconType { Keystone = 0, KeystoneDoorFour = 8, KeystoneDoorOpen = 9, AbilityPedestal = 10, Invisible = 16, Experience = 17 }
public enum WorldMapAreaState { Hidden, Discovered, Visited }
public enum DifficultyMode { Easy, Normal, Hard, OneLife }
public record struct MoonGuid(int A);
public class MessageProvider : UnityEngine.Object { public string Says; public override string ToString() => Says; }
public class Condition : UnityEngine.Object { public bool True; public bool Validate(object context) => True; }

public class CageStructureTool : Component
{
    public class Vertex { public Vector3 Position; }
    public class Face { public int ID; public List<int> Vertices = new(); }
    public List<Face> Faces = new();
    public List<Vertex> Vertices = new();
    public Vertex VertexByIndex(int i) => i >= 0 && i < Vertices.Count ? Vertices[i] : null;
}
public class GameWorldArea : Component
{
    public class WorldMapIcon { public MoonGuid Guid; public WorldMapIconType Icon; public Vector2 Position; }
    public List<WorldMapIcon> Icons = new();
    public string AreaIdentifier;
    public MessageProvider AreaName;
    public CageStructureTool CageStructureTool = new();
    public Rect BoundingRect;
    public Condition VisitableCondition;
}
public class RuntimeWorldMapIcon
{
    public WorldMapIconType Icon;
    public bool Shown;
    public bool IsVisible(AreaMapUI map) => Shown;
}
public class RuntimeGameWorldArea
{
    public GameWorldArea Area;
    public List<RuntimeWorldMapIcon> Icons = new();
    public Dictionary<int, WorldMapAreaState> States = new();
    public int CompletionPercentage;
    public WorldMapAreaState GetFaceState(int id) => States.GetValueOrDefault(id);
}
public class GameWorld : Component
{
    public static GameWorld Instance;
    public List<RuntimeGameWorldArea> RuntimeAreas = new();
    public RuntimeGameWorldArea CurrentArea;
    public MessageProvider ObjectiveText;
    public int CompletionPercentage;
}
public class AreaMapDebugNavigation : Component { }
public class AreaMapUI : Component { public static AreaMapUI Instance; public AreaMapDebugNavigation DebugNavigation = new(); }
public class GameStateMachine : Component
{
    public enum State { Logos, StartScreen, TitleScreen, Game, WatchCutscenes, TrialEnd, Prologue }
    public static GameStateMachine Instance;
    public State CurrentState;
    public bool IsInExtendedTitleScreen() => CurrentState <= State.TitleScreen;
}
public class GameTimer : Component { public int TotalMinutes; }
public class GameController : Component { public static GameController Instance; public bool IsLoadingGame; public GameTimer Timer = new(); }
public class DifficultyController : Component { public static DifficultyController Instance; public DifficultyMode Difficulty; }
public class SeinDeathCounter : Component { public static SeinDeathCounter Instance; public static int Count; }
public class SeinHealthController { public float Amount; public int MaxHealth; }
public class SeinMortality { public SeinHealthController Health = new(); }
public class SeinEnergy { public float Current, Max; }
public class SeinInventory { public int Keystones, MapStones, SkillPointsCollected; }
public class SeinLevel { public int SkillPoints, Current, Experience, ExperienceForNextLevel; }
public class PlayerAbilities { public HashSet<AbilityType> Got = new(); public bool HasAbility(AbilityType a) => Got.Contains(a); }
public class SeinSoulFlame : Component { public bool SoulFlameExists; public Vector3 SoulFlamePosition; }
public class SeinCharacter : Component
{
    public SeinSoulFlame SoulFlame = new();
    public Vector3 Position;
    public SeinMortality Mortality = new();
    public SeinEnergy Energy = new();
    public SeinInventory Inventory = new();
    public SeinLevel Level = new();
    public PlayerAbilities PlayerAbilities = new();
}
public class InventoryAbilityItem : Component { public MessageProvider AbilityName, AbilityDescription; public AbilityType Ability; }
public class InventoryManager : Component { public static InventoryManager Instance; }
public class GameMapTeleporter { public string Identifier; public Vector3 WorldPosition; public bool Activated; public MessageProvider Name; }
public class TeleporterController : Component { public static TeleporterController Instance; public List<GameMapTeleporter> Teleporters = new(); }
public class SkillItem : Component
{
    public int RequiredSkillPoints = 1, RequiredHardSkillPoints = 2;
    public List<AbilityType> RequiredAbilities = new();
    public List<SkillItem> RequiredItems = new();
    public AbilityType Ability;
    public MessageProvider NameMessageProvider, DescriptionMessageProvider;
}
public class SkillTreeLaneLogic : Component { public List<SkillItem> Skills = new(); }
public class SkillTreeManager : Component
{
    public static SkillTreeManager Instance;
    public SkillTreeLaneLogic EnergyLane = new(), UtilityLane = new(), CombatLane = new();
}
public class Objective : UnityEngine.Object { public Vector2 Position; }

namespace Game
{
    public class Characters { public static SeinCharacter Sein; }
    public static class Objectives { public static List<Objective> All = new(); }
}
namespace Sein.World
{
    public static class Events { public static bool WaterPurified, WindRestored, WarmthReturned; }
    public static class Keys { public static bool GinsoTree, ForlornRuins, MountHoru; }
}
