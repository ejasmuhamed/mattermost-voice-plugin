import React, {useEffect, useRef} from 'react';

import {PREFIX} from '../styles';

export type Phase = 'closed' | 'preparing' | 'recording' | 'paused' | 'ready' | 'stopping';

type ButtonProps = {
    icon: string;
    label: string;
    primary?: boolean;
    disabled?: boolean;
    buttonRef?: React.Ref<HTMLButtonElement>;
    onClick: () => void;
};

const BarButton = ({icon, label, primary, disabled, buttonRef, onClick}: ButtonProps) => (
    <button
        ref={buttonRef}
        type='button'
        className={`${PREFIX}-button${primary ? ` ${PREFIX}-button--primary` : ''}`}
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={onClick}
    >
        <i className={`icon icon-${icon}`}/>
    </button>
);

type Props = {
    phase: Phase;
    timer: string;

    /** Whether the take can be sent straight away; otherwise it can only be added to the message (when editing a post). */
    canSend: boolean;
    onDiscard: () => void;
    onPause: () => void;
    onResume: () => void;
    onAttach: () => void;
    onSend: () => void;
};

/** The bar that covers the message box while a voice message records. */
const RecordingBar = ({phase, timer, canSend, onDiscard, onPause, onResume, onAttach, onSend}: Props) => {
    const isActive = phase === 'recording' || phase === 'paused' || phase === 'ready';
    const isPaused = phase === 'paused' || phase === 'ready';
    const sendRef = useRef<HTMLButtonElement>(null);
    const attachRef = useRef<HTMLButtonElement>(null);

    // Move focus into the bar once recording starts, so Enter sends and Escape discards from the keyboard.
    // Only the first start counts, so pausing and resuming doesn't move the focus again.
    const focused = useRef(false);
    useEffect(() => {
        if (phase === 'recording' && !focused.current) {
            focused.current = true;
            (canSend ? sendRef : attachRef).current?.focus();
        }
    }, [phase, canSend]);

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            onDiscard();
        }
    };

    let label = '';
    if (phase === 'preparing') {
        label = 'Starting…';
    } else if (phase === 'ready') {
        label = 'Maximum length reached';
    } else if (isActive) {
        label = isPaused ? 'Paused' : 'Recording';
    } else if (phase === 'stopping') {
        label = 'Saving…';
    }

    return (
        <div
            className={`${PREFIX}-bar`}
            role='group'
            aria-label='Voice message recording'
            onKeyDown={onKeyDown}
        >
            <BarButton
                icon='trash-can-outline'
                label='Delete recording'
                disabled={phase === 'stopping'}
                onClick={onDiscard}
            />
            <div
                className={`${PREFIX}-status`}
                aria-live='polite'
            >
                {/* Gray until the microphone is really capturing, so red means "speak now". */}
                <span className={`${PREFIX}-dot${phase === 'recording' ? ` ${PREFIX}-dot--live` : ''}`}/>
                <span className={`${PREFIX}-timer`}>{timer}</span>
                <span className={`${PREFIX}-label`}>{label}</span>
            </div>
            {phase === 'paused' ? (
                <BarButton
                    icon='microphone'
                    label='Resume recording'
                    onClick={onResume}
                />
            ) : (
                <BarButton
                    icon='pause'
                    label='Pause recording'
                    disabled={phase !== 'recording'}
                    onClick={onPause}
                />
            )}
            <BarButton
                buttonRef={attachRef}
                icon='paperclip'
                label='Add to message'
                primary={!canSend}
                disabled={!isActive}
                onClick={onAttach}
            />
            {canSend && (
                <BarButton
                    buttonRef={sendRef}
                    icon='send'
                    label='Send voice message'
                    primary={true}
                    disabled={!isActive}
                    onClick={onSend}
                />
            )}
        </div>
    );
};

export default RecordingBar;
