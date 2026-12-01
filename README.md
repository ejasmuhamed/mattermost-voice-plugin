# Mattersync Voice Messages

A Mattermost plugin that adds voice messages to the Mattermost **web app** and **desktop app**.

The plugin adds a microphone button to the message composer. You record, pause, resume, delete, then either **send** the voice message straight away or **add it to your message**, where it waits with your other attachments until you add text and send.

It also plays audio attachments inline, like the mobile app: instead of a file card, each audio file in a post shows a player with play/pause, a progress bar, the time, a speed button and download.

A voice message is a normal `.m4a` file attachment, in the same format the [Mattersync](https://github.com/ejasmuhamed/mattersync) mobile app records. It plays in every Mattermost client without changes, and voice messages from the mobile app and from this plugin look the same.

The plugin is web only: it has no server part, so it works on Team Edition and needs no server configuration.

## Format contract

Every voice message, from this plugin or from the Mattersync mobile app, follows this contract:

| | |
|---|---|
| File name | `voice-message-<uuid>.m4a` |
| MIME type | `audio/mp4` |
| Codec | AAC-LC (`mp4a.40.2`) |
| Container | MP4 (`ftyp` + `moov` + `mdat`), not fragmented |
| Channels | 1 (mono) |
| Sample rate | 44.1 kHz |
| Bitrate | 64 kbps |
| Length | 1 second to 5 minutes. Recording stops by itself at 5 minutes. |
| How it is posted | A normal file attachment: uploaded with `POST /api/v4/files`, then a normal post with `file_ids`. There is no custom post type and there are no special props. |

The plugin writes the `moov` box before the media data ("fast start"). The iOS recorder writes it at the end. Both play everywhere, so the order isn't part of the contract.

To check a file against the contract:

```bash
node scripts/check-m4a.mjs voice-message-<uuid>.m4a
```

## Browser support

| Browser | Supported | How it records AAC |
|---|---|---|
| Chrome, Edge (Windows, macOS) | Yes | WebCodecs `AudioEncoder` (AAC-LC, constant 64 kbps) |
| Mattermost desktop app | Yes | Same as Chrome (the desktop app is built on Chromium) |
| Safari | Yes | WebCodecs where available, otherwise `MediaRecorder` with `audio/mp4;codecs=mp4a.40.2` |
| Firefox | No | Firefox can't produce AAC. The microphone button shows greyed out, with a tooltip that explains why. |

The plugin always records from a 44.1 kHz mono audio graph, so the output follows the contract whatever the microphone hardware runs at. When the browser's `MediaRecorder` writes the AAC (Safari), its fragmented MP4 is rewritten as a plain MP4. The AAC frames are copied without re-encoding. If a browser can't produce AAC in either way (for example a Chromium build without an AAC encoder), the button is disabled, the same as in Firefox. The plugin never falls back to Opus or WebM.

## Install

You need a System Admin account on the Mattermost server. These steps use Mattermost 10.

1. Download `mattersync-voice-<version>.tar.gz` from the [releases page](https://github.com/ejasmuhamed/mattermost-voice-plugin/releases), or build it yourself (see below).
2. In Mattermost, open **System Console → Plugins → Plugin Management**.
3. Set **Enable Plugin Uploads** to **true** and select **Save**. If the setting is greyed out, set `PluginSettings.EnableUploads` to `true` in the server's `config.json` (or the `MM_PLUGINSETTINGS_ENABLEUPLOADS=true` environment variable) and restart the server.
4. Under **Upload Plugin**, select **Choose File**, pick the `.tar.gz`, and select **Upload**.
5. Find **Mattersync Voice Messages** in the list of installed plugins and select **Enable**.
6. Reload Mattermost in your browser or desktop app. A microphone button appears in the composer's formatting bar.

You can set **Enable Plugin Uploads** back to **false** afterwards. Installed plugins keep working.

With `mmctl` the same install is:

```bash
mmctl plugin add mattersync-voice-0.2.0.tar.gz
mmctl plugin enable mattersync-voice
```

## Using it

1. Select the microphone in the composer. The first time, the browser asks for microphone access.
2. The recording bar covers the message box. The dot turns red when the microphone is really capturing.
3. Use **Pause** and **Resume** as needed. Paused time isn't recorded.
4. Finish with one of:
   - **Send** (paper plane): posts the voice message on its own, straight away.
   - **Add to message** (paperclip): adds the recording to the message's attachments, as if you had chosen a file. You can then type text and send.
   - **Delete** (bin) or **Escape**: throws the recording away.

Recordings shorter than one second can't be sent: the plugin asks you to record a bit longer and keeps recording. At 5 minutes recording stops by itself, and you choose whether to send it or add it to your message.

The button works in the channel composer, in threads, and when editing a post. When editing, the recording can only be added to the post, not sent on its own.

### Playing voice messages

Every audio attachment the browser can play (voice messages and any other audio file) shows a player under the post's text, in the channel, in threads and in search results:

- **Play/pause.** Only one file plays at a time: starting one pauses the other.
- **Progress bar.** Click or drag to jump; with the keyboard, the arrow keys jump 5 seconds.
- **Time.** The length before playing, then the position.
- **Speed.** A click switches between 1× and your preferred speed (2× until you pick another). Right-click or hold the button to choose 1×, 1.25×, 1.5×, 1.75× or 2×; a faster speed you choose becomes the preferred one, remembered in that browser.
- **Download.**

Opening an audio file from the Files panel or search shows the same player in the preview window.

## Limitations

- **The button sits in the formatting bar.** The plugin API (`registerPostEditorActionComponent`) puts plugin buttons in the formatting bar, so the microphone is hidden while the formatting bar is hidden. Select **Aa** in the composer to show it again.
- **Adding to a message uses the composer's own file input.** Mattermost 10's plugin API has no call that adds a file to a draft: `registerFileUploadMethod` only passes its upload function when the user picks the plugin's entry from the attachment menu. So the plugin hands the recording to the composer's file input, the same path as choosing a file from disk. The webapp then uploads it, shows the progress, and applies file size limits and any `registerFilesWillUploadHook` hooks from other plugins. A future webapp that renames the composer's CSS classes (`.AdvancedTextEditor`) could break this.
- **Switching channel or thread deletes the recording in progress**, as leaving the channel screen does in the mobile app. That way a recording never goes to a channel you're no longer looking at.
- **File attachments must be on.** If file attachments are turned off, the button is disabled with an explanation.
- **One recording at a time.** While one composer is recording (for example in a thread), the other composers' buttons are disabled.
- **The player replaces the file card with CSS.** The plugin API can add a component under a post's text (`registerPostMessageAttachmentComponent`) but can't change how attachments are drawn. So the plugin hides the webapp's own card for each file it plays, matched by the card's download link inside the same post. If a future webapp changes that markup, the card shows again next to the player; nothing else breaks.
- **With file downloads turned off, audio keeps the file card.** The card then has no download link to match, so the plugin doesn't add a player to the post. Opening the card still shows the plugin's player in the preview window.

## Build from source

You need Node.js 20 or later and `make`.

```bash
make dist
```

This installs the webapp dependencies, builds `webapp/dist/main.js`, and packs `dist/mattersync-voice-<version>.tar.gz`.

Other targets:

```bash
make check-types   # TypeScript type check
make test          # format checker tests
make clean
```

### Project layout

```
plugin.json                  Plugin manifest (webapp only, no server)
assets/icon.svg              Plugin icon
build/bundle.mjs             Packs dist/<id>-<version>.tar.gz
scripts/check-m4a.mjs        Checks a file against the format contract
test/                        Tests for the format checker
webapp/src/
  index.tsx                  Registers the composer button
  format.ts                  The format contract: rate, channels, bitrate, limits, file name
  recorder.ts                Microphone capture and AAC/MP4 encoding (WebCodecs or MediaRecorder)
  api.ts                     Send now: upload the file, then create the post
  composer.ts                Add to message: hand the file to the composer
  audio.ts                   Which attachments get a player; one-at-a-time playback; speeds
  file_cards.ts              Hides the file card of attachments that show a player
  store.ts                   Reads posts and files from the webapp's store
  components/                The microphone button, the recording bar, the audio player
  styles.ts                  Styles, using the webapp's theme variables
```

### Troubleshooting

To force the `MediaRecorder` path in a Chromium browser (for example to test the Safari path), run this in the browser console, then reload:

```js
localStorage.setItem('mattersync-voice.strategy', 'mediarecorder');
```

Remove it with `localStorage.removeItem('mattersync-voice.strategy')`.

Errors while finishing a recording are logged to the browser console with the prefix `[mattersync-voice]`.

## License

[Apache License 2.0](LICENSE)
