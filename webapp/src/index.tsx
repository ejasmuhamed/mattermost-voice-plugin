import manifest from '../../plugin.json';

import VoiceAction from './components/voice_action';
import {getSupport} from './recorder';
import {installStyles, removeStyles} from './styles';

type Registry = {
    registerPostEditorActionComponent: (component: React.ComponentType<any>) => string;
};

class Plugin {
    initialize(registry: Registry) {
        installStyles();

        // Starts the AAC capability check early, so the button knows its state by the time it is drawn.
        getSupport();

        // Adds the microphone to the formatting bar of the message composer (channel, thread and edit).
        registry.registerPostEditorActionComponent(VoiceAction);
    }

    uninitialize() {
        removeStyles();
    }
}

declare global {
    interface Window {
        registerPlugin(id: string, plugin: Plugin): void;
    }
}

window.registerPlugin(manifest.id, new Plugin());
