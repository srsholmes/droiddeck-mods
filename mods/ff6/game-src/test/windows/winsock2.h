#pragma once
#include <arpa/inet.h>
#include <netinet/in.h>
#include <netinet/tcp.h>
#include <sys/select.h>
#include <sys/socket.h>
#include "windows.h"
typedef int SOCKET;
typedef int WSADATA;
#define INVALID_SOCKET (-1)
#define MAKEWORD(a, b) ((a) | (b) << 8)
#define closesocket(s) ((void)(s))
#define WSAStartup(version, data) ((void)(data), 0)
