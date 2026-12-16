/* Parsec's client (150-105c) opens the system's libavcodec itself and looks
 * up avcodec_close, which FFmpeg 8 removed (spec 025). This library is found
 * first, under the same name, only by Parsec (see /usr/bin/parsecd): it adds
 * that one function and takes every other from the real FFmpeg, which it
 * links as libavcodec-real.so.62. avcodec_free_context, which Parsec also
 * calls, still frees everything, so closing does nothing. */
struct AVCodecContext;
int avcodec_close(struct AVCodecContext *ctx);
int avcodec_close(struct AVCodecContext *ctx) { (void)ctx; return 0; }
