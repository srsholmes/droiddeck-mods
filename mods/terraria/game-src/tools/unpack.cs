// unpack.cs <exe> <folder> <name...>: the libraries Terraria.exe carries inside itself, to compile against. They are not shipped.
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;

using var pe = new PEReader(File.OpenRead(args[0]));
var meta = pe.GetMetadataReader();
var data = pe.GetSectionData(pe.PEHeaders.CorHeader!.ResourcesDirectory.RelativeVirtualAddress);
foreach (var handle in meta.ManifestResources)
{
    var resource = meta.GetManifestResource(handle);
    var name = args.Skip(2).FirstOrDefault(n => meta.GetString(resource.Name).EndsWith("." + n + ".dll"));
    if (name == null || !resource.Implementation.IsNil) continue;
    var reader = data.GetReader((int)resource.Offset, data.Length - (int)resource.Offset);
    File.WriteAllBytes(Path.Combine(args[1], name + ".dll"), reader.ReadBytes(reader.ReadInt32()));
}
