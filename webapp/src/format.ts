// The voice message format contract. It matches what the Mattersync mobile app records
// (app/components/post_draft/quick_actions/voice_message_action.tsx), so a voice message plays
// the same way in every client: a plain m4a file attachment, with no custom post type or props.

export const SAMPLE_RATE = 44100;
export const CHANNELS = 1;
export const BITRATE = 64000;
export const MIME_TYPE = 'audio/mp4';
export const EXTENSION = 'm4a';

/** WebCodecs codec string for AAC-LC. */
export const AAC_CODEC = 'mp4a.40.2';

export const MIN_DURATION_MS = 1000;
export const MAX_DURATION_MS = 5 * 60 * 1000;

/** A random UUID, as the mobile app uses in its file names (voice-message-<uuid>.m4a). */
export function generateId(): string {
    return crypto.randomUUID();
}

export function voiceFileName(id = generateId()): string {
    return `voice-message-${id}.${EXTENSION}`;
}

export function formatTimer(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
}
