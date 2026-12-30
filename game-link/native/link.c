#include "link.h"
#include <stdio.h>
#include <string.h>
#ifdef _WIN32
#include <winsock2.h>
#define CLOSE closesocket
#define NOSIGNAL 0
#else
#include <arpa/inet.h>
#include <netinet/tcp.h>
#include <sys/select.h>
#include <sys/socket.h>
#include <sys/time.h>
#include <unistd.h>
#define CLOSE close
typedef int SOCKET;
#define INVALID_SOCKET (-1)
#ifdef MSG_NOSIGNAL
#define NOSIGNAL MSG_NOSIGNAL
#else
#define NOSIGNAL 0
#endif
#endif

static SOCKET sock = INVALID_SOCKET;
static char token[256];
static int port;
static uint32_t next_try, wait_ms = 1000, up_at;
/* DroidDeck takes the connection first and closes it when it does not like the token. Only a link that
 * lasted counts as a good one; short ones are tried ever less often and soon no longer logged. */
#define LASTED_MS 5000u
#define SHORT_LOGGED 5
static int short_ones;

#ifdef HELPER_WRITES
#define HEARD_MAX 16
static char heard[HEARD_MAX][200], line[200];
static unsigned heard_n, heard_at;
static size_t line_n; /* above the line's size: too long, skipped up to its end */

static void hear(const char *s, int n) {
    for (int i = 0; i < n; i++) {
        if (s[i] != '\n') {
            if (line_n < sizeof line) line[line_n] = s[i];
            if (line_n <= sizeof line) line_n++;
            continue;
        }
        if (line_n && line_n < sizeof line && line[line_n - 1] == '\r') line_n--;
        if (line_n && line_n < sizeof line && heard_n < HEARD_MAX) {
            char *to = heard[(heard_at + heard_n++) % HEARD_MAX];
            memcpy(to, line, line_n), to[line_n] = 0;
        }
        line_n = 0;
    }
}
char *link_heard(void) {
    static char out[200];
    if (!heard_n) return NULL;
    memcpy(out, heard[heard_at], sizeof out);
    heard_at = (heard_at + 1) % HEARD_MAX, heard_n--;
    return out;
}
const char *link_args(char *s, const char *name) {
    char head[64];
    size_t n = (size_t)snprintf(head, sizeof head, "{\"c\":\"%s\",\"v\":1,\"id\":", name), end = strlen(s);
    if (n >= sizeof head || strncmp(s, head, n)) return NULL;
    size_t digits = strspn(s + n, "0123456789");
    char *args = s + n + digits;
    if (!digits || strncmp(args, ",\"args\":", 8) || s[end - 1] != '}') return NULL;
    s[end - 1] = 0;
    return args + 8;
}
#endif

void link_setup(const char *t, int p) {
    snprintf(token, sizeof token, "%s", t ? t : "");
    port = p;
    next_try = plat_ms();
#ifdef _WIN32
    WSADATA w;
    WSAStartup(MAKEWORD(2, 2), &w);
#endif
}

int link_token_missing(void) { return !token[0]; }

static void drop(void) {
    if (sock == INVALID_SOCKET) return;
    CLOSE(sock);
    sock = INVALID_SOCKET;
#ifdef HELPER_WRITES
    heard_n = 0, line_n = 0;
#endif
    uint32_t now = plat_ms();
    if (now - up_at >= LASTED_MS) short_ones = 0, wait_ms = 1000;
    else short_ones++;
    next_try = now + wait_ms;
    if (short_ones && wait_ms < 16000) wait_ms *= 2;
    if (short_ones <= SHORT_LOGGED) plat_log("link: closed, nothing is read until it is back");
    if (short_ones == SHORT_LOGGED) plat_log("link: it keeps being closed at once; is the companion turned on for this game? Trying on");
}

static int all(const char *s, size_t n) {
    while (n) {
        int k = (int)send(sock, s, n > 0x40000000 ? 0x40000000 : (int)n, NOSIGNAL);
        if (k <= 0) { drop(); return 0; }
        s += k, n -= (size_t)k;
    }
    return 1;
}

int link_line(const char *s, size_t n) { return sock != INVALID_SOCKET && all(s, n) && all("\n", 1); }

static int dial(void) {
    sock = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    if (sock == INVALID_SOCKET) return 0;
    struct sockaddr_in a;
    memset(&a, 0, sizeof a);
    a.sin_family = AF_INET;
    a.sin_port = htons((unsigned short)port);
    a.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    /* a stuck reader must not hold us for ever */
#ifdef _WIN32
    DWORD t = 2000;
#else
    struct timeval t = { 2, 0 };
#endif
    int one = 1;
    setsockopt(sock, SOL_SOCKET, SO_SNDTIMEO, (const char *)&t, sizeof t);
    setsockopt(sock, IPPROTO_TCP, TCP_NODELAY, (const char *)&one, sizeof one);
#ifdef SO_NOSIGPIPE
    setsockopt(sock, SOL_SOCKET, SO_NOSIGPIPE, &one, sizeof one);
#endif
    if (connect(sock, (struct sockaddr *)&a, sizeof a)) {
        CLOSE(sock);
        sock = INVALID_SOCKET;
        return 0;
    }
    up_at = plat_ms();
    return token[0] ? link_line(token, strlen(token)) : 1;
}

int link_poll(void) {
    uint32_t now = plat_ms();
    if (sock == INVALID_SOCKET) {
        if ((int32_t)(now - next_try) < 0) return 0;
        if (!dial()) {
            next_try = now + wait_ms;
            if (wait_ms < 4000) wait_ms *= 2;
            return 0;
        }
        if (short_ones < SHORT_LOGGED) plat_log("link: connected to DroidDeck");
        return 2;
    }
    /* without HELPER_WRITES nothing is expected from the page; only a closed link matters */
    fd_set r;
    FD_ZERO(&r);
    FD_SET(sock, &r);
    struct timeval zero = { 0, 0 };
    if (select((int)sock + 1, &r, NULL, NULL, &zero) > 0) {
        char skip[512];
#ifdef HELPER_WRITES
        int n = (int)recv(sock, skip, sizeof skip, 0);
        if (n <= 0) { drop(); return 0; }
        hear(skip, n);
#else
        if (recv(sock, skip, sizeof skip, 0) <= 0) { drop(); return 0; }
#endif
    }
    return 1;
}
