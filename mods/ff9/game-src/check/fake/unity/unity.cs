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
        public static int Open;
        public static RenderTexture GetTemporary(int w, int h, int d, RenderTextureFormat f) { Open++; return new() { width = w, height = h }; }
        public static void ReleaseTemporary(RenderTexture t) => Open--;
        public bool IsCreated() => Data != null;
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
        /// <summary>How this pretend graphics driver treats a part of a picture; real ones differ.</summary>
        public enum Parts { FromBottom, FromTop, Ignored }
        public static Parts Driver;
        public static int LargestRead;
        public Texture2D(int w, int h, TextureFormat f, bool mips) { width = w; height = h; Data = new Color32[w * h]; }
        public void ReadPixels(Rect r, int x, int y)
        {
            var from = RenderTexture.active;
            int w = (int)r.width, h = (int)r.height, left = (int)r.x, bottom = Driver == Parts.FromTop ? from.height - (int)r.y - h : (int)r.y;
            if (Driver == Parts.Ignored) left = bottom = 0;
            LargestRead = Math.Max(LargestRead, w * h);
            for (int row = 0; row < h; row++) Array.Copy(from.Data, (bottom + row) * from.width + left, Data, (y + row) * width + x, w);
        }
        public void SetPixels32(Color32[] colors) => Data = (Color32[])colors.Clone();
        public void Apply() { }
        public Color32[] GetPixels32() => (Color32[])Data.Clone();
    }
    public class Sprite : Object { public Rect textureRect { get; set; } public Texture2D texture { get; set; } }
    public static class Resources
    {
        public static readonly Dictionary<string, Sprite> Known = new();
        public static ResourceRequest LoadAsync(string path, Type type) => new() { asset = Known.TryGetValue(path, out var s) ? s : null };
    }
    public class AsyncOperation { int asked; public bool isDone => ++asked > 2; }
    public class ResourceRequest : AsyncOperation { public Object asset { get; set; } }
    public static class Time { public static float realtimeSinceStartup { get; set; } }
    public static class Application { public static string loadedLevelName { get; set; } }
}
