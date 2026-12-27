namespace DeadCellsCompanion;

/// <summary>A short log in the game folder, new for each start, so one test run shows what broke. Never throws.</summary>
public sealed class ModLog(string path)
{
    const int MaxLines = 300;
    readonly object gate = new();
    int lines;

    public void Write(string text)
    {
        lock (gate)
        {
            if (lines >= MaxLines) return;
            try
            {
                var line = $"{DateTime.Now:HH:mm:ss} {text}{Environment.NewLine}";
                if (lines++ == 0) File.WriteAllText(path, line);
                else File.AppendAllText(path, line);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
        }
    }
}
