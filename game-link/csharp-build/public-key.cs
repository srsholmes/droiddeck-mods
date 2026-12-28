// public-key.cs <library> <file>: the public key a library names itself with.
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;

using var pe = new PEReader(File.OpenRead(args[0]));
var meta = pe.GetMetadataReader();
File.WriteAllBytes(args[1], meta.GetBlobBytes(meta.GetAssemblyDefinition().PublicKey));
