// A small window onto the webapp's Redux store, which the webapp passes to the plugin when it starts.
// The webapp provides React 17 to plugins, which has no useSyncExternalStore, so components subscribe themselves.

import {useEffect, useState} from 'react';

import type {AudioFileInfo} from './audio';

type Post = {
    id: string;
    file_ids?: string[];
    metadata?: {files?: AudioFileInfo[]};
};

export type WebappState = {
    entities: {
        general: {config: Record<string, string | undefined>};
        posts: {posts: Record<string, Post | undefined>};
        files: {
            files: Record<string, AudioFileInfo | undefined>;
            fileIdsByPostId: Record<string, string[] | undefined>;
        };
    };
};

export type WebappStore = {
    getState(): WebappState;
    subscribe(listener: () => void): () => void;
};

let store: WebappStore | undefined;

export function setStore(next: WebappStore) {
    store = next;
}

/** Re-renders when the selected value changes. Selectors must return stable values (no new arrays). */
export function useWebappSelector<T>(select: (state: WebappState) => T): T | undefined {
    const [value, setValue] = useState(() => (store ? select(store.getState()) : undefined));
    useEffect(() => {
        if (!store) {
            return undefined;
        }
        const current = store;
        const update = () => setValue(select(current.getState()));
        update();
        return current.subscribe(update);
    }, [select]);
    return value;
}

export type FilesState = WebappState['entities']['files'];

/** The post's attachments, from the post itself or, if it came without them, from the file store. */
export function getPostFiles(post: Post | undefined, files: FilesState | undefined, postId: string): AudioFileInfo[] {
    if (post?.metadata?.files?.length) {
        return post.metadata.files;
    }
    const ids = files?.fileIdsByPostId[postId] ?? post?.file_ids ?? [];
    return ids.map((id) => files?.files[id]).filter((file): file is AudioFileInfo => Boolean(file));
}

/** Whether the server lets users download files. Mattermost stores booleans in the client config as strings. */
export function canDownloadFiles(state: WebappState) {
    return state.entities.general.config.EnableFileDownloads !== 'false';
}
