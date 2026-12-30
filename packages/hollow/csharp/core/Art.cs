namespace HollowKit;

// The "art" topic, the same in both games.
#nullable enable

public sealed class Sheet
{
    public string file = "";
    /// <summary>When it was made. A browser would keep an older picture under the same name.</summary>
    public string stamp = "";
    public int w, h;
}

public sealed class Art
{
    public string stamp = "";
    public bool done;
    public List<Sheet> sheets = new();
    public Dictionary<string, int[]> pics = new(); // name -> sheet, x, y, w, h (pixels from the top left)
}
