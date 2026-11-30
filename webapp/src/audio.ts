// Which attachments get the inline audio player, and the shared playback state behind it.
// Like the mobile app (app/components/files/audio_file.tsx), every audio attachment the client can play gets the
// player, not only voice messages: a voice message is just an m4a attachment.

import {apiUrl} from './api';

/** The parts of a Mattermost FileInfo the player uses. */
export type AudioFileInfo = {
    id: string;
    name: string;
    mime_type: string;
    extension: string;
    size: number;
    delete_at?: number;
    archived?: boolean;
};

const playableTypes = new Map<string, boolean>();

// Some servers and browsers label m4a files with a non-standard type; ask the browser about the standard one.
const TYPE_ALIASES: Record<string, string> = {
    'audio/x-m4a': 'audio/mp4',
    'audio/m4a': 'audio/mp4',
};

function canPlayType(mimeType: string) {
    const type = TYPE_ALIASES[mimeType] ?? mimeType;
    let playable = playableTypes.get(type);
    if (playable === undefined) {
        playable = document.createElement('audio').canPlayType(type) !== '';
        playableTypes.set(type, playable);
    }
    return playable;
}

// File ids are 26 lowercase letters and digits. Checked before an id goes into a CSS selector or a URL.
const FILE_ID = /^[a-z0-9]+$/;

export function isPlayableAudio(file: AudioFileInfo) {
    return FILE_ID.test(file.id) &&
        !file.delete_at &&
        !file.archived &&
        file.mime_type?.startsWith('audio/') &&
        canPlayType(file.mime_type.split(';')[0].trim().toLowerCase());
}

export const fileUrl = (file: AudioFileInfo) => apiUrl(`/files/${file.id}`);
export const downloadUrl = (file: AudioFileInfo) => apiUrl(`/files/${file.id}?download=1`);

/** Formats seconds as m:ss, as the mobile player shows it. */
export function formatPlaybackTime(seconds: number) {
    const whole = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
    return `${Math.floor(whole / 60)}:${(whole % 60).toString().padStart(2, '0')}`;
}

// Only one attachment plays at a time: starting one pauses the one that was playing.
let playing: HTMLAudioElement | null = null;

export function claimPlayback(audio: HTMLAudioElement) {
    if (playing && playing !== audio) {
        playing.pause();
    }
    playing = audio;
}

export function releasePlayback(audio: HTMLAudioElement) {
    if (playing === audio) {
        playing = null;
    }
}

/** The speeds offered, as in the mobile app. */
export const PLAYBACK_RATES = [1, 1.25, 1.5, 1.75, 2] as const;
export type PlaybackRate = typeof PLAYBACK_RATES[number];
export const NORMAL_PLAYBACK_RATE: PlaybackRate = 1;

const PREFERRED_RATE_KEY = 'mattersync-voice.playbackRate';
const DEFAULT_PREFERRED_RATE: PlaybackRate = 2;

const isPlaybackRate = (value: number): value is PlaybackRate => (PLAYBACK_RATES as readonly number[]).includes(value);

/** The faster speed a click on the speed button switches to. Kept per browser, like the mobile app keeps it per device. */
export function getPreferredRate(): PlaybackRate {
    try {
        const stored = Number(localStorage.getItem(PREFERRED_RATE_KEY));
        if (isPlaybackRate(stored) && stored !== NORMAL_PLAYBACK_RATE) {
            return stored;
        }
    } catch {
        // Storage can be blocked; use the default.
    }
    return DEFAULT_PREFERRED_RATE;
}

export function setPreferredRate(rate: PlaybackRate) {
    if (rate === NORMAL_PLAYBACK_RATE) {
        return;
    }
    try {
        localStorage.setItem(PREFERRED_RATE_KEY, String(rate));
    } catch {
        // Not remembered; the choice still applies to this player.
    }
}
