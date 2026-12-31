/* insecure.c on its own: "add <command line>" writes the new one, "on <command line>" says 0 or 1, "room <n> <command line>" whether it fits. */
#include "../insecure.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
int main(int n, char **a) {
    static wchar_t in[32768], out[32768];
    if (n < 3 || mbstowcs(in, a[n - 1], 32768) >= 32768) return 2;
    if (!strcmp(a[1], "on")) return printf("%d", insecure_is_on(in)), 0;
    if (!strcmp(a[1], "room")) return printf("%d", insecure_add(in, out, (size_t)atoi(a[2]))), 0;
    if (!insecure_add(in, out, 32768)) return 1;
    return printf("%ls", out), 0;
}
