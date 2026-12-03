/*
 * Cub Spiele.Com — Native Windows x64 GUI Launcher
 * Compiled with MinGW-W64 (x86_64-w64-mingw32) as a standard PE32+ GUI binary
 * with embedded RCDATA payload, VERSIONINFO, UAC asInvoker manifest, and icon.
 * Zero PowerShell / script-host invocation.
 */

#define UNICODE
#define _UNICODE
#define WIN32_LEAN_AND_MEAN

#include <windows.h>
#include <shellapi.h>
#include <shlobj.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <wchar.h>

#define IDR_APP_PAYLOAD 101

/* --------------------------------------------------------------------------
 * Minimal RFC 1951 Raw DEFLATE Decompressor (public-domain / Mark Adler puff)
 * -------------------------------------------------------------------------- */
#define MAXBITS 15
#define MAXLCODES 286
#define MAXDCODES 30
#define MAXCODES (MAXLCODES + MAXDCODES)
#define FIXLCODES 288

typedef struct {
    uint8_t *out;
    size_t outlen;
    size_t outcnt;
    const uint8_t *in;
    size_t inlen;
    size_t incnt;
    int bitbuf;
    int bitcnt;
} PuffState;

typedef struct {
    int16_t *count;
    int16_t *symbol;
} PuffHuff;

static int puff_bits(PuffState *s, int need) {
    int val = s->bitbuf;
    while (s->bitcnt < need) {
        if (s->incnt == s->inlen) return -1;
        val |= (int)(s->in[s->incnt++]) << s->bitcnt;
        s->bitcnt += 8;
    }
    s->bitbuf = val >> need;
    s->bitcnt -= need;
    return val & ((1 << need) - 1);
}

static int puff_decode(PuffState *s, const PuffHuff *h) {
    int len = 1, code = 0, first = 0, index = 0;
    int bitbuf = s->bitbuf;
    int left = s->bitcnt;
    while (1) {
        while (left--) {
            code |= bitbuf & 1;
            bitbuf >>= 1;
            int count = h->count[len];
            if (code - count < first) {
                s->bitbuf = bitbuf;
                s->bitcnt = (s->bitcnt - len) & 7;
                return h->symbol[index + (code - first)];
            }
            index += count;
            first += count;
            first <<= 1;
            code <<= 1;
            len++;
            if (len > MAXBITS) return -1;
        }
        left = (MAXBITS + 1) - len;
        if (left == 0) break;
        if (s->incnt == s->inlen) return -1;
        bitbuf = s->in[s->incnt++];
        if (left > 8) left = 8;
    }
    return -1;
}

static int puff_construct(PuffHuff *h, const int16_t *length, int n) {
    int16_t offs[MAXBITS + 1];
    for (int len = 0; len <= MAXBITS; len++) h->count[len] = 0;
    for (int sym = 0; sym < n; sym++) h->count[length[sym]]++;
    if (h->count[0] == n) return 0;
    int left = 1;
    for (int len = 1; len <= MAXBITS; len++) {
        left <<= 1;
        left -= h->count[len];
        if (left < 0) return left;
    }
    offs[1] = 0;
    for (int len = 1; len < MAXBITS; len++) {
        offs[len + 1] = offs[len] + h->count[len];
    }
    for (int sym = 0; sym < n; sym++) {
        if (length[sym] != 0) h->symbol[offs[length[sym]]++] = (int16_t)sym;
    }
    return left;
}

static int puff_codes(PuffState *s, const PuffHuff *lencode, const PuffHuff *distcode) {
    static const int16_t lens[29] = {
        3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31,
        35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258
    };
    static const int16_t lext[29] = {
        0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2,
        3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0
    };
    static const int16_t dists[30] = {
        1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
        257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577
    };
    static const int16_t dext[30] = {
        0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
        7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13
    };

    int sym;
    do {
        sym = puff_decode(s, lencode);
        if (sym < 0) return sym;
        if (sym < 256) {
            if (s->outcnt >= s->outlen) return -1;
            s->out[s->outcnt++] = (uint8_t)sym;
        } else if (sym > 256) {
            sym -= 257;
            if (sym >= 29) return -1;
            int ex = puff_bits(s, lext[sym]);
            if (ex < 0) return -1;
            size_t len = (size_t)(lens[sym] + ex);
            int dsym = puff_decode(s, distcode);
            if (dsym < 0) return dsym;
            int dex = puff_bits(s, dext[dsym]);
            if (dex < 0) return -1;
            size_t dist = (size_t)(dists[dsym] + dex);
            if (dist > s->outcnt || s->outcnt + len > s->outlen) return -1;
            while (len--) {
                s->out[s->outcnt] = s->out[s->outcnt - dist];
                s->outcnt++;
            }
        }
    } while (sym != 256);
    return 0;
}

static int puff_stored(PuffState *s) {
    s->bitbuf = 0;
    s->bitcnt = 0;
    if (s->incnt + 4 > s->inlen) return -1;
    uint16_t len = (uint16_t)(s->in[s->incnt] | (s->in[s->incnt + 1] << 8));
    uint16_t nlen = (uint16_t)(s->in[s->incnt + 2] | (s->in[s->incnt + 3] << 8));
    s->incnt += 4;
    if ((uint16_t)(~len) != nlen) return -1;
    if (s->incnt + len > s->inlen || s->outcnt + len > s->outlen) return -1;
    memcpy(s->out + s->outcnt, s->in + s->incnt, len);
    s->incnt += len;
    s->outcnt += len;
    return 0;
}

static int puff_fixed(PuffState *s) {
    static int built = 0;
    static int16_t lencnt[MAXBITS + 1], lensym[FIXLCODES];
    static int16_t distcnt[MAXBITS + 1], distsym[MAXDCODES];
    static PuffHuff lencode = { lencnt, lensym };
    static PuffHuff distcode = { distcnt, distsym };
    if (!built) {
        int16_t lengths[FIXLCODES];
        int sym = 0;
        for (; sym < 144; sym++) lengths[sym] = 8;
        for (; sym < 256; sym++) lengths[sym] = 9;
        for (; sym < 280; sym++) lengths[sym] = 7;
        for (; sym < FIXLCODES; sym++) lengths[sym] = 8;
        puff_construct(&lencode, lengths, FIXLCODES);
        for (sym = 0; sym < MAXDCODES; sym++) lengths[sym] = 5;
        puff_construct(&distcode, lengths, MAXDCODES);
        built = 1;
    }
    return puff_codes(s, &lencode, &distcode);
}

static int puff_dynamic(PuffState *s) {
    static const int16_t order[19] = {
        16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15
    };
    int16_t lengths[MAXCODES];
    int16_t lencnt[MAXBITS + 1], lensym[MAXLCODES];
    int16_t distcnt[MAXBITS + 1], distsym[MAXDCODES];
    PuffHuff lencode = { lencnt, lensym };
    PuffHuff distcode = { distcnt, distsym };

    int nlen = puff_bits(s, 5) + 257;
    int ndist = puff_bits(s, 5) + 1;
    int ncode = puff_bits(s, 4) + 4;
    if (nlen > MAXLCODES || ndist > MAXDCODES || nlen < 257 || ndist < 1 || ncode < 4) return -1;

    int idx = 0;
    for (; idx < ncode; idx++) {
        int b = puff_bits(s, 3);
        if (b < 0) return -1;
        lengths[order[idx]] = (int16_t)b;
    }
    for (; idx < 19; idx++) lengths[order[idx]] = 0;
    if (puff_construct(&lencode, lengths, 19) != 0) return -1;

    idx = 0;
    while (idx < nlen + ndist) {
        int sym = puff_decode(s, &lencode);
        if (sym < 0) return -1;
        if (sym < 16) {
            lengths[idx++] = (int16_t)sym;
        } else {
            int16_t val = 0;
            int rep = 0;
            if (sym == 16) {
                if (idx == 0) return -1;
                val = lengths[idx - 1];
                int b = puff_bits(s, 2);
                if (b < 0) return -1;
                rep = 3 + b;
            } else if (sym == 17) {
                int b = puff_bits(s, 3);
                if (b < 0) return -1;
                rep = 3 + b;
            } else {
                int b = puff_bits(s, 7);
                if (b < 0) return -1;
                rep = 11 + b;
            }
            if (idx + rep > nlen + ndist) return -1;
            while (rep--) lengths[idx++] = val;
        }
    }
    if (lengths[256] == 0) return -1;
    int err = puff_construct(&lencode, lengths, nlen);
    if (err && (err < 0 || nlen != lencode.count[0] + lencode.count[1])) return -1;
    err = puff_construct(&distcode, lengths + nlen, ndist);
    if (err && (err < 0 || ndist != distcode.count[0] + distcode.count[1])) return -1;
    return puff_codes(s, &lencode, &distcode);
}

static int inflate_raw(const uint8_t *src, size_t srclen, uint8_t *dst, size_t dstlen) {
    PuffState s = { dst, dstlen, 0, src, srclen, 0, 0, 0 };
    int last, err;
    do {
        last = puff_bits(&s, 1);
        int type = puff_bits(&s, 2);
        if (last < 0 || type < 0) return -1;
        if (type == 0) err = puff_stored(&s);
        else if (type == 1) err = puff_fixed(&s);
        else if (type == 2) err = puff_dynamic(&s);
        else err = -1;
        if (err != 0) return -1;
    } while (!last);
    return (s.outcnt == dstlen) ? 0 : -1;
}

/* --------------------------------------------------------------------------
 * Filesystem & Path Helpers
 * -------------------------------------------------------------------------- */
static int file_exists_w(const wchar_t *path) {
    DWORD attr = GetFileAttributesW(path);
    return (attr != INVALID_FILE_ATTRIBUTES && !(attr & FILE_ATTRIBUTE_DIRECTORY));
}

static void ensure_dir_recursive_w(const wchar_t *dirPath) {
    wchar_t tmp[MAX_PATH * 2];
    wcsncpy(tmp, dirPath, (sizeof(tmp) / sizeof(wchar_t)) - 1);
    tmp[(sizeof(tmp) / sizeof(wchar_t)) - 1] = L'\0';
    for (wchar_t *p = tmp; *p; p++) {
        if (*p == L'\\' || *p == L'/') {
            if (p > tmp && p[-1] != L':') {
                wchar_t saved = *p;
                *p = L'\0';
                CreateDirectoryW(tmp, NULL);
                *p = saved;
            }
        }
    }
    CreateDirectoryW(tmp, NULL);
}

static uint32_t read_u32_le(const uint8_t *p) {
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}

static uint16_t read_u16_le(const uint8_t *p) {
    return (uint16_t)p[0] | ((uint16_t)p[1] << 8);
}

static int extract_embedded_payload(const wchar_t *destDir) {
    HRSRC hrsrc = FindResourceW(NULL, MAKEINTRESOURCEW(IDR_APP_PAYLOAD), RT_RCDATA);
    if (!hrsrc) return 0;
    DWORD resSize = SizeofResource(NULL, hrsrc);
    HGLOBAL hglob = LoadResource(NULL, hrsrc);
    if (!hglob) return 0;
    const uint8_t *resData = (const uint8_t *)LockResource(hglob);
    if (!resData || resSize < 8) return 0;
    if (memcmp(resData, "CUBP", 4) != 0) return 0;

    uint32_t rawSize = read_u32_le(resData + 4);
    if (rawSize == 0 || rawSize > 64 * 1024 * 1024) return 0;

    uint8_t *raw = (uint8_t *)malloc(rawSize);
    if (!raw) return 0;
    if (inflate_raw(resData + 8, (size_t)(resSize - 8), raw, rawSize) != 0) {
        free(raw);
        return 0;
    }

    size_t pos = 0;
    if (pos + 4 > rawSize) { free(raw); return 0; }
    uint32_t fileCount = read_u32_le(raw + pos);
    pos += 4;

    ensure_dir_recursive_w(destDir);
    for (uint32_t i = 0; i < fileCount; i++) {
        if (pos + 6 > rawSize) { free(raw); return 0; }
        uint16_t pathLen = read_u16_le(raw + pos);
        pos += 2;
        if (pos + pathLen + 4 > rawSize) { free(raw); return 0; }
        char relUtf8[MAX_PATH];
        uint16_t copyLen = pathLen < (MAX_PATH - 1) ? pathLen : (MAX_PATH - 1);
        memcpy(relUtf8, raw + pos, copyLen);
        relUtf8[copyLen] = '\0';
        pos += pathLen;

        uint32_t dataLen = read_u32_le(raw + pos);
        pos += 4;
        if (pos + dataLen > rawSize) { free(raw); return 0; }

        wchar_t relW[MAX_PATH];
        MultiByteToWideChar(CP_UTF8, 0, relUtf8, -1, relW, MAX_PATH);
        for (wchar_t *q = relW; *q; q++) {
            if (*q == L'/') *q = L'\\';
        }

        wchar_t outPath[MAX_PATH * 2];
        _snwprintf(outPath, sizeof(outPath) / sizeof(wchar_t), L"%ls\\%ls", destDir, relW);
        outPath[(sizeof(outPath) / sizeof(wchar_t)) - 1] = L'\0';

        wchar_t *lastSlash = wcsrchr(outPath, L'\\');
        if (lastSlash) {
            *lastSlash = L'\0';
            ensure_dir_recursive_w(outPath);
            *lastSlash = L'\\';
        }

        HANDLE hf = CreateFileW(outPath, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
        if (hf != INVALID_HANDLE_VALUE) {
            DWORD written = 0;
            WriteFile(hf, raw + pos, dataLen, &written, NULL);
            CloseHandle(hf);
        }
        pos += dataLen;
    }

    free(raw);
    return 1;
}

/* --------------------------------------------------------------------------
 * URL / Query String Encoding Helpers
 * -------------------------------------------------------------------------- */
typedef struct {
    wchar_t *buf;
    size_t len;
    size_t cap;
} WStrBuf;

static void wbuf_append_n(WStrBuf *b, const wchar_t *s, size_t n) {
    if (b->len + n + 1 > b->cap) {
        size_t newCap = b->cap ? b->cap * 2 : 1024;
        while (newCap < b->len + n + 1) newCap *= 2;
        b->buf = (wchar_t *)realloc(b->buf, newCap * sizeof(wchar_t));
        b->cap = newCap;
    }
    memcpy(b->buf + b->len, s, n * sizeof(wchar_t));
    b->len += n;
    b->buf[b->len] = L'\0';
}

static void wbuf_append(WStrBuf *b, const wchar_t *s) {
    wbuf_append_n(b, s, wcslen(s));
}

static void wbuf_append_uri_encoded_utf8(WStrBuf *b, const wchar_t *wstr) {
    int utf8Len = WideCharToMultiByte(CP_UTF8, 0, wstr, -1, NULL, 0, NULL, NULL);
    if (utf8Len <= 1) return;
    char *utf8 = (char *)malloc((size_t)utf8Len);
    if (!utf8) return;
    WideCharToMultiByte(CP_UTF8, 0, wstr, -1, utf8, utf8Len, NULL, NULL);
    for (int i = 0; i < utf8Len - 1; i++) {
        unsigned char c = (unsigned char)utf8[i];
        if ((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') ||
            c == '-' || c == '_' || c == '.' || c == '~') {
            wchar_t wc = (wchar_t)c;
            wbuf_append_n(b, &wc, 1);
        } else {
            wchar_t hex[4];
            _snwprintf(hex, 4, L"%%%02X", c);
            wbuf_append_n(b, hex, 3);
        }
    }
    free(utf8);
}

static void path_to_file_url(WStrBuf *b, const wchar_t *winPath) {
    wchar_t fullPath[MAX_PATH * 2];
    DWORD n = GetFullPathNameW(winPath, sizeof(fullPath) / sizeof(wchar_t), fullPath, NULL);
    if (n == 0 || n >= sizeof(fullPath) / sizeof(wchar_t)) {
        wcsncpy(fullPath, winPath, (sizeof(fullPath) / sizeof(wchar_t)) - 1);
        fullPath[(sizeof(fullPath) / sizeof(wchar_t)) - 1] = L'\0';
    }
    wbuf_append(b, L"file:///");
    for (wchar_t *p = fullPath; *p; p++) {
        if (*p == L'\\') {
            wbuf_append(b, L"/");
        } else if (*p == L' ') {
            wbuf_append(b, L"%20");
        } else if (*p == L'#') {
            wbuf_append(b, L"%23");
        } else if (*p == L'?') {
            wbuf_append(b, L"%3F");
        } else if (*p == L'%') {
            wbuf_append(b, L"%25");
        } else {
            wbuf_append_n(b, p, 1);
        }
    }
}

static void append_query_kv(WStrBuf *q, const wchar_t *key, const wchar_t *val, int uriEncodeVal) {
    if (q->len > 0) wbuf_append(q, L"&");
    wbuf_append(q, key);
    wbuf_append(q, L"=");
    if (uriEncodeVal) wbuf_append_uri_encoded_utf8(q, val);
    else wbuf_append(q, val);
}

static int has_rom_extension_w(const wchar_t *s) {
    const wchar_t *dot = wcsrchr(s, L'.');
    if (!dot) return 0;
    return (_wcsicmp(dot, L".bin") == 0 || _wcsicmp(dot, L".tgc") == 0 ||
            _wcsicmp(dot, L".rom") == 0 || _wcsicmp(dot, L".zip") == 0);
}

/* --------------------------------------------------------------------------
 * WinMain Entry Point
 * -------------------------------------------------------------------------- */
int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE hPrev, LPWSTR lpCmdLine, int nCmdShow) {
    (void)hInst; (void)hPrev; (void)lpCmdLine; (void)nCmdShow;

    wchar_t exePath[MAX_PATH * 2];
    if (GetModuleFileNameW(NULL, exePath, sizeof(exePath) / sizeof(wchar_t)) == 0) {
        return 1;
    }

    wchar_t exeDir[MAX_PATH * 2];
    wcsncpy(exeDir, exePath, (sizeof(exeDir) / sizeof(wchar_t)) - 1);
    exeDir[(sizeof(exeDir) / sizeof(wchar_t)) - 1] = L'\0';
    wchar_t *slash = wcsrchr(exeDir, L'\\');
    if (slash) *slash = L'\0';

    wchar_t localAppData[MAX_PATH * 2];
    if (FAILED(SHGetFolderPathW(NULL, CSIDL_LOCAL_APPDATA, NULL, 0, localAppData))) {
        if (GetTempPathW(sizeof(localAppData) / sizeof(wchar_t), localAppData) == 0) {
            return 1;
        }
    }
    wchar_t baseWork[MAX_PATH * 2];
    _snwprintf(baseWork, sizeof(baseWork) / sizeof(wchar_t), L"%ls\\CubSpieleCom", localAppData);
    baseWork[(sizeof(baseWork) / sizeof(wchar_t)) - 1] = L'\0';

    wchar_t appHtml[MAX_PATH * 2];
    _snwprintf(appHtml, sizeof(appHtml) / sizeof(wchar_t), L"%ls\\app\\index.html", exeDir);
    appHtml[(sizeof(appHtml) / sizeof(wchar_t)) - 1] = L'\0';

    if (!file_exists_w(appHtml)) {
        WIN32_FILE_ATTRIBUTE_DATA fad;
        if (!GetFileAttributesExW(exePath, GetFileExInfoStandard, &fad)) {
            return 1;
        }
        uint64_t fsize = ((uint64_t)fad.nFileSizeHigh << 32) | fad.nFileSizeLow;
        uint64_t fticks = ((uint64_t)fad.ftLastWriteTime.dwHighDateTime << 32) | fad.ftLastWriteTime.dwLowDateTime;

        wchar_t rtDir[MAX_PATH * 2];
        _snwprintf(rtDir, sizeof(rtDir) / sizeof(wchar_t), L"%ls\\runtime-%llu-%llu",
                   baseWork, (unsigned long long)fsize, (unsigned long long)fticks);
        rtDir[(sizeof(rtDir) / sizeof(wchar_t)) - 1] = L'\0';

        wchar_t stampFile[MAX_PATH * 2];
        _snwprintf(stampFile, sizeof(stampFile) / sizeof(wchar_t), L"%ls\\.cub_stamp", rtDir);
        stampFile[(sizeof(stampFile) / sizeof(wchar_t)) - 1] = L'\0';

        _snwprintf(appHtml, sizeof(appHtml) / sizeof(wchar_t), L"%ls\\app\\index.html", rtDir);
        appHtml[(sizeof(appHtml) / sizeof(wchar_t)) - 1] = L'\0';

        char expectedStamp[96];
        snprintf(expectedStamp, sizeof(expectedStamp), "%llu_%llu",
                 (unsigned long long)fsize, (unsigned long long)fticks);

        int valid = 0;
        if (file_exists_w(appHtml) && file_exists_w(stampFile)) {
            HANDLE hs = CreateFileW(stampFile, GENERIC_READ, FILE_SHARE_READ, NULL, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
            if (hs != INVALID_HANDLE_VALUE) {
                char buf[96] = {0};
                DWORD rd = 0;
                if (ReadFile(hs, buf, sizeof(buf) - 1, &rd, NULL) && strcmp(buf, expectedStamp) == 0) {
                    valid = 1;
                }
                CloseHandle(hs);
            }
        }

        if (!valid) {
            if (!extract_embedded_payload(rtDir)) {
                MessageBoxW(NULL, L"Failed to initialize Cub Spiele.Com runtime.", L"Cub Spiele.Com", MB_OK | MB_ICONERROR);
                return 2;
            }
            HANDLE hs = CreateFileW(stampFile, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
            if (hs != INVALID_HANDLE_VALUE) {
                DWORD wr = 0;
                WriteFile(hs, expectedStamp, (DWORD)strlen(expectedStamp), &wr, NULL);
                CloseHandle(hs);
            }
        }
    }

    if (!file_exists_w(appHtml)) {
        return 2;
    }

    WStrBuf query = {0};
    int isRecomp = 0;
    int wantFs = 0;

    wchar_t envBuf[512];
    if (GetEnvironmentVariableW(L"RECOMPLAUNCHER", envBuf, 512) > 0 && wcscmp(envBuf, L"1") == 0) {
        isRecomp = 1;
        append_query_kv(&query, L"recomp", L"1", 0);
        if (GetEnvironmentVariableW(L"RECOMPLAUNCHER_VERSION", envBuf, 512) > 0) {
            append_query_kv(&query, L"recomp_version", envBuf, 1);
        }
        if (GetEnvironmentVariableW(L"RECOMPLAUNCHER_MODE", envBuf, 512) > 0) {
            append_query_kv(&query, L"recomp_mode", envBuf, 1);
            if (wcscmp(envBuf, L"bigpicture") == 0) wantFs = 1;
        }
        if (GetEnvironmentVariableW(L"RECOMPLAUNCHER_PAD", envBuf, 512) > 0) {
            append_query_kv(&query, L"recomp_pad", envBuf, 1);
        }
    }

    int argc = 0;
    LPWSTR *argv = CommandLineToArgvW(GetCommandLineW(), &argc);
    if (argv) {
        for (int i = 1; i < argc; i++) {
            const wchar_t *t = argv[i];
            if (wcscmp(t, L"--fullscreen") == 0) { wantFs = 1; append_query_kv(&query, L"fullscreen", L"1", 0); }
            else if (wcscmp(t, L"--windowed") == 0) { wantFs = 0; append_query_kv(&query, L"fullscreen", L"0", 0); }
            else if (wcscmp(t, L"--screen-only") == 0) { append_query_kv(&query, L"view", L"screen-only", 0); }
            else if (wcscmp(t, L"--touch-view") == 0) { append_query_kv(&query, L"view", L"touch", 0); }
            else if (wcscmp(t, L"--hardcore") == 0) { append_query_kv(&query, L"hardcore", L"1", 0); }
            else if (wcscmp(t, L"--softcore") == 0) { append_query_kv(&query, L"hardcore", L"0", 0); }
            else if (wcscmp(t, L"--rom") == 0 && i + 1 < argc && file_exists_w(argv[i + 1])) {
                WStrBuf u = {0}; path_to_file_url(&u, argv[++i]);
                append_query_kv(&query, L"rom", u.buf, 1); free(u.buf);
            } else if (wcscmp(t, L"--rom2") == 0 && i + 1 < argc && file_exists_w(argv[i + 1])) {
                WStrBuf u = {0}; path_to_file_url(&u, argv[++i]);
                append_query_kv(&query, L"rom2", u.buf, 1); free(u.buf);
            } else if (wcscmp(t, L"--scale") == 0 && i + 1 < argc) { append_query_kv(&query, L"scale", argv[++i], 1); }
            else if (wcscmp(t, L"--palette") == 0 && i + 1 < argc) { append_query_kv(&query, L"palette", argv[++i], 1); }
            else if (wcscmp(t, L"--pixel-grid") == 0 && i + 1 < argc) { append_query_kv(&query, L"pixel_grid", argv[++i], 1); }
            else if (wcscmp(t, L"--vsync") == 0 && i + 1 < argc) { append_query_kv(&query, L"vsync", argv[++i], 1); }
            else if (wcscmp(t, L"--volume") == 0 && i + 1 < argc) { append_query_kv(&query, L"volume", argv[++i], 1); }
            else if (wcscmp(t, L"--fast-boot") == 0 && i + 1 < argc) { append_query_kv(&query, L"fast_boot", argv[++i], 1); }
            else if (t[0] != L'-' && has_rom_extension_w(t) && file_exists_w(t)) {
                WStrBuf u = {0}; path_to_file_url(&u, t);
                append_query_kv(&query, L"rom", u.buf, 1); free(u.buf);
            }
        }
        LocalFree(argv);
    }

    WStrBuf fileUrl = {0};
    path_to_file_url(&fileUrl, appHtml);
    if (query.len > 0) {
        wbuf_append(&fileUrl, L"?");
        wbuf_append(&fileUrl, query.buf);
    }

    wchar_t profileDir[MAX_PATH * 2];
    _snwprintf(profileDir, sizeof(profileDir) / sizeof(wchar_t), L"%ls\\Profile", baseWork);
    profileDir[(sizeof(profileDir) / sizeof(wchar_t)) - 1] = L'\0';
    ensure_dir_recursive_w(profileDir);

    wchar_t pf86[MAX_PATH] = {0}, pf64[MAX_PATH] = {0};
    GetEnvironmentVariableW(L"ProgramFiles(x86)", pf86, MAX_PATH);
    GetEnvironmentVariableW(L"ProgramFiles", pf64, MAX_PATH);

    const wchar_t *relBrowsers[5] = {
        L"\\Microsoft\\Edge\\Application\\msedge.exe",
        L"\\Google\\Chrome\\Application\\chrome.exe",
        L"\\BraveSoftware\\Brave-Browser\\Application\\brave.exe",
        NULL, NULL
    };

    wchar_t chosenBrowser[MAX_PATH * 2] = {0};
    const wchar_t *roots[2] = { pf86, pf64 };
    for (int b = 0; b < 3 && chosenBrowser[0] == L'\0'; b++) {
        for (int r = 0; r < 2; r++) {
            if (!roots[r] || roots[r][0] == L'\0') continue;
            wchar_t candidate[MAX_PATH * 2];
            _snwprintf(candidate, sizeof(candidate) / sizeof(wchar_t), L"%ls%ls", roots[r], relBrowsers[b]);
            candidate[(sizeof(candidate) / sizeof(wchar_t)) - 1] = L'\0';
            if (file_exists_w(candidate)) {
                wcsncpy(chosenBrowser, candidate, (sizeof(chosenBrowser) / sizeof(wchar_t)) - 1);
                break;
            }
        }
    }

    if (chosenBrowser[0] != L'\0') {
        WStrBuf cmd = {0};
        wbuf_append(&cmd, L"\"");
        wbuf_append(&cmd, chosenBrowser);
        wbuf_append(&cmd, L"\" --app=\"");
        wbuf_append(&cmd, fileUrl.buf);
        wbuf_append(&cmd, L"\" --window-size=920,760 --allow-file-access-from-files --autoplay-policy=no-user-gesture-required --user-data-dir=\"");
        wbuf_append(&cmd, profileDir);
        wbuf_append(&cmd, L"\"");
        if (wantFs) wbuf_append(&cmd, L" --start-fullscreen");

        STARTUPINFOW si;
        PROCESS_INFORMATION pi;
        ZeroMemory(&si, sizeof(si));
        ZeroMemory(&pi, sizeof(pi));
        si.cb = sizeof(si);

        if (CreateProcessW(chosenBrowser, cmd.buf, NULL, NULL, FALSE, 0, NULL, NULL, &si, &pi)) {
            if (isRecomp) {
                WaitForSingleObject(pi.hProcess, INFINITE);
            }
            CloseHandle(pi.hProcess);
            CloseHandle(pi.hThread);
        } else {
            ShellExecuteW(NULL, L"open", appHtml, NULL, NULL, SW_SHOWNORMAL);
        }
        free(cmd.buf);
    } else {
        ShellExecuteW(NULL, L"open", appHtml, NULL, NULL, SW_SHOWNORMAL);
    }

    free(fileUrl.buf);
    free(query.buf);
    return 0;
}
