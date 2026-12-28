#nullable enable
using System;
using System.IO;

namespace CompanionKit;

/// <summary>A short log in the game's folder, new with every start of the game, so that one run shows what broke. Never throws.</summary>
public sealed class ModLog
{
    readonly string path;
    readonly int maxLines;
    readonly object gate = new();
    int lines;

    /// <param name="fresh">Start again. If a starter and a part inside the game write to the same log, only the starter does.</param>
    public ModLog(string path, bool fresh = true, int maxLines = 200)
    {
        (this.path, this.maxLines) = (path, maxLines);
        if (fresh) try { File.WriteAllText(path, ""); } catch (Exception) { }
    }

    public void Line(string text)
    {
        lock (gate)
        {
            if (++lines > maxLines) return;
            try { File.AppendAllText(path, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss} {text}\r\n"); } catch (Exception) { }
        }
    }
}
