using System;
using System.Collections;
using System.Collections.Generic;
using CompanionKit;

namespace FF9Companion
{
    /// <summary>The "party" topic: who is with you, what they wear and what each piece still teaches.</summary>
    static class PartyReader
    {
        const string Text = "Assets.Sources.Scripts.UI.Common.FF9TextTool";
        const string Abil = "FF9.ff9abil";
        const int GearSlots = 5, MaxSpares = 3, BagStep = 8;

        public static IDictionary Items { get { return (IDictionary)Game.Static("ff9item", "_FF9Item_Data"); } }

        public static object State { get { return Game.Get(Game.Static("FF9StateSystem", "Common"), "FF9"); } }

        public static List<object> Members()
        {
            List<object> members = new List<object>();
            foreach (object player in (Array)Game.Get(Game.Get(State, "party"), "member")) if (player != null) members.Add(player);
            return members;
        }

        static object noItem;

        public static bool IsItem(object id)
        {
            if (id == null) return false;
            if (noItem == null) noItem = Enum.Parse(id.GetType(), "NoItem");
            return !id.Equals(noItem) && Items.Contains(id);
        }

        public static string ItemName(object id) { return Game.Clean(Game.Call(Text, "ItemName", id)); }

        /// <summary>"10_05", the item's icon in the art sheet.</summary>
        public static string Icon(object data) { return Game.Int(Game.Get(data, "shape")).ToString("00") + "_" + Game.Int(Game.Get(data, "color")).ToString("00"); }

        public static string AbilityName(int id)
        {
            return Game.Clean(Game.Bool(Game.Call(Abil, "IsAbilityActive", id))
                ? Game.Call(Text, "ActionAbilityName", Game.Call(Abil, "GetActiveAbilityFromAbilityId", id))
                : Game.Call(Text, "SupportAbilityName", Game.Call(Abil, "GetSupportAbilityFromAbilityId", id)));
        }

        public static List<object> Gear(object player)
        {
            List<object> gear = new List<object>();
            object equip = Game.Get(player, "equip");
            for (int slot = 0; slot < GearSlots; slot++) gear.Add(Game.CallOn(equip, "get_Item", slot));
            return gear;
        }

        /// <summary>The abilities of an item that this player can learn.</summary>
        public static List<int> Teaches(object player, object itemData)
        {
            List<int> ids = new List<int>();
            foreach (int id in (int[])Game.Get(itemData, "ability"))
                if (id != 0 && !ids.Contains(id) && Game.Int(Game.Call(Abil, "FF9Abil_GetIndex", player, id)) >= 0) ids.Add(id);
            return ids;
        }

        public static bool Knows(object player, int ability) { return Game.Bool(Game.Call(Abil, "FF9Abil_IsMaster", player, ability)); }

        /// <summary>Every yield is a place where the game may draw a frame before the rest is read.</summary>
        public static IEnumerable Read(JsonText json)
        {
            json.Open().List("members");
            IList bag = (IList)Game.Get(State, "item");
            foreach (object player in Members())
                foreach (object pause in Member(json, player, bag)) yield return pause;
            json.EndList().Close();
        }

        static IEnumerable Member(JsonText json, object player, IList bag)
        {
            json.Open()
                .Add("id", Game.Int(Game.Get(player, "Index")))
                .Add("name", Game.Clean(Game.Get(player, "Name")))
                .Add("face", (string)Game.Call("Assets.Sources.Scripts.UI.Common.FF9UIDataTool", "AvatarSpriteName", Game.Get(Game.Get(player, "info"), "serial_no")))
                .Add("level", Game.Int(Game.Get(player, "level")))
                .Add("learns", Game.Bool(Game.Call(Abil, "FF9Abil_HasAp", player)));

            yield return null;
            json.List("gear");
            List<object> gear = Gear(player);
            for (int slot = 0; slot < gear.Count; slot++)
            {
                if (IsItem(gear[slot])) Piece(json, player, gear[slot], slot, false);
                yield return null;
            }
            json.EndList().List("spares");
            ulong mask = Convert.ToUInt64(Game.Call("ff9feqp", "GetCharacterEquipMask", player));
            int spares = 0;
            // By number: the player may use something up between two frames.
            for (int i = 0; i < bag.Count && spares < MaxSpares; i++)
            {
                if (i % BagStep == BagStep - 1) yield return null;
                if (i >= bag.Count) break;
                object owned = bag[i];
                if (owned == null || Game.Int(Game.Get(owned, "count")) <= 0) continue;
                object id = Game.Get(owned, "id");
                if (!IsItem(id) || gear.Contains(id)) continue;
                object data = Items[id];
                if ((Convert.ToUInt64(Game.Get(data, "equip")) & mask) == 0) continue;
                bool useful = false;
                foreach (int ability in Teaches(player, data)) if (!Knows(player, ability)) useful = true;
                if (!useful) continue;
                Piece(json, player, id, SlotOf(data), true);
                spares++;
                yield return null;
            }
            json.EndList().Close();
        }

        /// <summary>0 weapon, 1 head, 2 wrist, 3 armour, 4 accessory: the order of the game's equip screen.</summary>
        static int SlotOf(object itemData)
        {
            string type = "," + Game.Get(itemData, "type").ToString().Replace(" ", "") + ",";
            string[] names = { "Weapon", "Helmet", "Armlet", "Armor", "Accessory" };
            for (int i = 0; i < names.Length; i++) if (type.Contains("," + names[i] + ",")) return i;
            return 4;
        }

        static void Piece(JsonText json, object player, object item, int slot, bool onlyNew)
        {
            object data = Items[item];
            json.Open().Add("name", ItemName(item)).Add("icon", Icon(data)).Add("slot", slot).List("teaches");
            foreach (int id in Teaches(player, data))
            {
                bool known = Knows(player, id);
                if (known && onlyNew) continue;
                json.Open()
                    .Add("name", AbilityName(id))
                    .Add("ap", Game.Int(Game.Call(Abil, "FF9Abil_GetAp", player, id)))
                    .Add("max", Game.Int(Game.Call(Abil, "FF9Abil_GetMax", player, id)))
                    .Add("known", known)
                    .Close();
            }
            json.EndList().Close();
        }
    }
}
