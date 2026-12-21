# MemoryTab Human Voice Countdown Recordings

This folder (`www/assets/audio/voices/`) stores real, human-recorded countdown MP3/WAV files bundled locally for offline playback.

No `speechSynthesis`, online TTS, or AI-generated voices are used. See `ATTRIBUTIONS.md` for full creator credits, source URLs, and commercial licensing details.

## Recommended Recording Specs (for adding missing clips)
- **Format**: MP3 (96–128 kbps CBR) or WAV (44.1 kHz, 16-bit PCM)
- **Channels**: Mono
- **Peak level**: Normalized gently around -1.5 dBFS
- **Delivery**: Natural, warm, friendly, conversational, clear pronunciation
- **Trimming**: Remove dead air (~20–40 ms lead-in, ~80–120 ms tail)

After adding any new file, list its filename inside `voice-manifest.json` under `"files"`, then refresh the app so the service worker precaches it offline.

## Current Status (11 bundled / 7 missing)

| Voice Bank | Cue | Filename | Status | License |
|---|---|---|---|---|
| English · Female | `Three` | `en-female-three.mp3` | Bundled (`Hrusilov`) | CC0 1.0 |
| English · Female | `Two` | `en-female-two.mp3` | Bundled (`Hrusilov`) | CC0 1.0 |
| English · Female | `One` | `en-female-one.mp3` | Bundled (`Hrusilov`) | CC0 1.0 |
| English · Female | `Say Cheese!` | `en-female-say-cheese.mp3` | Unavailable | — |
| English · Female | `Smile!` | `en-female-smile.mp3` | Bundled (`mousepatrol`) | CC0 1.0 |
| English · Male | `Three` | `en-male-three.mp3` | Bundled (`Hrusilov` descending) | CC0 1.0 |
| English · Male | `Two` | `en-male-two.mp3` | Bundled (`Hrusilov` descending) | CC0 1.0 |
| English · Male | `One` | `en-male-one.mp3` | Bundled (`Hrusilov` descending) | CC0 1.0 |
| English · Male | `Say Cheese!` | `en-male-say-cheese.mp3` | Unavailable | — |
| English · Male | `Smile!` | `en-male-smile.mp3` | Bundled (`Grendelkhan`) | CC0 1.0 |
| Filipino · Female | `Tatlo` | `fil-female-tatlo.mp3` | Unavailable | — |
| Filipino · Female | `Dalawa` | `fil-female-dalawa.mp3` | Unavailable | — |
| Filipino · Female | `Isa` | `fil-female-isa.mp3` | Unavailable | — |
| Filipino · Female | `Ngiti!` | `fil-female-ngiti.mp3` | Unavailable | — |
| Filipino · Male | `Tatlo` | `fil-male-tatlo.mp3` | Bundled (`DiwangPingkian`) | CC BY 4.0 |
| Filipino · Male | `Dalawa` | `fil-male-dalawa.mp3` | Bundled (`DiwangPingkian`) | CC BY 4.0 |
| Filipino · Male | `Isa` | `fil-male-isa.mp3` | Bundled (`DiwangPingkian`) | CC BY 4.0 |
| Filipino · Male | `Ngiti!` | `fil-male-ngiti.mp3` | Unavailable | — |

*(Matching `.wav` filenames such as `en-female-say-cheese.wav` are also supported if listed in `voice-manifest.json`.)*
