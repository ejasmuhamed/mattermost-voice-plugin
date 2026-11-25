// Finds the message composer a plugin button sits in, and hands a file to it like a normal attachment.
//
// The plugin API has no call that adds a file to a specific draft: registerFileUploadMethod only passes its upload
// function when the user picks the plugin's entry from the attachment menu. So the recording is given to the
// composer's own file input instead, the same path as choosing a file from disk. The webapp then uploads it to the
// right channel or thread, shows its progress and puts it in the draft's attachments.

const EDITOR_SELECTOR = '.AdvancedTextEditor';
const EDIT_TEXTBOX_ID = 'edit_textbox';

export function findEditor(element: Element | null): HTMLElement | null {
    return element?.closest<HTMLElement>(EDITOR_SELECTOR) ?? null;
}

/** The editor used to edit an existing post. A voice message can't be sent from it, only attached. */
export function isEditing(editor: HTMLElement) {
    return Boolean(editor.querySelector(`#${EDIT_TEXTBOX_ID}`));
}

function fileInput(editor: HTMLElement) {
    return editor.querySelector<HTMLInputElement>('input[type="file"]');
}

export function canAttach(editor: HTMLElement) {
    return Boolean(fileInput(editor)) && !editor.classList.contains('AdvancedTextEditor__attachment-disabled');
}

export function attachToComposer(editor: HTMLElement, file: File) {
    const input = fileInput(editor);
    if (!input) {
        throw new Error('File attachments are not available here');
    }
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;

    // React listens for the native change event; the webapp then runs its usual upload and clears the input.
    input.dispatchEvent(new Event('change', {bubbles: true}));
}
