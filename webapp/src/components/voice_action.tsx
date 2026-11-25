import React, {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';

import {sendVoiceMessage} from '../api';
import {attachToComposer, canAttach, findEditor, isEditing} from '../composer';
import {formatTimer, MIME_TYPE, MIN_DURATION_MS, voiceFileName} from '../format';
import {getSupport, PermissionError, startTake, type Strategy, type Take} from '../recorder';
import {PREFIX} from '../styles';

import RecordingBar, {type Phase} from './recording_bar';

type Props = {

    /** Passed by the webapp to every post editor action. Only the channel and thread ids are used. */
    draft?: {channelId: string; rootId?: string};
};

type FinishMode = 'attach' | 'send';

const MESSAGES = {
    record: 'Record a voice message',
    unsupported: 'Voice messages can’t be recorded in this browser. Use Chrome, Edge, Safari or the Mattermost desktop app.',
    noAttachments: 'File attachments are turned off here, so voice messages can’t be sent.',
    busy: 'A voice message is already being recorded.',
    permission: 'Allow microphone access for this site to record a voice message.',
    error: 'Unable to record this voice message. Please try again.',
    sendError: 'The voice message could not be sent. Please try again.',
    empty: 'The recording was too short. Please record at least one second.',
};

const NOTICE_MS = 5000;
const TICK_MS = 200;

// Only one take can record at a time, even with both the center and the thread composer open.
let activeOwner: symbol | null = null;
const ownerListeners = new Set<() => void>();
const setActiveOwner = (owner: symbol | null) => {
    activeOwner = owner;
    ownerListeners.forEach((listener) => listener());
};

// The webapp provides React 17 to plugins, which has no useSyncExternalStore.
const useActiveOwner = () => {
    const [owner, setOwner] = useState(activeOwner);
    useEffect(() => {
        const listener = () => setOwner(activeOwner);
        ownerListeners.add(listener);
        listener();
        return () => {
            ownerListeners.delete(listener);
        };
    }, []);
    return owner;
};

/** The microphone button in the formatting bar of every message composer, and the recording bar it opens. */
const VoiceAction = ({draft}: Props) => {
    const [owner] = useState(() => Symbol('voice-action'));
    const [support, setSupport] = useState<Strategy | null | undefined>(undefined);
    const [phase, setPhaseState] = useState<Phase>('closed');
    const [durationMs, setDurationMs] = useState(0);
    const [notice, setNotice] = useState<string | null>(null);
    const [editor, setEditor] = useState<HTMLElement | null>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const phaseRef = useRef<Phase>('closed');
    const takeRef = useRef<Take | null>(null);
    const generation = useRef(0);
    const mounted = useRef(true);
    const busyOwner = useActiveOwner();
    const channelId = draft?.channelId ?? '';
    const rootId = draft?.rootId ?? '';

    const setPhase = useCallback((next: Phase) => {
        phaseRef.current = next;
        if (mounted.current) {
            setPhaseState(next);
        }
    }, []);

    useEffect(() => {
        mounted.current = true;
        getSupport().then((result) => mounted.current && setSupport(result));
        return () => {
            mounted.current = false;
        };
    }, []);

    // The button sits in the formatting bar; the bar is drawn over the editor that contains it.
    useEffect(() => {
        setEditor(findEditor(buttonRef.current));
    }, []);

    useEffect(() => {
        if (!notice) {
            return undefined;
        }
        const timer = setTimeout(() => setNotice(null), NOTICE_MS);
        return () => clearTimeout(timer);
    }, [notice]);

    const close = useCallback(() => {
        generation.current += 1;
        takeRef.current?.cancel();
        takeRef.current = null;
        setPhase('closed');
        setDurationMs(0);
        if (activeOwner === owner) {
            setActiveOwner(null);
        }
    }, [owner, setPhase]);

    // Like leaving the channel screen in the mobile app: switching channel or thread, or the editor going away,
    // throws the take away rather than sending it somewhere the user is no longer looking.
    useEffect(() => close, [channelId, rootId, close]);

    useEffect(() => {
        if (phase !== 'recording' && phase !== 'paused' && phase !== 'ready') {
            return undefined;
        }
        const timer = setInterval(() => setDurationMs(takeRef.current?.durationMs ?? 0), TICK_MS);
        return () => clearInterval(timer);
    }, [phase]);

    // The bar has to sit over the editor's message box, which needs to be the positioning parent.
    const host = editor?.querySelector<HTMLElement>('.AdvancedTextEditor__body') ?? editor;
    useEffect(() => {
        if (!host) {
            return undefined;
        }
        host.classList.add(`${PREFIX}-host`);
        return () => host.classList.remove(`${PREFIX}-host`);
    }, [host]);

    const editing = editor ? isEditing(editor) : false;
    const attachable = editor ? canAttach(editor) : false;
    const canSend = !editing && Boolean(channelId);
    let unavailableReason: string | null = null;
    if (support === null) {
        unavailableReason = MESSAGES.unsupported;
    } else if (editor && !attachable) {
        unavailableReason = MESSAGES.noAttachments;
    } else if (busyOwner && busyOwner !== owner) {
        unavailableReason = MESSAGES.busy;
    }
    const unavailable = support === undefined || Boolean(unavailableReason);

    const start = async () => {
        if (unavailableReason) {
            setNotice(unavailableReason);
            return;
        }
        if (unavailable || phaseRef.current !== 'closed') {
            return;
        }
        const session = ++generation.current;
        setActiveOwner(owner);
        setNotice(null);
        setPhase('preparing');
        try {
            const take = await startTake({
                onLimit: () => {
                    if (session === generation.current) {
                        setPhase('ready');
                    }
                },
                onError: () => {
                    if (session === generation.current) {
                        close();
                        setNotice(MESSAGES.error);
                    }
                },
            });
            if (session !== generation.current) {
                take.cancel();
                return;
            }
            takeRef.current = take;
            setPhase('recording');
        } catch (error) {
            if (session === generation.current) {
                close();
                setNotice(error instanceof PermissionError ? MESSAGES.permission : MESSAGES.error);
            }
        }
    };

    const pause = () => {
        if (phaseRef.current === 'recording') {
            takeRef.current?.pause();
            setDurationMs(takeRef.current?.durationMs ?? 0);
            setPhase('paused');
        }
    };

    const resume = () => {
        if (phaseRef.current === 'paused') {
            takeRef.current?.resume();
            setPhase('recording');
        }
    };

    const finish = async (mode: FinishMode) => {
        const take = takeRef.current;
        const current = phaseRef.current;
        if (!take || !editor || (current !== 'recording' && current !== 'paused' && current !== 'ready')) {
            return;
        }
        if (take.durationMs < MIN_DURATION_MS) {
            // Keep the take going rather than throwing it away; the user just needs to record a little longer.
            setNotice(MESSAGES.empty);
            return;
        }
        const session = generation.current;
        setPhase('stopping');
        try {
            const blob = await take.finish();
            takeRef.current = null;
            if (session !== generation.current) {
                return;
            }
            const file = new File([blob], voiceFileName(), {type: MIME_TYPE});
            if (mode === 'send' && canSend) {
                await sendVoiceMessage(file, channelId, rootId);
            } else {
                attachToComposer(editor, file);
            }
        } catch (error) {
            console.error('[mattersync-voice] finishing the voice message failed', error);
            setNotice(mode === 'send' ? MESSAGES.sendError : MESSAGES.error);
        } finally {
            if (session === generation.current) {
                close();
            }
        }
    };

    // Stop recording if the page is being closed; the browser would otherwise keep the microphone indicator on.
    useEffect(() => {
        if (phase === 'closed') {
            return undefined;
        }
        const onPageHide = () => close();
        window.addEventListener('pagehide', onPageHide);
        return () => window.removeEventListener('pagehide', onPageHide);
    }, [phase, close]);

    const label = unavailableReason ?? MESSAGES.record;

    return (
        <>
            <button
                ref={buttonRef}
                type='button'
                className={`${PREFIX}-mic`}
                aria-label={label}
                title={label}
                aria-disabled={unavailable || phase !== 'closed'}
                onClick={start}
                data-testid='mattersync-voice.record'
            >
                <i className='icon icon-microphone-outline'/>
            </button>
            {host && phase !== 'closed' && createPortal(
                <RecordingBar
                    phase={phase}
                    timer={formatTimer(durationMs)}
                    canSend={canSend}
                    onDiscard={close}
                    onPause={pause}
                    onResume={resume}
                    onAttach={() => finish('attach')}
                    onSend={() => finish('send')}
                />,
                host,
            )}
            {host && notice && createPortal(
                <div
                    className={`${PREFIX}-notice`}
                    role='alert'
                    onClick={() => setNotice(null)}
                >
                    {notice}
                </div>,
                host,
            )}
        </>
    );
};

export default VoiceAction;
