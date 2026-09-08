#include <vlc/libvlc.h>
#include <vlc/libvlc_media.h>
#include <vlc/libvlc_media_player.h>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

static libvlc_state_t g_state = libvlc_NothingSpecial;
static libvlc_time_t g_time = 0;
static libvlc_time_t g_length = 240000000;
static int g_volume = 85;
static int g_muted = 0;
static float g_rate = 1.0f;
static std::string g_error;
static std::string g_source;
static bool g_network = false;
static std::string g_device;
static std::vector<float> g_eq(10, 0.0f);
static float g_preamp = 0.0f;

libvlc_instance_t *libvlc_new(int, const char *const *) { return reinterpret_cast<libvlc_instance_t*>(0x1); }
void libvlc_release(libvlc_instance_t *) {}
const char *libvlc_get_version(void) { return "4.0.0-dev fake-integration-runtime"; }
const char *libvlc_errmsg(void) { return g_error.empty() ? nullptr : g_error.c_str(); }

libvlc_media_t *libvlc_media_new_path(const char *path) { g_source = path ? path : ""; g_network=false; return reinterpret_cast<libvlc_media_t*>(new int(1)); }
libvlc_media_t *libvlc_media_new_location(const char *mrl) { g_source = mrl ? mrl : ""; g_network=true; return reinterpret_cast<libvlc_media_t*>(new int(2)); }
void libvlc_media_release(libvlc_media_t *media) { delete reinterpret_cast<int*>(media); }

libvlc_media_player_t *libvlc_media_player_new(libvlc_instance_t *, const struct libvlc_media_player_cbs *, void *) { return reinterpret_cast<libvlc_media_player_t*>(0x2); }
void libvlc_media_player_release(libvlc_media_player_t *) {}
void libvlc_media_player_set_media(libvlc_media_player_t *, libvlc_media_t *) { g_time=0; g_state=libvlc_Stopped; }
int libvlc_media_player_play(libvlc_media_player_t *) { g_state=libvlc_Playing; return 0; }
void libvlc_media_player_set_pause(libvlc_media_player_t *, int paused) { g_state=paused ? libvlc_Paused : libvlc_Playing; }
int libvlc_media_player_stop_async(libvlc_media_player_t *) { g_state=libvlc_Stopped; return 0; }
bool libvlc_media_player_is_playing(libvlc_media_player_t *) { return g_state==libvlc_Playing; }
libvlc_state_t libvlc_media_player_get_state(libvlc_media_player_t *) { return g_state; }
libvlc_time_t libvlc_media_player_get_time(libvlc_media_player_t *) { return g_time; }
libvlc_time_t libvlc_media_player_get_length(libvlc_media_player_t *) { return g_length; }
double libvlc_media_player_get_position(libvlc_media_player_t *) { return g_length>0 ? static_cast<double>(g_time)/g_length : 0.0; }
int libvlc_media_player_set_time(libvlc_media_player_t *, libvlc_time_t time, bool) { g_time=time; return 0; }
int libvlc_media_player_set_rate(libvlc_media_player_t *, float rate) { g_rate=rate; return 0; }
float libvlc_media_player_get_rate(libvlc_media_player_t *) { return g_rate; }

int libvlc_audio_get_volume(libvlc_media_player_t *) { return g_volume; }
int libvlc_audio_set_volume(libvlc_media_player_t *, int volume) { g_volume=volume; return 0; }
int libvlc_audio_get_mute(libvlc_media_player_t *) { return g_muted; }
void libvlc_audio_set_mute(libvlc_media_player_t *, int muted) { g_muted=muted; }

libvlc_audio_output_device_t *libvlc_audio_output_device_enum(libvlc_media_player_t *) {
  auto *a = static_cast<libvlc_audio_output_device_t*>(std::calloc(1,sizeof(libvlc_audio_output_device_t)));
  auto *b = static_cast<libvlc_audio_output_device_t*>(std::calloc(1,sizeof(libvlc_audio_output_device_t)));
  a->psz_device = ::strdup("default"); a->psz_description = ::strdup("System Default"); a->p_next=b;
  b->psz_device = ::strdup("headphones"); b->psz_description = ::strdup("USB Headphones"); b->p_next=nullptr;
  return a;
}
void libvlc_audio_output_device_list_release(libvlc_audio_output_device_t *list) {
  while(list){ auto *next=list->p_next; std::free(list->psz_device); std::free(list->psz_description); std::free(list); list=next; }
}
int libvlc_audio_output_device_set(libvlc_media_player_t *, const char *id) { g_device=id?id:""; return 0; }

unsigned libvlc_audio_equalizer_get_band_count(void) { return 10; }
float libvlc_audio_equalizer_get_band_frequency(unsigned i) { static const float f[10]={31.25f,62.5f,125,250,500,1000,2000,4000,8000,16000}; return i<10?f[i]:-1.0f; }
libvlc_equalizer_t *libvlc_audio_equalizer_new(void) { g_eq.assign(10,0); g_preamp=0; return reinterpret_cast<libvlc_equalizer_t*>(0x3); }
void libvlc_audio_equalizer_release(libvlc_equalizer_t *) {}
int libvlc_audio_equalizer_set_preamp(libvlc_equalizer_t *, float v) { g_preamp=v; return 0; }
int libvlc_audio_equalizer_set_amp_at_index(libvlc_equalizer_t *, float v, unsigned i) { if(i>=g_eq.size()) return -1; g_eq[i]=v; return 0; }
int libvlc_media_player_set_equalizer(libvlc_media_player_t *, libvlc_equalizer_t *) { return 0; }
