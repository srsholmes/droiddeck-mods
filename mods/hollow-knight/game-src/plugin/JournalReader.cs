using TeamCherry.Localization;
using UnityEngine;

namespace HollowKnightCompanion;

#nullable enable

/// <summary>The Hunter's Journal as the game shows it: only creatures the player has beaten, and a note only once it is earned.</summary>
static class JournalReader
{
    public static readonly string[] Fields = { "hasJournal" };

    /// <summary>By the name of its texts: the shade shares its field of the save with another creature. The save keeps "killed" and "kills" in front of each name; the second counts down to the note.</summary>
    readonly struct Entry
    {
        public readonly string Id, Beaten, Left;
        public readonly Sprite Portrait;
        public Entry(JournalEntryStats entry) => (Id, Beaten, Left, Portrait) = (entry.convoName, "killed" + entry.playerDataName, "kills" + entry.playerDataName, entry.sprite);
    }

    static JournalList? from;
    static Entry[] entries = Array.Empty<Entry>();

    /// <summary>The game's own list, in its order. Taken from the pieces it is made of, so it is there before the inventory was ever opened.</summary>
    static Entry[] Entries()
    {
        if (from != null) return entries;
        from = Resources.FindObjectsOfTypeAll<JournalList>().OrderByDescending(l => l.list?.Length ?? 0).FirstOrDefault();
        if (from == null || from.list == null) return Array.Empty<Entry>();
        return entries = from.list.Where(e => e != null).Select(e => e.GetComponent<JournalEntryStats>()).Where(e => e != null && !string.IsNullOrEmpty(e.playerDataName) && !string.IsNullOrEmpty(e.convoName)).Select(e => new Entry(e)).ToArray();
    }

    static readonly Dictionary<string, string> words = new();
    static LanguageCode spoken;

    /// <summary>Kept once looked up: every first kill sends all of them again, in the middle of a fight.</summary>
    static string Words(string key)
    {
        if (spoken != Language.CurrentLanguage()) { words.Clear(); spoken = Language.CurrentLanguage(); }
        if (!words.TryGetValue(key, out var text)) words[key] = text = Language.Has(key, "Journal") ? Rules.Plain(Language.Get(key, "Journal")) : "";
        return text;
    }

    public static Journal? Journal(GameManager gm, long load)
    {
        var d = gm.playerData;
        var journal = new Journal { load = load, has = d.Flag("hasJournal") };
        if (!journal.has) return journal;
        var all = Entries();
        if (all.Length == 0) return null;
        foreach (var e in all)
            if (Written(d, e) is not Rules.Page.Nothing and var page) journal.list.Add(new Creature { id = e.Id, name = Words("NAME_" + e.Id), text = Words("DESC_" + e.Id), note = page == Rules.Page.WithNote ? Words("NOTE_" + e.Id) : null, pic = Key(e) });
        return journal;
    }

    public static void JournalStamp(GameManager gm, Stamp stamp)
    {
        stamp.Add((int)Language.CurrentLanguage());
        if (!gm.playerData.Flag("hasJournal")) return;
        foreach (var e in Entries()) stamp.Add((int)Written(gm.playerData, e));
    }

    /// <summary>Apart from the texts, because it changes with every fight.</summary>
    public static Kills Kills(GameManager gm, long load)
    {
        var d = gm.playerData;
        var kills = new Kills { load = load };
        if (d.Flag("hasJournal")) foreach (var e in Entries()) if (Written(d, e) == Rules.Page.Creature) kills.left[e.Id] = d.Number(e.Left);
        return kills;
    }

    public static void KillsStamp(GameManager gm, Stamp stamp)
    {
        if (gm.playerData.Flag("hasJournal")) foreach (var e in Entries()) stamp.Add(gm.playerData.Flag(e.Beaten) ? gm.playerData.Number(e.Left) : -1);
    }

    static Rules.Page Written(PlayerData d, Entry e) => Rules.Written(d.Flag(e.Beaten), d.Number(e.Left));

    static string Key(Entry e) => "creature:" + e.Id;

    public static IEnumerable<(string Key, Sprite Portrait)> Portraits() => Entries().Where(e => e.Portrait != null).Select(e => (Key(e), e.Portrait));
}
