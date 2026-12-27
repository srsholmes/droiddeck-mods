// Just enough of UnityEngine to run Companion.dll on the Mac. Textures hold plain pixels, rows from the bottom up.
using System;
using System.Collections.Generic;
namespace UnityEngine
{
    public class Object
    {
        public static void Destroy(Object o) { }
        public static bool operator ==(Object a, Object b) => ReferenceEquals(a, b);
        public static bool operator !=(Object a, Object b) => !ReferenceEquals(a, b);
        public override bool Equals(object o) => ReferenceEquals(this, o);
        public override int GetHashCode() => 0;
    }
    public class MonoBehaviour : Object { }
    public struct Color32 { public byte r, g, b, a; }
    public struct Rect
    {
        public Rect(float x, float y, float w, float h) { this.x = x; this.y = y; width = w; height = h; }
        public float x { get; set; }
        public float y { get; set; }
        public float width { get; set; }
        public float height { get; set; }
    }
    public enum RenderTextureFormat { ARGB32 = 0 }
    public enum TextureFormat { ARGB32 = 5 }
    public class Texture : Object { public virtual int width { get; set; } public virtual int height { get; set; } public Color32[] Data; }
    public class RenderTexture : Texture
    {
        public static RenderTexture active { get; set; }
        public static RenderTexture GetTemporary(int w, int h, int d, RenderTextureFormat f) => new() { width = w, height = h };
        public static void ReleaseTemporary(RenderTexture t) { }
    }
    public static class Graphics
    {
        public static void Blit(Texture from, RenderTexture to)
        {
            to.Data = new Color32[to.width * to.height];
            for (int y = 0; y < to.height; y++) for (int x = 0; x < to.width; x++)
                to.Data[y * to.width + x] = from.Data[y * from.height / to.height * from.width + x * from.width / to.width];
        }
    }
    public class Texture2D : Texture
    {
        public Texture2D(int w, int h, TextureFormat f, bool mips) { width = w; height = h; }
        public void ReadPixels(Rect r, int x, int y) => Data = (Color32[])RenderTexture.active.Data.Clone();
        public Color32[] GetPixels32() => Data;
    }
    public class Sprite : Object { public Rect textureRect { get; set; } public Texture2D texture { get; set; } }
    public static class Resources
    {
        public static readonly Dictionary<string, Sprite> Known = new();
        public static Object Load(string path, Type type) => Known.TryGetValue(path, out var s) ? s : null;
    }
    public static class Time { public static float realtimeSinceStartup { get; set; } }
    public static class Application { public static string loadedLevelName { get; set; } }
}
