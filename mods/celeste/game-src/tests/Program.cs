using CelesteCompanion;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

var failed = 0;
void Same<T>(string what, T got, T want)
{
    if (EqualityComparer<T>.Default.Equals(got, want)) return;
    failed++;
    Console.WriteLine($"FAILED: {what}: got {got}, want {want}");
}
const long minute = 600_000_000;

// Time in a room.
var stay = new Stay();
Same("just entered", stay.Minutes("1/0", "a", 5 * minute), 0);
Same("not yet two", stay.Minutes("1/0", "a", 7 * minute - 1), 1);
Same("next room", stay.Minutes("1/0", "b", 8 * minute), 0);
Same("three on", stay.Minutes("1/0", "b", 11 * minute), 3);
Same("the visit began again in the same room", stay.Minutes("1/0", "b", 0), 0);
Same("same room name, another side", stay.Minutes("1/1", "b", 4 * minute), 0);

// The small JSON writer.
var how = JsonSerializer.Create(new JsonSerializerSettings { NullValueHandling = NullValueHandling.Ignore });
string Json(object o) => JObject.FromObject(o, how).ToString(Formatting.None);
Same("unknown is left out, false and 0 are not", Json(new Now { room = "a\"\\\n" }), "{\"chapter\":0,\"side\":0,\"room\":\"a\\\"\\\\\\u000a\",\"roomDeaths\":0,\"deaths\":0,\"roomMinutes\":0,\"minutes\":0,\"paused\":false,\"golden\":false}");
Same("lists and maps", Json(new Status { stage = "menu", parts = { ["now"] = "ok" }, slowestMs = 1.5 }), "{\"stage\":\"menu\",\"parts\":{\"now\":\"ok\"},\"slowestMs\":1.5}");
Same("nested", Json(new Chapter { rooms = { new RoomBox { n = "é", x = -8 } } }).Contains("\"base\":\"\",") && Json(new Chapter { rooms = { new RoomBox { n = "é", x = -8 } } }).Contains("[{\"n\":\"é\",\"x\":-8,"), true);
var line = new JObject { ["t"] = "now", ["v"] = 1 };
line.Merge(JObject.FromObject(new Room { n = "3" }, how));
Same("one message", line.ToString(Formatting.None), "{\"t\":\"now\",\"v\":1,\"n\":\"3\",\"things\":[]}");

// A part gives up after three failures in a row, not before.
var said = new List<string>();
var part = new Part("room", said.Add);
void Fail() => part.Run(() => throw new MissingFieldException("LevelData.WindPattern"));
Fail(); Fail(); part.Run(() => { }); Fail(); Fail();
Same("two failures are forgiven", part.State, "ok");
Fail();
Same("three are not", part.State, "off");
Same("and it says why", said.Last().Contains("WindPattern"), true);

Console.WriteLine(failed == 0 ? "game side: all tests passed" : $"game side: {failed} failed");
return failed == 0 ? 0 : 1;
