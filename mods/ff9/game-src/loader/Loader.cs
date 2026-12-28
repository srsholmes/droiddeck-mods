// The only DLL Memoria sees. Memoria closes the game if any type in it fails to load, so it references
// mscorlib alone and finds everything else by name. It subscribes to Memoria's per-frame event, and the
// first frame loads companion/Companion.dll inside a try. See docs/plan.md, "Live link".
using System;
using System.IO;
using System.Reflection;

namespace DroidDeckCompanion
{
    /// <summary>
    /// Memoria's ScriptsLoader asks every type for its attributes, which runs this constructor on a background thread.
    /// </summary>
    [AttributeUsage(AttributeTargets.Class)]
    public sealed class StartAttribute : Attribute
    {
        public StartAttribute()
        {
            try { Loader.Arm(); }
            catch (Exception) { }
        }
    }

    public delegate void Frame();

    [Start]
    public static class Loader
    {
        const int MaxFailuresInARow = 3;

        static readonly object Gate = new object();
        static bool armed;
        static Delegate handler;
        static MethodInfo removeUpdate;
        static string folder;
        static Frame real, stop;
        static int failures;

        internal static void Arm()
        {
            lock (Gate)
            {
                if (armed) return;
                armed = true;
            }
            // <game>/DroidDeckCompanion/StreamingAssets/Scripts/this.dll
            string self = Assembly.GetExecutingAssembly().Location;
            string scripts = string.IsNullOrEmpty(self) ? "DroidDeckCompanion/StreamingAssets/Scripts" : Path.GetDirectoryName(self);
            folder = Path.GetFullPath(Path.Combine(Path.Combine(scripts, ".."), ".."));
            Log(true, "1/4 loader ran");
            try
            {
                Type manager = Type.GetType("Memoria.Prime.GameLoopManager, Memoria.Prime", true);
                EventInfo update = manager.GetEvent("Update", BindingFlags.Public | BindingFlags.Static);
                handler = Delegate.CreateDelegate(update.EventHandlerType, typeof(Loader).GetMethod("OnFrame", BindingFlags.NonPublic | BindingFlags.Static));
                removeUpdate = update.GetRemoveMethod();
                update.GetAddMethod().Invoke(null, new object[] { handler });
            }
            catch (Exception e) { Log(false, "stopped: cannot follow Memoria's frames: " + e); }
        }

        /// <summary>Runs inside Memoria's input code: an error that escapes here stops menus and dialogue.</summary>
        static void OnFrame()
        {
            try
            {
                if (real == null) real = LoadReal();
                real();
                failures = 0;
            }
            catch (Exception e)
            {
                try
                {
                    if (real == null || ++failures >= MaxFailuresInARow)
                    {
                        removeUpdate.Invoke(null, new object[] { handler });
                        // Closes the connection, or the page would show the last state as if it were live.
                        if (stop != null) stop();
                        Log(false, "stopped, the game goes on without it: " + e);
                    }
                    else Log(false, "error " + failures + " of " + MaxFailuresInARow + ": " + e);
                }
                catch (Exception) { }
            }
        }

        static Frame LoadReal()
        {
            Assembly assembly = Assembly.LoadFile(Path.Combine(Path.Combine(folder, "companion"), "Companion.dll"));
            MethodInfo start = assembly.GetType("FF9Companion.Entry", true).GetMethod("Start");
            stop = (Frame)Delegate.CreateDelegate(typeof(Frame), start.DeclaringType.GetMethod("Stop"));
            MethodInfo tick = (MethodInfo)start.Invoke(null, new object[] { folder });
            Frame frame = (Frame)Delegate.CreateDelegate(typeof(Frame), tick);
            Log(false, "2/4 companion loaded");
            return frame;
        }

        /// <summary>Only ever fills the file the package shipped, so uninstalling removes everything.</summary>
        static void Log(bool startOver, string text)
        {
            try
            {
                string path = Path.Combine(Path.Combine(folder, "companion"), "companion.log");
                if (!File.Exists(path)) return;
                string line = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + text + "\r\n";
                if (startOver) File.WriteAllText(path, line);
                else File.AppendAllText(path, line);
            }
            catch (Exception) { }
        }
    }
}
