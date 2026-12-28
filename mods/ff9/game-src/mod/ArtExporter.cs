using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Threading;
using CompanionKit;
using UnityEngine;

namespace FF9Companion
{
    /// <summary>
    /// Copies the pictures the page needs out of the player's own running game, once, into files the package shipped
    /// as tiny placeholders. The game thread only reads one texture back per step; cutting and writing happen on a
    /// background thread. A picture is announced after its file is closed. Kept until the mods change; a missing one is
    /// tried again at the next start.
    /// </summary>
    sealed class ArtExporter
    {
        const string Ui = "Assets.Sources.Scripts.UI.Common.FF9UIDataTool";
        const int PlaceholderBytes = 200, Faces = 13, Cards = 55, Paintings = 8, PaintingWidth = 1100;
        const string Format = "1"; // raise when the pictures are made differently

        delegate void Step();

        sealed class Pixels
        {
            public Color32[] Data; // rows from the bottom up, as Unity gives them
            public int Width, Height;
        }

        sealed class Cut { public string Name; public int X, Y, Width, Height; } // Y from the top

        sealed class Sheet { public string File; public int Columns, Rows, CellWidth, CellHeight; public List<string> Names; }

        readonly string folder, key, stamp;
        readonly LinkLog log;
        readonly Queue<Step> steps = new Queue<Step>();
        readonly object gate = new object();
        readonly List<string> ready = new List<string>();
        readonly List<Sheet> sheets = new List<Sheet>();
        int writing, version;
        bool finished;

        public int Total { get; private set; }

        public ArtExporter(string companionFolder, string mods, LinkLog log)
        {
            folder = Path.Combine(companionFolder, "art");
            this.log = log;
            key = "art " + Format + " " + mods;
            string index = Path.Combine(folder, "index.txt");
            string[] kept = File.Exists(index) ? File.ReadAllLines(index) : new string[0];
            if (kept.Length == 0) { finished = true; log("no pictures: art/index.txt is missing"); return; }
            // New whenever the files were made again, so the page does not show an old picture from its cache.
            stamp = (File.GetLastWriteTimeUtc(index).Ticks / TimeSpan.TicksPerSecond).ToString();
            if (kept.Length > 1 && kept[0] == key) Restore(kept);

            Atlas("GrayAtlas", new[] { "dialog_bg", "stone.png", "dialog_frame_timer", "window.png", "dialog_frame_info", "ring.png" });
            Atlas("BlueAtlas", new[] { "dialog_bg", "blue.png" });
            Want(Icons, IconAtlas);
            Want("faces.png", delegate { SheetOf(new[] { "FaceAtlas" }, "faces.png", Numbered("face", Faces)); });
            Want("cards.png", delegate { SheetOf(new[] { "QuadMistImageAtlas", "QuadMistCardAtlas" }, "cards.png", Numbered("card_", Cards)); });
            for (int i = 0; i < Paintings; i++)
            {
                int n = i;
                Want("paint" + n + ".png", delegate { Picture("EmbeddedAsset/UI/Sprites/title_image_0" + n, "paint" + n + ".png", false); });
            }
            Want("logo.png", delegate { Picture("EmbeddedAsset/UI/Materials/title_logo", "logo.png", true); });
            finished = steps.Count == 0;
        }

        /// <summary>One small piece of work on the game thread. Never call it during a fight.</summary>
        public void Next()
        {
            if (steps.Count > 0)
            {
                try { steps.Dequeue()(); }
                catch (Exception e) { log("a picture was skipped: " + Reason(e)); }
                return;
            }
            lock (gate)
            {
                if (finished || writing > 0) return;
                finished = true;
                Keep();
            }
        }

        public string Json()
        {
            lock (gate)
            {
                JsonText json = new JsonText().Open().Add("version", version).Add("stamp", stamp).Add("ready", ready).Add("total", Total).Add("done", finished).List("sheets");
                foreach (Sheet sheet in sheets)
                    json.Open().Add("file", sheet.File).Add("columns", sheet.Columns).Add("rows", sheet.Rows)
                        .Add("cellWidth", sheet.CellWidth).Add("cellHeight", sheet.CellHeight).Add("names", sheet.Names).Close();
                return json.EndList().Close().ToString();
            }
        }

        static string Reason(Exception e) { return (e.InnerException ?? e).Message; }

        static string[] Numbered(string prefix, int count)
        {
            string[] names = new string[count];
            for (int i = 0; i < count; i++) names[i] = prefix + i.ToString("00");
            return names;
        }

        void Want(string file, Step step) { Want(new[] { null, file }, step); }

        /// <summary>Queues the step unless every file it makes is there from last time. Takes pairs: sprite (or null), file.</summary>
        void Want(string[] spriteAndFile, Step step)
        {
            bool missing = false;
            for (int i = 1; i < spriteAndFile.Length; i += 2)
            {
                Total++;
                if (!ready.Contains(spriteAndFile[i])) missing = true;
            }
            if (missing) steps.Enqueue(step);
        }

        void Atlas(string atlas, string[] spriteAndFile)
        {
            Want(spriteAndFile, delegate { Sprites(Game.Static(Ui, atlas), spriteAndFile, new Dictionary<Texture, Pixels>()); });
        }

        void Sprites(object atlas, string[] spriteAndFile, Dictionary<Texture, Pixels> read)
        {
            for (int i = 0; i < spriteAndFile.Length; i += 2)
            {
                if (spriteAndFile[i] == null || Has(spriteAndFile[i + 1])) continue;
                Pixels from;
                Cut cut = Find(atlas, spriteAndFile[i], read, out from);
                if (cut == null) { log("the game has no picture " + spriteAndFile[i]); continue; }
                string file = spriteAndFile[i + 1];
                Later(file, delegate { Save(file, Copy(from, cut), cut.Width, cut.Height, true); });
            }
        }

        bool Has(string file) { lock (gate) return ready.Contains(file); }

        static readonly string[] Icons = { "cursor_hand_choice", "glove.png", "icon_world_map", "now.png", "icon_equip_1", "party.png", "ap_bar_complete_star", "stars.png", null, "items.png" };

        /// <summary>The icons and the item sheet in one step: they share the most expensive texture to read.</summary>
        void IconAtlas()
        {
            object atlas = Game.Static(Ui, "IconAtlas");
            Dictionary<Texture, Pixels> read = new Dictionary<Texture, Pixels>();
            Sprites(atlas, Icons, read);
            if (Has("items.png")) return;
            List<string> names = new List<string>();
            foreach (object data in PartyReader.Items.Values)
            {
                string name = "item" + PartyReader.Icon(data);
                if (!names.Contains(name)) names.Add(name);
            }
            names.Sort(StringComparer.Ordinal);
            MakeSheet(atlas, "items.png", names.ToArray(), read);
        }

        void SheetOf(string[] atlases, string file, string[] names)
        {
            foreach (string name in atlases)
            {
                object atlas = Game.Static(Ui, name);
                if (atlas == null || Game.CallOn(atlas, "GetSprite", names[0]) == null) continue;
                MakeSheet(atlas, file, names, new Dictionary<Texture, Pixels>());
                return;
            }
            log("the game has no pictures for " + file);
        }

        void MakeSheet(object atlas, string file, string[] names, Dictionary<Texture, Pixels> read)
        {
            List<Cut> cuts = new List<Cut>();
            List<Pixels> sources = new List<Pixels>();
            int cellWidth = 0, cellHeight = 0;
            foreach (string name in names)
            {
                Pixels from;
                Cut cut = Find(atlas, name, read, out from);
                if (cut == null) continue;
                cuts.Add(cut);
                sources.Add(from);
                cellWidth = Math.Max(cellWidth, cut.Width);
                cellHeight = Math.Max(cellHeight, cut.Height);
            }
            if (cuts.Count == 0) { log("the game has no pictures for " + file); return; }
            Sheet sheet = new Sheet();
            sheet.File = file;
            sheet.Columns = Math.Max(1, Math.Min(cuts.Count, 2048 / cellWidth));
            sheet.Rows = (cuts.Count + sheet.Columns - 1) / sheet.Columns;
            sheet.CellWidth = cellWidth;
            sheet.CellHeight = cellHeight;
            sheet.Names = new List<string>();
            foreach (Cut cut in cuts) sheet.Names.Add(cut.Name);
            Later(file, delegate
            {
                int width = sheet.Columns * cellWidth, height = sheet.Rows * cellHeight;
                Color32[] all = new Color32[width * height];
                for (int i = 0; i < cuts.Count; i++)
                {
                    Cut cut = cuts[i];
                    Color32[] one = Copy(sources[i], cut);
                    int left = i % sheet.Columns * cellWidth + (cellWidth - cut.Width) / 2, top = i / sheet.Columns * cellHeight + (cellHeight - cut.Height) / 2;
                    for (int y = 0; y < cut.Height; y++) Array.Copy(one, y * cut.Width, all, (top + y) * width + left, cut.Width);
                }
                Save(file, all, width, height, true);
                lock (gate) { sheets.RemoveAll(delegate(Sheet old) { return old.File == file; }); sheets.Add(sheet); }
            });
        }

        static Cut Find(object atlas, string name, Dictionary<Texture, Pixels> read, out Pixels pixels)
        {
            pixels = null;
            object sprite = Game.CallOn(atlas, "GetSprite", name);
            if (sprite == null) return null;
            Texture texture = Game.Get(sprite, "texture") as Texture;
            if (texture == null) texture = Game.Get(atlas, "texture") as Texture;
            if (texture == null) return null;
            if (!read.TryGetValue(texture, out pixels)) read[texture] = pixels = ReadBack(texture, texture.width, texture.height);
            Cut cut = new Cut();
            cut.Name = name;
            cut.X = Game.Int(Game.Get(sprite, "x"));
            cut.Y = Game.Int(Game.Get(sprite, "y"));
            cut.Width = Game.Int(Game.Get(sprite, "width"));
            cut.Height = Game.Int(Game.Get(sprite, "height"));
            bool inside = cut.Width > 0 && cut.Height > 0 && cut.X >= 0 && cut.Y >= 0 && cut.X + cut.Width <= pixels.Width && cut.Y + cut.Height <= pixels.Height;
            return inside ? cut : null;
        }

        void Picture(string resource, string file, bool alpha)
        {
            Sprite sprite = Resources.Load(resource, typeof(Sprite)) as Sprite;
            if (sprite == null) { log("the game has no picture " + resource); return; }
            Rect rect = sprite.textureRect;
            Texture texture = sprite.texture;
            float scale = Math.Min(1f, PaintingWidth / rect.width);
            Pixels from = ReadBack(texture, (int)(texture.width * scale), (int)(texture.height * scale));
            Cut cut = new Cut();
            cut.X = (int)(rect.x * scale);
            cut.Width = Math.Min((int)(rect.width * scale), from.Width - cut.X);
            cut.Height = Math.Min((int)(rect.height * scale), from.Height);
            cut.Y = Math.Max(0, from.Height - (int)(rect.y * scale) - cut.Height);
            Later(file, delegate { Save(file, Copy(from, cut), cut.Width, cut.Height, alpha); });
        }

        /// <summary>The same way Memoria's TextureHelper reads textures the game cannot read directly.</summary>
        static Pixels ReadBack(Texture texture, int width, int height)
        {
            RenderTexture target = RenderTexture.GetTemporary(width, height, 0, RenderTextureFormat.ARGB32);
            RenderTexture before = RenderTexture.active;
            Texture2D copy = null;
            try
            {
                Graphics.Blit(texture, target);
                RenderTexture.active = target;
                copy = new Texture2D(width, height, TextureFormat.ARGB32, false);
                copy.ReadPixels(new Rect(0, 0, width, height), 0, 0);
                Pixels pixels = new Pixels();
                pixels.Width = width;
                pixels.Height = height;
                pixels.Data = copy.GetPixels32();
                return pixels;
            }
            finally
            {
                RenderTexture.active = before;
                RenderTexture.ReleaseTemporary(target);
                if (copy != null) UnityEngine.Object.Destroy(copy);
            }
        }

        static Color32[] Copy(Pixels from, Cut cut)
        {
            Color32[] to = new Color32[cut.Width * cut.Height];
            for (int y = 0; y < cut.Height; y++)
                Array.Copy(from.Data, (from.Height - 1 - cut.Y - y) * from.Width + cut.X, to, y * cut.Width, cut.Width);
            return to;
        }

        void Later(string file, Step work)
        {
            lock (gate) writing++;
            ThreadPool.QueueUserWorkItem(delegate
            {
                bool saved = false;
                try { work(); saved = true; }
                catch (Exception e) { log("could not save " + file + ": " + e.Message); }
                lock (gate)
                {
                    writing--;
                    if (saved) { ready.Add(file); version++; }
                }
            });
        }

        void Save(string file, Color32[] pixels, int width, int height, bool alpha)
        {
            string path = Path.Combine(folder, file);
            using (FileStream stream = new FileStream(path, FileMode.Open, FileAccess.Write))
            {
                stream.SetLength(0);
                Png.Write(stream, pixels, width, height, alpha);
            }
        }

        // index.txt: the key, the version, then one line per picture. Written last, so a half-finished set is made again.
        void Keep()
        {
            if (ready.Count == 0) { log("no pictures could be copied"); return; }
            List<string> lines = new List<string>();
            lines.Add(key);
            foreach (string file in ready) lines.Add("file|" + file);
            foreach (Sheet s in sheets) lines.Add("sheet|" + s.File + "|" + s.Columns + "|" + s.Rows + "|" + s.CellWidth + "|" + s.CellHeight + "|" + string.Join(",", s.Names.ToArray()));
            File.WriteAllLines(Path.Combine(folder, "index.txt"), lines.ToArray());
            log("pictures copied: " + ready.Count + " of " + Total);
        }

        void Restore(string[] lines)
        {
            version = 1;
            foreach (string line in lines)
            {
                string[] p = line.Split('|');
                if (p[0] == "file" && new FileInfo(Path.Combine(folder, p[1])).Length > PlaceholderBytes) ready.Add(p[1]);
                else if (p[0] == "sheet")
                {
                    Sheet s = new Sheet();
                    s.File = p[1];
                    s.Columns = int.Parse(p[2]);
                    s.Rows = int.Parse(p[3]);
                    s.CellWidth = int.Parse(p[4]);
                    s.CellHeight = int.Parse(p[5]);
                    s.Names = new List<string>(p[6].Split(','));
                    sheets.Add(s);
                }
            }
            log("pictures from last time: " + ready.Count);
        }
    }
}
