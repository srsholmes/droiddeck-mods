using System.Collections.Concurrent;

// What the shared CompanionLink uses and this game's .NET does not have.
#nullable enable

namespace System
{
    /// <summary>Only so the compiler accepts text[..8]; for text it never uses them.</summary>
    readonly struct Index { public Index(int value, bool fromEnd = false) { } public int GetOffset(int length) => 0; public static implicit operator Index(int value) => new(value); }
    readonly struct Range { public Range(Index start, Index end) { } public Index Start => default; public Index End => default; }
}

namespace CompanionKit
{
    static class Compat
    {
        public static void Write(this Stream stream, byte[] bytes) => stream.Write(bytes, 0, bytes.Length);
        public static void Clear<T>(this ConcurrentQueue<T> queue) { while (queue.TryDequeue(out _)) { } }
    }
}
