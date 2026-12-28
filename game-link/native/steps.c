#include "helper.h"
#include <stdio.h>
#include <string.h>

int step[MAX_STEPS];
char why_stopped[80];
static char why_not[MAX_STEPS][80];

void steps(void) {
    static const char *const word[] = { "waiting", "ok", "failed" };
    const char *const *name = helper()->steps;
    char note[sizeof why_not + 2 * MAX_STEPS] = "";
    size_t n = 0;
    Buf b = begin();
    for (int i = 0; name[i]; i++) {
        put(&b, "%s\"%s\":\"%s\"", i ? "," : "", name[i], word[step[i]]);
        if (step[i] == 2 && why_not[i][0]) n += (size_t)snprintf(note + n, sizeof note - n, "%s%s", n ? "; " : "", why_not[i]);
    }
    if (rate.calls) put(&b, ",\"calls\":%u,\"kb\":%u,\"slowest\":%u", rate.calls, rate.kb, rate.slowest);
    const char *say = why_stopped[0] ? why_stopped : note;
    if (say[0]) put(&b, ",\"note\":"), put_text(&b, say);
    set(helper()->steps_topic, &b);
}
void step_to(int s, int v, const char *why) {
    if (step[s] == v) return;
    step[s] = v;
    plat_log("step %s: %s%s%s", helper()->steps[s], v == 1 ? "ok" : v == 2 ? "FAILED" : "waiting", why ? ", " : "", why ? why : "");
    snprintf(why_not[s], sizeof why_not[s], "%s", v == 2 && why ? why : "");
    steps();
}
void steps_clear(void) {
    memset(step, 0, sizeof step), memset(why_not, 0, sizeof why_not), why_stopped[0] = 0;
    steps();
}
