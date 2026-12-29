/* Fills cache files from a resources.bin with the same code CTDS.exe uses, for the preview on the Mac:
 * make_cache <game folder> <cache folder with empty files>. */
#include "../core.h"
#include <stdarg.h>
#include <stdio.h>
#include <string.h>
#include <time.h>
uint32_t plat_ms(void) { return (uint32_t)(clock() / (CLOCKS_PER_SEC / 1000)); }
void plat_sleep(uint32_t ms) { (void)ms; }
void plat_log(const char *fmt, ...) { va_list a; va_start(a, fmt); vfprintf(stderr, fmt, a); va_end(a); fputc('\n', stderr); }
int plat_thread(void (*fn)(void)) { fn(); return 1; }
void put(Buf *b, const char *fmt, ...) { va_list a; va_start(a, fmt); b->n += (size_t)vsnprintf(b->p + b->n, b->cap - b->n, fmt, a); va_end(a); }
int main(int n, char **a) {
    char s[200];
    Buf b = { s, 0, sizeof s };
    if (n < 3) return 2;
    art_setup(a[1], a[2]);
    art_start();
    art_body(&b);
    puts(s);
    return strstr(s, "\"state\":\"ready\"") == NULL;
}
