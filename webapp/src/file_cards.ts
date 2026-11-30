// Hides the webapp's own file card for attachments that show an inline player, so each file appears once.
//
// The plugin API has no way to replace how an attachment is drawn, so this relies on the webapp's markup
// (webapp/channels/src/components/post/post_component.tsx and file_attachment/file_attachment.tsx in 10.11):
// a post's `.post__body` holds both the message, where the player is, and the `.post-image__column` file cards,
// each with a download link to /api/v4/files/<id>?download=1.
//
// Every rule only applies inside a post body that actually shows the player for that file. If the webapp's markup
// changes, the rules stop matching and the card simply shows again next to the player.

import {PREFIX} from './styles';

const STYLE_ID = `${PREFIX}-file-cards`;
const hidden = new Set<string>();

// The file list's own margin would leave a gap when every attachment of the post is audio.
const BASE_RULE = '.post__body:has([data-mattersync-voice-only-audio]) .post-image__columns { display: none !important; }';

function styleElement() {
    let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
    if (!style) {
        style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = BASE_RULE;
        document.head.appendChild(style);
    }
    return style;
}

/** File ids must already be checked to be plain letters and digits (see isPlayableAudio). */
export function hideFileCards(fileIds: string[]) {
    const added = fileIds.filter((id) => !hidden.has(id));
    if (!added.length) {
        return;
    }
    added.forEach((id) => hidden.add(id));
    styleElement().textContent += added.map((id) => (
        `\n.post__body:has([data-mattersync-voice-file="${id}"]) .post-image__column:has(a[href*="/files/${id}?download"]) { display: none !important; }`
    )).join('');
}

export function removeFileCardRules() {
    document.getElementById(STYLE_ID)?.remove();
    hidden.clear();
}
