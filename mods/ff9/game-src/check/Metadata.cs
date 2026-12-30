// Reads the built DLLs and the player's own game DLLs as data (nothing from the game runs) and lists what would not load.
using System.Reflection;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;

sealed class Library : IDisposable
{
    readonly PEReader pe;
    public readonly MetadataReader M;
    readonly Dictionary<string, TypeDefinitionHandle> types = [];

    public Library(string path)
    {
        pe = new PEReader(File.OpenRead(path));
        M = pe.GetMetadataReader();
        foreach (var h in M.TypeDefinitions) types[Name(h)] = h;
    }

    string Name(TypeDefinitionHandle h)
    {
        var t = M.GetTypeDefinition(h);
        if (!t.GetDeclaringType().IsNil) return Name(t.GetDeclaringType()) + "+" + M.GetString(t.Name);
        var ns = M.GetString(t.Namespace);
        return ns.Length > 0 ? ns + "." + M.GetString(t.Name) : M.GetString(t.Name);
    }

    public bool Has(string type) => types.ContainsKey(type);

    /// <summary>How many fields, properties and methods with that name the type has itself or from parents in this library.</summary>
    public (int Data, int Methods) Members(string type, string name)
    {
        int data = 0, methods = 0;
        for (var at = types.TryGetValue(type, out var h) ? h : default; !at.IsNil;)
        {
            var t = M.GetTypeDefinition(at);
            data += t.GetFields().Count(f => M.GetString(M.GetFieldDefinition(f).Name) == name) + t.GetProperties().Count(p => M.GetString(M.GetPropertyDefinition(p).Name) == name);
            methods += t.GetMethods().Count(m => M.GetString(M.GetMethodDefinition(m).Name) == name);
            at = t.BaseType.Kind == HandleKind.TypeDefinition ? (TypeDefinitionHandle)t.BaseType : default;
        }
        return (data, methods);
    }

    /// <summary>The number of an enum's name, or null.</summary>
    public int? EnumValue(string type, string name)
    {
        if (!types.TryGetValue(type, out var h)) return null;
        foreach (var f in M.GetTypeDefinition(h).GetFields().Select(M.GetFieldDefinition))
            if (M.GetString(f.Name) == name && !f.GetDefaultValue().IsNil) return M.GetBlobReader(M.GetConstant(f.GetDefaultValue()).Value).ReadInt32();
        return null;
    }

    public string Runtime => M.MetadataVersion;
    public IEnumerable<(string Name, Version Version)> References => M.AssemblyReferences.Select(h => M.GetAssemblyReference(h)).Select(r => (M.GetString(r.Name), r.Version));
    public Version Version => M.GetAssemblyDefinition().Version;
    public void Dispose() => pe.Dispose();

    /// <summary>Everything this library uses from others that is not there. Compiling against the same files should leave none.</summary>
    public IEnumerable<string> Unresolved(Func<string, Library?> open)
    {
        foreach (var h in M.TypeReferences)
        {
            var (library, type) = Target(h);
            if (open(library) is not { } l) yield return $"{library}.dll is not in the game";
            else if (!l.Has(type)) yield return $"{library} has no {type}";
        }
        foreach (var h in M.MemberReferences)
        {
            var member = M.GetMemberReference(h);
            if (member.Parent.Kind != HandleKind.TypeReference) continue;
            var (library, type) = Target((TypeReferenceHandle)member.Parent);
            var name = M.GetString(member.Name);
            if (open(library) is { } l && l.Has(type) && l.Members(type, name) == (0, 0)) yield return $"{type} has no {name}";
        }
    }

    (string, string) Target(TypeReferenceHandle h)
    {
        var t = M.GetTypeReference(h);
        var name = M.GetString(t.Name);
        if (t.ResolutionScope.Kind == HandleKind.TypeReference)
        {
            var (library, outer) = Target((TypeReferenceHandle)t.ResolutionScope);
            return (library, outer + "+" + name);
        }
        var ns = M.GetString(t.Namespace);
        return (M.GetString(M.GetAssemblyReference((AssemblyReferenceHandle)t.ResolutionScope).Name), ns.Length > 0 ? ns + "." + name : name);
    }
}
