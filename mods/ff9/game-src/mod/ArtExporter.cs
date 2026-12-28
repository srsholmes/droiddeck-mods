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
    /// as tiny placeholders. The game thread copies small tiles, a few milliseconds of them at a time; writing happens on
    /// a background thread. A picture is announced after its file is closed. Kept until the mods change; a missing one
    /// is tried again at the next start.
    /// </summary>
    sealed class ArtExporter
    {
        const string Ui = "Assets.Sources.Scripts.UI.Common.FF9UIDataTool";
        const int PlaceholderBytes = 200, Faces = 13, Cards = 55, Paintings = 8, PaintingWidth = 1100, TileSize = 128, LongestLoad = 1200;
        const double BudgetMs = 3;
        const string Format = "1"; // raise when the pictures are made differently

        delegate void Work();
        delegate IEnumerable Step();

        /// <summary>Yielded by a step that has to wait for the graphics chip or the disk: go on in a later frame.</summary>
        static readonly object Later = new object();

        /// <summary>A texture of the game and our copy of it on the graphics chip, the only thing pixels can be read from.</summary>
        sealed class Source { public Texture Texture; public int Width, Height; public RenderTexture Copy; public Color32[] Whole; }

        sealed class Cut { public string Name; public Source From; public int X, Y, Width, Height; } // Y from the top

        sealed class Sheet { public string File; public int Columns, Rows, CellWidth, CellHeight; public List<string> Names; }

        readonly string folder, key, stamp;
        readonly LinkLog log;
        readonly Queue<Step> steps = new Queue<Step>();
        readonly object gate = new object();
        readonly List<string> ready = new List<string>();
        readonly List<Sheet> sheets = new List<Sheet>();
        IEnumerator current;
        Source open;
        Texture2D tile;
        Rows rows = Rows.Unknown;
        int writing, version;
        bool finished;

        /// <summary>Which edge this graphics driver counts from when only a part is read. Whole: parts come out wrong here.</summary>
        enum Rows { Unknown, FromBottom, FromTop, Whole }

        public int Total { get; private set; }

        /// <summary>Changes whenever Json() has something new.</summary>
        public int State { get { lock (gate) return version * 2 + (finished ? 1 : 0); } }

        public bool Finished { get { lock (gate) return finished; } }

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

        /// <summary>A few milliseconds of work on the game thread. Never call it during a fight.</summary>
        public void Next()
        {
            if (current == null && !Begin()) return;
            Stopwatch watch = Stopwatch.StartNew();
            try
            {
                while (current.MoveNext())
                    if (current.Current == Later || watch.Elapsed.TotalMilliseconds > BudgetMs) return;
            }
            catch (Exception e) { log("a picture was skipped: " + Reason(e)); }
            current = null;
            Pause();
        }

        /// <summary>The next picture, once the one before it is written.</summary>
        bool Begin()
        {
            lock (gate)
            {
                if (finished || writing > 0) return false;
                if (steps.Count == 0)
                {
                    finished = true;
                    Keep();
                }
            }
            if (steps.Count > 0) { current = steps.Dequeue()().GetEnumerator(); return true; }
            if (tile != null) UnityEngine.Object.Destroy(tile);
            tile = null;
            return false;
        }

        /// <summary>Gives the graphics memory back, for example when a fight starts. Next() goes on where it was.</summary>
        public void Pause()
        {
            if (open == null) return;
            if (open.Copy != null) RenderTexture.ReleaseTemporary(open.Copy);
            open.Copy = null;
            open.Whole = null;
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
                Color32[] pixels = new Color32[cut.Width * cut.Height];
                foreach (object wait in Read(cut, pixels, cut.Width, 0, 0)) yield return wait;
                string file = spriteAndFile[i + 1];
                InBackground(file, delegate { Save(file, pixels, cut.Width, cut.Height, true); });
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
            int width = sheet.Columns * cellWidth, height = sheet.Rows * cellHeight;
            Color32[] all = new Color32[width * height];
            // One texture after the other, so only one copy exists at a time.
            foreach (Source source in sources.Values)
                for (int i = 0; i < cuts.Count; i++)
                {
                    Cut cut = cuts[i];
                    if (cut.From != source) continue;
                    int left = i % sheet.Columns * cellWidth + (cellWidth - cut.Width) / 2, top = i / sheet.Columns * cellHeight + (cellHeight - cut.Height) / 2;
                    foreach (object wait in Read(cut, all, width, left, top)) yield return wait;
                }
            InBackground(file, delegate
            {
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
            Color32[] pixels = new Color32[cut.Width * cut.Height];
            foreach (object wait in Read(cut, pixels, cut.Width, 0, 0)) yield return wait;
            InBackground(file, delegate { Save(file, pixels, cut.Width, cut.Height, alpha); });
        }

        static Source SourceOf(Texture texture, int width, int height)
        {
            Source source = new Source();
            source.Texture = texture;
            source.Width = width;
            source.Height = height;
            return source;
        }

        /// <summary>Copies a cut, tile by tile, to a place in a larger picture whose rows run from the top down.</summary>
        IEnumerable Read(Cut cut, Color32[] to, int toWidth, int left, int top)
        {
            if (rows == Rows.Unknown) { rows = Probe(); yield return Later; }
            Source from = cut.From;
            for (int y = 0; y < cut.Height; y += TileSize)
                for (int x = 0; x < cut.Width; x += TileSize)
                {
                    // Again after a pause, or when the graphics driver lost our copy.
                    while (open != from || (from.Whole == null && !from.Copy.IsCreated())) { Open(from); yield return Later; }
                    int width = Math.Min(TileSize, cut.Width - x), height = Math.Min(TileSize, cut.Height - y);
                    int fromLeft = cut.X + x, fromTop = cut.Y + y, fromBottom = from.Height - fromTop - height;
                    bool whole = from.Whole != null;
                    Color32[] pixels = whole ? from.Whole : Part(from.Copy, fromLeft, rows == Rows.FromTop ? fromTop : fromBottom, width, height);
                    // Unity gives the rows from the bottom up.
                    int stride = whole ? from.Width : TileSize, start = whole ? fromBottom * stride + fromLeft : 0;
                    for (int row = 0; row < height; row++)
                        Array.Copy(pixels, start + (height - 1 - row) * stride, to, (top + y + row) * toWidth + left + x, width);
                    yield return null;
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
            if (rows != Rows.Whole) return;
            Texture2D all = new Texture2D(source.Width, source.Height, TextureFormat.ARGB32, false);
            try { source.Whole = Pull(source.Copy, all, 0, 0, source.Width, source.Height); }
            finally { UnityEngine.Object.Destroy(all); }
        }

        /// <summary>The part's pixels at the start of rows that are TileSize wide.</summary>
        Color32[] Part(RenderTexture from, int x, int y, int width, int height)
        {
            if (tile == null) tile = new Texture2D(TileSize, TileSize, TextureFormat.ARGB32, false);
            return Pull(from, tile, x, y, width, height);
        }

        static Color32[] Pull(RenderTexture from, Texture2D into, int x, int y, int width, int height)
        {
            RenderTexture before = RenderTexture.active;
            try
            {
                RenderTexture.active = from;
                into.ReadPixels(new Rect(x, y, width, height), 0, 0);
                return into.GetPixels32();
            }
            finally { RenderTexture.active = before; }
        }

        /// <summary>Reads a part of a tiny picture we know. Drivers differ in where they count the rows of a part from.</summary>
        Rows Probe()
        {
            const int Size = 8, X = 2, Y = 1, Width = 3, Height = 2, Shade = 30;
            Texture2D known = new Texture2D(Size, Size, TextureFormat.ARGB32, false);
            RenderTexture copy = RenderTexture.GetTemporary(Size, Size, 0, RenderTextureFormat.ARGB32);
            RenderTexture before = RenderTexture.active;
            Color32[] got;
            try
            {
                Color32[] pixels = new Color32[Size * Size];
                for (int i = 0; i < pixels.Length; i++) { pixels[i].r = (byte)(i % Size * Shade); pixels[i].g = (byte)(i / Size * Shade); pixels[i].a = 255; }
                known.SetPixels32(pixels);
                known.Apply();
                Graphics.Blit(known, copy);
                got = Part(copy, X, Y, Width, Height);
            }
            finally
            {
                RenderTexture.active = before;
                RenderTexture.ReleaseTemporary(copy);
                UnityEngine.Object.Destroy(known);
            }
            foreach (Rows way in new[] { Rows.FromBottom, Rows.FromTop })
            {
                int first = way == Rows.FromBottom ? Y : Size - Y - Height;
                bool same = true;
                for (int row = 0; row < Height; row++)
                    for (int column = 0; column < Width; column++)
                    {
                        Color32 pixel = got[row * TileSize + column];
                        if (Math.Abs(pixel.r - (X + column) * Shade) > Shade / 3 || Math.Abs(pixel.g - (first + row) * Shade) > Shade / 3) same = false;
                    }
                if (same) return way;
            }
            log("pictures are read whole: this graphics driver cannot read a part");
            return Rows.Whole;
        }

        void InBackground(string file, Work work)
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
