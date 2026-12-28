using System;
using System.Collections.Generic;
using System.Diagnostics;
using CompanionKit;
using UnityEngine;

namespace OriCompanion
{
    /// <summary>Gets a turn every frame and does at most one small piece of reading in it.</summary>
    public sealed class Watcher : MonoBehaviour
    {
        const int Port = 27483, ProtocolVersion = 1;
        /// <summary>Seconds between two pieces while playing, and frames between them just after a save was loaded.</summary>
        const float Pause = 0.2f;
        const int HurryFrames = 3;
        const float LongFrame = 0.05f;
        /// <summary>Seconds after which the map is shown without what is still missing: the game may make a menu only when it is opened.</summary>
        const float Patience = 12;
        static readonly string[] Topics = { "hello", "status", "place", "world", "tree", "seen", "icons", "goal", "ori", "have", "pictures" };

        static Watcher alive;
        static CompanionLink35 link;
        static ModLog log;
        static Part[] parts;
        static GameReader reader;
        static PictureThread pictures;
        static string lastError = "";
        static bool stopped, wasPlaying, toldFirst, toldLate, readLastFrame;
        static float playSince, nextPlace, nextPiece, nextReport = 60;
        static int frame, turn, longOurs, longOthers;
        static double slowest;
        static string slowestWhat = "";

        public static void Begin(string folder, ModLog companionLog)
        {
            log = companionLog;
            string token = Environment.GetEnvironmentVariable("DROIDDECK_COMPANION_TOKEN");
            log.Line("2/3 waiting for DroidDeck, secret " + (string.IsNullOrEmpty(token) ? "MISSING: was the game started from DroidDeck?" : "found"));
            link = new CompanionLink35(Port, ProtocolVersion, string.IsNullOrEmpty(token) ? null : token, Topics, log.Line);
            JsonText hello = new JsonText().Open().Add("exporter", Plugin.Version);
            try
            {
                string stamp = GameReader.Stamp();
                if (stamp == GameReader.KnownStamp) hello.Add("game", GameReader.KnownBuild);
                hello.Add("stamp", stamp);
                log.Line("game " + stamp + (stamp == GameReader.KnownStamp ? ", known" : ", NOT the build this was made with"));
            }
            catch (Exception e) { Failed("version: " + e.Message); }
            link.Publish("hello", hello.Close().ToString());
            reader = new GameReader(link, log.Line);
            // Each does a small piece of its work per call.
            parts = new Part[]
            {
                new Part("map", reader.World, Failed),
                new Part("rooms", reader.Rooms, Failed),
                new Part("icons", reader.Icons, Failed),
                new Part("numbers", reader.Numbers, Failed),
                new Part("abilities", reader.Have, Failed),
                new Part("goal", reader.Goal, Failed),
                new Part("skill tree", reader.Tree, Failed),
            };
            pictures = new PictureThread(Application.dataPath, folder, link, log.Line);
            Tell("starting");
            Revive();
        }

        public static void Revive()
        {
            if (alive != null || stopped || link == null) return;
            GameObject home = new GameObject("DroidDeckCompanion");
            home.hideFlags = HideFlags.HideAndDontSave;
            DontDestroyOnLoad(home);
            alive = home.AddComponent<Watcher>();
        }

        public static void Quit()
        {
            stopped = true;
            if (pictures != null) pictures.Stop();
            if (link != null) link.Close();
        }

        void OnApplicationQuit() { Quit(); }

        void Update()
        {
            if (stopped) return;
            try { Tick(); }
            catch (Exception e)
            {
                stopped = true;
                Failed("stopped, the game goes on without it: " + e);
                Tell("stopped");
            }
        }

        static void Failed(string text)
        {
            lastError = text.Length > 300 ? text.Substring(0, 300) : text;
            log.Line(text);
        }

        static void Tick()
        {
            // unscaledDeltaTime is how long the frame before this one took.
            if (wasPlaying && Time.unscaledDeltaTime > LongFrame) { if (readLastFrame) longOurs++; else longOthers++; }
            readLastFrame = false;
            float now = Time.realtimeSinceStartup;
            if (!link.Connected) return;
            frame++;
            Report(now);
            if (now >= nextPlace)
            {
                nextPlace = now + 0.5f;
                Timed("place", Place);
                return;
            }
            if (!wasPlaying) return;
            bool hurry = !reader.Complete(parts) && now - playSince < Patience;
            if (hurry ? frame % HurryFrames != 0 : now < nextPiece) return;
            nextPiece = now + Pause;
            Part part = parts[turn++ % parts.Length];
            Timed(part.Name, part.Run);
        }

        static void Place()
        {
            string doing = GameReader.Doing();
            bool playing = doing == "play";
            if (playing != wasPlaying)
            {
                wasPlaying = playing;
                if (playing)
                {
                    playSince = Time.realtimeSinceStartup;
                    reader.StartOver(); // another save may have been loaded
                }
            }
            // Old numbers beside a new save would look real, so "play" is only said once all of it was read again.
            bool all = reader.Complete(parts), late = Time.realtimeSinceStartup - playSince >= Patience;
            bool ready = playing && (all || late);
            if (ready && !all && !toldLate)
            {
                toldLate = true;
                log.Line("still not there after " + Patience + " s, going on without: " + reader.Missing(parts));
            }
            if (playing && !ready) doing = "loading";
            reader.Place(doing);
            Tell(ready || doing == "scene" ? "playing" : doing == "title" ? "menu" : toldFirst ? "playing" : "starting");
            if (ready && !toldFirst)
            {
                toldFirst = true;
                log.Line("3/3 first data read: " + States() + "; " + Slowest());
            }
        }

        static void Timed(string what, Action work)
        {
            Stopwatch watch = Stopwatch.StartNew();
            work();
            double ms = watch.Elapsed.TotalMilliseconds;
            readLastFrame = true;
            if (ms <= slowest) return;
            slowest = ms;
            slowestWhat = what;
        }

        static string Slowest() { return "slowest read " + slowest.ToString("0.0") + " ms (" + slowestWhat + ")"; }

        static string States()
        {
            List<string> all = new List<string>();
            foreach (Part part in parts) all.Add(part.Name + " " + part.State);
            return string.Join(", ", all.ToArray());
        }

        static void Report(float now)
        {
            if (!toldFirst || now < nextReport) return;
            nextReport = now + 600;
            log.Line(Slowest() + "; frames over 50 ms while playing: " + longOurs + " with a read in them, " + longOthers + " without");
        }

        static void Tell(string stage)
        {
            JsonText status = new JsonText().Open().Add("stage", stage).List("off");
            foreach (Part part in parts) if (part.State == "off") status.Add(null, part.Name);
            status.EndList();
            if (slowest > 0) status.Add("slowMs", (long)Math.Ceiling(slowest)).Add("slowWhat", slowestWhat);
            if (lastError.Length > 0) status.Add("error", lastError);
            link.Publish("status", status.Close().ToString());
        }
    }
}
