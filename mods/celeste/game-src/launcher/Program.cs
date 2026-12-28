using System.Diagnostics;
using System.Reflection;

[assembly: AssemblyTitle("DroidDeck companion for Celeste")]
[assembly: AssemblyVersion("0.1.2.0")]

namespace CelesteCompanion;

#nullable enable

/// <summary>
/// Starts the untouched Celeste.exe inside this program. The game searches its "entry assembly" for its own classes
/// (Monocle's Tracker and Pooler, the menus), so it gets an AppDomain of its own, where that is Celeste.exe and not us.
/// Whatever goes wrong on our side, the game still starts.
/// </summary>
static class Program
{
    public const string Version = "0.1.2";
    public const string Game = "Celeste";

    [STAThread]
    static int Main(string[] args)
    {
        var folder = AppDomain.CurrentDomain.BaseDirectory;
        var exe = Path.Combine(folder, Game + ".exe");
        var log = new ModLog(LogFile(folder), fresh: true);
        log.Line($"1/3 starter {Version}, runtime {Environment.Version}{(Type.GetType("Mono.Runtime") != null ? " (Mono)" : "")}, {IntPtr.Size * 8}-bit");

        AppDomain? home = null;
        try
        {
            home = AppDomain.CreateDomain(Game + ".exe", null, new AppDomainSetup { ApplicationBase = folder, ConfigurationFile = exe + ".config" });
        }
        catch (Exception e)
        {
            log.Line("no room of its own for the game, so it starts without the companion: " + e);
        }
        if (home == null) return Plain(exe, args, folder);

        try { ((Guest)home.CreateInstanceAndUnwrap(typeof(Guest).Assembly.FullName, typeof(Guest).FullName!)).Attach(folder); }
        catch (Exception e) { log.Line("the companion stays off, the game goes on: " + e); }
        return home.ExecuteAssembly(exe, args);
    }

    public static string LogFile(string folder) => Path.Combine(folder, "DroidDeckCeleste", "companion.log");

    /// <summary>The way out: the game as its own program, as if we were not here.</summary>
    static int Plain(string exe, string[] args, string folder)
    {
        var quoted = string.Join(" ", args.Select(a => "\"" + a.Replace("\"", "\\\"") + "\""));
        using var game = Process.Start(new ProcessStartInfo(exe, quoted) { WorkingDirectory = folder, UseShellExecute = false })!;
        game.WaitForExit();
        return game.ExitCode;
    }
}

/// <summary>Our foot in the game's AppDomain.</summary>
public sealed class Guest : MarshalByRefObject
{
    public void Attach(string folder) => Watcher.Wait(folder, new ModLog(Program.LogFile(folder), fresh: false));
}
