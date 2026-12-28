// Stands in for the game to try the launcher: starts like Terraria, sets itself up late, offers the same event.
using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Threading;

namespace Terraria
{
    public static class Program { public static bool LoadedEverything; }

    public class Main
    {
        public static readonly int SetUpOn = Thread.CurrentThread.ManagedThreadId;
        public static string versionNumber = "v0.0-stand-in";
        public static bool gameMenu = true;
        public static event Action OnTickForThirdPartySoftwareOnly;
        public static void Frame() { if (OnTickForThirdPartySoftwareOnly != null) OnTickForThirdPartySoftwareOnly(); }
        public static bool Heard => OnTickForThirdPartySoftwareOnly != null;
    }

    static class WindowsLaunch
    {
        [STAThread]
        static int Main(string[] args)
        {
            AppDomain.CurrentDomain.AssemblyResolve += (_, a) => null;
            // DroidDeck's end. This stand-in has no player, so every read of the companion fails.
            string last = "";
            var listener = new TcpListener(IPAddress.Loopback, 27474);
            listener.Start();
            new Thread(() =>
            {
                try
                {
                    using (var reader = new StreamReader(listener.AcceptTcpClient().GetStream()))
                        for (var line = reader.ReadLine(); line != null; line = reader.ReadLine()) if (line.Contains("\"t\":\"status\"")) last = line;
                }
                catch (IOException) { } // we are leaving
            }) { IsBackground = true }.Start();
            var mine = Thread.CurrentThread.ManagedThreadId;
            Assembly.Load("ReLogic");
            Thread.Sleep(1200);
            var main = Terraria.Main.SetUpOn;
            Program.LoadedEverything = true;
            for (var i = 0; i < 100 && !Terraria.Main.Heard; i++) Thread.Sleep(50);
            for (var i = 0; i < 30; i++) { Terraria.Main.Frame(); Thread.Sleep(25); }
            Check(!last.Contains("\"stopped\""), "two bad reads are forgiven");
            for (var i = 0; i < 40; i++) { Terraria.Main.Frame(); Thread.Sleep(25); }
            Check(last.Contains("\"stage\":\"stopped\""), "three are not, and the page is told: " + last);
            Check(args.Length == 2 && args[1] == "two", "arguments arrive");
            Check(main == mine, "the game set itself up on its own thread");
            Check(Terraria.Main.Heard, "the companion listens");
            Check(Assembly.GetEntryAssembly().GetName().Name == "DroidDeckTerraria", "started by the launcher");
            Check(System.IO.Path.GetDirectoryName(Assembly.GetEntryAssembly().Location) == AppDomain.CurrentDomain.BaseDirectory.TrimEnd('/', '\\'), "the game would look for its pictures here");
            return failed;
        }

        static int failed;
        static void Check(bool ok, string what)
        {
            Console.WriteLine((ok ? "ok   " : "FAIL ") + what);
            if (!ok) failed = 1;
        }
    }
}
