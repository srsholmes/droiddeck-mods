using System;
using System.Collections.Generic;
using System.IO;
using System.Threading;
using CompanionKit;

namespace OriCompanion
{
    /// <summary>Copies the pictures the page needs out of the game's files, once, on a thread of its own. Touches nothing of the game.</summary>
    public sealed class PictureThread
    {
        const int RestMs = 10;
        readonly string data, folder;
        readonly CompanionLink35 link;
        readonly LinkLog log;
        readonly List<string> maps = new List<string>(), failed = new List<string>();
        volatile bool stopped;
        bool art;

        sealed class StoppedException : Exception { }

        public PictureThread(string data, string folder, CompanionLink35 link, LinkLog log)
        {
            this.data = data;
            this.folder = folder;
            this.link = link;
            this.log = log;
            Thread thread = new Thread(Run);
            thread.IsBackground = true;
            thread.Priority = ThreadPriority.BelowNormal;
            thread.Name = "OriCompanionPictures";
            thread.Start();
        }

        public void Stop() { stopped = true; }

        void Rest()
        {
            if (stopped) throw new StoppedException();
            Thread.Sleep(RestMs);
        }

        void Run()
        {
            try
            {
                int started = Environment.TickCount;
                string assets = Path.Combine(data, PictureNames.Assets);
                uint stamp = Stamp(assets);
                List<string> todo = new List<string>();
                if (!PictureFile.Ready(PathOf("art"), stamp)) todo.AddRange(PictureNames.Art);
                foreach (KeyValuePair<string, string> map in PictureNames.Maps)
                    if (PictureFile.Ready(PathOf("map-" + map.Key), stamp)) maps.Add(map.Key);
                    else todo.Add(map.Value);
                art = todo.Count == 0 || todo[0] != PictureNames.Art[0];
                if (todo.Count == 0) { log("pictures: all there from last time"); Tell(); return; }
                if (art) Tell();

                Dictionary<string, Picture> found = new Dictionary<string, Picture>();
                foreach (Picture picture in UnityFile.Find(assets, new HashSet<string>(todo), Rest))
                    if ((picture.Format == 5 || picture.Format == 10 || picture.Format == 12) && !found.ContainsKey(picture.Name)) found.Add(picture.Name, picture);
                if (!art)
                {
                    List<Picture> icons = new List<Picture>();
                    List<string> missing = new List<string>();
                    foreach (string name in PictureNames.Art)
                    {
                        Picture picture;
                        if (!found.TryGetValue(name, out picture)) { missing.Add(name); continue; }
                        picture.Shrink(PictureNames.LongestIcon);
                        icons.Add(picture);
                    }
                    if (missing.Count > 0) log("pictures the game does not have: " + string.Join(", ", missing.ToArray()));
                    art = Make("art", icons, stamp);
                    Tell();
                }
                foreach (KeyValuePair<string, string> map in PictureNames.Maps)
                {
                    if (maps.Contains(map.Key)) continue;
                    Picture picture;
                    List<Picture> one = new List<Picture>();
                    if (found.TryGetValue(map.Value, out picture)) { picture.Shrink(PictureNames.LongestMap); one.Add(picture); }
                    if (Make("map-" + map.Key, one, stamp)) maps.Add(map.Key);
                    Tell();
                }
                log("pictures: " + maps.Count + " maps, " + failed.Count + " failed, " + (Environment.TickCount - started) + " ms");
            }
            catch (StoppedException) { }
            catch (Exception e)
            {
                log("pictures: " + e);
                failed.Add("all");
                Tell();
            }
        }

        bool Make(string name, List<Picture> pictures, uint stamp)
        {
            try
            {
                if (pictures.Count == 0) throw new InvalidDataException("the game has no such picture");
                PictureFile.Write(PathOf(name), data, pictures, stamp, Rest);
                return true;
            }
            catch (StoppedException) { throw; }
            catch (Exception e)
            {
                failed.Add(name);
                log("picture file " + name + ": " + e.Message);
                return false;
            }
        }

        string PathOf(string name) { return Path.Combine(folder, name + ".bin"); }

        /// <summary>Another version of the game has files of another size. The number of names changes with this program.</summary>
        static uint Stamp(string assets)
        {
            long size = new FileInfo(assets).Length * 31 + new FileInfo(assets + ".resS").Length * 7 + PictureNames.Art.Length;
            return (uint)(size ^ (size >> 32)) | 1;
        }

        void Tell()
        {
            link.Publish("pictures", new JsonText().Open().Add("art", art).Add("maps", maps).Add("failed", failed).Close().ToString());
        }
    }
}
