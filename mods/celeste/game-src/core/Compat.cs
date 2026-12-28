using System.Collections;
using System.Collections.Concurrent;
using System.Globalization;
using System.Reflection;
using System.Text;

// What the shared CompanionLink uses and .NET Framework or Celeste does not have.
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

// Celeste brings no Newtonsoft.Json. The link needs very little of it: these few names, writing only.
namespace Newtonsoft.Json
{
    public enum Formatting { None }
    public enum NullValueHandling { Ignore }
    public sealed class JsonSerializerSettings { public NullValueHandling NullValueHandling { get; set; } }

    public sealed class JsonSerializer
    {
        static readonly ConcurrentDictionary<Type, FieldInfo[]> fields = new();
        public static JsonSerializer Create(JsonSerializerSettings settings) => new();

        internal static FieldInfo[] Fields(Type type) => fields.GetOrAdd(type, t => t.GetFields(BindingFlags.Public | BindingFlags.Instance));

        internal static void Write(StringBuilder to, object? value)
        {
            switch (value)
            {
                case null: to.Append("null"); break;
                case string text: Text(to, text); break;
                case bool yes: to.Append(yes ? "true" : "false"); break;
                case double or float:
                    var number = Convert.ToDouble(value, CultureInfo.InvariantCulture);
                    to.Append(double.IsNaN(number) || double.IsInfinity(number) ? "null" : number.ToString("R", CultureInfo.InvariantCulture));
                    break;
                case int or long or short or byte or uint or ulong: to.Append(Convert.ToString(value, CultureInfo.InvariantCulture)); break;
                case IDictionary map:
                    var pairs = new Linq.JObject();
                    foreach (DictionaryEntry pair in map) pairs[(string)pair.Key] = pair.Value;
                    pairs.Write(to);
                    break;
                case IEnumerable list:
                    to.Append('[');
                    var first = true;
                    foreach (var item in list) { if (!first) to.Append(','); first = false; Write(to, item); }
                    to.Append(']');
                    break;
                default: Linq.JObject.FromObject(value, null).Write(to); break;
            }
        }

        static void Text(StringBuilder to, string text)
        {
            to.Append('"');
            foreach (var c in text)
            {
                if (c is '"' or '\\') to.Append('\\').Append(c);
                else if (c < ' ' || c is '\u2028' or '\u2029' || char.IsSurrogate(c)) to.Append("\\u").Append(((int)c).ToString("x4"));
                else to.Append(c);
            }
            to.Append('"');
        }
    }
}

namespace Newtonsoft.Json.Linq
{
    /// <summary>Names and values in order. A null field of an object is left out.</summary>
    public sealed class JObject
    {
        readonly List<KeyValuePair<string, object?>> pairs = new();

        public object? this[string name] { set { pairs.RemoveAll(p => p.Key == name); pairs.Add(new(name, value)); } }

        public static JObject FromObject(object value, JsonSerializer? how)
        {
            var o = new JObject();
            foreach (var field in JsonSerializer.Fields(value.GetType()))
                if (field.GetValue(value) is { } inside) o.pairs.Add(new(field.Name, inside));
            return o;
        }

        public void Merge(JObject other) { foreach (var pair in other.pairs) this[pair.Key] = pair.Value; }

        internal void Write(StringBuilder to)
        {
            to.Append('{');
            for (var i = 0; i < pairs.Count; i++)
            {
                if (i > 0) to.Append(',');
                JsonSerializer.Write(to, pairs[i].Key);
                to.Append(':');
                JsonSerializer.Write(to, pairs[i].Value);
            }
            to.Append('}');
        }

        public string ToString(Formatting how) { var to = new StringBuilder(); Write(to); return to.ToString(); }
    }
}
