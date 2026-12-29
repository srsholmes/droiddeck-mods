// An outline of XNA 4: only the names our code meets, to compile against. Never shipped, never run.
[assembly: System.Reflection.AssemblyVersion("4.0.0.0")]

namespace Microsoft.Xna.Framework
{
    public struct Vector2 { public float X, Y; }
    public struct Rectangle { public int X, Y, Width, Height; public int Left => 0; public int Right => 0; public int Top => 0; public int Bottom => 0; }
    public struct Color { public byte R { get; set; } public byte G { get; set; } public byte B { get; set; } public byte A { get; set; } }
}
