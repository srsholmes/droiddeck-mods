using System;
using System.Collections.Generic;
using System.IO;
using System.Text;

namespace OriCompanion
{
    /// <summary>A picture in one of the game's files. Formats: 5 ARGB, 10 DXT1, 12 DXT5; the lowest row first.</summary>
    public sealed class Picture
    {
        public string Name, DataFile;
        public int Width, Height, Mips, Format;
        public long At, Size;

        static long Bytes(int width, int height, int format)
        {
            if (format == 5) return 4L * width * height;
            return (long)((width + 3) / 4) * ((height + 3) / 4) * (format == 10 ? 8 : 16);
        }

        /// <summary>Steps down to the smaller copies the game keeps, until the longest side fits. Then only that copy is left.</summary>
        public void Shrink(int longest)
        {
            while (Math.Max(Width, Height) > longest && Mips > 1)
            {
                At += Bytes(Width, Height, Format);
                Width = Math.Max(1, Width / 2);
                Height = Math.Max(1, Height / 2);
                Mips--;
            }
            Size = Bytes(Width, Height, Format);
        }
    }

    /// <summary>Finds pictures by name in an .assets file of Unity 5.0 to 5.4 (format 15), reading only what it needs.</summary>
    public static class UnityFile
    {
        const int TextureClass = 28, MaxName = 200;

        /// <param name="wanted">Null: all of them.</param>
        public static List<Picture> Find(string path, ICollection<string> wanted, Action rest)
        {
            List<Picture> found = new List<Picture>();
            using (FileStream file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite, 1 << 16))
            {
                BinaryReader reader = new BinaryReader(file);
                Big(reader); // size of what is read here
                long whole = Big(reader), version = Big(reader), start = Big(reader);
                if (version != 15 || whole != file.Length) throw new InvalidDataException("format " + version + ", expected 15");
                if (reader.ReadInt32() != 0) throw new InvalidDataException("big-endian file");
                while (reader.ReadByte() != 0) { } // Unity's version
                reader.ReadInt32(); // platform
                if (reader.ReadBoolean()) throw new InvalidDataException("has type trees");
                int types = Count(reader, 10000);
                for (int i = 0; i < types; i++) file.Seek(reader.ReadInt32() < 0 ? 32 : 16, SeekOrigin.Current);
                int objects = Count(reader, 5000000);
                List<KeyValuePair<long, long>> textures = new List<KeyValuePair<long, long>>();
                for (int i = 0; i < objects; i++)
                {
                    file.Seek((4 - file.Position % 4) % 4, SeekOrigin.Current);
                    reader.ReadInt64(); // the object's number
                    long at = reader.ReadUInt32(), size = reader.ReadUInt32();
                    reader.ReadInt32(); // type
                    if (reader.ReadInt16() == TextureClass) textures.Add(new KeyValuePair<long, long>(start + at, size));
                    reader.ReadInt16();
                    reader.ReadByte();
                    if (i % 2000 == 0) rest();
                }
                foreach (KeyValuePair<long, long> texture in textures)
                {
                    file.Position = texture.Key;
                    string name = Text(reader);
                    if (wanted != null && !wanted.Contains(name)) continue;
                    Picture picture = Read(reader, name, texture.Key + texture.Value);
                    if (picture == null) continue;
                    if (picture.DataFile.Length == 0) picture.DataFile = Path.GetFileName(path);
                    found.Add(picture);
                    rest();
                }
            }
            return found;
        }

        static Picture Read(BinaryReader reader, string name, long end)
        {
            Picture picture = new Picture { Name = name, Width = reader.ReadInt32(), Height = reader.ReadInt32() };
            reader.ReadInt32(); // size of all copies
            picture.Format = reader.ReadInt32();
            picture.Mips = reader.ReadInt32();
            reader.ReadInt32(); // two switches, filled up to four bytes
            reader.BaseStream.Seek(8 * 4, SeekOrigin.Current); // images, dimension, filter, aniso, bias, wrap, lightmap, colour space
            long inside = reader.ReadUInt32();
            picture.At = reader.BaseStream.Position;
            picture.Size = inside;
            reader.BaseStream.Seek(inside + (4 - inside % 4) % 4, SeekOrigin.Current);
            long at = reader.ReadUInt32(), size = reader.ReadUInt32();
            picture.DataFile = Text(reader);
            if (reader.BaseStream.Position != end) throw new InvalidDataException(name + " does not end where it should");
            if (size > 0) { picture.At = at; picture.Size = size; }
            return picture.Size > 0 ? picture : null;
        }

        static string Text(BinaryReader reader)
        {
            int length = Count(reader, MaxName);
            string text = Encoding.UTF8.GetString(reader.ReadBytes(length));
            reader.BaseStream.Seek((4 - length % 4) % 4, SeekOrigin.Current);
            return text;
        }

        static int Count(BinaryReader reader, int most)
        {
            int count = reader.ReadInt32();
            if (count < 0 || count > most) throw new InvalidDataException("a count of " + count);
            return count;
        }

        static long Big(BinaryReader reader)
        {
            byte[] b = reader.ReadBytes(4);
            return ((long)b[0] << 24) | ((long)b[1] << 16) | ((long)b[2] << 8) | b[3];
        }
    }
}
