/* The switch for 60 frames a second, as both sides keep it: one word in a file of the package. The helper writes the
 * player's choice, fps60.c what became of it. Anything else in the file means off. */
#pragma once
#define FPS_FILE "fps60.txt"
#define FPS_OFF "original\n"
#define FPS_ON "smoother\n"
#define FPS_TRY "starting\n"  /* a game is starting with it; still there at the next start: that one never got going */
#define FPS_GAVE "given up\n" /* so it was left out */
#define FPS_N 9
