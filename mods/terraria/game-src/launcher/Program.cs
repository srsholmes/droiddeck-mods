using System.Reflection;
using System.Runtime.CompilerServices;

[assembly: AssemblyTitle("DroidDeck companion for Terraria")]
[assembly: AssemblyVersion("0.1.0.0")]

namespace TerrariaCompanion;

#nullable enable

/// <summary>
/// Starts the untouched Terraria.exe inside this program, exactly as Windows would, and then listens to the event the game
/// offers to other software. Whatever goes wrong on our side, the game still starts.
/// </summary>
static class Program
{
    public const string Version = "0.1.0";
    const string Game = "Terraria";

    [STAThread]
    static int Main(string[] args)
    {
        var folder = AppDomain.CurrentDomain.BaseDirectory;
        ModLog? log = null;
        try
        {
            log = new ModLog(Path.Combine(folder, "DroidDeckTerraria", "companion.log"));
            log.Line($"1/3 launcher {Version}, runtime {Environment.Version}{(Type.GetType("Mono.Runtime") != null ? " (Mono)" : "")}, {IntPtr.Size * 8}-bit");
        }
        catch (Exception) { }

        // By name, not by path: the game then lives where our own references to it look, and is loaded only once.
        var game = Assembly.Load(new AssemblyName(Game));
        try { Attach(game, folder, log!); }
        catch (Exception e) { log?.Line("the companion stays off, the game goes on: " + e); }

        var main = game.EntryPoint!;
        var result = main.Invoke(null, main.GetParameters().Length == 0 ? null : new object[] { args });
        return result is int code ? code : 0;
    }

    // Kept apart, so a fault while preparing it is caught above.
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Attach(Assembly game, string folder, ModLog log) => Watcher.Wait(game, folder, log);
}
