using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Threading;
using CompanionKit;
using UnityEngine;

namespace FF9Companion
{
    /// <summary>
    /// Copies the pictures the page needs out of the player's own running game, once, into files the package shipped
    /// as tiny placeholders. Each texture is read back whole and once, when Pace allows it: this Unity (5.2) has no
    /// AsyncGPUReadback, and a small part costs as much as all of it. Cutting, encoding and writing happen on a background
    /// thread. A picture is announced and noted in index.txt after its file is closed, so it is never copied twice until
    /// the mods change; a missing one is tried again at the next start.
    /// </summary>
    sealed class ArtExporter
    {
        const string Ui = "Assets.Sources.Scripts.UI.Common.FF9UIDataTool";
        const int PlaceholderBytes = 200, Faces = 13, Cards = 55, Paintings = 8, PaintingWidth = 1100, LongestLoad = 1200, PixelBytes = 4;
        const double BudgetMs = 3;
        const string Format = "1"; // raise when the pictures are made differently

        delegate void Work();
        delegate IEnumerable Step();

        /// <summary>Yielded by a step that needs a later frame, or one that needs a good moment to stop the game for a frame.</summary>
        static readonly object Later = new object(), GoodMoment = new object();

        /// <summary>A texture of the game, our copy of it on the graphics chip, and then its pixels.</summary>
        sealed class Source
        {
            public Texture Texture;
            public int Width, Height;
            public RenderTexture Copy;
            public byte[] Pixels; // alpha, red, green, blue; rows from the bottom up
        }

        sealed class Cut { public string Name; public Source From; public int X, Y, Width, Height; } // Y from the top

        sealed class Sheet { public string File; public int Columns, Rows, CellWidth, CellHeight; public List<string> Names; }

        readonly string folder, key, stamp;
        readonly LinkLog log;
        readonly Queue<Step> steps = new Queue<Step>();
        readonly object gate = new object(), indexGate = new object();
        readonly Pace pace;
        readonly List<string> ready = new List<string>();
        readonly List<Sheet> sheets = new List<Sheet>();
        IEnumerator current;
        Source open;
        Moment moment;
        double now;
        bool waiting;
        int writing, version;
        bool finished;

        public int Total { get; private set; }

        /// <summary>Changes whenever Json() has something new.</summary>
        public int State { get { lock (gate) return version * 2 + (finished ? 1 : 0); } }

        public bool Finished { get { lock (gate) return finished; } }

        public ArtExporter(string companionFolder, string mods, LinkLog log, double now)
        {
            pace = new Pace(now);
            folder = Path.Combine(companionFolder, "art");
            this.log = log;
            key = "art " + Format + " " + mods;
            string index = Path.Combine(folder, "index.txt");
            string[] kept = File.Exists(index) ? File.ReadAllLines(index) : new string[0];
            if (!File.Exists(index)) { finished = true; log("no pictures: art/index.txt is missing"); return; }
            // New whenever the files were made again, so the page does not show an old picture from its cache.
            // An empty list was cut short while it was written; one with another key is about to be made again.
            bool same = kept.Length > 0 && kept[0] == key;
            stamp = ((same ? File.GetLastWriteTimeUtc(index) : DateTime.UtcNow).Ticks / TimeSpan.TicksPerSecond).ToString();
            if (same) Restore(kept);

            Atlas("GrayAtlas", new[] { "dialog_bg", "stone.png", "dialog_frame_timer", "window.png", "dialog_frame_info", "ring.png" });
            Atlas("BlueAtlas", new[] { "dialog_bg", "blue.png" });
            Want(Icons, IconAtlas);
            Want("faces.png", delegate { return SheetOf(new[] { "FaceAtlas" }, "faces.png", Numbered("face", Faces)); });
            Want("cards.png", delegate { return SheetOf(new[] { "QuadMistImageAtlas", "QuadMistCardAtlas" }, "cards.png", Numbered("card_", Cards)); });
            for (int i = 0; i < Paintings; i++)
            {
                int n = i;
                Want("paint" + n + ".png", delegate { return Picture("EmbeddedAsset/UI/Sprites/title_image_0" + n, "paint" + n + ".png", false); });
            }
            Want("logo.png", delegate { return Picture("EmbeddedAsset/UI/Materials/title_logo", "logo.png", true); });
            finished = steps.Count == 0;
        }

        /// <summary>
        /// A few milliseconds of work on the game thread; now and then one texture, which takes longer.
        /// False when there was nothing to do yet.
        /// </summary>
        public bool Next(Moment moment, double now)
        {
            this.moment = moment;
            this.now = now;
            if (moment == Moment.Fight) { Pause(); return false; }
            if (waiting && !pace.May(moment, now)) return false;
            waiting = false;
            Step step = current == null ? Begin() : null;
            if (current == null && step == null) return false;
            Stopwatch watch = Stopwatch.StartNew();
            try
            {
                if (step != null) current = step().GetEnumerator();
                while (current.MoveNext())
                {
                    if (current.Current == GoodMoment && !pace.May(moment, now)) { waiting = true; return true; }
                    if (current.Current == Later || watch.Elapsed.TotalMilliseconds > BudgetMs) return true;
                }
            }
            catch (Exception e) { log("a picture was skipped: " + Reason(e)); }
            current = null;
            Pause();
            return true;
        }

        /// <summary>The next picture, once the one before it is written; null when there is none yet.</summary>
        Step Begin()
        {
            lock (gate)
            {
                if (finished || writing > 0) return null;
                finished = steps.Count == 0;
                if (finished) { log(ready.Count == 0 ? "no pictures could be copied" : "pictures copied: " + ready.Count + " of " + Total); return null; }
            }
            return steps.Dequeue();
        }

        /// <summary>Gives the graphics memory back, for example when a fight starts. Next() goes on where it was.</summary>
        public void Pause()
        {
            if (open == null) return;
            if (open.Copy != null) RenderTexture.ReleaseTemporary(open.Copy);
            open.Copy = null;
            open = null;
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
            Want(spriteAndFile, delegate { return Sprites(Game.Static(Ui, atlas), spriteAndFile, new Dictionary<Texture, Source>()); });
        }

        IEnumerable Sprites(object atlas, string[] spriteAndFile, Dictionary<Texture, Source> sources)
        {
            for (int i = 0; i < spriteAndFile.Length; i += 2)
            {
                if (spriteAndFile[i] == null || Has(spriteAndFile[i + 1])) continue;
                Cut cut = Find(atlas, spriteAndFile[i], sources);
                if (cut == null) { log("the game has no picture " + spriteAndFile[i]); continue; }
                foreach (object wait in Fetch(cut.From)) yield return wait;
                string file = spriteAndFile[i + 1];
                InBackground(file, delegate { Save(cut, file, true); });
            }
        }

        bool Has(string file) { lock (gate) return ready.Contains(file); }

        static readonly string[] Icons = { "cursor_hand_choice", "glove.png", "icon_world_map", "now.png", "icon_equip_1", "party.png", "ap_bar_complete_star", "stars.png", null, "items.png" };

        /// <summary>The icons and the item sheet in one step: they share the largest texture.</summary>
        IEnumerable IconAtlas()
        {
            object atlas = Game.Static(Ui, "IconAtlas");
            Dictionary<Texture, Source> sources = new Dictionary<Texture, Source>();
            foreach (object wait in Sprites(atlas, Icons, sources)) yield return wait;
            if (Has("items.png")) yield break;
            List<string> names = new List<string>();
            foreach (object data in PartyReader.Items.Values)
            {
                string name = "item" + PartyReader.Icon(data);
                if (!names.Contains(name)) names.Add(name);
                yield return null;
            }
            names.Sort(StringComparer.Ordinal);
            foreach (object wait in MakeSheet(atlas, "items.png", names.ToArray(), sources)) yield return wait;
        }

        IEnumerable SheetOf(string[] atlases, string file, string[] names)
        {
            foreach (string name in atlases)
            {
                object atlas = Game.Static(Ui, name);
                if (atlas != null && Game.CallOn(atlas, "GetSprite", names[0]) != null) return MakeSheet(atlas, file, names, new Dictionary<Texture, Source>());
            }
            log("the game has no pictures for " + file);
            return new object[0];
        }

        IEnumerable MakeSheet(object atlas, string file, string[] names, Dictionary<Texture, Source> sources)
        {
            List<Cut> cuts = new List<Cut>();
            int cellWidth = 0, cellHeight = 0;
            foreach (string name in names)
            {
                Cut cut = Find(atlas, name, sources);
                yield return null;
                if (cut == null) continue;
                cuts.Add(cut);
                cellWidth = Math.Max(cellWidth, cut.Width);
                cellHeight = Math.Max(cellHeight, cut.Height);
            }
            if (cuts.Count == 0) { log("the game has no pictures for " + file); yield break; }
            Sheet sheet = new Sheet();
            sheet.File = file;
            sheet.Columns = Math.Max(1, Math.Min(cuts.Count, 2048 / cellWidth));
            sheet.Rows = (cuts.Count + sheet.Columns - 1) / sheet.Columns;
            sheet.CellWidth = cellWidth;
            sheet.CellHeight = cellHeight;
            sheet.Names = new List<string>();
            foreach (Cut cut in cuts) sheet.Names.Add(cut.Name);
            foreach (Source source in sources.Values)
                foreach (object wait in Fetch(source)) yield return wait;
            InBackground(file, delegate
            {
                int width = sheet.Columns * cellWidth, height = sheet.Rows * cellHeight;
                Color32[] all = new Color32[width * height];
                for (int i = 0; i < cuts.Count; i++)
                    Copy(cuts[i], all, width, i % sheet.Columns * cellWidth + (cellWidth - cuts[i].Width) / 2, i / sheet.Columns * cellHeight + (cellHeight - cuts[i].Height) / 2);
                Save(file, all, width, height, true);
                lock (gate) { sheets.RemoveAll(delegate(Sheet old) { return old.File == file; }); sheets.Add(sheet); }
            });
        }

        static Cut Find(object atlas, string name, Dictionary<Texture, Source> sources)
        {
            object sprite = Game.CallOn(atlas, "GetSprite", name);
            if (sprite == null) return null;
            Texture texture = Game.Get(sprite, "texture") as Texture;
            if (texture == null) texture = Game.Get(atlas, "texture") as Texture;
            if (texture == null) return null;
            Source from;
            if (!sources.TryGetValue(texture, out from)) sources[texture] = from = SourceOf(texture, texture.width, texture.height);
            Cut cut = new Cut();
            cut.Name = name;
            cut.From = from;
            cut.X = Game.Int(Game.Get(sprite, "x"));
            cut.Y = Game.Int(Game.Get(sprite, "y"));
            cut.Width = Game.Int(Game.Get(sprite, "width"));
            cut.Height = Game.Int(Game.Get(sprite, "height"));
            bool inside = cut.Width > 0 && cut.Height > 0 && cut.X >= 0 && cut.Y >= 0 && cut.X + cut.Width <= from.Width && cut.Y + cut.Height <= from.Height;
            return inside ? cut : null;
        }

        IEnumerable Picture(string resource, string file, bool alpha)
        {
            ResourceRequest request = Resources.LoadAsync(resource, typeof(Sprite));
            for (int i = 0; i < LongestLoad && !request.isDone; i++) yield return Later;
            Sprite sprite = request.isDone ? request.asset as Sprite : null;
            if (sprite == null) { log("the game has no picture " + resource); yield break; }
            Rect rect = sprite.textureRect;
            Texture texture = sprite.texture;
            float scale = Math.Min(1f, PaintingWidth / rect.width);
            Source from = SourceOf(texture, (int)(texture.width * scale), (int)(texture.height * scale));
            Cut cut = new Cut();
            cut.From = from;
            cut.X = (int)(rect.x * scale);
            cut.Width = Math.Min((int)(rect.width * scale), from.Width - cut.X);
            cut.Height = Math.Min((int)(rect.height * scale), from.Height);
            cut.Y = Math.Max(0, from.Height - (int)(rect.y * scale) - cut.Height);
            foreach (object wait in Fetch(from)) yield return wait;
            InBackground(file, delegate { Save(cut, file, alpha); });
        }

        static Source SourceOf(Texture texture, int width, int height)
        {
            Source source = new Source();
            source.Texture = texture;
            source.Width = width;
            source.Height = height;
            return source;
        }

        /// <summary>Gets a texture's pixels, in three frames: copy it, read it back, take the bytes.</summary>
        IEnumerable Fetch(Source source)
        {
            while (source.Pixels == null)
            {
                yield return GoodMoment;
                Open(source);
                yield return Later;
                // From the start after a fight, or when the graphics driver lost our copy.
                if (open != source || !source.Copy.IsCreated()) continue;
                Texture2D read = new Texture2D(source.Width, source.Height, TextureFormat.ARGB32, false);
                try
                {
                    Stopwatch watch = Stopwatch.StartNew();
                    ReadBack(source, read);
                    pace.Took(now);
                    log("picture read: " + source.Width + "x" + source.Height + " in " + watch.Elapsed.TotalMilliseconds.ToString("0.0") + " ms (" + moment + ")");
                    Pause();
                    yield return Later;
                    source.Pixels = read.GetRawTextureData();
                }
                finally { UnityEngine.Object.Destroy(read); }
                yield return Later;
            }
        }

        void Open(Source source)
        {
            Pause();
            source.Copy = RenderTexture.GetTemporary(source.Width, source.Height, 0, RenderTextureFormat.ARGB32);
            open = source;
            RenderTexture before = RenderTexture.active;
            try { Graphics.Blit(source.Texture, source.Copy); }
            finally { RenderTexture.active = before; }
        }

        static void ReadBack(Source source, Texture2D into)
        {
            RenderTexture before = RenderTexture.active;
            try
            {
                RenderTexture.active = source.Copy;
                into.ReadPixels(new Rect(0, 0, source.Width, source.Height), 0, 0);
            }
            finally { RenderTexture.active = before; }
        }

        /// <summary>Puts a cut into a larger picture whose rows run from the top down.</summary>
        static void Copy(Cut cut, Color32[] to, int toWidth, int left, int top)
        {
            byte[] pixels = cut.From.Pixels;
            for (int y = 0; y < cut.Height; y++)
            {
                int at = ((cut.From.Height - 1 - cut.Y - y) * cut.From.Width + cut.X) * PixelBytes, put = (top + y) * toWidth + left;
                for (int x = 0; x < cut.Width; x++, at += PixelBytes)
                    to[put + x] = new Color32(pixels[at + 1], pixels[at + 2], pixels[at + 3], pixels[at]);
            }
        }

        void InBackground(string file, Work work)
        {
            lock (gate) writing++;
            ThreadPool.QueueUserWorkItem(delegate
            {
                bool saved = false;
                try { work(); saved = true; }
                catch (Exception e) { log("could not save " + file + ": " + e.Message); }
                if (saved) lock (gate) { ready.Add(file); version++; }
                try { if (saved) Keep(); }
                catch (Exception e) { log("could not note " + file + ": " + e.Message); }
                lock (gate) writing--;
            });
        }

        void Save(Cut cut, string file, bool alpha)
        {
            Color32[] pixels = new Color32[cut.Width * cut.Height];
            Copy(cut, pixels, cut.Width, 0, 0);
            Save(file, pixels, cut.Width, cut.Height, alpha);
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

        // index.txt: the key, then one line per sheet and per finished picture. Written after each picture, so the next
        // start goes on where this one ended. Sheets come first: a list cut short may lack pictures, never their sheet.
        void Keep()
        {
            lock (indexGate)
            {
                List<string> lines = new List<string>();
                lines.Add(key);
                lock (gate)
                {
                    foreach (Sheet s in sheets) lines.Add("sheet|" + s.File + "|" + s.Columns + "|" + s.Rows + "|" + s.CellWidth + "|" + s.CellHeight + "|" + string.Join(",", s.Names.ToArray()));
                    foreach (string file in ready) lines.Add("file|" + file);
                }
                File.WriteAllLines(Path.Combine(folder, "index.txt"), lines.ToArray());
            }
        }

        void Restore(string[] lines)
        {
            version = 1;
            foreach (string line in lines)
            {
                string[] p = line.Split('|');
                if (p[0] == "file" && p.Length == 2)
                {
                    FileInfo file = new FileInfo(Path.Combine(folder, p[1]));
                    if (file.Exists && file.Length > PlaceholderBytes) ready.Add(p[1]);
                }
                else if (p[0] == "sheet" && p.Length == 7)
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
