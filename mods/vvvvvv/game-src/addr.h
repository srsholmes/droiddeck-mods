/* Where VVVVVV 2.4.3 and 2.4.4 for Windows (32 bit) keep things, as offsets into three objects that live as long as the
 * program does. Facts from the game's public source (Game.h, Map.h, Entity.h, Ent.h), worked out for its compiler and
 * compared with the instructions of a real 2.4.4. No code of the game is in here.
 * Where the three objects are differs between builds: find.c finds out. */
#pragma once
#define GAME_EXE "VVVVVV.exe"

/* the game object; one block */
#define G_BLOCK 1104u
#define MARK "[vVvVvV]game"     /* its first bytes, put there by the game for outside tools */
#define G_AUTO 16u              /* the save made at a teleporter, 36 bytes: see S_ below */
#define G_QUICK 52u             /* the one made by hand */
#define G_ROOMX 92u
#define G_ROOMY 96u
#define G_STATE 172u            /* 0 play, 1 title or options, 2 map and pause, 3 teleporter, 4 and 5 ending, 6 editor, 7 loading */
#define G_GRAVITY 188u          /* 0 or 1: turned over */
#define G_DEATHS 228u
#define G_FRAMES 240u           /* then seconds, minutes, hours */
#define G_NODEATH 556u
#define G_TRIAL 613u
#define G_LATE 614u
#define G_COUNTDOWN 616u
#define G_TARGET 620u           /* trinkets to find in the trial */
#define G_PAR 628u              /* seconds */
#define G_LAB 708u
#define G_REPLAY 709u
#define G_CREW 710u             /* 6 bytes */
#define G_DEATHSEQ 920u         /* -1 while alive */
#define G_FLIPS 1052u
#define G_HARDEST 1056u         /* text */
#define G_HARDEST_DEATHS 1084u
#define G_TITLE 2516u           /* text: title of a player-made level */
#define G_INGAME 2742u          /* byte: the options were opened from play; the next one: from the level editor */

/* a save's summary */
#define S_EXISTS 0u
#define S_SECONDS 4u            /* then minutes, hours */
#define S_TRINKETS 24u
#define S_CREW 28u

/* the map object */
#define M_DEATHS 4u             /* 400 numbers */
#define M_SEEN 8004u            /* 400 bytes */
#define M_BLOCK 8416u           /* one block from here on */
#define M_BLOCK_N 172u
#define M_NAME (8420u - M_BLOCK)
#define M_HIDDEN (8428u - M_BLOCK)
#define M_TOWER (8448u - M_BLOCK)
#define M_MINITOWER (8476u - M_BLOCK)
#define M_FINAL (8504u - M_BLOCK)
#define M_CUSTOM (8506u - M_BLOCK)
#define M_REAL (8507u - M_BLOCK) /* a level played from the list, not tried out in the editor */
#define M_TELEPORTERS (8552u - M_BLOCK)
#define M_TRINKETS (8568u - M_BLOCK)
#define M_SHOWS (8584u - M_BLOCK) /* teleporters, targets, trinkets */

/* the object of things in the room */
#define O_THINGS 0u             /* begin and end */
#define O_COLLECT 136u          /* 100 bytes: trinkets found */
#define THING 208u
#define T_TYPE 4u               /* 0: Viridian */
#define T_Y 188u
#define T_X 192u

/* text as this compiler keeps it: 16 bytes or a pointer, length, room */
#define TEXT_N 28u
