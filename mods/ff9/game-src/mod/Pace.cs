namespace FF9Companion
{
    /// <summary>What the player would see if one frame took too long now.</summary>
    enum Moment
    {
        /// <summary>A fight: never.</summary>
        Fight,
        /// <summary>Walking about: a short hitch shows.</summary>
        Playing,
        /// <summary>The title screen or a menu: hardly anything moves.</summary>
        Still,
        /// <summary>A loading screen or a fade.</summary>
        Hidden,
    }

    /// <summary>
    /// Decides when the next texture may be read back. That stops the game until the graphics chip is done, about a
    /// frame however small the texture is, so there are few of them, far apart, and at moments where it does not show.
    /// </summary>
    sealed class Pace
    {
        /// <summary>Seconds between two of them. Nothing better than Playing may come for a long time, so that has one too.</summary>
        public const double HiddenGap = 0.25, StillGap = 1.5, PlayingGap = 20;

        double last;

        public Pace(double now) { last = now - StillGap; }

        public bool May(Moment moment, double now)
        {
            if (moment == Moment.Fight) return false;
            return now - last >= (moment == Moment.Hidden ? HiddenGap : moment == Moment.Still ? StillGap : PlayingGap);
        }

        public void Took(double now) { last = now; }
    }
}
