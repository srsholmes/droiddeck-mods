// Reads the running game through its own il2cpp functions and writes the messages of src/protocol.ts.
// No Windows code here: test/harness.c runs the same file on a Mac or Linux with a made-up game.
#ifndef READER_H
#define READER_H
#include <stddef.h>
#include <stdint.h>

// The il2cpp functions used, all exported by GameAssembly.dll under the name il2cpp_<name>. None runs game code.
#define IL2CPP(X)                                                                 \
    X(void *, domain_get, (void))                                                 \
    X(void **, domain_get_assemblies, (void *domain, size_t *count))              \
    X(void *, assembly_get_image, (void *assembly))                               \
    X(void *, class_from_name, (void *image, const char *space, const char *name)) \
    X(void *, class_get_static_field_data, (void *klass))                         \
    X(void *, class_get_field_from_name, (void *klass, const char *name))         \
    X(void *, field_get_parent, (void *field))                                    \
    X(size_t, field_get_offset, (void *field))                                    \
    X(void, field_static_get_value, (void *field, void *value))                   \
    X(void *, object_get_class, (void *object))                                   \
    X(void *, thread_current, (void))                                             \
    X(const uint16_t *, string_chars, (void *string))                             \
    X(int32_t, string_length, (void *string))

struct il2cpp {
#define X(type, name, args) type(*name) args;
    IL2CPP(X)
#undef X
};

enum topic { NOW, SHEET, TASKS, THOUGHTS, CLOTHES, TOPICS };
extern const char *const topic_names[TOPICS];

#define TEXT_MAX (256 * 1024)
struct text {
    char s[TEXT_MAX];
    size_t n;
    int full; // did not fit: throw it away, never send half a message
};
void put(struct text *t, const char *format, ...) __attribute__((format(printf, 2, 3)));

enum result {
    READ_OK,    // `out` is complete
    READ_MORE,  // one slice is done; `out` is kept by the caller until the rest has come
    READ_LATER, // nothing to say now
    READ_NEVER, // this version of the game does not have it
};

// Game builds these names and meanings were checked with: {stamp, size, name} of GameAssembly.dll.
#define KNOWN_BUILDS {0x6ADA2BD4, 51630080, "The Final Cut, 22 October 2026"}

// Call these on the game's own thread only.
void reader_start(const struct il2cpp *functions);
int reader_stage(void); // 2 nothing yet, 3 the game's data is there, 4 a save is being played
// Reads one small slice. `first` starts the topic over; without it the last READ_MORE goes on.
enum result reader_read(enum topic topic, int first, struct text *out);
// Which topic to read a slice of in this turn, besides NOW. Reads nothing itself.
enum topic reader_turn(void);
const char *reader_missing(void);  // the name that was not found by the last read
const char *reader_rejected(void); // one value after the other that looked wrong and was left out; each once per start
#endif
