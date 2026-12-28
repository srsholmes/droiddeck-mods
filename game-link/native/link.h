/* The line link to DroidDeck (link.c). It needs only plat_ms and plat_log from the program it is built into. */
#pragma once
#include <stddef.h>
#include <stdint.h>

uint32_t plat_ms(void);
void plat_log(const char *fmt, ...) __attribute__((format(printf, 1, 2)));

void link_setup(const char *token, int port);
int link_poll(void); /* connects when due, notices a closed link; 0 without one, 1 while connected, 2 when new */
int link_line(const char *s, size_t n);
int link_token_missing(void);
