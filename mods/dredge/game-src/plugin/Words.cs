using System.Reflection;
using UnityEngine.Localization;
using UnityEngine.Localization.Settings;
using UnityEngine.Localization.Tables;

namespace DredgeCompanion;

#nullable enable

/// <summary>
/// The game's texts in the player's language. Asking takes a frame or more, and waiting for it would stop the game, so the first
/// answer is null and a later turn gets the text. Game thread only.
/// </summary>
static class Words
{
    static readonly Dictionary<(TableReference, TableEntryReference), string?> known = new();
    static Locale? language;

    public static Action<string> Say = _ => { };

    /// <summary>Texts still on their way.</summary>
    public static int Asked { get; private set; }

    public static string? Get(LocalizedString? text) => text == null || text.IsEmpty ? null : Get(text.TableReference, text.TableEntryReference);

    public static string? Get(string key) => Get(LanguageManager.STRING_TABLE, key);

    static string? Get(TableReference table, TableEntryReference entry)
    {
        var now = LocalizationSettings.SelectedLocale;
        if (!ReferenceEquals(now, language)) { known.Clear(); Asked = 0; language = now; }
        if (now == null) return null;
        if (known.TryGetValue((table, entry), out var text)) return text;
        known[(table, entry)] = null;
        Asked++;
        // The answer is thrown away a frame after it came, so it is taken when it comes and not looked up later.
        LocalizationSettings.StringDatabase.GetLocalizedStringAsync(table, entry).Completed += answer =>
        {
            if (!ReferenceEquals(now, language)) return;
            Asked--;
            string? plain = null;
            try { plain = Rules.Plain(answer.Result); } catch (Exception e) { Say("a text did not come: " + e.GetType().Name); }
            if (plain == null) Say("a text is missing in this language");
            known[(table, entry)] = plain;
        };
        return known.TryGetValue((table, entry), out text) ? text : null;
    }
}

/// <summary>A field the game keeps to itself. An update that renames it stops one part, and the log says which field it was.</summary>
static class Private<TOwner, TValue>
{
    static readonly Dictionary<string, FieldInfo> fields = new();
    public static TValue Read(TOwner owner, string name)
    {
        if (!fields.TryGetValue(name, out var field))
            fields[name] = field = typeof(TOwner).GetField(name, BindingFlags.Instance | BindingFlags.NonPublic | BindingFlags.Public)
                ?? throw new MissingFieldException(typeof(TOwner).Name, name);
        return (TValue)field.GetValue(owner);
    }
}
