// large-address.cs <exe>: marks a 32-bit program as able to use 4 GB, as Terraria.exe is.
var bytes = File.ReadAllBytes(args[0]);
var flags = BitConverter.ToInt32(bytes, 0x3c) + 4 + 18;
bytes[flags] |= 0x20;
File.WriteAllBytes(args[0], bytes);
