import React, {useCallback, useMemo} from 'react';

import {isPlayableAudio} from '../audio';
import {hideFileCards} from '../file_cards';
import {canDownloadFiles, getPostFiles, useWebappSelector, type WebappState} from '../store';
import {PREFIX} from '../styles';

import AudioPlayer from './audio_player';

type Props = {

    /** Passed by the webapp to every PostMessageAttachment component. */
    postId: string;
};

const selectDownloads = (state: WebappState) => canDownloadFiles(state);
const selectFiles = (state: WebappState) => state.entities.files;

/**
 * Shows an audio player under the post's text for each audio attachment, and hides the webapp's file card for those
 * attachments, so a voice message looks like it does in the mobile app.
 */
const PostAudio = ({postId}: Props) => {
    const selectPost = useCallback((state: WebappState) => state.entities.posts.posts[postId], [postId]);
    const post = useWebappSelector(selectPost);
    const files = useWebappSelector(selectFiles);
    const canDownload = useWebappSelector(selectDownloads);

    const attachments = useMemo(() => getPostFiles(post, files, postId), [post, files, postId]);
    const audioFiles = useMemo(() => attachments.filter(isPlayableAudio), [attachments]);

    // With downloads turned off the webapp's file card has no download link to find it by, so it can't be hidden
    // and the player would show the file twice. The card's preview then plays the file instead.
    if (!canDownload || !audioFiles.length) {
        return null;
    }

    hideFileCards(audioFiles.map((file) => file.id));

    return (
        <div
            className={`${PREFIX}-players`}
            data-mattersync-voice-only-audio={audioFiles.length === attachments.length ? 'true' : undefined}
        >
            {audioFiles.map((file) => (
                <AudioPlayer
                    key={file.id}
                    file={file}
                    canDownload={true}
                />
            ))}
        </div>
    );
};

export default PostAudio;
