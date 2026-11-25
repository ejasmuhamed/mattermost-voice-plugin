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
