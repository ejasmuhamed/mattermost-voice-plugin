import manifest from '../../plugin.json';

import AudioPreview, {isAudioPreview} from './components/audio_preview';
import PostAudio from './components/post_audio';
import VoiceAction from './components/voice_action';
import {removeFileCardRules} from './file_cards';
import {getSupport} from './recorder';
import {setStore, type WebappStore} from './store';
import {installStyles, removeStyles} from './styles';

type Registry = {
    registerPostEditorActionComponent: (component: React.ComponentType<any>) => string;
    registerPostMessageAttachmentComponent: (component: React.ComponentType<any>) => string;
    registerFilePreviewComponent: (override: (fileInfo: any, post?: unknown) => boolean, component: React.ComponentType<any>) => string;
};

class Plugin {
    initialize(registry: Registry, store: WebappStore) {
        setStore(store);
        installStyles();

        // Starts the AAC capability check early, so the button knows its state by the time it is drawn.
        getSupport();

        // Adds the microphone to the formatting bar of the message composer (channel, thread and edit).
        registry.registerPostEditorActionComponent(VoiceAction);

        // Plays audio attachments inline under the post's text, like the mobile app, instead of as a file card.
        registry.registerPostMessageAttachmentComponent(PostAudio);

        // Uses the same player when an audio file is opened in the file preview window.
        registry.registerFilePreviewComponent(isAudioPreview, AudioPreview);
    }

    uninitialize() {
        removeStyles();
        removeFileCardRules();
    }
}

declare global {
    interface Window {
        registerPlugin(id: string, plugin: Plugin): void;
    }
}

window.registerPlugin(manifest.id, new Plugin());
