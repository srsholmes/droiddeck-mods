using System.Diagnostics;
using Terraria;
using Terraria.Map;

namespace TerrariaCompanion;

#nullable enable

/// <summary>Draws what the player explored, piece by piece, on the worker thread. It only reads the game's map.</summary>
sealed class MapWriter
{
    const int AroundTiles = 330; // what the panel can show around the player at its widest usual zoom
    readonly string folder;
    readonly byte[] rgba = new byte[Pieces.Size * Pieces.Size * 4];
    readonly Dictionary<int, uint> seen = new(); // piece -> what it looked like
    MapState state = Empty();
    List<int> todo = new();
    string worldKey = "";
    int version = (int)(DateTime.UtcNow - new DateTime(2026, 1, 1)).TotalSeconds; // higher than in any earlier session
    int first, near, far;

    public double SlowestMs { get; private set; }
    /// <summary>Quick while pieces are still missing, calm afterwards.</summary>
    public int PauseMs => todo.Count > 0 ? 100 : 2000;

    public MapWriter(string folder) { this.folder = folder; }

    static MapState Empty() => new() { size = Pieces.Size, columns = Pieces.Columns };

    public MapState State() => new() { size = state.size, columns = state.columns, pieces = new(state.pieces) };

    public void Leave()
    {
        state = Empty();
        seen.Clear();
        todo.Clear();
        worldKey = "";
    }

    /// <summary>One piece per call. True when the page has something new to load.</summary>
    public bool Step(Me me, World world)
    {
        var key = world.name + "|" + world.w + "|" + world.h;
        if (key != worldKey)
        {
            Leave();
            worldKey = key;
            todo = Pieces.Order(world.w, world.h, me.x, me.y);
        }
        int n;
        if (todo.Count > 0)
            n = Pieces.First(todo, ++first, Pieces.Order(world.w, world.h, me.x, me.y)[0]);
        else if (++near % 5 == 0)
        {
            // Now and then a far one: the map also grows from potions, pylons and other means.
            var all = Pieces.Order(world.w, world.h, me.x, me.y);
            n = all[++far % all.Count];
        }
        else
        {
            var close = Pieces.Near(world.w, world.h, me.x, me.y, AroundTiles);
            n = close[near % 5 < 3 ? 0 : near % close.Count];
        }
        var watch = Stopwatch.StartNew();
        var changed = Draw(n);
        SlowestMs = Math.Max(SlowestMs, watch.Elapsed.TotalMilliseconds);
        return changed;
    }

    bool Draw(int n)
    {
        var map = Main.Map;
        if (map == null) return false;
        const int size = Pieces.Size;
        int left = n % Pieces.Columns * size, top = n / Pieces.Columns * size;
        int right = Math.Min(left + size, map.MaxWidth), bottom = Math.Min(top + size, map.MaxHeight);
        Array.Clear(rgba, 0, rgba.Length);
        uint look = 2166136261;
        var any = false;
        for (var x = left; x < right; x++)
            for (var y = top; y < bottom; y++)
            {
                var tile = map[x, y];
                if (tile.Light == 0) { look = (look ^ 1) * 16777619; continue; }
                any = true;
                look = (look ^ (uint)(tile.Type << 13 | tile.Light << 5 | tile.Color)) * 16777619;
                var color = MapHelper.GetMapTileXnaColor(tile, x, y);
                var at = ((y - top) * size + x - left) * 4;
                rgba[at] = color.R;
                rgba[at + 1] = color.G;
                rgba[at + 2] = color.B;
                rgba[at + 3] = 255;
            }
        if (!any || (seen.TryGetValue(n, out var was) && was == look)) return false;
        var path = Path.Combine(folder, Pieces.FileName(n));
        var beside = Path.Combine(folder, "writing.tmp");
        File.WriteAllBytes(beside, Png.Make(rgba, size, size));
        File.Delete(path);
        File.Move(beside, path);
        seen[n] = look;
        state.pieces[n.ToString()] = ++version;
        return true;
    }
}
