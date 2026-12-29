using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;

[assembly: System.Reflection.AssemblyVersion("4.0.0.0")]

// The names our code meets, to compile against, with just enough behind them for the stand-in game. Never shipped.
namespace Microsoft.Xna.Framework
{
    public interface IGameComponent { }
    public class GameTime { }
    public sealed class GameComponentCollection : Collection<IGameComponent> { }
    public class Game
    {
        public GameComponentCollection Components { get; } = new GameComponentCollection();
        protected virtual void Update(GameTime time) { foreach (var c in new List<IGameComponent>(Components)) ((GameComponent)c).Update(time); }
    }
    public class GameComponent : IGameComponent
    {
        public GameComponent(Game game) { }
        public virtual void Update(GameTime gameTime) { }
    }
}
