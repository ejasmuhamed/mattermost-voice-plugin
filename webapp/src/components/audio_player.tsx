import React, {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';

import {
    type AudioFileInfo,
    claimPlayback,
    downloadUrl,
    fileUrl,
    formatPlaybackTime,
    getPreferredRate,
    NORMAL_PLAYBACK_RATE,
    PLAYBACK_RATES,
    type PlaybackRate,
    releasePlayback,
    setPreferredRate,
} from '../audio';
import {PREFIX} from '../styles';

type Props = {
    file: AudioFileInfo;
    canDownload: boolean;
};

// The range input works in thousandths, so seeking is smooth even on long recordings.
const SEEK_STEPS = 1000;

// How long a press on the speed button must last to open the speed menu, as a long press does on mobile.
const LONG_PRESS_MS = 500;

// How far the arrow keys move on the progress bar, in seconds.
const KEY_SEEK_SECONDS = 5;

const formatRate = (rate: number) => `${rate}×`;

/**
 * The inline audio player, mirroring the mobile app's AudioFile: play/pause, a progress bar to seek, the time,
 * a speed button (click toggles normal and the preferred speed, a long press or right-click picks a speed)
 * and download.
 */
const AudioPlayer = ({file, canDownload}: Props) => {
    const audioRef = useRef<HTMLAudioElement>(null);
    const [playing, setPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [rate, setRate] = useState<PlaybackRate>(NORMAL_PLAYBACK_RATE);
    const [failed, setFailed] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [seeking, setSeeking] = useState(false);
    const speedRef = useRef<HTMLButtonElement>(null);
    const [menuPosition, setMenuPosition] = useState<{right: number; bottom: number}>();

    // The menu is drawn in the page body at a fixed position: inside the post list, the next post would cover it.
    const openMenu = useCallback(() => {
        const rect = speedRef.current?.getBoundingClientRect();
        if (rect) {
            setMenuPosition({right: window.innerWidth - rect.right, bottom: window.innerHeight - rect.top + 4});
            setMenuOpen(true);
        }
    }, []);

    // Stop and let go of playback when the post scrolls out of the list or the player goes away.
    useEffect(() => {
        const audio = audioRef.current;
        return () => {
            if (audio) {
                audio.pause();
                releasePlayback(audio);
            }
        };
    }, []);

    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.playbackRate = rate;
        }
    }, [rate]);

    const onPlayPause = useCallback(() => {
        const audio = audioRef.current;
        if (!audio) {
            return;
        }
        if (audio.paused) {
            claimPlayback(audio);
            audio.play().catch((error) => {
                // Usually the browser refusing to play without a click; a failed file fires 'error' instead.
                console.error('[mattersync-voice] Unable to play audio', error); // eslint-disable-line no-console
            });
        } else {
            audio.pause();
        }
    }, []);

    const onLoadedMetadata = useCallback(() => {
        const value = audioRef.current?.duration ?? 0;
        setDuration(Number.isFinite(value) ? value : 0);
    }, []);

    const onTimeUpdate = useCallback(() => {
        const audio = audioRef.current;
        if (audio && !seeking) {
            setCurrentTime(audio.currentTime);
            if (Number.isFinite(audio.duration) && audio.duration !== duration) {
                setDuration(audio.duration);
            }
        }
    }, [seeking, duration]);

    const onEnded = useCallback(() => {
        const audio = audioRef.current;
        if (audio) {
            audio.currentTime = 0;
            releasePlayback(audio);
        }
        setCurrentTime(0);
        setPlaying(false);
    }, []);

    const onSeekInput = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
        const audio = audioRef.current;
        if (!audio || duration <= 0) {
            return;
        }
        const time = (Number(event.target.value) / SEEK_STEPS) * duration;
        audio.currentTime = time;
        setCurrentTime(time);
    }, [duration]);

    // The range input's own arrow-key step is a thousandth of the length, too small to hear; jump seconds instead.
    const onSeekKeyDown = useCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
        const audio = audioRef.current;
        const direction = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[event.key];
        if (!audio || !direction || duration <= 0) {
            return;
        }
        event.preventDefault();
        const time = Math.min(Math.max(audio.currentTime + (direction * KEY_SEEK_SECONDS), 0), duration);
        audio.currentTime = time;
        setCurrentTime(time);
    }, [duration]);

    const chooseRate = useCallback((next: PlaybackRate) => {
        setRate(next);
        setPreferredRate(next);
        setMenuOpen(false);
    }, []);

    // A click toggles between normal and the preferred speed. A long press opens the menu instead, and the
    // click that ends the press is ignored.
    const pressTimer = useRef<number>();
    const longPressed = useRef(false);
    const onSpeedPointerDown = useCallback(() => {
        longPressed.current = false;
        window.clearTimeout(pressTimer.current);
        pressTimer.current = window.setTimeout(() => {
            longPressed.current = true;
            openMenu();
        }, LONG_PRESS_MS);
    }, [openMenu]);
    const cancelPress = useCallback(() => window.clearTimeout(pressTimer.current), []);
    useEffect(() => cancelPress, [cancelPress]);

    const onSpeedClick = useCallback(() => {
        cancelPress();
        if (longPressed.current) {
            longPressed.current = false;
            return;
        }
        setRate((current) => (current === NORMAL_PLAYBACK_RATE ? getPreferredRate() : NORMAL_PLAYBACK_RATE));
    }, [cancelPress]);

    const onSpeedContextMenu = useCallback((event: React.MouseEvent) => {
        event.preventDefault();
        cancelPress();
        openMenu();
    }, [cancelPress, openMenu]);

    // Close the speed menu on a click elsewhere or Escape.
    const menuRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!menuOpen) {
            return undefined;
        }
        const onPointerDown = (event: PointerEvent) => {
            const target = event.target as Node;
            if (!menuRef.current?.contains(target) && !speedRef.current?.contains(target)) {
                setMenuOpen(false);
            }
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                setMenuOpen(false);
            }
        };
        const close = () => setMenuOpen(false);
        document.addEventListener('pointerdown', onPointerDown, true);
        document.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('resize', close);
        document.addEventListener('scroll', close, true);
        return () => {
            window.removeEventListener('resize', close);
            document.removeEventListener('scroll', close, true);
            document.removeEventListener('pointerdown', onPointerDown, true);
            document.removeEventListener('keydown', onKeyDown, true);
        };
    }, [menuOpen]);

    // Before playback starts, the time shows the length; once started it shows the position, as on mobile.
    const shownTime = playing || currentTime > 0 ? currentTime : duration;
    const progress = duration > 0 ? Math.min(currentTime / duration, 1) : 0;

    return (
        <div
            className={`${PREFIX}-player`}
            data-mattersync-voice-file={file.id}
            data-testid={`mattersync-voice.player.${file.id}`}
        >
            <audio
                ref={audioRef}
                src={fileUrl(file)}
                preload='metadata'
                onLoadedMetadata={onLoadedMetadata}
                onDurationChange={onLoadedMetadata}
                onTimeUpdate={onTimeUpdate}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={onEnded}
                onError={() => setFailed(true)}
            />
            {failed ? (
                <span className={`${PREFIX}-player-error`}>{'Unable to play this audio file.'}</span>
            ) : (
                <>
                    <button
                        type='button'
                        className={`${PREFIX}-play`}
                        aria-label={playing ? 'Pause' : 'Play'}
                        title={playing ? 'Pause' : 'Play'}
                        onClick={onPlayPause}
                    >
                        <i className={`icon icon-${playing ? 'pause' : 'play'}`}/>
                    </button>
                    <input
                        type='range'
                        className={`${PREFIX}-seek`}
                        min={0}
                        max={SEEK_STEPS}
                        step={1}
                        value={Math.round(progress * SEEK_STEPS)}
                        disabled={duration <= 0}
                        aria-label={`Position in ${file.name}`}
                        aria-valuetext={`${formatPlaybackTime(currentTime)} of ${formatPlaybackTime(duration)}`}
                        style={{'--mattersync-voice-progress': `${progress * 100}%`} as React.CSSProperties}
                        onChange={onSeekInput}
                        onKeyDown={onSeekKeyDown}
                        onPointerDown={() => setSeeking(true)}
                        onPointerUp={() => setSeeking(false)}
                        onBlur={() => setSeeking(false)}
                    />
                    <span className={`${PREFIX}-time`}>{formatPlaybackTime(shownTime)}</span>
                    <div className={`${PREFIX}-speed-wrap`}>
                        <button
                            ref={speedRef}
                            type='button'
                            className={`${PREFIX}-speed`}
                            aria-label={`Playback speed ${formatRate(rate)}`}
                            aria-haspopup='menu'
                            aria-expanded={menuOpen}
                            title='Playback speed. Click to switch speed, right-click or hold to choose a speed.'
                            onClick={onSpeedClick}
                            onContextMenu={onSpeedContextMenu}
                            onPointerDown={onSpeedPointerDown}
                            onPointerUp={cancelPress}
                            onPointerLeave={cancelPress}
                        >
                            {formatRate(rate)}
                        </button>
                        {menuOpen && menuPosition && createPortal((
                            <div
                                ref={menuRef}
                                className={`${PREFIX}-speed-menu`}
                                role='menu'
                                aria-label='Playback speed'
                                style={menuPosition}
                            >
                                {PLAYBACK_RATES.map((option) => (
                                    <SpeedOption
                                        key={option}
                                        rate={option}
                                        selected={option === rate}
                                        onChoose={chooseRate}
                                    />
                                ))}
                            </div>
                        ), document.body)}
                    </div>
                </>
            )}
            {canDownload && (
                <a
                    className={`${PREFIX}-download`}
                    href={downloadUrl(file)}
                    download={file.name}
                    aria-label={`Download ${file.name}`}
                    title='Download'
                >
                    <i className='icon icon-download-outline'/>
                </a>
            )}
        </div>
    );
};

type SpeedOptionProps = {
    rate: PlaybackRate;
    selected: boolean;
    onChoose: (rate: PlaybackRate) => void;
};

const SpeedOption = ({rate, selected, onChoose}: SpeedOptionProps) => (
    <button
        type='button'
        role='menuitemradio'
        aria-checked={selected}
        className={`${PREFIX}-speed-option${selected ? ` ${PREFIX}-speed-option--selected` : ''}`}
        onClick={() => onChoose(rate)}
    >
        {formatRate(rate)}
    </button>
);

export default AudioPlayer;
