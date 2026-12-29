using System;
using System.Collections.Generic;
using System.IO;
using System.Text;

namespace OriCompanion
{
    /// <summary>
    /// Our own small files with copies of the game's pictures, read by src/art/pack.ts. All numbers little-endian.
    ///   head:  "ORIPICT1", u32 stamp of the game's files, u32 number of pictures, u32 size of the whole file, u32 0
    ///   entry: name padded with zeros to 40 bytes, u16 width, u16 height, u32 format, u32 at, u32 size, u32 0, u32 0
    /// The head is written last: a file with a head is complete.
    /// </summary>
    public static class PictureFile
    {
        const int Head = 24, Entry = 64, NameLength = 40, Chunk = 1 << 16;

        public static bool Ready(string path, uint stamp)
        {
            if (!File.Exists(path)) return false;
            using (FileStream file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
            {
                if (file.Length < Head) return false;
                BinaryReader reader = new BinaryReader(file);
                return Encoding.ASCII.GetString(reader.ReadBytes(8)) == "ORIPICT1" && reader.ReadUInt32() == stamp && reader.ReadUInt32() > 0
                    && reader.ReadUInt32() == file.Length;
            }
        }

        /// <param name="rest">Called between pieces of work, so that the game has the disk to itself most of the time.</param>
        public static void Write(string path, string dataFolder, List<Picture> pictures, uint stamp, Action rest)
        {
            byte[] buffer = new byte[Chunk];
            using (FileStream to = new FileStream(path, FileMode.Create, FileAccess.Write, FileShare.Read))
            {
                BinaryWriter writer = new BinaryWriter(to);
                writer.Write(new byte[Head]);
                long at = Head + Entry * pictures.Count;
                foreach (Picture picture in pictures)
                {
                    byte[] name = new byte[NameLength];
                    byte[] letters = Encoding.ASCII.GetBytes(picture.Name);
                    Array.Copy(letters, name, Math.Min(letters.Length, NameLength - 1));
                    writer.Write(name);
                    writer.Write((ushort)picture.Width);
                    writer.Write((ushort)picture.Height);
                    writer.Write(picture.Format);
                    writer.Write((uint)at);
                    writer.Write((uint)picture.Size);
                    writer.Write(0L);
                    at += picture.Size;
                }
                foreach (Picture picture in pictures)
                    using (FileStream from = new FileStream(Path.Combine(dataFolder, picture.DataFile), FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
                    {
                        if (picture.At + picture.Size > from.Length) throw new InvalidDataException(picture.Name + " lies outside " + picture.DataFile);
                        from.Position = picture.At;
                        for (long left = picture.Size; left > 0;)
                        {
                            int got = from.Read(buffer, 0, (int)Math.Min(Chunk, left));
                            if (got <= 0) throw new EndOfStreamException(picture.Name);
                            to.Write(buffer, 0, got);
                            left -= got;
                            rest();
                        }
                    }
                writer.Flush();
                to.Position = 0;
                writer.Write(Encoding.ASCII.GetBytes("ORIPICT1"));
                writer.Write(stamp);
                writer.Write((uint)pictures.Count);
                writer.Write((uint)at);
                writer.Flush();
            }
        }
    }
}
