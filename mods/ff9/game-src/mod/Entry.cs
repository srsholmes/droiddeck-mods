using System;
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
    /// Reads the game twice a second, only while DroidDeck listens.
    /// </summary>
    public static class Entry
    {
        const int Port = 27462, ProtocolVersion = 1, MaxFailuresInARow = 3;
        const string ModVersion = "0.1.1";
        const float ReadEvery = 0.5f, PartyEveryInFights = 1f, ArtEvery = 0.4f, SettleSeconds = 5f;

        delegate string Reader();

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
        static Topic party, battle;
        static ArtExporter art;
        static bool artOff, commonOk, saidFirstData;
        static float nextRead, nextParty, nextArt, startedAt;
        static double slowestMs, slowestArtMs;

        public static MethodInfo Start(string companionFolder)
        {
            folder = companionFolder;
            startedAt = Time.realtimeSinceStartup;
            commonOk = Test("common", Names.Common);
            party = Make("party", Names.Party, PartyReader.Read);
            battle = Make("battle", Names.Battle, delegate { return BattleReader.Read(language); });
            artOff = !Test("art", Names.Art);
            string token = Environment.GetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN");
            Log("3/4 waiting for DroidDeck, secret " + (string.IsNullOrEmpty(token) ? "MISSING: DroidDeck will refuse this connection" : "found"));
            link = new CompanionLink35(Port, ProtocolVersion, string.IsNullOrEmpty(token) ? null : token, new[] { "hello", "status", "art", "party", "battle" }, Log);
            link.Publish("hello", Hello());
            if (!commonOk)
            {
                // Nothing will be read, so this is the only time the page can hear why.
                party.State = battle.State = "off";
                artOff = true;
                link.Publish("status", Status());
            }
            OnQuit();
            return typeof(Entry).GetMethod("Tick");
        }

        public static void Tick()
        {
            float now = Time.realtimeSinceStartup;
            if (now < nextRead) return;
            nextRead = now + ReadEvery;
            if (!link.Connected || !commonOk || now - startedAt < SettleSeconds) return;

            Stopwatch watch = Stopwatch.StartNew();
            object system = Game.Singleton("FF9StateSystem"), ui = Game.Singleton("UIManager");
            if (system == null || ui == null) return;
            int mode = Game.Int(Game.Get(system, "mode"));
            string level = Application.loadedLevelName;
            language = Game.Static("Memoria.Assets.Localization", "CurrentSymbol") as string ?? "";
            bool fighting = mode == 2 && level == "BattleMap";
            // The party data also exists behind the title screen, from the last game played.
            bool playing = fighting || level == "FieldMap" || level == "WorldMap";
            screen = level == "Title" ? "title" : !playing ? "other" : fighting ? "battle" : level == "WorldMap" ? "world" : "field";

            if (playing)
            {
                // Gear and AP do not change during a fight: read them less often there.
                if (!fighting || now >= nextParty) { nextParty = now + PartyEveryInFights; Run(party); }
                if (fighting) Run(battle);
                if (!saidFirstData && party.State == "ok") { saidFirstData = true; Log("4/4 first data sent"); }
            }
            if (!fighting && battle.State != "off") link.Publish("battle", BattleReader.Inactive);
            double ms = watch.Elapsed.TotalMilliseconds;
            if (ms > slowestMs + 1) { slowestMs = ms; Log("slowest read so far: " + ms.ToString("0.0") + " ms"); }
            if (!fighting && now >= nextArt) { nextArt = now + ArtEvery; Art(); }
            link.Publish("status", Status());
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

        static void Run(Topic topic)
        {
            if (topic.State == "off") return;
            try
            {
                link.Publish(topic.Name, topic.Read());
                topic.State = "ok";
                topic.Failures = 0;
            }
            catch (Exception e)
            {
                Exception cause = e.InnerException ?? e;
                lastError = topic.Name + ": " + cause.GetType().Name + ": " + cause.Message;
                Log(topic.Name + " error " + (topic.Failures + 1) + " of " + MaxFailuresInARow + ": " + cause);
                if (++topic.Failures >= MaxFailuresInARow)
                {
                    topic.State = "off";
                    if (topic == battle) link.Publish("battle", BattleReader.Inactive);
                }
            }
        }

        static void Art()
        {
            if (artOff) return;
            try
            {
                if (art == null) art = new ArtExporter(folder, ModFolders(), Log);
                Stopwatch watch = Stopwatch.StartNew();
                art.Next();
                double ms = watch.Elapsed.TotalMilliseconds;
                if (ms > slowestArtMs + 1) { slowestArtMs = ms; Log("slowest picture step so far: " + ms.ToString("0.0") + " ms"); }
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
                .Add("art", artOff ? "off" : "ok").Add("slowestMs", (long)Math.Ceiling(slowestMs));
            if (slowestArtMs > 0) json.Add("slowestArtMs", (long)Math.Ceiling(slowestArtMs));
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
