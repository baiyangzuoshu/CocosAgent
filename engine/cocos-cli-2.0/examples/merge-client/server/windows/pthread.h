#pragma once
#include <windows.h>
#include <process.h>
#include <stdlib.h>

// Only the pthread operations used by the Skynet single-node build.
typedef DWORD pthread_key_t;
#define pthread_key_create(key, dtor) ((*(key) = TlsAlloc()) == TLS_OUT_OF_INDEXES)
#define pthread_key_delete TlsFree
#define pthread_getspecific TlsGetValue
#define pthread_setspecific TlsSetValue
typedef CRITICAL_SECTION pthread_mutex_t;
typedef CONDITION_VARIABLE pthread_cond_t;
#define pthread_mutex_init(m, a) (InitializeCriticalSection(m), 0)
#define pthread_mutex_lock(m) (EnterCriticalSection(m), 0)
#define pthread_mutex_unlock(m) (LeaveCriticalSection(m), 0)
#define pthread_mutex_destroy DeleteCriticalSection
#define pthread_cond_init(c, a) (InitializeConditionVariable(c), 0)
#define pthread_cond_wait(c, m) SleepConditionVariableCS(c, m, INFINITE)
#define pthread_cond_signal WakeConditionVariable
#define pthread_cond_broadcast WakeAllConditionVariable
#define pthread_cond_destroy(c) ((void)0)

typedef HANDLE pthread_t;
struct thread_start { void *(*fn)(void *); void *arg; };
static unsigned __stdcall run_worker(void *opaque) {
    struct thread_start start = *(struct thread_start *)opaque;
    free(opaque);
    start.fn(start.arg);
    return 0;
}
static int pthread_create(HANDLE *thread, void *attr, void *(*fn)(void *), void *arg) {
    struct thread_start *start = malloc(sizeof *start);
    if (!start) return -1;
    start->fn = fn;
    start->arg = arg;
    *thread = (HANDLE)_beginthreadex(NULL, 0, run_worker, start, 0, NULL);
    if (!*thread) free(start);
    return !*thread;
}
static void pthread_join(HANDLE thread, void **out) {
    WaitForSingleObject(thread, INFINITE);
    CloseHandle(thread);
}
