namespace System
{
    /// <summary>Unity 5.3's .NET has none, and game-link/csharp writes `(a, b) = (c, d)`. The compiler finds it here by its name.</summary>
    struct ValueTuple<T1, T2>
    {
        public T1 Item1;
        public T2 Item2;
        public ValueTuple(T1 item1, T2 item2) { Item1 = item1; Item2 = item2; }
    }
}
