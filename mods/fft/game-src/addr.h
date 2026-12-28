/* Where FINAL FANTASY TACTICS - The Ivalice Chronicles keeps its state: FFT_enhanced.exe 1.5.2 (Steam
 * build 24304444). Every number is counted from where the program is loaded. From the layout notes of
 * ivalice-trainer (cqagc, MIT), checked against the program's own code; see docs/plan.md and NOTICES.md.
 * Another build gets its own table. */
#pragma once
#define PE_TIMESTAMP 0x6A5E4A1Bu
#define PE_IMAGE_SIZE 0x03F9E000u
#define BUILD_NAME "1.5.2"

/* The flag and the units, read as one block. */
#define FLAG 0x1853C08u     /* u32, 1 in a random encounter; other values in other places */
#define UNITS 0x1853CE0u    /* 21 places */
#define UNIT 0x200u
#define NUNITS 21
#define BLOCK (UNITS - FLAG + NUNITS * UNIT)
#define PHASE 0x186B044u    /* u32, the turn routine's own step; only logged */
/* u32, why the game left the battlefield. Its battlefield routine (+0x210AF0) sets this to 0 and empties every unit's
 * place when it starts, and runs until it is no longer 0 (+0x213E10); the value then stays until the next start. */
#define LEFT 0x0D3A848u

#define ROSTER 0x11A7D10u   /* 50 places */
#define MEMBER 0x258u
#define NMEMBERS 50
#define GIL 0x0D40110u      /* u32 */
#define NJOBS 20
#define LAST_ITEM 0x104u
