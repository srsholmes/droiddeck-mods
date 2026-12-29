// Windows' sockets on top of the ones here. Copyright (C) 2026 Simon Holmes. GPL-3.0-or-later.
#pragma once
#include <arpa/inet.h>
#include <errno.h>
#include <netinet/in.h>
#include <netinet/tcp.h>
#include <sys/select.h>
#include <sys/socket.h>
#include <unistd.h>

typedef int SOCKET;
typedef int WSADATA;
#define INVALID_SOCKET (-1)
#define WSAECONNREFUSED ECONNREFUSED
#define WSAGetLastError() errno
#define WSAStartup(version, data) ((void)(data), 0)
#define MAKEWORD(a, b) 0
#define closesocket close
#define select(n, r, w, e, t) select(FD_SETSIZE, r, w, e, t) // Windows ignores the first argument
