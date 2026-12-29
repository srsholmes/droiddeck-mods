using System;
namespace Memoria.Prime
{
    public static class GameLoopManager
    {
        public static event Action Update, Quit;
        public static int Listeners => Update?.GetInvocationList().Length ?? 0;
        public static void Frame() => Update?.Invoke();
        public static void End() => Quit?.Invoke();
    }
}
