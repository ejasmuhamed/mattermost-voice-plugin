import React from 'react';

import {type AudioFileInfo, isPlayableAudio} from '../audio';
import {PREFIX} from '../styles';

import AudioPlayer from './audio_player';

type Props = {

    /** Passed by the webapp's file preview window. */
    fileInfo: AudioFileInfo;
};

/** Used by the file preview window (from search, the Files panel or a file card) for audio files. */
export const isAudioPreview = (fileInfo: AudioFileInfo) => isPlayableAudio(fileInfo);

/**
 * The same player as in posts, in place of the browser's own audio controls in the file preview window.
 * The window's header already has a download button, so the player leaves its own out.
 */
const AudioPreview = ({fileInfo}: Props) => (
    <div className={`${PREFIX}-preview`}>
        <AudioPlayer
            file={fileInfo}
            canDownload={false}
        />
    </div>
);

export default AudioPreview;
