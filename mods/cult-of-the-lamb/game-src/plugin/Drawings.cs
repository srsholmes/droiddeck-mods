using Lamb.UI;
using Spine;
using Spine.Unity;
using UnityEngine;
using UnityEngine.Rendering;

namespace CultOfTheLambCompanion;

#nullable enable

/// <summary>One try at a picture, on its way to the graphics card.</summary>
sealed class Drawing
{
    public RenderTexture Picture = null!;
    public int Way;
    /// <summary>What it was drawn with, and what helps to find out why it stayed empty.</summary>
    public string Shader = "", Facts = "";
    /// <summary>The shader dims the colours by how solid a point is, also when the game's drawings already hold them dimmed.</summary>
    public bool Dims;
}

/// <summary>
/// Followers and tarot cards are Spine drawings, not sprites. This poses a skeleton of our own over the drawings the game has
/// already loaded and draws it into a texture of ours, without touching any follower or card on the screen.
/// There are several ways, tried one after the other until something is to be seen: first plain shaders, which show the game's
/// drawings in their own colours, then the game's material, whose shader also takes in the light of the moment, and last the whole
/// figure in place of the head, should the head not be where its bone is.
/// </summary>
static class Drawings
{
    const int Size = ArtCopier.Most;
    /// <summary>The first two are in every game made with Unity's sprites and menus.</summary>
    static readonly string[] Simple = { "Sprites/Default", "UI/Default", "Spine/Skeleton" };
    public static readonly int Ways = Simple.Length + 2;
    static readonly Material?[] simple = new Material?[Simple.Length];
    static readonly MeshGenerator maker = new();
    static readonly SkeletonRendererInstruction order = new();
    static readonly System.Reflection.FieldInfo? looks = typeof(WorshipperData).GetField("_Instance", System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Public);
    static float[] corners = new float[64];
    static SkeletonDataAsset? cards;
    /// <summary>Those the game's dressing code looks at, two of them together with the season.</summary>
    static readonly FollowerTrait.TraitType[] dressing = { FollowerTrait.TraitType.Zombie, FollowerTrait.TraitType.Mutated, FollowerTrait.TraitType.Hibernation, FollowerTrait.TraitType.Aestivation };
    static float nextLook;

    /// <summary>All loaded objects of a kind. That is a long search, so there is at most one in ten seconds; until then: none.</summary>
    public static T[] Loaded<T>() where T : UnityEngine.Object
    {
        if (Time.realtimeSinceStartup < nextLook) return Array.Empty<T>();
        nextLook = Time.realtimeSinceStartup + 10;
        return Resources.FindObjectsOfTypeAll<T>();
    }

    static int Bits(FollowerInfo info)
    {
        var bits = 0;
        foreach (var yes in new[]
        {
            info.FaithEnforcer, info.TaxEnforcer, info.NudistWinner, info.BornInCult, FollowerBrainStats.IsHoliday, FollowerBrainStats.IsNudism, FollowerBrainStats.BrainWashed,
            DataManager.Instance.Followers_OnMissionary_IDs.Contains(info.ID),
        }) bits = bits * 2 + (yes ? 1 : 0);
        return bits;
    }

    /// <summary>Everything a portrait depends on, so that a new hat is a new picture.</summary>
    public static string FaceName(FollowerInfo info)
    {
        var print = Rules.Print(info.SkinName);
        foreach (var part in new[]
        {
            info.SkinColour, info.SkinVariation, (int)info.Outfit, (int)info.Hat, (int)info.Clothing, (int)info.Customisation, (int)info.Special,
            info.ShowingNecklace ? (int)info.Necklace : 0, Rules.Print(info.ClothingVariant), info.IsDisciple ? 1 : 0, (int)info.CursedState, (int)info.StartingCursedState, Bits(info), Mathf.Min(info.XPLevel, 10),
        }) print = Rules.Mix(print, part);
        foreach (var trait in dressing) if (info.Traits != null && info.Traits.Contains(trait)) print = Rules.Mix(print, (int)trait * 8 + (int)SeasonsManager.CurrentSeason);
        return $"face:{info.ID}:{(uint)print:x}";
    }

    /// <summary>Null: the game has not loaded what it draws them with.</summary>
    public static Drawing? Face(FollowerInfo info, int way)
    {
        // Not Instance: that one makes the object when it is not there.
        var all = looks?.GetValue(null) as WorshipperData;
        if (all == null || all.SkeletonData == null || all.SkeletonData.skeletonDataAsset == null) return null;
        var data = all.SkeletonData.skeletonDataAsset.GetSkeletonData(true);
        if (data == null) return null;
        var skeleton = new Skeleton(data);
        // It dresses the skeleton it is given. With setData it would also write into the follower, which is part of the save.
        // One outfit rolls dice for its colour: the game's own dice stay as they were.
        var dice = UnityEngine.Random.state;
        try { FollowerBrain.SetFollowerCostume(skeleton, info, hooded: false, forceUpdate: true, setData: false); }
        finally { UnityEngine.Random.state = dice; }
        Pose(skeleton, "idle");
        var head = skeleton.FindBone("Face") ?? skeleton.FindBone("Head") ?? skeleton.FindBone("HEAD");
        skeleton.GetBounds(out var x, out var y, out var width, out var height, ref corners);
        if (!(width > 0) || !(height > 0)) return null;
        // The head is most of a follower. Without its bone: the upper part of all of them.
        // Measured by how high the head's bone is above the ground: a tall hat does not change that.
        var unit = head != null && head.WorldY > 0 ? head.WorldY / .415f : Mathf.Min(width, height);
        var half = unit * .45f;
        var middle = head != null ? new Vector2(head.WorldX, head.WorldY + unit * .155f) : new Vector2(x + width / 2, y + height - half);
        return Paint(skeleton, new Rect(middle.x - half, middle.y - half, half * 2, half * 2), Size, Size, way);
    }

    public static Drawing? Card(TarotCards.Card card, int way)
    {
        if (cards == null)
        {
            // The cards on the game's screen are plain signs. Its big card, which it loads by this name whenever one is found, knows the drawings.
            var shown = Resources.Load<UITrinketCards>("MMUIInventory/UI Trinket Cards");
            var one = shown == null || shown.TrinketCard == null ? null : shown.TrinketCard.Spine;
            if (one == null || one.skeletonDataAsset == null) return null;
            cards = one.skeletonDataAsset;
        }
        var data = cards.GetSkeletonData(true);
        var skin = data?.FindSkin(TarotCards.Skin(card));
        if (skin == null) return null;
        var skeleton = new Skeleton(data);
        skeleton.SetSkin(skin);
        skeleton.SetSlotsToSetupPose();
        Pose(skeleton, "menu-static");
        skeleton.GetBounds(out var x, out var y, out var width, out var height, ref corners);
        if (!(width > 0) || !(height > 0)) return null;
        var (w, h) = Pixels.Fit(Mathf.CeilToInt(width * 1000), Mathf.CeilToInt(height * 1000), Size);
        return Paint(skeleton, new Rect(x, y, width, height), w, h, way);
    }

    static void Pose(Skeleton skeleton, string animation)
    {
        skeleton.Data.FindAnimation(animation)?.Apply(skeleton, 0, 0, false, null, 1, MixBlend.Setup, MixDirection.In);
        skeleton.UpdateWorldTransform();
    }

    /// <summary>Null: this game was built without that shader.</summary>
    static Material? Plain(int number)
    {
        if (simple[number] == null && Shader.Find(Simple[number]) is { } shader && shader != null) simple[number] = new Material(shader) { hideFlags = HideFlags.HideAndDontSave };
        return simple[number];
    }

    static Drawing Paint(Skeleton skeleton, Rect part, int w, int h, int way)
    {
        var last = way == Ways - 1;
        // A shader that is not there costs no try. After the plain ones: the game's.
        var number = last ? 0 : way;
        while (number < Simple.Length && Plain(number) == null) number++;
        var plain = number < Simple.Length ? Plain(number) : null;
        var dims = plain != null && Simple[number] != "Spine/Skeleton";
        MeshGenerator.GenerateSkeletonRendererInstruction(order, skeleton, null, null, false);
        maker.settings = new MeshGenerator.Settings { pmaVertexColors = !dims, zSpacing = 0, useClipping = true };
        maker.Begin();
        var pieces = order.submeshInstructions;
        if (order.hasActiveClipping) for (var i = 0; i < pieces.Count; i++) maker.AddSubmesh(pieces.Items[i], true);
        else maker.BuildMeshWithArrays(order, true);
        var mesh = new Mesh();
        try
        {
            maker.FillVertexData(mesh);
            maker.FillTriangles(mesh);
            var all = mesh.bounds;
            var beside = !part.Overlaps(new Rect(all.min.x, all.min.y, all.size.x, all.size.y));
            if (last || beside)
            {
                var half = Mathf.Max(all.extents.x, all.extents.y);
                part = w == h ? new Rect(all.center.x - half, all.center.y - half, half * 2, half * 2) : new Rect(all.min.x, all.min.y, all.size.x, all.size.y);
            }
            var draws = new List<(Material, int, int, Texture?)>();
            for (var i = 0; i < pieces.Count; i++)
            {
                var own = pieces.Items[i].material;
                if (own != null) draws.Add(plain == null ? (own, i, Pass(own), null) : (plain, i, 0, Page(own)));
            }
            var first = pieces.Count > 0 ? pieces.Items[0].material : null;
            var page = first == null ? null : Page(first);
            var game = first == null ? "no material" : first.shader.name;
            return new Drawing
            {
                Picture = Render(mesh, draws, part, w, h), Dims = dims, Way = last ? Ways - 1 : number,
                Shader = (plain == null ? "the game's " + game : Simple[number]) + (last ? ", the whole figure" : ""),
                Facts = $"part {part}, mesh from {all.min} to {all.max}, {mesh.vertexCount} points, {pieces.Count} submeshes, clipping {order.hasActiveClipping}, "
                    + $"head beside the mesh {beside}, material {game} pass {(first == null ? -1 : Pass(first))} of {(first == null ? 0 : first.passCount)}, "
                    + $"picture {(page == null ? "none" : $"{page.name} {page.width}x{page.height}")}",
            };
        }
        finally { UnityEngine.Object.Destroy(mesh); }
    }

    /// <summary>The drawings a material of the game shows.</summary>
    static Texture? Page(Material material)
    {
        if (material.HasProperty("_MainTex") && material.GetTexture("_MainTex") is { } main && main != null) return main;
        return material.GetTexturePropertyNames().Select(material.GetTexture).FirstOrDefault(t => t != null);
    }

    /// <summary>The first pass that draws colours without a light: others are for shadows or for the game's own lighting.</summary>
    static int Pass(Material material)
    {
        var mode = new ShaderTagId("LightMode");
        for (var i = 0; i < material.passCount; i++)
            if (material.shader.FindPassTagValue(i, mode).name is null or "" or "Always" or "ALWAYS" or "ForwardBase" or "FORWARDBASE") return i;
        return 0;
    }

    /// <summary>A sprite packed by its outline, as the signs of the map are: in the big picture, its square also holds parts of others.</summary>
    public static Drawing? Cut(Sprite sprite, int way)
    {
        var number = Math.Max(0, way);
        while (number < Simple.Length && Plain(number) == null) number++;
        if (number >= Simple.Length) return null;
        var points = sprite.vertices;
        var mesh = new Mesh
        {
            vertices = points.Select(p => (Vector3)p).ToArray(), uv = sprite.uv, triangles = sprite.triangles.Select(t => (int)t).ToArray(),
            colors32 = Enumerable.Repeat(new Color32(255, 255, 255, 255), points.Length).ToArray(),
        };
        try
        {
            var part = new Rect(sprite.bounds.min, sprite.bounds.size);
            var (w, h) = Pixels.Fit((int)sprite.rect.width, (int)sprite.rect.height, Size);
            return new Drawing
            {
                Picture = Render(mesh, new() { (Plain(number)!, 0, 0, sprite.texture) }, part, w, h), Dims = Simple[number] != "Spine/Skeleton", Way = number,
                Shader = Simple[number], Facts = $"part {part}, {points.Length} points, picture {sprite.texture.name} {sprite.texture.width}x{sprite.texture.height}",
            };
        }
        finally { UnityEngine.Object.Destroy(mesh); }
    }

    /// <summary>A square with this picture, drawn like everything here. Null: there is no plain shader.</summary>
    public static RenderTexture? Square(Texture2D picture)
    {
        var plain = Enumerable.Range(0, Simple.Length).Select(Plain).FirstOrDefault(m => m != null);
        if (plain == null) return null;
        var mesh = new Mesh
        {
            vertices = new Vector3[] { new(0, 0), new(0, 1), new(1, 1), new(1, 0) }, uv = new Vector2[] { new(0, 0), new(0, 1), new(1, 1), new(1, 0) },
            colors32 = Enumerable.Repeat(new Color32(255, 255, 255, 255), 4).ToArray(), triangles = new[] { 0, 1, 2, 0, 2, 3 },
        };
        try { return Render(mesh, new() { (plain, 0, 0, picture) }, new Rect(0, 0, 1, 1), picture.width, picture.height); }
        finally { UnityEngine.Object.Destroy(mesh); }
    }

    static RenderTexture Render(Mesh mesh, List<(Material Material, int Submesh, int Pass, Texture? Page)> draws, Rect part, int w, int h)
    {
        var picture = ArtCopier.Plain(w, h);
        var before = RenderTexture.active;
        using var todo = new CommandBuffer { name = "DroidDeck companion" };
        GL.PushMatrix();
        try
        {
            todo.SetRenderTarget(picture);
            todo.SetViewport(new Rect(0, 0, w, h));
            todo.ClearRenderTarget(true, true, Color.clear);
            // It turns the projection into the graphics card's own form itself, so it gets the plain one.
            todo.SetViewProjectionMatrices(Matrix4x4.identity, Matrix4x4.Ortho(part.xMin, part.xMax, part.yMin, part.yMax, -10, 10));
            foreach (var draw in draws)
            {
                var props = new MaterialPropertyBlock();
                if (draw.Page != null) props.SetTexture("_MainTex", draw.Page);
                todo.DrawMesh(mesh, Matrix4x4.identity, draw.Material, draw.Submesh, draw.Pass, props);
            }
            Graphics.ExecuteCommandBuffer(todo);
        }
        catch (Exception)
        {
            picture.Release();
            UnityEngine.Object.Destroy(picture);
            throw;
        }
        finally
        {
            GL.PopMatrix();
            RenderTexture.active = before;
        }
        return picture;
    }
}
