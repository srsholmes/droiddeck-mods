using CompanionKit;

namespace FF9Companion
{
    /// <summary>What our work costs the frames it runs in: the slowest one, and the average that tells a one-off from a habit.</summary>
    sealed class Meter
    {
        const double FrameShareMs = 8;
        const int FirstSummary = 100;

        readonly string name;
        readonly LinkLog log;
        double total, said;
        int over, nextSummary = FirstSummary;

        public int Count { get; private set; }
        public double Slowest { get; private set; }
        /// <summary>In microseconds, rounded to a tenth of a millisecond so that it does not change all the time.</summary>
        public long AverageUs { get { return Count == 0 ? 0 : (long)(total / Count * 10 + 0.5) * 100; } }

        public Meter(string name, LinkLog log)
        {
            this.name = name;
            this.log = log;
        }

        public void Add(double ms, string what)
        {
            Count++;
            total += ms;
            if (ms > FrameShareMs) over++;
            if (ms > Slowest) Slowest = ms;
            if (ms > said + 1)
            {
                said = ms;
                log("slowest " + name + " so far: " + ms.ToString("0.0") + " ms (" + what + "), " + Summary());
            }
            if (Count < nextSummary) return;
            nextSummary *= 2;
            log(name + "s: slowest " + Slowest.ToString("0.0") + " ms, " + Summary());
        }

        string Summary() { return "average " + (total / Count).ToString("0.00") + " ms in " + Count + " frames, " + over + " over " + FrameShareMs + " ms"; }
    }
}
