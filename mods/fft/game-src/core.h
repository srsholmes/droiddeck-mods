/* What the C files of this helper share. Everything but the platform also builds on the Mac, for the tests. */
#pragma once
#include "helper.h" /* game-link/native */

/* ---- find.c: proves that the addresses in addr.h belong to this program file */
int find_check(const uint8_t *exe, size_t n); /* how many patterns failed; 0 is good. Logs each one */
