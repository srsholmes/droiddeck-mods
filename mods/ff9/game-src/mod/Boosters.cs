using System;
using System.Collections.Generic;
using CompanionKit;

namespace FF9Companion
{
    /// <summary>
    /// The boosters of the game and of Memoria, switched the way their own keys do it (UIKeyTrigger.HandleBoosterButton), in the running
    /// game only: nothing is written to Memoria.ini. The three that change the party for good only open the game's own question.
    /// Everything here runs on the game thread.
    /// </summary>
    static class Boosters
    {
        const string Director = "Assets.Scripts.Common.SceneDirector", Rapid = "IsRapidEncounter", Only = "IsFriendlyBattleOnly";
        const int NoFadeOut = 32; // btl_escape_fade while nobody runs away

        sealed class Booster
        {
            public readonly string Name;
            public readonly int Type; // BoosterType, or -1 for Memoria's own
            public Booster(string name, int type) { Name = name; Type = type; }
        }

        static readonly Booster[] Switches =
        {
            new Booster("speed", 1), new Booster("assist", 0), new Booster("damage", 3), new Booster("calm", 4),
            new Booster("rapid", -1), new Booster("friendly", -1), new Booster("ragtime", -1), new Booster("dialog", -1),
        };

        /// <summary>For good, so only the game's own question can start them. "abilities" can be switched off again; what was learned stays.</summary>
        static readonly Booster[] ForGood = { new Booster("abilities", 7), new Booster("level", 8), new Booster("gil", 9) };

        /// <summary>Called ShowWaringDialog up to Memoria v2026.10.31, and spelled right in newer ones.</summary>
        static readonly string[] Question = { "BoosterSlider|ShowWaringDialog", "BoosterSlider|ShowWarningDialog" };

        /// <summary>Everything the page may ask for, written as it writes it.</summary>
        public static string[] Commands()
        {
            List<string> all = new List<string>();
            foreach (Booster b in Switches) { all.Add(Text(b.Name, true)); all.Add(Text(b.Name, false)); }
            all.Add(Text(ForGood[0].Name, false));
            foreach (Booster b in ForGood) all.Add("ask {\"name\":\"" + b.Name + "\"}");
            return all.ToArray();
        }

        static string Text(string name, bool on) { return "boost {\"name\":\"" + name + "\",\"on\":" + (on ? "true" : "false") + "}"; }

        /// <summary>Does one of Commands(), unless the game would not allow it now. False: nothing was done.</summary>
        public static bool Do(string command)
        {
            foreach (Booster b in ForGood)
                if (command == "ask {\"name\":\"" + b.Name + "\"}")
                {
                    if (!CanAsk() || On(b)) return false;
                    Game.CallOn(Slider(), QuestionName(), Game.EnumOf("BoosterType", b.Type), null);
                    return true;
                }
            foreach (Booster b in new List<Booster>(Switches) { ForGood[0] })
                foreach (bool on in new[] { true, false })
                {
                    if (command != Text(b.Name, on)) continue;
                    if (on == On(b) || !Allowed(b)) return false;
                    Switch(b, on);
                    return true;
                }
            return false;
        }

        static void Switch(Booster b, bool on)
        {
            // Two that contradict each other are never on together.
            if (on && b.Name == "calm") Game.SetStatic("SettingsState", Rapid, false);
            if (on && b.Name == "rapid" && On(Switches[3])) Switch(Switches[3], false);
            switch (b.Name)
            {
                case "rapid": Game.SetStatic("SettingsState", Rapid, on); return;
                case "friendly": Game.SetStatic("SettingsState", Only, on ? 1 : 0); return;
                case "ragtime": Game.SetStatic("SettingsState", Only, on ? 2 : 0); return;
                case "dialog": Game.Set(Game.Static("UIManager", "Input"), "TurboKey", on); return;
            }
            object type = Game.EnumOf("BoosterType", b.Type);
            Game.CallOn(Settings(), "CallBoosterButtonFuntion", type, on);
            Game.CallOn(Slider(), "SetBoosterHudIcon", type, on);
            if (b.Type < 7) Game.CallOn(Slider(), "SetBoosterButton", type, on); // the panel has no button for the others
        }

        static bool On(Booster b)
        {
            switch (b.Name)
            {
                case "rapid": return Game.Bool(Game.Static("SettingsState", Rapid));
                case "friendly": return Game.Int(Game.Static("SettingsState", Only)) == 1;
                case "ragtime": return Game.Int(Game.Static("SettingsState", Only)) == 2;
                case "dialog":
                    object input = Game.Static("UIManager", "Input");
                    return input != null && Game.Bool(Game.Get(input, "TurboKey"));
            }
            bool[] active = (bool[])Game.Get(Settings(), "IsBoosterButtonActive");
            return b.Type < active.Length && active[b.Type];
        }

        static object Settings() { return Game.Static("FF9StateSystem", "Settings"); }
        static object Slider() { return Game.Get(Game.Singleton("UIManager"), "Booster"); }
        static string State() { return Game.Get(Game.Singleton("UIManager"), "State").ToString(); }
        static bool OneOf(string state, params string[] states) { return Array.IndexOf(states, state) >= 0; }

        /// <summary>The game takes no booster on the title screen, in the endings and while a film plays.</summary>
        static bool Ready()
        {
            if (Game.Singleton("UIManager") == null || Settings() == null || Slider() == null) return false;
            if (OneOf(State(), "Initial", "Title", "PreEnding", "Ending")) return false;
            return Game.Bool(Game.Static("MBG", "IsNull")) || Game.Bool(Game.CallOn(Game.Static("MBG", "Instance"), "IsFinishedForDisableBooster"));
        }

        static bool Allowed(Booster b)
        {
            if (!Ready()) return false;
            switch (b.Name)
            {
                case "assist":
                    if (!Game.Bool(Game.Call(Director, "IsBattleScene"))) return true;
                    object battle = Game.Static("FF9StateSystem", "Battle");
                    return !Game.Bool(Game.CallOn(battle, "isNoBoosterMap")) && Game.Int(Game.Get(Game.Get(battle, "FF9Battle"), "btl_escape_fade")) == NoFadeOut;
                case "calm":
                case "rapid": // it switches "calm" off
                    return OneOf(State(), "FieldHUD", "WorldHUD", "BattleHUD", "Pause");
                case "dialog":
                    // Memoria only looks at this one while its setting allows it.
                    return Game.Static("UIManager", "Input") != null && Game.Bool(Game.Static("Memoria.Configuration+Control", "TurboDialog"));
            }
            return true;
        }

        /// <summary>The game can put a question on its screen: walking about, with no conversation, small game or other question open.</summary>
        static bool CanAsk()
        {
            if (QuestionName() == null || !Ready() || !OneOf(State(), "FieldHUD", "WorldHUD")) return false;
            object ui = Game.Singleton("UIManager");
            return Game.Bool(Game.Get(ui, "IsPlayerControlEnable")) && !Game.Bool(Game.Get(ui, "IsWarningDialogEnable")) && Game.Int(Game.Static("EventHUD", "CurrentHUD")) == 0;
        }

        static string QuestionName()
        {
            foreach (string name in Question) if (Game.Missing(new[] { name }).Count == 0) return name.Substring(name.IndexOf('|') + 1);
            return null;
        }

        public const string Off = "{\"state\":\"off\",\"on\":[],\"can\":[]}";

        /// <summary>What is on, whoever switched it, and what can be switched or asked for now.</summary>
        public static string Read()
        {
            List<string> on = new List<string>(), can = new List<string>();
            // They stay on during a film and on the title screen, where the game takes no switching.
            if (Settings() != null && Game.Singleton("UIManager") != null)
            {
                foreach (Booster b in Switches) { if (On(b)) on.Add(b.Name); if (Allowed(b)) can.Add(b.Name); }
                bool ask = CanAsk(), ready = Ready();
                foreach (Booster b in ForGood) { bool active = On(b); if (active) on.Add(b.Name); if (active ? ready : ask) can.Add(b.Name); }
            }
            return new JsonText().Open().Add("state", "ok").Add("speed", Game.Int(Game.Static("SettingsState", "FastForwardGameSpeed")))
                .Add("on", on).Add("can", can).Close().ToString();
        }
    }
}
