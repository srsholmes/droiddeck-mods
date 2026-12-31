#include "insecure.h"
#include <string.h>

static int space(wchar_t c) { return c == L' ' || c == L'\t'; }
/* Behind the program's name, which comes first and may stand in quotes. */
static const wchar_t *name_end(const wchar_t *c) {
    if (*c == L'"') { for (c++; *c && *c != L'"'; c++) {} return *c ? c + 1 : c; }
    while (*c && !space(*c)) c++;
    return c;
}

/* The engine splits its line in its own way: a quote inside a word opens nothing there, and it stops at 4095 characters. So
 * no other place than right behind the name is trusted, where nothing before it can be read differently. */
#define ENGINE_READS 4095
int insecure_is_on(const wchar_t *line) {
    const size_t n = wcslen(INSECURE);
    const wchar_t *c = name_end(line);
    if (!space(*c)) return 0;
    while (space(*c)) c++;
    return !wcsncmp(c, INSECURE, n) && (!c[n] || space(c[n])) && (size_t)(c - line) + n < ENGINE_READS;
}
int insecure_add(const wchar_t *line, wchar_t *out, size_t cap) {
    const size_t n = wcslen(line), k = wcslen(INSECURE) + 1, name = (size_t)(name_end(line) - line);
    if (n + k + 1 > cap) return 0;
    wmemcpy(out, line, name);
    out[name] = L' ', wmemcpy(out + name + 1, INSECURE, k - 1);
    wmemcpy(out + name + k, line + name, n - name + 1);
    return 1;
}

const char *insecure_refused;
#define UNKNOWN "whether the game runs with -insecure could not be found out"
#define WITHOUT "the game runs without -insecure"

int insecure_open(const Asking *ask, uint32_t pid) {
    static wchar_t line[32768];
    insecure_refused = NULL;
    if (!pid || !ask->is_child(pid)) { insecure_refused = "the running game is not the one this companion started"; return 0; }
    int told = ask->command_line(pid, line, sizeof line / sizeof *line);
    if (told < 0) { insecure_refused = UNKNOWN; return 0; }
    if (told && !insecure_is_on(line)) { insecure_refused = WITHOUT; return 0; }
    if (!ask->open(pid)) return 0;
    if (told) return 1;
    if (!ask->own_copy(line, sizeof line / sizeof *line)) insecure_refused = UNKNOWN;
    else if (!insecure_is_on(line)) insecure_refused = WITHOUT;
    if (insecure_refused) ask->close();
    return !insecure_refused;
}
