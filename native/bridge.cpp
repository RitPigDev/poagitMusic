#include <node_api.h>
#include <vlc/libvlc.h>
#include <vlc/libvlc_media.h>
#include <vlc/libvlc_media_player.h>

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <mutex>
#include <sstream>
#include <string>
#include <vector>

#ifdef _WIN32
#define NOMINMAX
#include <windows.h>
#else
#include <dlfcn.h>
#endif

namespace {

struct VlcApi {
  decltype(&libvlc_new) new_instance = nullptr;
  decltype(&libvlc_release) release_instance = nullptr;
  decltype(&libvlc_get_version) get_version = nullptr;
  decltype(&libvlc_errmsg) errmsg = nullptr;

  decltype(&libvlc_media_new_path) media_new_path = nullptr;
  decltype(&libvlc_media_new_location) media_new_location = nullptr;
  decltype(&libvlc_media_release) media_release = nullptr;

  decltype(&libvlc_media_player_new) player_new = nullptr;
  decltype(&libvlc_media_player_release) player_release = nullptr;
  decltype(&libvlc_media_player_set_media) player_set_media = nullptr;
  decltype(&libvlc_media_player_play) player_play = nullptr;
  decltype(&libvlc_media_player_set_pause) player_set_pause = nullptr;
  decltype(&libvlc_media_player_stop_async) player_stop = nullptr;
  decltype(&libvlc_media_player_is_playing) player_is_playing = nullptr;
  decltype(&libvlc_media_player_get_state) player_get_state = nullptr;
  decltype(&libvlc_media_player_get_time) player_get_time = nullptr;
  decltype(&libvlc_media_player_get_length) player_get_length = nullptr;
  decltype(&libvlc_media_player_get_position) player_get_position = nullptr;
  decltype(&libvlc_media_player_set_time) player_set_time = nullptr;
  decltype(&libvlc_media_player_set_rate) player_set_rate = nullptr;
  decltype(&libvlc_media_player_get_rate) player_get_rate = nullptr;

  decltype(&libvlc_audio_get_volume) audio_get_volume = nullptr;
  decltype(&libvlc_audio_set_volume) audio_set_volume = nullptr;
  decltype(&libvlc_audio_get_mute) audio_get_mute = nullptr;
  decltype(&libvlc_audio_set_mute) audio_set_mute = nullptr;
  decltype(&libvlc_audio_output_device_enum) device_enum = nullptr;
  decltype(&libvlc_audio_output_device_list_release) device_list_release = nullptr;
  decltype(&libvlc_audio_output_device_set) device_set = nullptr;

  decltype(&libvlc_audio_equalizer_get_band_count) eq_band_count = nullptr;
  decltype(&libvlc_audio_equalizer_get_band_frequency) eq_band_frequency = nullptr;
  decltype(&libvlc_audio_equalizer_new) eq_new = nullptr;
  decltype(&libvlc_audio_equalizer_release) eq_release = nullptr;
  decltype(&libvlc_audio_equalizer_set_preamp) eq_set_preamp = nullptr;
  decltype(&libvlc_audio_equalizer_set_amp_at_index) eq_set_amp = nullptr;
  decltype(&libvlc_media_player_set_equalizer) player_set_eq = nullptr;
};

#ifdef _WIN32
using LibraryHandle = HMODULE;
#else
using LibraryHandle = void*;
#endif

std::mutex g_mutex;
LibraryHandle g_library = nullptr;
#ifdef __APPLE__
LibraryHandle g_core_library = nullptr;
#endif
VlcApi g_vlc;
libvlc_instance_t* g_instance = nullptr;
libvlc_media_player_t* g_player = nullptr;
std::string g_last_error;
std::string g_loaded_library;

std::string NapiString(napi_env env, napi_value value) {
  size_t len = 0;
  if (napi_get_value_string_utf8(env, value, nullptr, 0, &len) != napi_ok) return {};
  std::string result(len, '\0');
  napi_get_value_string_utf8(env, value, result.data(), len + 1, &len);
  result.resize(len);
  return result;
}

napi_value JsString(napi_env env, const std::string& value) {
  napi_value out;
  napi_create_string_utf8(env, value.c_str(), value.size(), &out);
  return out;
}

napi_value JsBool(napi_env env, bool value) {
  napi_value out;
  napi_get_boolean(env, value, &out);
  return out;
}

napi_value JsNumber(napi_env env, double value) {
  napi_value out;
  napi_create_double(env, value, &out);
  return out;
}

void SetNamed(napi_env env, napi_value obj, const char* key, napi_value value) {
  napi_set_named_property(env, obj, key, value);
}

void SetError(const std::string& msg) {
  g_last_error = msg;
}

std::string VlcError(const std::string& prefix) {
  const char* detail = g_vlc.errmsg ? g_vlc.errmsg() : nullptr;
  if (!detail || !*detail) return prefix;
  return prefix + ": " + detail;
}

#ifdef _WIN32
std::wstring Utf8ToWide(const std::string& input) {
  if (input.empty()) return {};
  int size = MultiByteToWideChar(CP_UTF8, 0, input.data(), static_cast<int>(input.size()), nullptr, 0);
  std::wstring out(size, L'\0');
  MultiByteToWideChar(CP_UTF8, 0, input.data(), static_cast<int>(input.size()), out.data(), size);
  return out;
}
#endif

template<typename T>
bool LoadSymbol(T& target, const char* name) {
#ifdef _WIN32
  FARPROC sym = GetProcAddress(g_library, name);
  target = reinterpret_cast<T>(sym);
#else
  target = reinterpret_cast<T>(dlsym(g_library, name));
#endif
  if (!target) {
    SetError(std::string("Missing libVLC symbol: ") + name);
    return false;
  }
  return true;
}

void CloseLibrary() {
  if (g_library) {
#ifdef _WIN32
    FreeLibrary(g_library);
#else
    dlclose(g_library);
#endif
    g_library = nullptr;
  }
#ifdef __APPLE__
  if (g_core_library) {
    dlclose(g_core_library);
    g_core_library = nullptr;
  }
#endif
  g_loaded_library.clear();
}

bool LoadLibraryAt(const std::string& runtimePath) {
  std::vector<std::filesystem::path> candidates;
  std::filesystem::path root = std::filesystem::u8path(runtimePath);
#ifdef _WIN32
  candidates.push_back(root / "libvlc.dll");
  candidates.push_back(root / "bin" / "libvlc.dll");
#elif __APPLE__
  candidates.push_back(root / "libvlc.dylib");
  candidates.push_back(root / "lib" / "libvlc.dylib");
  candidates.push_back(root / "MacOS" / "lib" / "libvlc.dylib");
#else
  candidates.push_back(root / "libvlc.so");
  candidates.push_back(root / "lib" / "libvlc.so");
  candidates.push_back(root / "lib" / "libvlc.so.12");
#endif

  std::vector<std::string> loadErrors;
  for (const auto& candidate : candidates) {
    if (!std::filesystem::exists(candidate)) continue;
#ifdef _WIN32
    const std::wstring directory = candidate.parent_path().wstring();
    SetDllDirectoryW(directory.c_str());
    g_library = LoadLibraryExW(candidate.wstring().c_str(), nullptr, LOAD_WITH_ALTERED_SEARCH_PATH);
#elif __APPLE__
    // VLC's macOS build uses @rpath/libvlccore.dylib. Preload the sibling core
    // library globally so a relocatable poagitMusic runtime works even though
    // Electron itself does not carry VLC.app's LC_RPATH.
    const auto core = candidate.parent_path() / "libvlccore.dylib";
    if (std::filesystem::exists(core) && !g_core_library) {
      dlerror();
      g_core_library = dlopen(core.c_str(), RTLD_NOW | RTLD_GLOBAL);
      if (!g_core_library) {
        const char* detail = dlerror();
        loadErrors.push_back(core.u8string() + ": " + (detail ? detail : "dlopen failed"));
      }
    }
    dlerror();
    g_library = dlopen(candidate.c_str(), RTLD_NOW | RTLD_LOCAL);
#else
    dlerror();
    g_library = dlopen(candidate.c_str(), RTLD_NOW | RTLD_LOCAL);
#endif
    if (g_library) {
      g_loaded_library = candidate.u8string();
      return true;
    }
#ifndef _WIN32
    const char* detail = dlerror();
    loadErrors.push_back(candidate.u8string() + ": " + (detail ? detail : "dlopen failed"));
#endif
  }

#ifdef _WIN32
  g_library = LoadLibraryW(L"libvlc.dll");
#elif __APPLE__
  dlerror();
  g_library = dlopen("libvlc.dylib", RTLD_NOW | RTLD_LOCAL);
#else
  dlerror();
  g_library = dlopen("libvlc.so", RTLD_NOW | RTLD_LOCAL);
  if (!g_library) g_library = dlopen("libvlc.so.12", RTLD_NOW | RTLD_LOCAL);
#endif
  if (g_library) {
    g_loaded_library = "system";
    return true;
  }

#ifndef _WIN32
  const char* detail = dlerror();
  if (detail) loadErrors.push_back(std::string("system libVLC: ") + detail);
  std::ostringstream message;
  message << "Unable to load libVLC from runtime '" << runtimePath << "'";
  if (!loadErrors.empty()) {
    message << ". Attempts:";
    for (const auto& error : loadErrors) message << "\n - " << error;
  }
  SetError(message.str());
#else
  SetError("Unable to load libvlc.dll from the packaged runtime or system path");
#endif
  return false;
}

bool ResolveApi() {
#define LOAD(name, member) if (!LoadSymbol(g_vlc.member, name)) return false
  LOAD("libvlc_new", new_instance);
  LOAD("libvlc_release", release_instance);
  LOAD("libvlc_get_version", get_version);
  LOAD("libvlc_errmsg", errmsg);
  LOAD("libvlc_media_new_path", media_new_path);
  LOAD("libvlc_media_new_location", media_new_location);
  LOAD("libvlc_media_release", media_release);
  LOAD("libvlc_media_player_new", player_new);
  LOAD("libvlc_media_player_release", player_release);
  LOAD("libvlc_media_player_set_media", player_set_media);
  LOAD("libvlc_media_player_play", player_play);
  LOAD("libvlc_media_player_set_pause", player_set_pause);
  LOAD("libvlc_media_player_stop_async", player_stop);
  LOAD("libvlc_media_player_is_playing", player_is_playing);
  LOAD("libvlc_media_player_get_state", player_get_state);
  LOAD("libvlc_media_player_get_time", player_get_time);
  LOAD("libvlc_media_player_get_length", player_get_length);
  LOAD("libvlc_media_player_get_position", player_get_position);
  LOAD("libvlc_media_player_set_time", player_set_time);
  LOAD("libvlc_media_player_set_rate", player_set_rate);
  LOAD("libvlc_media_player_get_rate", player_get_rate);
  LOAD("libvlc_audio_get_volume", audio_get_volume);
  LOAD("libvlc_audio_set_volume", audio_set_volume);
  LOAD("libvlc_audio_get_mute", audio_get_mute);
  LOAD("libvlc_audio_set_mute", audio_set_mute);
  LOAD("libvlc_audio_output_device_enum", device_enum);
  LOAD("libvlc_audio_output_device_list_release", device_list_release);
  LOAD("libvlc_audio_output_device_set", device_set);
  LOAD("libvlc_audio_equalizer_get_band_count", eq_band_count);
  LOAD("libvlc_audio_equalizer_get_band_frequency", eq_band_frequency);
  LOAD("libvlc_audio_equalizer_new", eq_new);
  LOAD("libvlc_audio_equalizer_release", eq_release);
  LOAD("libvlc_audio_equalizer_set_preamp", eq_set_preamp);
  LOAD("libvlc_audio_equalizer_set_amp_at_index", eq_set_amp);
  LOAD("libvlc_media_player_set_equalizer", player_set_eq);
#undef LOAD
  return true;
}

void ShutdownUnlocked() {
  if (g_player) {
    if (g_vlc.player_stop) g_vlc.player_stop(g_player);
    if (g_vlc.player_release) g_vlc.player_release(g_player);
    g_player = nullptr;
  }
  if (g_instance) {
    if (g_vlc.release_instance) g_vlc.release_instance(g_instance);
    g_instance = nullptr;
  }
  g_vlc = {};
  CloseLibrary();
}

bool RequirePlayer(napi_env env) {
  if (g_player) return true;
  napi_throw_error(env, nullptr, "libVLC player is not initialized");
  return false;
}

napi_value Init(napi_env env, napi_callback_info info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  std::string runtimePath;
  if (argc > 0) {
    napi_valuetype type;
    napi_typeof(env, argv[0], &type);
    if (type == napi_string) runtimePath = NapiString(env, argv[0]);
  }

  if (g_player) return JsBool(env, true);
  g_last_error.clear();
  if (!LoadLibraryAt(runtimePath)) return JsBool(env, false);
  if (!ResolveApi()) {
    CloseLibrary();
    return JsBool(env, false);
  }

  g_instance = g_vlc.new_instance(0, nullptr);
  if (!g_instance) {
    SetError(VlcError("libvlc_new failed"));
    ShutdownUnlocked();
    return JsBool(env, false);
  }
  g_player = g_vlc.player_new(g_instance, nullptr, nullptr);
  if (!g_player) {
    SetError(VlcError("libvlc_media_player_new failed"));
    ShutdownUnlocked();
    return JsBool(env, false);
  }
  return JsBool(env, true);
}

napi_value Shutdown(napi_env env, napi_callback_info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  ShutdownUnlocked();
  napi_value undefined;
  napi_get_undefined(env, &undefined);
  return undefined;
}

napi_value LastError(napi_env env, napi_callback_info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  return JsString(env, g_last_error);
}

napi_value RuntimeInfo(napi_env env, napi_callback_info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  napi_value obj;
  napi_create_object(env, &obj);
  SetNamed(env, obj, "ready", JsBool(env, g_player != nullptr));
  SetNamed(env, obj, "library", JsString(env, g_loaded_library));
  const char* version = (g_vlc.get_version && g_library) ? g_vlc.get_version() : nullptr;
  SetNamed(env, obj, "version", JsString(env, version ? version : ""));
  SetNamed(env, obj, "error", JsString(env, g_last_error));
  return obj;
}

napi_value ResetPlayer(napi_env env, napi_callback_info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  if (!g_instance || !g_vlc.player_new) {
    napi_throw_error(env, nullptr, "libVLC instance is not initialized");
    return nullptr;
  }
  if (g_player) {
    if (g_vlc.player_stop) g_vlc.player_stop(g_player);
    if (g_vlc.player_release) g_vlc.player_release(g_player);
    g_player = nullptr;
  }
  g_player = g_vlc.player_new(g_instance, nullptr, nullptr);
  if (!g_player) {
    SetError(VlcError("libvlc_media_player_new failed while resetting output"));
    return JsBool(env, false);
  }
  return JsBool(env, true);
}

napi_value Load(napi_env env, napi_callback_info info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  if (!RequirePlayer(env)) return nullptr;
  size_t argc = 2;
  napi_value argv[2];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  if (argc < 1) {
    napi_throw_type_error(env, nullptr, "load(source, network) requires a source");
    return nullptr;
  }
  std::string source = NapiString(env, argv[0]);
  bool network = false;
  if (argc > 1) napi_get_value_bool(env, argv[1], &network);

  libvlc_media_t* media = network ? g_vlc.media_new_location(source.c_str()) : g_vlc.media_new_path(source.c_str());
  if (!media) {
    SetError(VlcError("Unable to create media"));
    return JsBool(env, false);
  }
  g_vlc.player_set_media(g_player, media);
  g_vlc.media_release(media);
  return JsBool(env, true);
}

napi_value Play(napi_env env, napi_callback_info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  if (!RequirePlayer(env)) return nullptr;
  int result = g_vlc.player_play(g_player);
  if (result != 0) SetError(VlcError("Playback failed"));
  return JsBool(env, result == 0);
}

napi_value SetPaused(napi_env env, napi_callback_info info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  if (!RequirePlayer(env)) return nullptr;
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  bool paused = true;
  if (argc) napi_get_value_bool(env, argv[0], &paused);
  g_vlc.player_set_pause(g_player, paused ? 1 : 0);
  return JsBool(env, true);
}

napi_value Stop(napi_env env, napi_callback_info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  if (!RequirePlayer(env)) return nullptr;
  return JsBool(env, g_vlc.player_stop(g_player) == 0);
}

napi_value Seek(napi_env env, napi_callback_info info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  if (!RequirePlayer(env)) return nullptr;
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  double seconds = 0;
  if (!argc || napi_get_value_double(env, argv[0], &seconds) != napi_ok) {
    napi_throw_type_error(env, nullptr, "seek(seconds) requires a number");
    return nullptr;
  }
  const libvlc_time_t micros = static_cast<libvlc_time_t>(std::max(0.0, seconds) * 1000000.0);
  return JsBool(env, g_vlc.player_set_time(g_player, micros, false) == 0);
}

napi_value SetRate(napi_env env, napi_callback_info info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  if (!RequirePlayer(env)) return nullptr;
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  double rate = 1.0;
  if (!argc || napi_get_value_double(env, argv[0], &rate) != napi_ok) {
    napi_throw_type_error(env, nullptr, "setRate(rate) requires a number");
    return nullptr;
  }
  return JsBool(env, g_vlc.player_set_rate(g_player, static_cast<float>(rate)) == 0);
}

napi_value State(napi_env env, napi_callback_info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  napi_value obj;
  napi_create_object(env, &obj);
  if (!g_player) {
    SetNamed(env, obj, "ready", JsBool(env, false));
    return obj;
  }
  const auto state = g_vlc.player_get_state(g_player);
  const auto time = g_vlc.player_get_time(g_player);
  const auto length = g_vlc.player_get_length(g_player);
  const auto position = g_vlc.player_get_position(g_player);
  const auto rate = g_vlc.player_get_rate(g_player);
  const int volume = g_vlc.audio_get_volume(g_player);
  const int muted = g_vlc.audio_get_mute(g_player);
  SetNamed(env, obj, "ready", JsBool(env, true));
  SetNamed(env, obj, "state", JsNumber(env, static_cast<int>(state)));
  SetNamed(env, obj, "playing", JsBool(env, g_vlc.player_is_playing(g_player)));
  SetNamed(env, obj, "time", JsNumber(env, time < 0 ? 0 : static_cast<double>(time) / 1000000.0));
  SetNamed(env, obj, "length", JsNumber(env, length < 0 ? 0 : static_cast<double>(length) / 1000000.0));
  SetNamed(env, obj, "position", JsNumber(env, position < 0 ? 0 : position));
  SetNamed(env, obj, "rate", JsNumber(env, rate));
  SetNamed(env, obj, "volume", JsNumber(env, volume < 0 ? 100 : volume));
  SetNamed(env, obj, "muted", JsBool(env, muted > 0));
  return obj;
}

napi_value SetVolume(napi_env env, napi_callback_info info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  if (!RequirePlayer(env)) return nullptr;
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  int32_t volume = 100;
  if (!argc || napi_get_value_int32(env, argv[0], &volume) != napi_ok) {
    napi_throw_type_error(env, nullptr, "setVolume(volume) requires an integer");
    return nullptr;
  }
  volume = std::clamp(volume, 0, 125);
  return JsBool(env, g_vlc.audio_set_volume(g_player, volume) == 0);
}

napi_value SetMuted(napi_env env, napi_callback_info info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  if (!RequirePlayer(env)) return nullptr;
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  bool muted = false;
  if (!argc || napi_get_value_bool(env, argv[0], &muted) != napi_ok) {
    napi_throw_type_error(env, nullptr, "setMuted(muted) requires a boolean");
    return nullptr;
  }
  g_vlc.audio_set_mute(g_player, muted ? 1 : 0);
  return JsBool(env, true);
}

napi_value Devices(napi_env env, napi_callback_info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  if (!RequirePlayer(env)) return nullptr;
  napi_value arr;
  napi_create_array(env, &arr);
  auto* list = g_vlc.device_enum(g_player);
  uint32_t index = 0;
  for (auto* item = list; item; item = item->p_next) {
    napi_value obj;
    napi_create_object(env, &obj);
    SetNamed(env, obj, "id", JsString(env, item->psz_device ? item->psz_device : ""));
    SetNamed(env, obj, "name", JsString(env, item->psz_description ? item->psz_description : (item->psz_device ? item->psz_device : "Audio device")));
    napi_set_element(env, arr, index++, obj);
  }
  if (list) g_vlc.device_list_release(list);
  return arr;
}

napi_value SetDevice(napi_env env, napi_callback_info info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  if (!RequirePlayer(env)) return nullptr;
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  if (!argc) {
    napi_throw_type_error(env, nullptr, "setDevice(id) requires a device id");
    return nullptr;
  }
  std::string id = NapiString(env, argv[0]);
  return JsBool(env, g_vlc.device_set(g_player, id.c_str()) == 0);
}

napi_value EqualizerBands(napi_env env, napi_callback_info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  napi_value arr;
  napi_create_array(env, &arr);
  if (!g_library || !g_vlc.eq_band_count) return arr;
  unsigned count = g_vlc.eq_band_count();
  for (unsigned i = 0; i < count; ++i) {
    napi_set_element(env, arr, i, JsNumber(env, g_vlc.eq_band_frequency(i)));
  }
  return arr;
}

napi_value SetEqualizer(napi_env env, napi_callback_info info) {
  std::lock_guard<std::mutex> lock(g_mutex);
  if (!RequirePlayer(env)) return nullptr;
  size_t argc = 3;
  napi_value argv[3];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  bool enabled = false;
  if (argc > 0) napi_get_value_bool(env, argv[0], &enabled);
  if (!enabled) return JsBool(env, g_vlc.player_set_eq(g_player, nullptr) == 0);
  if (argc < 2) {
    napi_throw_type_error(env, nullptr, "setEqualizer(true, gains, preamp) requires a gains array");
    return nullptr;
  }
  bool isArray = false;
  napi_is_array(env, argv[1], &isArray);
  if (!isArray) {
    napi_throw_type_error(env, nullptr, "Equalizer gains must be an array");
    return nullptr;
  }
  double preamp = 0;
  if (argc > 2) napi_get_value_double(env, argv[2], &preamp);
  libvlc_equalizer_t* eq = g_vlc.eq_new();
  if (!eq) return JsBool(env, false);
  g_vlc.eq_set_preamp(eq, static_cast<float>(preamp));
  uint32_t length = 0;
  napi_get_array_length(env, argv[1], &length);
  unsigned bandCount = g_vlc.eq_band_count();
  const unsigned n = std::min<unsigned>(bandCount, length);
  for (unsigned i = 0; i < n; ++i) {
    napi_value value;
    napi_get_element(env, argv[1], i, &value);
    double gain = 0;
    if (napi_get_value_double(env, value, &gain) == napi_ok)
      g_vlc.eq_set_amp(eq, static_cast<float>(std::clamp(gain, -20.0, 20.0)), i);
  }
  int result = g_vlc.player_set_eq(g_player, eq);
  g_vlc.eq_release(eq);
  return JsBool(env, result == 0);
}

napi_value InitModule(napi_env env, napi_value exports) {
  napi_property_descriptor props[] = {
    {"init", nullptr, Init, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"shutdown", nullptr, Shutdown, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"lastError", nullptr, LastError, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"runtimeInfo", nullptr, RuntimeInfo, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"resetPlayer", nullptr, ResetPlayer, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"load", nullptr, Load, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"play", nullptr, Play, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"setPaused", nullptr, SetPaused, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"stop", nullptr, Stop, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"seek", nullptr, Seek, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"setRate", nullptr, SetRate, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"state", nullptr, State, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"setVolume", nullptr, SetVolume, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"setMuted", nullptr, SetMuted, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"devices", nullptr, Devices, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"setDevice", nullptr, SetDevice, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"equalizerBands", nullptr, EqualizerBands, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"setEqualizer", nullptr, SetEqualizer, nullptr, nullptr, nullptr, napi_default, nullptr},
  };
  napi_define_properties(env, exports, sizeof(props) / sizeof(props[0]), props);
  return exports;
}

} // namespace

NAPI_MODULE(NODE_GYP_MODULE_NAME, InitModule)
