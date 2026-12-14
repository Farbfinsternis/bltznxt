#ifndef BLITZNEXT_BB_SOUND_H
#define BLITZNEXT_BB_SOUND_H

#include <SDL3/SDL.h>
#include <iostream>
#include <string>
#include <cwchar>       // wcstoull - Laenge des MIDI-Stuecks (BUG-222)
#include <cctype>
#include "bb_sdl.h"    // bb_sdl_ensure_(), bb_sdl_initialized_, bb_audio_update_hook_
#include "bb_string.h" // bbString
#include "bb_path.h"    // Dateinamen ANSI <-> Pfad/UTF-8 (BUG-202)
#ifdef _WIN32
#include <mmsystem.h>   // mciSendStringW - MIDI (BUG-216)
#endif
#include <algorithm>
#include <vector>
#include <cstring>
#include <cstdio>

// ---- dr_mp3 (single-header MP3 decoder, public domain, David Reid) ----
// Mit fertig uebersetzter Laufzeit steckt die Implementierung in
// bb_thirdparty.cpp (SPEED.md, S1); hier dann nur die Deklarationen.
#ifndef BB_PREBUILT_RUNTIME
#define DR_MP3_IMPLEMENTATION
#endif
#include "../thirdparty/dr_libs/dr_mp3.h"

// ---- stb_vorbis (single-file OGG Vorbis decoder, public domain, Sean Barrett) ----
#ifdef BB_PREBUILT_RUNTIME
#define STB_VORBIS_HEADER_ONLY
#endif
#include "../thirdparty/stb/stb_vorbis.c"
// stb_vorbis leaks single-char macros L/C/R (channel routing flags) — undefine
// them immediately so they don't corrupt stb_image.h which uses L as a variable.
#undef L
#undef C
#undef R

// ---- Audio device and mixer ----
//
// Blitz3D spielt ueber FMOD, das jeden Kanal selbst mischt: Lautstaerke,
// Panorama, Tonhoehe und fuer 3D-Klaenge Entfernung und Richtung. SDL3 kennt
// kein Panorama; deshalb mischt BLTZNXT selbst. Jeder Kanal ist ein
// SDL_AudioStream, der den Klang in das Mischformat (float, Stereo) wandelt
// und dabei Tonhoehe (Frequenzverhaeltnis) und Lautstaerke (Gain) anwendet.
// Diese Stroeme haengen an keinem Geraet; der Rueckruf des Ausgabestroms
// holt sich aus jedem so viel, wie das Geraet braucht, legt das Panorama an
// und addiert alles.
//
// Der Rueckruf laeuft im Audio-Thread. Alles, was einen Kanal anlegt,
// freigibt oder an Panorama und Pause dreht, haelt bb_snd_lock_.

inline SDL_AudioDeviceID bb_snd_dev_  = 0;        // != 0: Klang ist bereit
inline SDL_AudioSpec     bb_snd_spec_ = {};       // Mischformat
inline SDL_AudioStream*  bb_snd_out_  = nullptr;  // Ausgabestrom am Geraet
inline SDL_Mutex*        bb_snd_lock_ = nullptr;

struct bb_SndLock_ {
  bb_SndLock_()  { if (bb_snd_lock_) SDL_LockMutex(bb_snd_lock_); }
  ~bb_SndLock_() { if (bb_snd_lock_) SDL_UnlockMutex(bb_snd_lock_); }
};

// ---- Sound and channel banks ----

// Blitz3D kennt keine Grenze fuer geladene Klaenge und gab bei 100 Kanaelen
// zugleich jedem eine Nummer (gemessen 2026-12-14). Hier waren es 63 Klaenge
// und 31 Kanaele; ab dem 64. LoadSound kam 0 (BUG-256). Feste Felder, weil der
// Audio-Thread darin liest - wachsen wuerde sie unter ihm verschieben.
inline constexpr int BB_MAX_SOUNDS   = 4096;
inline constexpr int BB_MAX_CHANNELS = 256;

struct bb_Sound_ {
  Uint8*        data  = nullptr;
  Uint32        len   = 0;
  SDL_AudioSpec spec  = {};
  float         vol   = 1.0f;   // default volume for new channels (0.0–1.0)
  float         pan   = 0.0f;   // default pan  (-1=left, 0=center, 1=right)
  float         pitch = 0.0f;   // default pitch in Hz (0 = use native freq)
  bool          is3d  = false;  // mit Load3DSound geladen: EmitSound verortet ihn
  bool          loop  = false;  // LoopSound: jeder neue Kanal wiederholt
};

struct bb_Channel_ {
  SDL_AudioStream* stream  = nullptr;
  int              snd_id  = 0;
  bool             looping = false;
  bool             paused  = false;
  float            gain    = 1.0f;   // Lautstaerke des Programms (ChannelVolume)
  float            pan     = 0.0f;   // Panorama des Programms (ChannelPan), -1..1
  float            ratio   = 1.0f;   // Tonhoehe des Programms als Frequenzverhaeltnis
  // 3D (EmitSound): vom Listener aus berechnet, bb_listener.h
  bool             is3d    = false;
  float            gain3d  = 1.0f;
  float            pan3d   = 0.0f;
  float            doppler = 1.0f;
  unsigned         serial  = 0;      // unterscheidet Kanaele im selben Platz
};

inline bb_Sound_   bb_snd_sounds_[BB_MAX_SOUNDS]     = {};
inline unsigned    bb_snd_serial_ = 0;
inline bb_Channel_ bb_snd_channels_[BB_MAX_CHANNELS] = {};

// Kanalnummer fuer das Programm: Platz in den unteren 8 Bit, darueber die
// laufende Nummer des Abspielens (serial). Eine Nummer gilt nur, solange ihr
// Klang den Platz haelt; danach meldet ChannelPlaying 0, und StopChannel &
// Co. treffen keinen neuen Klang im selben Platz (BUG-236). Im Original
// vergibt gxAudio 4096 Kanalobjekte reihum, und FMOD zaehlt in den oberen
// Bits der Kanalnummer mit. Der MIDI-Kanal 0x10000 hat Platz 0 und kollidiert
// nie.
inline constexpr int      BB_SND_SLOT_BITS_  = 8;
inline constexpr unsigned BB_SND_SERIAL_MAX_ = (1u << (31 - BB_SND_SLOT_BITS_)) - 1;
static_assert(BB_MAX_CHANNELS <= (1 << BB_SND_SLOT_BITS_), "Platz passt nicht in die Kanalnummer");

inline int bb_snd_handle_(int slot) {
  return (int)(bb_snd_channels_[slot].serial << BB_SND_SLOT_BITS_) | slot;
}

// Platz einer Kanalnummer, 0 wenn sie keinem laufenden Kanal (mehr) gehoert.
inline int bb_snd_slot_(int h) {
  if (h <= 0) return 0;
  const int slot = h & ((1 << BB_SND_SLOT_BITS_) - 1);
  if (slot < 1 || slot >= BB_MAX_CHANNELS) return 0;
  const bb_Channel_& c = bb_snd_channels_[slot];
  return c.stream && c.serial == ((unsigned)h >> BB_SND_SLOT_BITS_) ? slot : 0;
}

// Lautstaerke und Tonhoehe eines Kanals an seinen Strom geben: die des
// Programms mal die aus 3D.
inline void bb_snd_apply_(int ch) {
  bb_Channel_& c = bb_snd_channels_[ch];
  if (!c.stream) return;
  SDL_SetAudioStreamGain(c.stream, c.gain * (c.is3d ? c.gain3d : 1.0f));
  SDL_SetAudioStreamFrequencyRatio(c.stream, c.ratio * (c.is3d ? c.doppler : 1.0f));
}

// Das Frequenzverhaeltnis fuer `hz` (0 = die eigene Frequenz des Klangs).
inline float bb_snd_ratio_(int snd, float hz) {
  const float orig = (float)bb_snd_sounds_[snd].spec.freq;
  return (hz > 0.0f && orig > 0.0f) ? hz / orig : 1.0f;
}

inline void bb_snd_free_channel_(int ch) {
  bb_SndLock_ lock;
  if (bb_snd_channels_[ch].stream) SDL_DestroyAudioStream(bb_snd_channels_[ch].stream);
  bb_snd_channels_[ch] = bb_Channel_{};
}

// Ein Kanal ist fertig, wenn er nicht wiederholt und nichts mehr zu hoeren hat.
inline bool bb_snd_done_(const bb_Channel_& c) {
  return c.stream && !c.looping && SDL_GetAudioStreamAvailable(c.stream) <= 0;
}

// Der Rueckruf des Ausgabestroms: alle Kanaele mischen.
//
// Panorama wie ein Balance-Regler: in der Mitte beide Seiten voll, zur einen
// Seite hin wird die andere leiser, ganz aussen ist sie still. So klingt ein
// Klang ohne Panorama so laut wie vorher, als jeder Kanal direkt ins Geraet
// lief.
inline void SDLCALL bb_snd_mix_(void*, SDL_AudioStream* out, int additional, int) {
  if (additional <= 0) return;
  const int n = additional / (int)sizeof(float);          // Werte, je Bild zwei
  static thread_local std::vector<float> mix, tmp;
  mix.assign((size_t)n, 0.0f);
  tmp.resize((size_t)n);
  {
    bb_SndLock_ lock;
    for (int i = 1; i < BB_MAX_CHANNELS; ++i) {
      bb_Channel_& c = bb_snd_channels_[i];
      if (!c.stream || c.paused) continue;
      if (c.looping) {
        const bb_Sound_& s = bb_snd_sounds_[c.snd_id];
        if (s.data && SDL_GetAudioStreamQueued(c.stream) < (int)s.len)
          SDL_PutAudioStreamData(c.stream, s.data, (int)s.len);
      }
      const int got = SDL_GetAudioStreamData(c.stream, tmp.data(), n * (int)sizeof(float));
      if (got <= 0) continue;
      const float p = c.is3d ? c.pan3d : c.pan;
      const float l = p > 0.0f ? 1.0f - std::min(p, 1.0f) : 1.0f;
      const float r = p < 0.0f ? 1.0f + std::max(p, -1.0f) : 1.0f;
      const int m = got / (int)sizeof(float);
      for (int k = 0; k + 1 < m; k += 2) {
        mix[(size_t)k]     += tmp[(size_t)k] * l;
        mix[(size_t)k + 1] += tmp[(size_t)k + 1] * r;
      }
    }
  }
  SDL_PutAudioStreamData(out, mix.data(), n * (int)sizeof(float));
}

// ---- Lifecycle ----

// Lazily initialise SDL audio subsystem and open the default playback device.
// Separate from bb_sdl_ensure_() so that programs without sound pay no cost.
inline void bb_snd_ensure_() {
  if (bb_snd_dev_) return;
  bb_sdl_ensure_();
  if (!bb_sdl_initialized_) return;
  if (!SDL_InitSubSystem(SDL_INIT_AUDIO)) {
    std::cerr << "[runtime] SDL audio init failed: " << SDL_GetError() << "\n";
    return;
  }
  SDL_AudioSpec want{};
  want.format   = SDL_AUDIO_F32;
  want.channels = 2;
  want.freq     = 48000;
  SDL_AudioDeviceID dev = SDL_OpenAudioDevice(SDL_AUDIO_DEVICE_DEFAULT_PLAYBACK, nullptr);
  if (dev) {
    // Mit der Frequenz des Geraets mischen, dann wandelt SDL nicht noch einmal.
    SDL_AudioSpec have{};
    if (SDL_GetAudioDeviceFormat(dev, &have, nullptr) && have.freq > 0) want.freq = have.freq;
    SDL_CloseAudioDevice(dev);
  }
  bb_snd_lock_ = SDL_CreateMutex();
  bb_snd_out_ = SDL_OpenAudioDeviceStream(SDL_AUDIO_DEVICE_DEFAULT_PLAYBACK, &want,
                                          bb_snd_mix_, nullptr);
  if (!bb_snd_out_) {
    std::cerr << "[runtime] SDL_OpenAudioDeviceStream failed: " << SDL_GetError() << "\n";
    SDL_DestroyMutex(bb_snd_lock_);
    bb_snd_lock_ = nullptr;
    SDL_QuitSubSystem(SDL_INIT_AUDIO);
    return;
  }
  bb_snd_spec_ = want;
  bb_snd_dev_  = SDL_GetAudioStreamDevice(bb_snd_out_);
  SDL_ResumeAudioStreamDevice(bb_snd_out_);
}

// Tear down all channels, free all sound buffers, close the audio device.
inline void bb_snd_quit_() {
  if (bb_snd_out_) {
    SDL_DestroyAudioStream(bb_snd_out_);   // haelt auch den Rueckruf an
    bb_snd_out_ = nullptr;
  }
  for (int i = 1; i < BB_MAX_CHANNELS; ++i) {
    if (bb_snd_channels_[i].stream) SDL_DestroyAudioStream(bb_snd_channels_[i].stream);
    bb_snd_channels_[i] = bb_Channel_{};
  }
  for (int i = 1; i < BB_MAX_SOUNDS; ++i) {
    if (bb_snd_sounds_[i].data) {
      SDL_free(bb_snd_sounds_[i].data);
      bb_snd_sounds_[i] = bb_Sound_{};
    }
  }
  if (bb_snd_dev_) {
    SDL_QuitSubSystem(SDL_INIT_AUDIO);
    bb_snd_dev_ = 0;
  }
  if (bb_snd_lock_) {
    SDL_DestroyMutex(bb_snd_lock_);
    bb_snd_lock_ = nullptr;
  }
}

// ---- One-shot cleanup (called via hook) ----
//
// Called from bb_PollEvents() every frame via bb_audio_update_hook_: a
// one-shot channel that has played out is released. Looping channels are
// refilled by the mixer itself.

// ---- MIDI (BUG-216) ----
//
// FMOD spielt im Original MIDI-Dateien ueber PlayMusic (FMUSIC). SDL kann das
// nicht; unter Windows uebernimmt der MCI-Sequencer mit dem eingebauten
// Synthesizer. Es gibt einen MIDI-Kanal mit eigener Nummer ausserhalb der
// Klangkanaele. Lautstaerke, Panorama und Tonhoehe wirken darauf nicht.
//
// Wiederholung (BUG-235, gemessen an Blitz3D 1.108 mit Pegelmesser): Blitz3D
// wiederholt ein Stueck hoerbar, ChannelPlaying meldet aber nach dem ersten
// Durchlauf 0 (MusicChannel::isPlaying = !FMUSIC_IsFinished). BlitzPlus
// wiederholt nur mit Flag 1 (FMUSIC_SetLooping) und meldet laufend, solange
// das Stueck spielt (FMUSIC_IsPlaying). Das Wiederholen erledigt
// bb_snd_update_.
inline constexpr int BB_MIDI_CH_ = 0x10000;
inline bool bb_midi_on_     = false;
inline bool bb_midi_paused_ = false;
inline bool bb_midi_loop_   = true;    // nach dem Ende von vorn
inline bool bb_midi_b3d_    = true;    // ChannelPlaying wie Blitz3D
inline int  bb_midi_passes_ = 0;       // abgeschlossene Durchlaeufe
// Eine MCI-Abfrage kostet etwa 10 ms. bb_snd_update_ laeuft bei jedem Abholen
// der Ereignisse (jedes KeyHit, jedes Flip); die Musik in Games/wing_ring
// bremste das Menue so auf 20 Bilder je Sekunde (BUG-222). Gefragt wird
// deshalb erst, wenn das Stueck nach seiner Laenge zu Ende sein muesste.
inline Uint64 bb_midi_len_ms_   = 0;   // 0 = Laenge unbekannt
inline Uint64 bb_midi_due_ms_   = 0;   // naechste Abfrage
inline Uint64 bb_midi_pause_ms_ = 0;

inline bool bb_midi_cmd_(const std::wstring &c, std::wstring *ret = nullptr) {
#ifdef _WIN32
  wchar_t buf[128] = {};
  const MCIERROR e = mciSendStringW(c.c_str(), buf, 127, nullptr);
  if (ret) *ret = buf;
  return e == 0;
#else
  (void)c; (void)ret;
  return false;
#endif
}

inline bool bb_midi_playing_() {
  std::wstring mode;
  return bb_midi_on_ && bb_midi_cmd_(L"status bb_midi mode", &mode) && mode == L"playing";
}

inline void bb_midi_stop_() {
  if (!bb_midi_on_) return;
  bb_midi_cmd_(L"stop bb_midi");
  bb_midi_cmd_(L"close bb_midi");
  bb_midi_on_ = bb_midi_paused_ = false;
}

inline int bb_midi_play_(const bbString &file, bool loop, bool b3d, bool paused) {
  bb_midi_stop_();
  bb_midi_loop_   = loop;
  bb_midi_b3d_    = b3d;
  bb_midi_passes_ = 0;
#ifdef _WIN32
  const std::wstring f = bb_wide_from_(file, CP_ACP);
  if (!bb_midi_cmd_(L"open \"" + f + L"\" type sequencer alias bb_midi")) {
    std::cerr << "[runtime] PlayMusic: cannot play MIDI file '" << file << "'\n";
    return 0;
  }
  std::wstring len;
  bb_midi_len_ms_ = 0;
  if (bb_midi_cmd_(L"set bb_midi time format milliseconds") &&
      bb_midi_cmd_(L"status bb_midi length", &len))
    bb_midi_len_ms_ = static_cast<Uint64>(std::wcstoull(len.c_str(), nullptr, 10));
  if (!bb_midi_cmd_(L"play bb_midi from 0")) {
    bb_midi_cmd_(L"close bb_midi");
    std::cerr << "[runtime] PlayMusic: cannot play MIDI file '" << file << "'\n";
    return 0;
  }
  bb_midi_due_ms_ = SDL_GetTicks() + (bb_midi_len_ms_ ? bb_midi_len_ms_ : 500);
  bb_midi_on_ = true;
  if (paused) {   // BlitzPlus Flag 2: erst ResumeChannel spielt
    bb_midi_cmd_(L"pause bb_midi");
    bb_midi_paused_   = true;
    bb_midi_pause_ms_ = SDL_GetTicks();
  }
  return BB_MIDI_CH_;
#else
  std::cerr << "[runtime] PlayMusic: MIDI is only supported on Windows\n";
  return 0;
#endif
}

inline void bb_midi_update_() {
  // MIDI-Musik wiederholen, wenn sie zu Ende ist; MCI erst fragen, wenn es
  // so weit sein muss (BUG-222). Ohne Wiederholung bleibt das Stueck stehen
  // (BlitzPlus ohne Flag 1, BUG-235).
  if (bb_midi_on_ && !bb_midi_paused_ && (bb_midi_loop_ || bb_midi_passes_ == 0)) {
    const Uint64 now = SDL_GetTicks();
    if (now >= bb_midi_due_ms_) {
      if (!bb_midi_playing_()) {
        ++bb_midi_passes_;
        if (bb_midi_loop_) bb_midi_cmd_(L"play bb_midi from 0");
        bb_midi_due_ms_ = now + (bb_midi_len_ms_ ? bb_midi_len_ms_ : 500);
      } else {
        bb_midi_due_ms_ = now + (bb_midi_len_ms_ ? 100 : 500);
      }
    }
  }
}

// ChannelPlaying fuer den MIDI-Kanal (siehe oben). Fragt selbst nach, damit
// eine Schleife, die nur ChannelPlaying abfragt, das Ende auch sieht.
inline bool bb_midi_channel_playing_() {
  bb_midi_update_();
  return bb_midi_on_ && (bb_midi_passes_ == 0 || (bb_midi_loop_ && !bb_midi_b3d_));
}

inline void bb_snd_update_() {
  bb_midi_update_();
  if (!bb_snd_dev_) return;
  for (int i = 1; i < BB_MAX_CHANNELS; ++i)
    if (bb_snd_done_(bb_snd_channels_[i]) && !bb_snd_channels_[i].paused)
      bb_snd_free_channel_(i);
}

// Register bb_snd_update_ with the SDL event pump hook at startup.
// The inline bool ensures exactly one registration per program.
inline const bool bb_snd_hook_reg_ = (bb_audio_update_hook_ = bb_snd_update_, true);

// Angehaltenes Programm (Fenster ohne Fokus, BUG-208): der Ton steht wie bei
// pauseAudio im Original und laeuft danach an derselben Stelle weiter.
inline void bb_snd_pause_all_(bool pause) {
  // MIDI spielt an SDL vorbei; eine Musik, die schon stand, bleibt stehen
  static bool midi = false;
  if (pause && bb_midi_on_ && !bb_midi_paused_) {
    bb_PauseChannel(BB_MIDI_CH_);
    midi = true;
  } else if (!pause && midi) {
    bb_ResumeChannel(BB_MIDI_CH_);
    midi = false;
  }
  if (!bb_snd_out_) return;
  if (pause) SDL_PauseAudioStreamDevice(bb_snd_out_);
  else       SDL_ResumeAudioStreamDevice(bb_snd_out_);
}
inline const bool bb_snd_pause_reg_ = (bb_audio_pause_hook_ = bb_snd_pause_all_, true);

// ---- Sound API ----

// Internal: detect file extension (lowercase, no dot).
inline std::string bb_snd_ext_(const std::string& path) {
  auto dot = path.rfind('.');
  if (dot == std::string::npos) return "";
  std::string ext = path.substr(dot + 1);
  for (auto& c : ext) c = (char)std::tolower((unsigned char)c);
  return ext;
}

// Internal: load OGG Vorbis via stb_vorbis; decodes to int16 PCM.
// Returns a free sound slot index (1-based), 0 on failure.
inline int bb_load_ogg_(const char* path) {
  int channels = 0, sample_rate = 0;
  short* pcm = nullptr;
  int samples = stb_vorbis_decode_filename(bb_os_path_(path).c_str(), &channels, &sample_rate, &pcm);
  if (samples < 0 || !pcm) {
    std::cerr << "[runtime] PlayMusic/LoadSound: failed to decode OGG: " << path << "\n";
    return 0;
  }
  Uint32 len = (Uint32)(samples * channels * sizeof(short));
  Uint8* buf = (Uint8*)SDL_malloc(len);
  if (!buf) { free(pcm); return 0; }
  memcpy(buf, pcm, len);
  free(pcm);

  SDL_AudioSpec spec{};
  spec.format   = SDL_AUDIO_S16LE;
  spec.channels = channels;
  spec.freq     = sample_rate;

  for (int i = 1; i < BB_MAX_SOUNDS; ++i) {
    if (!bb_snd_sounds_[i].data) {
      bb_snd_sounds_[i] = bb_Sound_{ buf, len, spec };
      return i;
    }
  }
  SDL_free(buf);
  return 0;
}

// Internal: decoded MP3 frames (float32) into a free sound slot.
inline int bb_store_mp3_pcm_(float* pcm, drmp3_uint64 frameCount, const drmp3_config& cfg);

// Internal: load MP3 via dr_mp3; decodes to float32 PCM.
// Returns a free sound slot index (1-based), 0 on failure.
inline int bb_load_mp3_(const char* path) {
  drmp3_config cfg{};
  drmp3_uint64 frameCount = 0;
  float* pcm = drmp3_open_file_and_read_pcm_frames_f32(bb_os_path_(path).c_str(), &cfg, &frameCount, nullptr);
  if (!pcm) {
    std::cerr << "[runtime] PlayMusic/LoadSound: failed to decode MP3: " << path << "\n";
    return 0;
  }
  return bb_store_mp3_pcm_(pcm, frameCount, cfg);
}

// Eine WAV-Datei kann MP3-Daten tragen (Formatkennung 0x55 im fmt-Block) -
// FMOD spielt das im Original, SDL_LoadWAV nicht (samples/Hi-Toro/Death Island,
// snd/txstorm.wav; BUG-216). Dann die Daten aus dem data-Block mit dr_mp3
// entpacken. -1 = keine solche Datei (weiter mit SDL_LoadWAV).
inline int bb_load_wav_mp3_(const bbString& file) {
  std::FILE* f = std::fopen(bb_os_path_(file).c_str(), "rb");
  if (!f) return -1;
  std::vector<uint8_t> d;
  {
    uint8_t buf[65536];
    size_t n;
    while ((n = std::fread(buf, 1, sizeof buf, f)) > 0) d.insert(d.end(), buf, buf + n);
  }
  std::fclose(f);
  if (d.size() < 12 || std::memcmp(d.data(), "RIFF", 4) || std::memcmp(d.data() + 8, "WAVE", 4)) return -1;
  int tag = -1;
  size_t data_at = 0, data_len = 0;
  for (size_t i = 12; i + 8 <= d.size();) {
    const uint32_t len = d[i + 4] | (d[i + 5] << 8) | (d[i + 6] << 16) | (uint32_t(d[i + 7]) << 24);
    if (!std::memcmp(&d[i], "fmt ", 4) && i + 10 <= d.size()) tag = d[i + 8] | (d[i + 9] << 8);
    if (!std::memcmp(&d[i], "data", 4)) { data_at = i + 8; data_len = std::min<size_t>(len, d.size() - data_at); }
    i += 8 + len + (len & 1);
  }
  if (tag != 0x55 || !data_len) return -1;
  drmp3_config cfg{};
  drmp3_uint64 frameCount = 0;
  float* pcm = drmp3_open_memory_and_read_pcm_frames_f32(&d[data_at], data_len, &cfg, &frameCount, nullptr);
  if (!pcm) {
    std::cerr << "[runtime] LoadSound: failed to decode MP3 data in '" << file << "'\n";
    return 0;
  }
  return bb_store_mp3_pcm_(pcm, frameCount, cfg);
}

inline int bb_store_mp3_pcm_(float* pcm, drmp3_uint64 frameCount, const drmp3_config& cfg) {
  Uint32 len = (Uint32)(frameCount * cfg.channels * sizeof(float));
  Uint8* buf = (Uint8*)SDL_malloc(len);
  if (!buf) { drmp3_free(pcm, nullptr); return 0; }
  memcpy(buf, pcm, len);
  drmp3_free(pcm, nullptr);

  SDL_AudioSpec spec{};
  spec.format   = SDL_AUDIO_F32LE;
  spec.channels = (int)cfg.channels;
  spec.freq     = (int)cfg.sampleRate;

  for (int i = 1; i < BB_MAX_SOUNDS; ++i) {
    if (!bb_snd_sounds_[i].data) {
      bb_snd_sounds_[i] = bb_Sound_{ buf, len, spec };
      return i;
    }
  }
  SDL_free(buf);
  return 0;
}

// Load a sound file (WAV or MP3); returns a sound handle (1-based, 0 on failure).
int bb_LoadSound(const bbString& file) {
  bb_snd_ensure_();
  if (!bb_snd_dev_) return 0;

  std::string ext = bb_snd_ext_(file);

  if (ext == "mp3")       return bb_load_mp3_(file.c_str());
  if (ext == "ogg")       return bb_load_ogg_(file.c_str());

  // WAV (and any format SDL_LoadWAV supports); MP3 im WAV-Behaelter vorher
  const int wm = bb_load_wav_mp3_(file);
  if (wm >= 0) return wm;
  for (int i = 1; i < BB_MAX_SOUNDS; ++i) {
    if (!bb_snd_sounds_[i].data) {
      SDL_AudioSpec spec{};
      Uint8*  buf = nullptr;
      Uint32  len = 0;
      if (!SDL_LoadWAV(bb_sdl_path_(file).c_str(), &spec, &buf, &len)) {   // SDL will UTF-8 (BUG-202)
        std::cerr << "[runtime] LoadSound: SDL_LoadWAV failed for '" << file << "': "
                  << SDL_GetError() << "\n";
        return 0;
      }
      bb_snd_sounds_[i] = bb_Sound_{ buf, len, spec };
      return i;
    }
  }
  return 0;
}

// Load a sound file for 3D playback: like LoadSound, but EmitSound places it
// in space (bb_listener.h). PlaySound and LoopSound play it as usual. FMOD
// laedt ihn im Original als Mono (FSOUND_FORCEMONO); hier bleibt er, wie er
// ist - das Panorama gilt fuer beide Seiten gleich.
int bb_Load3DSound(const bbString& file) {
  const int snd = bb_LoadSound(file);
  if (snd) bb_snd_sounds_[snd].is3d = true;
  return snd;
}

// Free a sound and stop any channels currently playing it.
void bb_FreeSound(int snd) {
  if (snd < 1 || snd >= BB_MAX_SOUNDS || !bb_snd_sounds_[snd].data) return;
  for (int i = 1; i < BB_MAX_CHANNELS; ++i)
    if (bb_snd_channels_[i].snd_id == snd && bb_snd_channels_[i].stream)
      bb_snd_free_channel_(i);
  SDL_free(bb_snd_sounds_[snd].data);
  bb_snd_sounds_[snd] = bb_Sound_{};
}

// Internal: play sound once (loop=false) or loop forever (loop=true).
// Reuses the first finished one-shot slot; returns channel handle, 0 on failure.
// PlaySound nimmt die Wiederholung vom Klang (LoopSound). PlayMusic spielt
// einmal und startet auf Wunsch pausiert (BUG-235).
inline int bb_play_sound_(int snd, bool loop, bool paused = false) {
  bb_snd_ensure_();
  if (!bb_snd_dev_ || snd < 1 || snd >= BB_MAX_SOUNDS ||
      !bb_snd_sounds_[snd].data) return 0;
  // Find a free or finished slot
  int slot = 0;
  for (int i = 1; i < BB_MAX_CHANNELS; ++i) {
    if (!bb_snd_channels_[i].stream) { slot = i; break; }
    if (bb_snd_done_(bb_snd_channels_[i]) && !bb_snd_channels_[i].paused) {
      bb_snd_free_channel_(i);
      slot = i;
      break;
    }
  }
  if (!slot) return 0;
  const bb_Sound_& sd = bb_snd_sounds_[snd];
  SDL_AudioStream* s = SDL_CreateAudioStream(&sd.spec, &bb_snd_spec_);
  if (!s) return 0;
  SDL_PutAudioStreamData(s, sd.data, (int)sd.len);
  if (!loop) SDL_FlushAudioStream(s);   // signal: no more data for one-shot
  bb_Channel_ c{};
  c.stream  = s;
  c.snd_id  = snd;
  c.looping = loop;
  c.paused  = paused;
  c.gain    = sd.vol;
  c.pan     = sd.pan;
  c.ratio   = bb_snd_ratio_(snd, sd.pitch);
  c.serial  = bb_snd_serial_ = bb_snd_serial_ % BB_SND_SERIAL_MAX_ + 1;
  {
    bb_SndLock_ lock;
    bb_snd_channels_[slot] = c;
  }
  bb_snd_apply_(slot);
  return bb_snd_handle_(slot);
}

int bb_PlaySound(int snd) {
  const bool loop = snd >= 1 && snd < BB_MAX_SOUNDS && bb_snd_sounds_[snd].loop;
  return bb_play_sound_(snd, loop);
}

// LoopSound spielt nichts: es stellt den Klang auf Wiederholung, und jeder
// Kanal, den PlaySound oder EmitSound danach startet, wiederholt ihn bis
// StopChannel (bbaudio.cpp: sound->setLoop(true), FSOUND_LOOP_NORMAL am
// Sample, BUG-184). Eine Anweisung ohne Wert wie im Original (BUG-44).
void bb_LoopSound(int snd) {
  if (snd < 1 || snd >= BB_MAX_SOUNDS || !bb_snd_sounds_[snd].data) return;
  bb_snd_sounds_[snd].loop = true;
}

// Stop playback and release the channel slot immediately.
void bb_StopChannel(int ch) {
  if (ch == BB_MIDI_CH_) { bb_midi_stop_(); return; }
  if (!(ch = bb_snd_slot_(ch))) return;
  bb_snd_free_channel_(ch);
}

// ---- Channel control (M35) ----

// Pause: the mixer skips the channel, its position stays.
void bb_PauseChannel(int ch) {
  if (ch == BB_MIDI_CH_) {
    if (bb_midi_on_ && !bb_midi_paused_) {
      bb_midi_cmd_(L"pause bb_midi");
      bb_midi_paused_ = true;
      bb_midi_pause_ms_ = SDL_GetTicks();
    }
    return;
  }
  if (!(ch = bb_snd_slot_(ch))) return;
  bb_SndLock_ lock;
  bb_snd_channels_[ch].paused = true;
}

void bb_ResumeChannel(int ch) {
  if (ch == BB_MIDI_CH_) {
    if (bb_midi_on_ && bb_midi_paused_) {
      bb_midi_cmd_(L"resume bb_midi");
      bb_midi_paused_ = false;
      bb_midi_due_ms_ += SDL_GetTicks() - bb_midi_pause_ms_;   // die Pause verschiebt das Ende
    }
    return;
  }
  if (!(ch = bb_snd_slot_(ch))) return;
  bb_SndLock_ lock;
  bb_snd_channels_[ch].paused = false;
}

// Returns 1 while the channel has an active stream (playing or paused), 0 when done.
int bb_ChannelPlaying(int ch) {
  if (ch == BB_MIDI_CH_) return bb_midi_channel_playing_() ? 1 : 0;   // BUG-235
  if (!(ch = bb_snd_slot_(ch))) return 0;
  return !bb_snd_done_(bb_snd_channels_[ch]) ? 1 : 0;
}

// Volume: 0.0 (silent) to 1.0 (full).
void bb_ChannelVolume(int ch, float vol) {
  if (!(ch = bb_snd_slot_(ch))) return;
  bb_snd_channels_[ch].gain = vol;
  bb_snd_apply_(ch);
}

// Pan: -1.0 (left), 0.0 (center), 1.0 (right). Bei einem 3D-Kanal legt der
// Listener das Panorama fest.
void bb_ChannelPan(int ch, float pan) {
  if (!(ch = bb_snd_slot_(ch))) return;
  bb_SndLock_ lock;
  bb_snd_channels_[ch].pan = pan;
}

// Pitch: frequency in Hz.  Ratio = hz / original_src_freq.
// Die Frequenz ist im Original int ("ChannelPitch channel,pitch"); ein Float
// wandelt an der Aufrufgrenze wie bei jedem int-Parameter (BUG-62).
void bb_ChannelPitch(int ch, int hz) {
  if (!(ch = bb_snd_slot_(ch))) return;
  int snd = bb_snd_channels_[ch].snd_id;
  if (snd < 1 || snd >= BB_MAX_SOUNDS || hz <= 0) return;
  bb_snd_channels_[ch].ratio = bb_snd_ratio_(snd, (float)hz);
  bb_snd_apply_(ch);
}

// ---- Music (M36) ----
//
// A single background-music "track" on its own channel. bb_PlayMusic loads the
// file into a temporary sound slot and plays it once, like FMOD streams in the
// original (BUG-235). When a new track is started the old one is stopped first.
// PlayCDTrack is stub-only (CD audio is deprecated hardware).

inline int bb_snd_music_snd_ = 0;  // sound slot occupied by current music (0 = none)
inline int bb_snd_music_ch_  = 0;  // channel handle of the current music (0 = none)

// Stop and free the currently-playing music track (if any).
void bb_StopMusic() {
  bb_midi_stop_();
  if (bb_snd_music_ch_) {
    bb_StopChannel(bb_snd_music_ch_);   // nach StopChannel ungueltig, BUG-236
    bb_snd_music_ch_ = 0;
  }
  if (bb_snd_music_snd_) {
    bb_FreeSound(bb_snd_music_snd_);
    bb_snd_music_snd_ = 0;
  }
}

// Play a WAV, MP3, or OGG file as background music.
// Returns the channel handle (>0) on success, 0 on failure.
// MP3: dr_mp3 (bundled). OGG: stb_vorbis (bundled). WAV: SDL_LoadWAV.
//
// Blitz3D kennt nur `PlayMusic(file$)`, BlitzPlus `PlayMusic(file$[,flags])`
// mit 1 = Wiederholen, 2 = pausiert starten (audio.cpp). Ohne flags (-1) gilt
// Blitz3D (BUG-235, gemessen an 1.108):
//  - WAV/MP3/OGG laufen einmal (FSOUND_Stream_Open mit Modus 0), danach
//    meldet ChannelPlaying 0. BlitzPlus wertet bei Streams nur Flag 2 aus
//    (playStream), Flag 1 wiederholt dort keinen Stream.
//  - MIDI siehe bb_midi_play_: Blitz3D wiederholt, BlitzPlus nur mit Flag 1.
int bb_PlayMusic(const bbString& file, int flags) {
  bb_StopMusic();  // stop previous track first
  const bool b3d    = flags < 0;
  const bool paused = !b3d && (flags & 2);
  const std::string ext = bb_snd_ext_(file);
  if (ext == "mid" || ext == "midi" || ext == "rmi")   // BUG-216
    return bb_midi_play_(file, b3d || (flags & 1), b3d, paused);
  int snd = bb_LoadSound(file);
  if (!snd) return 0;
  int ch = bb_play_sound_(snd, false, paused);
  if (!ch) { bb_FreeSound(snd); return 0; }
  bb_snd_music_snd_ = snd;
  bb_snd_music_ch_  = ch;
  return ch;
}

// Returns 1 while music is playing (the channel has an active stream), else 0.
// Eine verklungene Musik gibt ihren Platz frei; ihre Nummer meldet dann 0
// (BUG-236).
int bb_MusicPlaying() {
  if (bb_midi_on_) return bb_midi_channel_playing_() ? 1 : 0;
  return bb_ChannelPlaying(bb_snd_music_ch_);
}

// CD audio is deprecated hardware — log a warning and do nothing.
// Der Modus ist optional und wird noch nicht ausgewertet - im Original
// `PlayCDTrack ( track[,mode] )` (BUG-44).
int bb_PlayCDTrack(int track, int mode) {
  (void)mode;
  (void)track;
  std::cerr << "[runtime] PlayCDTrack: CD audio is not supported\n";
  return 0;   // 0 = kein Track laeuft; die Referenz fuehrt den Befehl mit
              // Klammern und damit als Funktion mit int (BUG-44)
}

// ---- Sound-level defaults (applied when new channels are spawned) ----

void bb_SoundVolume(int snd, float vol) {
  if (snd < 1 || snd >= BB_MAX_SOUNDS || !bb_snd_sounds_[snd].data) return;
  bb_snd_sounds_[snd].vol = vol;
}

void bb_SoundPan(int snd, float pan) {
  if (snd < 1 || snd >= BB_MAX_SOUNDS || !bb_snd_sounds_[snd].data) return;
  bb_snd_sounds_[snd].pan = pan;
}

// Pitch in Hz; stored as default for future PlaySound/LoopSound calls.
// int wie im Original ("SoundPitch sound,pitch", BUG-62).
void bb_SoundPitch(int snd, int hz) {
  if (snd < 1 || snd >= BB_MAX_SOUNDS || !bb_snd_sounds_[snd].data) return;
  bb_snd_sounds_[snd].pitch = (float)hz;
}

#endif // BLITZNEXT_BB_SOUND_H
