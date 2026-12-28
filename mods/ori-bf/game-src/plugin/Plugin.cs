using System;
using System.IO;
using BepInEx;
using CompanionKit;
using UnityEngine;

namespace OriCompanion
{
    /// <summary>Started by BepInEx. Patches nothing: it only looks at the game and tells DroidDeck what changed.</summary>
    [BepInPlugin("droiddeck.oribf", "DroidDeck companion", Version)]
    public sealed class Plugin : BaseUnityPlugin
    {
        public const string Version = "0.1.0";

        void Awake()
        {
            string folder = Path.Combine(Paths.GameRootPath, "ori-bf-companion");
            ModLog log = new ModLog(Path.Combine(folder, "companion.log"));
            try
            {
                log.Line("1/3 plugin " + Version + " loaded, Unity " + Application.unityVersion);
                Watcher.Begin(folder, log);
            }
            catch (Exception e) { log.Line("stopped, the game goes on without it: " + e); }
        }

        // The game may clear away objects it does not know, so whichever of the two is left brings the other back.
        void Update() { Watcher.Revive(); }
        void OnApplicationQuit() { Watcher.Quit(); }
    }
}
