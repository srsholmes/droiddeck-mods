// Stands in for the game to try the starter: the same names, a made-up chapter, and the same searches in its own classes.
// Started with a file name, it plays both sides: it is the game, and it listens as DroidDeck would and writes down what arrives.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text.RegularExpressions;
using System.Threading;
using Microsoft.Xna.Framework;
using Monocle;

[assembly: AssemblyVersion("1.0.0.0")]

namespace Monocle
{
    public class Entity { public Vector2 Position; }
    public class Component { public Entity Entity { get; set; } }
    public class Tracker { public Entity One; public T GetEntity<T>() where T : Entity => One as T; }
    public class Scene { public bool Paused; public Tracker Tracker { get; } = new Tracker(); }
    public class Engine : Game
    {
        public Version Version;
        static Scene scene;
        public static Engine Instance { get; private set; }
        public static bool Broken;
        public static Scene Scene { get => Broken ? throw new MissingFieldException("made up") : scene; set => scene = value; }
        public Engine() { Instance = this; }
        public void Frame() => Update(new GameTime());
    }
}

namespace Celeste
{
    public enum AreaMode { Normal, BSide, CSide }
    public struct AreaKey { public int ID; public AreaMode Mode; }
    public struct EntityID
    {
        public string Level; public int ID;
        public EntityID(string level, int id) { Level = level; ID = id; }
        public string Key { get => Level + ":" + ID; set { } }
    }
    public class EntityData
    {
        public int ID; public string Name; public LevelData Level; public Vector2 Position;
        public Dictionary<string, object> Values = new Dictionary<string, object>();
        public int Int(string key, int other = 0) => Values.TryGetValue(key, out var v) ? (int)v : other;
        public bool Bool(string key, bool other = false) => Values.TryGetValue(key, out var v) ? (bool)v : other;
    }
    public class WindController { public enum Patterns { None, Left } }
    public class LevelData { public string Name; public Rectangle Bounds; public List<EntityData> Entities = new List<EntityData>(); public WindController.Patterns WindPattern; }
    public class MapData
    {
        public bool DetectedHeartGem;
        public List<LevelData> Levels = new List<LevelData>();
        public List<EntityData> Strawberries = new List<EntityData>(), Goldenberries = new List<EntityData>();
    }
    public class CheckpointData { public string Level, Name; }
    public class ModeProperties { public string Path; public int TotalStrawberries; public CheckpointData[] Checkpoints; public MapData MapData; }
    public class AreaData
    {
        public static List<AreaData> Areas;
        public string Name, Icon, Spike = "default";
        public bool Interlude, CanFullClear;
        public Color TitleBaseColor, TitleAccentColor;
        public ModeProperties[] Mode;
        public bool HasMode(AreaMode mode) => Mode.Length > (int)mode && Mode[(int)mode] != null && Mode[(int)mode].Path != null;
    }
    public class AreaModeStats
    {
        public int TotalStrawberries; public bool Completed, HeartGem;
        public HashSet<EntityID> Strawberries = new HashSet<EntityID>();
        public HashSet<string> Checkpoints = new HashSet<string>();
    }
    public class AreaStats { public bool Cassette; public AreaModeStats[] Modes; public int TotalStrawberries => Modes.Sum(m => m.TotalStrawberries); }
    public class SaveData
    {
        public static SaveData Instance;
        public long Time;
        public int UnlockedAreas, TotalDeaths, TotalStrawberries, TotalGoldenStrawberries, FileSlot;
        public bool RevealedChapter9;
        public List<AreaStats> Areas = new List<AreaStats>();
        public int UnlockedModes => 1;
        public int TotalHeartGems => 0;
        public int TotalCassettes => 0;
    }
    public class Session
    {
        public AreaKey Area;
        public HashSet<string> LevelFlags = new HashSet<string>();
        public string Level; public long Time; public int Deaths, DeathsInCurrentLevel; public bool Cassette, HeartGem;
        public LevelData LevelData => AreaData.Areas[Area.ID].Mode[(int)Area.Mode].MapData.Levels.FirstOrDefault(l => l.Name == Level);
    }
    public class Level : Scene { public Session Session; }
    public class Follower : Component { }
    public class Leader : Component { public List<Follower> Followers = new List<Follower>(); }
    public class Actor : Entity { }
    public class Player : Actor { public Leader Leader = new Leader(); public bool Dead { get; private set; } }
    public class Strawberry : Entity { public bool Golden { get; private set; } public Strawberry(bool golden) { Golden = golden; } }
    public static class Dialog
    {
        static readonly Dictionary<string, string> words = new Dictionary<string, string> { ["area_1"] = "Test \"City\"", ["checkpoint_1_0"] = "Crossing" };
        public static string Clean(string name, Language language = null) => words.TryGetValue(name, out var text) ? text : "XXX";
    }
    public class Language { }

    public class Celeste : Engine
    {
        public new static Celeste Instance;
        static readonly int port = 27479;
        static int failed;

        static void Check(string what, bool ok) { Console.WriteLine((ok ? "ok   " : "FAIL ") + what); if (!ok) failed = 1; }

        [STAThread]
        static int Main(string[] args)
        {
            var entry = Assembly.GetEntryAssembly();
            Check("the game finds its own classes in the entry assembly", entry.GetTypes().Any(t => t.Name == "Strawberry"));
            Check("the game would look for its pictures here", Path.GetDirectoryName(entry.Location) == AppDomain.CurrentDomain.BaseDirectory.TrimEnd('/', '\\'));
            Check("arguments arrive", args.Length == 2 && args[1] == "two words");
            Check("on a thread for windows", Thread.CurrentThread.GetApartmentState() == ApartmentState.STA);

            var lines = new List<string>();
            var listener = new TcpListener(IPAddress.Loopback, port);
            listener.Start();
            new Thread(() =>
            {
                try
                {
                    using (var reader = new StreamReader(listener.AcceptTcpClient().GetStream()))
                        for (var line = reader.ReadLine(); line != null; line = reader.ReadLine()) lock (lines) lines.Add(line);
                }
                catch (IOException) { } // we are leaving
            }) { IsBackground = true }.Start();

            Thread.Sleep(600);
            Instance = new Celeste { Version = new Version(1, 4, 0, 0) };
            Scene = new Scene();
            Run(1500);
            Check("the companion listens", Instance.Components.Count == 1);
            var level = MakeUp();
            Scene = level;
            Run(1200);
            level.Session.Deaths = level.Session.DeathsInCurrentLevel = 13;
            level.Session.Time += 3L * 60 * 10_000_000;
            level.Paused = true;
            ((Player)level.Tracker.GetEntity<Player>()).Leader.Followers.Add(new Follower { Entity = new Strawberry(true) });
            SaveData.Instance.Areas[1].Modes[0].Strawberries.Add(new EntityID("2", 7));
            Run(1200);

            string[] got;
            lock (lines) got = lines.ToArray();
            Check("the secret comes first", got.FirstOrDefault() == "test-token");
            Check("then hello", got.Length > 1 && got[1].Contains("\"t\":\"hello\""));
            foreach (var topic in new[] { "chapter", "found", "now", "room", "journal", "status" }) Check(topic + " arrives", got.Any(l => l.Contains("\"t\":\"" + topic + "\"")));
            var last = got.Last(l => l.Contains("\"t\":\"now\""));
            Check("minutes, deaths, pause and golden berry are read: " + last, last.Contains("\"roomDeaths\":13") && last.Contains("\"roomMinutes\":3") && last.Contains("\"paused\":true") && last.Contains("\"golden\":true"));
            Check("a new berry is noticed", got.Last(l => l.Contains("\"t\":\"found\"")).Contains("\"2:7\""));
            Check("nothing is sent twice", got.Count(l => l.Contains("\"t\":\"chapter\"")) == 1 && got.Count(l => l.Contains("\"t\":\"found\"")) == 2);
            Check("the journal counts red berries only: " + got.Last(l => l.Contains("\"t\":\"journal\"")), Regex.IsMatch(got.Last(l => l.Contains("\"t\":\"journal\"")), "\"id\":1,[^{}]*\"berries\":0,[^{}]*\"total\":2[,}]"));
            Check("hearts in the journal only where the game's own has them", Regex.IsMatch(got.Last(l => l.Contains("\"t\":\"journal\"")), "\"id\":1,[^{}]*\"hearts\":\\[false\\].*\"id\":2,[^{}]*\"hearts\":\\[\\].*\"id\":3,[^{}]*\"hearts\":\\[false\\]"));
            Check("no part gave up", !got.Any(l => l.Contains("\"off\"") || l.Contains("\"error\"")));
            File.WriteAllLines(args[0], got.Skip(1).Where(l => !l.Contains("\"t\":\"beat\"")).Select(l => Regex.Replace(l, "\"session\":\"[^\"]*\"", "\"session\":\"from-the-mod\"")));

            // Another chapter: what belongs to it says so, because the chapter itself arrives first.
            Scene = new Level { Session = new Session { Area = new AreaKey { ID = 2 }, Level = "1", LevelFlags = { "1" } } };
            Run(1200);
            lock (lines) got = lines.ToArray();
            Check("found and now name their chapter", got.Last(l => l.Contains("\"t\":\"found\"")).Contains("\"chapter\":2,\"side\":0") && got.Last(l => l.Contains("\"t\":\"now\"")).Contains("\"chapter\":2,\"side\":0"));

            Scene = new Level { Session = new Session { Area = new AreaKey { ID = 3 }, Level = "1", LevelFlags = { "1" } } };
            Run(1200);
            lock (lines) got = lines.ToArray();
            bool Heart(int id) => got.Last(l => l.Contains("\"t\":\"chapter\"") && l.Contains("\"id\":" + id + ",")).Contains("\"hasHeart\":true");
            Check("a real heart is announced, a fake one is not", Heart(3) && !Heart(2));

            // One bad read is forgiven, three in a row are the end, and the page is told.
            string Stage() { lock (lines) return Regex.Match(lines.Last(l => l.Contains("\"t\":\"status\"")), "\"stage\":\"(\\w+)\"").Groups[1].Value; }
            Broken = true;
            Run(600);
            Broken = false;
            Run(1200);
            Check("one bad read: still " + Stage(), Stage() == "playing");
            Broken = true;
            Run(2200);
            Check("three bad reads: " + Stage(), Stage() == "stopped");
            return failed == 0 ? 7 : 1;
        }

        static void Run(int ms) { for (var end = Environment.TickCount + ms; Environment.TickCount < end; Thread.Sleep(16)) Instance.Frame(); }

        static Level MakeUp()
        {
            LevelData Room(string name, int x, params (int Id, string Name, int Section, bool Moon)[] things)
            {
                var room = new LevelData { Name = name, Bounds = new Rectangle { X = x, Y = 0, Width = 320, Height = 180 } };
                foreach (var t in things)
                    room.Entities.Add(new EntityData { ID = t.Id, Name = t.Name, Level = room, Position = new Vector2 { X = 40, Y = 60 }, Values = { ["checkpointID"] = t.Section, ["order"] = t.Id, ["moon"] = t.Moon } });
                return room;
            }
            // The game notes a fake heart as a heart too.
            MapData Gem(LevelData room, bool fake)
            {
                room.Entities.Add(new EntityData { ID = 5, Name = "blackGem", Level = room, Values = { ["fake"] = fake } });
                return new MapData { DetectedHeartGem = true, Levels = { room } };
            }
            var map = new MapData { DetectedHeartGem = false, Levels = { Room("1", 0, (1, "goldenBerry", 0, false), (2, "strawberry", 0, false), (3, "spring", 0, false), (4, "spring", 0, false)), Room("2", 320, (7, "strawberry", 1, false), (8, "strawberry", 0, true), (9, "cassette", 0, false)) } };
            foreach (var e in map.Levels.SelectMany(l => l.Entities)) { if (e.Name == "strawberry") map.Strawberries.Add(e); if (e.Name == "goldenBerry") map.Goldenberries.Add(e); }
            var none = new ModeProperties { Path = "0-Intro", MapData = new MapData() };
            AreaData.Areas = new List<AreaData>
            {
                new AreaData { Name = "area_0", Icon = "areas/intro", Interlude = true, Mode = new[] { none, null, null } },
                new AreaData { Name = "area_1", Icon = "areas/city", CanFullClear = true, TitleBaseColor = new Color { R = 0x6c, G = 0x7c, B = 0x81 }, Mode = new[] { new ModeProperties { Path = "1-ForsakenCity", TotalStrawberries = 2, MapData = map, Checkpoints = new[] { new CheckpointData { Level = "2", Name = "checkpoint_1_0" } } }, null, null } },
                // Like Farewell, where the only heart is a fake one, and like any chapter with a real one.
                new AreaData { Name = "area_2", Icon = "areas/oldsite", Mode = new[] { new ModeProperties { Path = "2-OldSite", MapData = Gem(Room("1", 0), true) }, null, null } },
                new AreaData { Name = "area_3", Icon = "areas/resort", CanFullClear = true, Mode = new[] { new ModeProperties { Path = "3-CelestialResort", MapData = Gem(Room("1", 0), false) }, null, null } },
            };
            AreaStats Stats() => new AreaStats { Modes = new[] { new AreaModeStats(), new AreaModeStats(), new AreaModeStats() } };
            SaveData.Instance = new SaveData { FileSlot = 1, UnlockedAreas = 1, Time = 42L * 60 * 10_000_000, Areas = { Stats(), Stats(), Stats(), Stats() } };
            // Taken before: the golden berry and the moon berry. The game adds them to the same number as the red ones.
            var mine = SaveData.Instance.Areas[1].Modes[0];
            foreach (var id in new[] { new EntityID("1", 1), new EntityID("2", 8) }) { mine.Strawberries.Add(id); mine.TotalStrawberries++; }
            var player = new Player { Position = new Vector2 { X = 57.5f, Y = -3f } };
            var level = new Level { Session = new Session { Area = new AreaKey { ID = 1 }, Level = "1", LevelFlags = { "1" } } };
            level.Tracker.One = player;
            return level;
        }
    }
}
