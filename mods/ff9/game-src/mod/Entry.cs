using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using CompanionKit;
using UnityEngine;

namespace FF9Companion
{
    /// <summary>
    /// The real companion. The loader calls Start once and then the returned method every frame, inside its own catch.
    /// Reads the game twice a second, only while DroidDeck listens, and in small steps: a few milliseconds in one frame.
    /// </summary>
    public static class Entry
    {
        const int Port = 27462, ProtocolVersion = 1, MaxFailuresInARow = 3;
        const string ModVersion = "0.1.8";
        const float ReadEvery = 0.5f, PartyEveryInFights = 1f, ArtEvery = 0.05f, TurnEvery = 0.1f, SettleSeconds = 5f;
        const double BudgetMs = 3;

        delegate IEnumerable Reader(JsonText json);

        sealed class Topic
        {
            public string Name;
            public string[] Needs;
            public Reader Read;
            public int Failures;
            public string State = "waiting"; // waiting, ok, off
        }

        static readonly object LogGate = new object();
        static string folder, language = "", screen = "title", lastError;
        static CompanionLink35 link;
        static Topic party, battle, turn, boosters;
        static ArtExporter art;
        static bool artOff, commonOk, saidFirstData;
        static float nextRead, nextParty, nextArt, nextTurn, startedAt;
        static Meter reads, pictures;
        static int artState = -1;

        // What is being read now, over several frames.
        static readonly Queue<Topic> due = new Queue<Topic>();
        static Topic current;
        static IEnumerator steps;
        static JsonText draft;

        public static MethodInfo Start(string companionFolder)
        {
            folder = companionFolder;
            startedAt = Time.realtimeSinceStartup;
            reads = new Meter("read", Log);
            pictures = new Meter("picture step", Log);
            commonOk = Test("common", Names.Common);
            party = Make("party", Names.Party, PartyReader.Read);
            battle = Make("battle", Names.Battle, delegate(JsonText json) { return BattleReader.Read(json, language); });
            turn = Make("turn", Names.Turn, null); // one number, read in Turn()
            boosters = Make("boosters", Names.Boosters, null); // small, read in Booster()
            artOff = !Test("art", Names.Art);
            string token = Environment.GetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN");
            Log("3/4 waiting for DroidDeck, secret " + (string.IsNullOrEmpty(token) ? "MISSING: DroidDeck will refuse this connection" : "found"));
            link = new CompanionLink35(Port, ProtocolVersion, string.IsNullOrEmpty(token) ? null : token, new[] { "hello", "status", "art", "party", "battle", "turn", "boosters" }, Log);
            link.AllowCommands(Boosters.Commands());
            link.Publish("hello", Hello());
            if (!commonOk)
            {
                // Nothing will be read, so this is the only time the page can hear why.
                party.State = battle.State = turn.State = boosters.State = "off";
                artOff = true;
                link.Publish("status", Status());
            }
            if (boosters.State == "off") link.Publish("boosters", Boosters.Off);
            OnQuit();
            return typeof(Entry).GetMethod("Tick");
        }

        public static void Tick()
        {
            float now = Time.realtimeSinceStartup;
            if (!link.Connected || !commonOk || now - startedAt < SettleSeconds)
            {
                Drop();
                if (art != null) art.Pause();
                return;
            }
            Commands();
            if (screen == "battle" && now >= nextTurn) { nextTurn = now + TurnEvery; Turn(); }
            bool reading = steps != null || due.Count > 0;
            if (!reading && now < nextRead)
            {
                if (now >= nextArt) { nextArt = now + ArtEvery; Art(now); }
                return;
            }
            Stopwatch watch = Stopwatch.StartNew();
            string what = "start";
            if (reading) what = Continue(watch);
            else { nextRead = now + ReadEvery; Begin(now); }
            reads.Add(watch.Elapsed.TotalMilliseconds, what);
        }

        /// <summary>"title", "field" and so on, or null while the game is not up yet.</summary>
        static string Screen()
        {
            object system = Game.Singleton("FF9StateSystem"), ui = Game.Singleton("UIManager");
            if (system == null || ui == null) return null;
            string level = Application.loadedLevelName;
            if (level == "BattleMap" && Game.Int(Game.Get(system, "mode")) == 2) return "battle";
            return level == "Title" ? "title" : level == "FieldMap" ? "field" : level == "WorldMap" ? "world" : "other";
        }

        static void Begin(float now)
        {
            string at = Screen();
            if (at == null) return;
            screen = at;
            language = Game.Static("Memoria.Assets.Localization", "CurrentSymbol") as string ?? "";
            bool fighting = screen == "battle";
            // The party data also exists behind the title screen, from the last game played.
            if (fighting || screen == "field" || screen == "world")
            {
                // Gear and AP do not change during a fight: read them less often there.
                if (party.State != "off" && (!fighting || now >= nextParty)) { nextParty = now + PartyEveryInFights; due.Enqueue(party); }
                if (fighting && battle.State != "off") due.Enqueue(battle);
            }
            if (!fighting)
            {
                BattleReader.Forget();
                if (battle.State != "off") link.Publish("battle", BattleReader.Inactive);
                if (turn.State != "off") link.Publish("turn", BattleReader.NoTurn);
            }
            Booster();
            link.Publish("status", Status());
        }

        /// <summary>What the player tapped on the page, one in a frame.</summary>
        static void Commands()
        {
            string command = link.NextCommand();
            if (command == null || boosters.State == "off") return;
            try { Log((Boosters.Do(command) ? "done: " : "not possible now: ") + command); }
            catch (Exception e) { Failed(boosters, e.InnerException ?? e); }
            Booster();
        }

        /// <summary>Tells the page what is on; also after the game's own keys and panel.</summary>
        static void Booster()
        {
            if (boosters.State == "off") return;
            try
            {
                link.Publish("boosters", Boosters.Read());
                boosters.State = "ok";
                boosters.Failures = 0;
            }
            catch (Exception e) { Failed(boosters, e.InnerException ?? e); }
        }

        /// <summary>The next steps of what is due, until this frame's share is used up.</summary>
        static string Continue(Stopwatch watch)
        {
            // What was read so far belongs to a screen that is gone.
            if (Screen() != screen) { Drop(); return "start"; }
            if (steps == null) current = due.Dequeue();
            Topic topic = current;
            try
            {
                if (steps == null) { draft = new JsonText(); steps = topic.Read(draft).GetEnumerator(); }
                while (steps.MoveNext()) if (watch.Elapsed.TotalMilliseconds > BudgetMs) return topic.Name;
                steps = null;
                link.Publish(topic.Name, draft.ToString());
                topic.State = "ok";
                topic.Failures = 0;
                if (!saidFirstData && topic == party) { saidFirstData = true; Log("4/4 first data sent"); }
            }
            catch (Exception e)
            {
                steps = null;
                Failed(topic, e.InnerException ?? e);
            }
            return topic.Name;
        }

        /// <summary>Read more often than the rest, so the advice changes together with the game's menu.</summary>
        static void Turn()
        {
            if (turn.State == "off") return;
            try
            {
                link.Publish("turn", BattleReader.Turn());
                turn.State = "ok";
                turn.Failures = 0;
            }
            catch (Exception e) { Failed(turn, e.InnerException ?? e); }
        }

        static void Drop()
        {
            due.Clear();
            steps = null;
        }

        static Topic Make(string name, string[] needs, Reader read)
        {
            Topic topic = new Topic();
            topic.Name = name;
            topic.Needs = needs;
            topic.Read = read;
            if (!Test(name, needs)) topic.State = "off";
            return topic;
        }

        static bool Test(string name, string[] needs)
        {
            List<string> missing = Game.Missing(needs);
            if (missing.Count == 0) return true;
            string error = name + " is off: this game version has no " + string.Join(", ", missing.ToArray());
            if (lastError == null) lastError = error; // the first one explains the rest
            Log(error);
            return false;
        }

        static void Failed(Topic topic, Exception cause)
        {
            lastError = topic.Name + ": " + cause.GetType().Name + ": " + cause.Message;
            Log(topic.Name + " error " + (topic.Failures + 1) + " of " + MaxFailuresInARow + ": " + cause);
            if (++topic.Failures < MaxFailuresInARow) return;
            topic.State = "off";
            if (topic == battle) link.Publish("battle", BattleReader.Inactive);
            if (topic == turn) link.Publish("turn", BattleReader.NoTurn);
            if (topic == boosters) link.Publish("boosters", Boosters.Off);
        }

        static readonly string[] Menus = { "Pause", "MainMenu", "Item", "Ability", "Equip", "Status", "Card", "Config", "Serialize", "Shop", "Tutorial" };

        /// <summary>How much a frame that takes too long would show now.</summary>
        static Moment MomentOf(string at)
        {
            if (at == "battle") return Moment.Fight;
            object ui = Game.Singleton("UIManager"), director = Game.Singleton("Assets.Scripts.Common.SceneDirector");
            if (Game.Bool(Game.Get(ui, "IsLoading")) || (director != null && Game.Bool(Game.Get(director, "IsFading")))) return Moment.Hidden;
            return at == "title" || Array.IndexOf(Menus, Game.Get(ui, "State").ToString()) >= 0 ? Moment.Still : Moment.Playing;
        }

        static void Art(float now)
        {
            if (artOff || (art != null && art.Finished && art.State == artState)) return;
            try
            {
                string at = Screen();
                if (at == null) return;
                if (art == null) art = new ArtExporter(folder, ModFolders(), Log, now);
                Stopwatch watch = Stopwatch.StartNew();
                if (art.Next(MomentOf(at), now)) pictures.Add(watch.Elapsed.TotalMilliseconds, "pictures");
                if (art.State == artState) return;
                artState = art.State;
                link.Publish("art", art.Json());
            }
            catch (Exception e)
            {
                artOff = true;
                lastError = "art: " + e.Message;
                Log("no pictures: " + e);
            }
        }

        static string Hello()
        {
            JsonText json = new JsonText().Open().Add("mod", ModVersion);
            string mods = ModFolders();
            if (mods.Length > 0) json.Add("mods", mods.Split(';'));
            return json.Close().ToString();
        }

        static string ModFolders()
        {
            try
            {
                List<string> names = new List<string>();
                foreach (object entry in (Array)Game.Static("AssetManager", "FolderHighToLow"))
                {
                    string name = ((string)Game.Get(entry, "FolderPath") ?? "").Trim('/', '\\');
                    if (name.Length > 0) names.Add(name);
                }
                return string.Join(";", names.ToArray());
            }
            catch (Exception) { return ""; }
        }

        static string Status()
        {
            JsonText json = new JsonText().Open()
                .Add("screen", screen).Add("party", party.State).Add("battle", battle.State)
                .Add("art", artOff ? "off" : "ok").Add("slowestMs", (long)Math.Ceiling(reads.Slowest));
            if (reads.Count > 0) json.Add("averageUs", reads.AverageUs);
            if (pictures.Count > 0) json.Add("slowestArtMs", (long)Math.Ceiling(pictures.Slowest)).Add("averageArtUs", pictures.AverageUs);
            if (language.Length > 0) json.Add("language", language);
            if (lastError != null) json.Add("error", lastError.Length > 300 ? lastError.Substring(0, 300) : lastError);
            return json.Close().ToString();
        }

        static void OnQuit()
        {
            try
            {
                EventInfo quit = Type.GetType("Memoria.Prime.GameLoopManager, Memoria.Prime", true).GetEvent("Quit", BindingFlags.Public | BindingFlags.Static);
                Delegate handler = Delegate.CreateDelegate(quit.EventHandlerType, typeof(Entry).GetMethod("Stop"));
                quit.GetAddMethod().Invoke(null, new object[] { handler });
            }
            catch (Exception e) { Log("cannot follow the game's quit: " + e.Message); }
        }

        /// <summary>Drops the connection: at the game's quit, and when the loader gives up.</summary>
        public static void Stop()
        {
            try { link.Close(); }
            catch (Exception) { }
        }

        /// <summary>Adds a line to the file the package shipped; never creates one.</summary>
        static void Log(string text)
        {
            lock (LogGate)
                try
                {
                    string path = Path.Combine(Path.Combine(folder, "companion"), "companion.log");
                    if (File.Exists(path)) File.AppendAllText(path, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + text + "\r\n");
                }
                catch (Exception) { }
        }
    }
}
