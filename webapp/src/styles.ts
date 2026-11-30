// Styles use the webapp's theme CSS variables, so the button and the bar follow the user's theme.
// The look mirrors the mobile app's voice_recording_bar.tsx: a bar that covers the message box with a delete
// button, a pulsing red dot and timer, then pause/resume, add to message and send.

export const PREFIX = 'mattersync-voice';

const CSS = `
.${PREFIX}-mic {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 32px;
    height: 32px;
    padding: 0;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: rgba(var(--center-channel-color-rgb), 0.56);
    cursor: pointer;
}
.${PREFIX}-mic:hover {
    background: rgba(var(--center-channel-color-rgb), 0.08);
    color: rgba(var(--center-channel-color-rgb), 0.72);
}
.${PREFIX}-mic:active {
    background: rgba(var(--button-bg-rgb), 0.08);
    color: var(--button-bg);
}
.${PREFIX}-mic[aria-disabled="true"] {
    background: transparent;
    color: rgba(var(--center-channel-color-rgb), 0.32);
    cursor: not-allowed;
}
.${PREFIX}-mic .icon, .${PREFIX}-button .icon {
    font-size: 18px;
    margin: 0;
}
.${PREFIX}-mic .icon::before, .${PREFIX}-button .icon::before {
    margin: 0;
}
.${PREFIX}-host {
    position: relative;
}
.${PREFIX}-bar {
    position: absolute;
    inset: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 12px;
    border-radius: inherit;
    background: var(--center-channel-bg);
    color: var(--center-channel-color);
}
.${PREFIX}-status {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    padding: 0 4px;
}
.${PREFIX}-dot {
    flex: none;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: rgba(var(--center-channel-color-rgb), 0.32);
    transition: opacity 0.6s;
}
.${PREFIX}-dot--live {
    background: var(--dnd-indicator, #d24b4e);
    animation: ${PREFIX}-pulse 1.2s ease-in-out infinite;
}
@keyframes ${PREFIX}-pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.2; }
}
.${PREFIX}-timer {
    font-size: 16px;
    font-weight: 600;
    line-height: 24px;
    font-variant-numeric: tabular-nums;
}
.${PREFIX}-label {
    font-size: 14px;
    line-height: 20px;
    color: rgba(var(--center-channel-color-rgb), 0.64);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.${PREFIX}-button {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: rgba(var(--center-channel-color-rgb), 0.08);
    color: rgba(var(--center-channel-color-rgb), 0.72);
    cursor: pointer;
}
.${PREFIX}-button--primary {
    background: var(--button-bg);
    color: var(--button-color);
}
.${PREFIX}-button:hover:not(:disabled) {
    opacity: 0.84;
}
.${PREFIX}-button:active:not(:disabled) {
    opacity: 0.64;
}
.${PREFIX}-button:disabled {
    opacity: 0.4;
    cursor: default;
}
.${PREFIX}-button:focus-visible, .${PREFIX}-mic:focus-visible {
    outline: 2px solid var(--button-bg);
    outline-offset: 1px;
}
.${PREFIX}-notice {
    position: absolute;
    left: 12px;
    right: 12px;
    bottom: calc(100% + 8px);
    z-index: 11;
    padding: 8px 12px;
    border-radius: 4px;
    background: var(--center-channel-color);
    color: var(--center-channel-bg);
    font-size: 13px;
    line-height: 18px;
    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.12);
}

/* The audio player, after the mobile app's AudioFile: a bordered row with play, progress, time, speed and download. */
.${PREFIX}-players {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 4px 0;
    max-width: 480px;
}
.${PREFIX}-player {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    border: 1px solid rgba(var(--center-channel-color-rgb), 0.16);
    border-radius: 4px;
    background: var(--center-channel-bg);
    color: var(--center-channel-color);
}
.${PREFIX}-play {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: rgba(var(--button-bg-rgb), 0.12);
    color: var(--button-bg);
    cursor: pointer;
}
.${PREFIX}-play .icon {
    font-size: 24px;
    margin: 0;
}
.${PREFIX}-play .icon::before {
    margin: 0;
}
.${PREFIX}-play:hover {
    background: rgba(var(--button-bg-rgb), 0.16);
}
.${PREFIX}-play:active {
    background: rgba(var(--button-bg-rgb), 0.24);
}
.${PREFIX}-seek {
    flex: 1;
    min-width: 48px;
    height: 16px;
    margin: 0;
    padding: 0;
    background: transparent;
    cursor: pointer;
    -webkit-appearance: none;
    appearance: none;
}
.${PREFIX}-seek:disabled {
    cursor: default;
}
.${PREFIX}-seek::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(to right, var(--button-bg) var(--mattersync-voice-progress, 0%), rgba(var(--center-channel-color-rgb), 0.16) var(--mattersync-voice-progress, 0%));
}
.${PREFIX}-seek::-moz-range-track {
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(to right, var(--button-bg) var(--mattersync-voice-progress, 0%), rgba(var(--center-channel-color-rgb), 0.16) var(--mattersync-voice-progress, 0%));
}
.${PREFIX}-seek::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 12px;
    height: 12px;
    margin-top: -4px;
    border: none;
    border-radius: 50%;
    background: var(--button-bg);
}
.${PREFIX}-seek::-moz-range-thumb {
    width: 12px;
    height: 12px;
    border: none;
    border-radius: 50%;
    background: var(--button-bg);
}
.${PREFIX}-seek:focus-visible {
    outline: 2px solid var(--button-bg);
    outline-offset: 2px;
}
.${PREFIX}-time {
    flex: none;
    min-width: 32px;
    font-size: 12px;
    font-weight: 600;
    line-height: 16px;
    font-variant-numeric: tabular-nums;
}
.${PREFIX}-speed-wrap {
    flex: none;
}
.${PREFIX}-speed {
    min-width: 48px;
    padding: 4px 8px;
    border: none;
    border-radius: 12px;
    background: rgba(var(--button-bg-rgb), 0.08);
    color: var(--button-bg);
    font-size: 12px;
    font-weight: 600;
    line-height: 16px;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
}
.${PREFIX}-speed:hover {
    background: rgba(var(--button-bg-rgb), 0.12);
}
.${PREFIX}-speed:active {
    opacity: 0.72;
}
.${PREFIX}-speed-menu {
    position: fixed;
    z-index: 10000;
    display: flex;
    flex-direction: column;
    min-width: 72px;
    padding: 4px 0;
    border: 1px solid rgba(var(--center-channel-color-rgb), 0.16);
    border-radius: 4px;
    background: var(--center-channel-bg);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}
.${PREFIX}-speed-option {
    padding: 6px 16px;
    border: none;
    background: transparent;
    color: var(--center-channel-color);
    font-size: 14px;
    line-height: 20px;
    text-align: left;
    cursor: pointer;
}
.${PREFIX}-speed-option:hover {
    background: rgba(var(--button-bg-rgb), 0.08);
}
.${PREFIX}-speed-option--selected {
    color: var(--button-bg);
    font-weight: 600;
}
.${PREFIX}-download {
    flex: none;
    display: flex;
    color: rgba(var(--center-channel-color-rgb), 0.56);
}
.${PREFIX}-download:hover {
    color: rgba(var(--center-channel-color-rgb), 0.72);
    text-decoration: none;
}
.${PREFIX}-download .icon {
    font-size: 24px;
    margin: 0;
}
.${PREFIX}-download .icon::before {
    margin: 0;
}
.${PREFIX}-player-error {
    flex: 1;
    font-size: 14px;
    line-height: 20px;
    color: rgba(var(--center-channel-color-rgb), 0.64);
}
.${PREFIX}-play:focus-visible, .${PREFIX}-speed:focus-visible, .${PREFIX}-speed-option:focus-visible, .${PREFIX}-download:focus-visible {
    outline: 2px solid var(--button-bg);
    outline-offset: 1px;
}

/* In the file preview window the player sits on the dark backdrop, centred. */
.${PREFIX}-preview {
    display: flex;
    align-items: center;
    justify-content: center;
    width: min(520px, 90vw);
    margin: auto;
}
.${PREFIX}-preview .${PREFIX}-player {
    flex: 1;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.24);
}
`;

const STYLE_ID = `${PREFIX}-styles`;

export function installStyles() {
    if (document.getElementById(STYLE_ID)) {
        return;
    }
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
}

export function removeStyles() {
    document.getElementById(STYLE_ID)?.remove();
}
