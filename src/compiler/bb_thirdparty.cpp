// Fremdbibliotheken der Laufzeit, einmal uebersetzt (SPEED.md, Paket S1).
//
// blitzcc baut diese Datei in die fertige Laufzeit libbltzrt.a, die jedes
// Programm dazulinkt. Die Laufzeit-Header binden dieselben Bibliotheken dann
// nur als Deklarationen ein (mit -DBB_PREBUILT_RUNTIME); ohne den Schalter
// (blitzcc -monolithic, oder ein mit -c erzeugtes C++ allein uebersetzt)
// bringen sie die Implementierung wie frueher selbst mit.
//
// Die Schalter muessen zu denen in bb_image.h und bb_sound.h passen.

// ---- stb_image (public domain, Sean Barrett) ----
#define STB_IMAGE_IMPLEMENTATION
#define STBI_FAILURE_USERMSG       // human-readable error messages
#include "../thirdparty/stb/stb_image.h"

// ---- dr_mp3 (public domain, David Reid) ----
#define DR_MP3_IMPLEMENTATION
#include "../thirdparty/dr_libs/dr_mp3.h"

// ---- stb_vorbis (public domain, Sean Barrett) ----
#include "../thirdparty/stb/stb_vorbis.c"
