namespace DeadCellsCompanion;

public enum SampleJob { Track, Read }

/// <summary>Says when to look at the game, and when to give up. Each job counts its own failures: the frequent, cheap one working must not hide the other one failing.</summary>
public sealed class SampleClock
{
    static readonly TimeSpan TrackEvery = TimeSpan.FromMilliseconds(150), ReadEvery = TimeSpan.FromMilliseconds(500), AfterFailure = TimeSpan.FromSeconds(1);
    readonly int[] failures = new int[2];
    TimeSpan nextTrack, nextRead;

    public SampleJob? Next(TimeSpan now)
    {
        if (now < nextTrack) return null;
        nextTrack = now + TrackEvery;
        if (now < nextRead) return SampleJob.Track;
        nextRead = now + ReadEvery;
        return SampleJob.Read;
    }

    public void Worked(SampleJob job) => failures[(int)job] = 0;

    /// <summary>Waits a little before the next look, so three failures are seconds apart: a level that is just being built is no reason to stop for good.</summary>
    /// <returns>True at the third failure in a row of this job: stop.</returns>
    public bool Failed(SampleJob job, TimeSpan now)
    {
        nextTrack = now + AfterFailure;
        return ++failures[(int)job] >= 3;
    }
}
