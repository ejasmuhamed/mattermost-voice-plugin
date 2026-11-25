import {
    AudioSample,
    AudioSampleSource,
    BlobSource,
    BufferTarget,
    canEncodeAudio,
    Conversion,
    Input,
    MP4,
    Mp4OutputFormat,
    Output,
} from 'mediabunny';

import {AAC_CODEC, BITRATE, CHANNELS, MAX_DURATION_MS, MIME_TYPE, SAMPLE_RATE} from './format';

/**
 * How a browser produces AAC:
 * - 'webcodecs': raw microphone samples are encoded with the WebCodecs AudioEncoder (Chrome, Edge, the Desktop app).
 * - 'mediarecorder': the browser's MediaRecorder writes AAC in MP4, which is then rewritten as a plain MP4 (Safari).
 * - null: the browser can't produce AAC (Firefox), so recording is not offered.
 */
export type Strategy = 'webcodecs' | 'mediarecorder';

// Only the explicit AAC type: a plain 'audio/mp4' could mean another codec (such as Opus) in an MP4 container.
const MEDIA_RECORDER_TYPE = `audio/mp4;codecs=${AAC_CODEC}`;

// Lets a strategy be forced for troubleshooting, e.g. localStorage['mattersync-voice.strategy'] = 'mediarecorder'.
const STRATEGY_OVERRIDE_KEY = 'mattersync-voice.strategy';

// About 93 ms per callback at 44.1 kHz; small enough for an accurate timer, large enough not to load the main thread.
const PROCESSOR_FRAMES = 4096;

let support: Promise<Strategy | null> | undefined;

// Constant bitrate keeps the file close to the mobile app's 64 kbps; a variable bitrate encoder spends far less on
// quiet or simple audio. Some encoders only offer one mode, so the other is used when needed.
type BitrateMode = 'constant' | 'variable';
let bitrateMode: BitrateMode = 'constant';

const encoderOptions = (mode: BitrateMode) => ({
    numberOfChannels: CHANNELS,
    sampleRate: SAMPLE_RATE,
    bitrate: BITRATE,
    bitrateMode: mode,
    fullCodecString: AAC_CODEC,
});

function strategyOverride() {
    try {
        return localStorage.getItem(STRATEGY_OVERRIDE_KEY);
    } catch {
        return null;
    }
}

async function detect(): Promise<Strategy | null> {
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined') {
        return null;
    }
    const override = strategyOverride();
    if (typeof AudioEncoder !== 'undefined' && override !== 'mediarecorder') {
        for (const mode of ['constant', 'variable'] as const) {
            try {
                if (await canEncodeAudio('aac', encoderOptions(mode))) {
                    bitrateMode = mode;
                    return 'webcodecs';
                }
            } catch {
                // Try the next mode, then MediaRecorder.
            }
        }
    }

    // Only a browser that writes AAC itself qualifies. Firefox reports audio/mp4 as unsupported, so it ends up here with null.
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(MEDIA_RECORDER_TYPE)) {
        return 'mediarecorder';
    }
    return null;
}

/** Which recording strategy this browser supports, or null when it can't record AAC. Cached after the first call. */
export function getSupport(): Promise<Strategy | null> {
    support ??= detect();
    return support;
}

export class PermissionError extends Error {}

export interface Take {

    /** Recorded length so far, excluding paused time. */
    readonly durationMs: number;
    pause(): void;
    resume(): void;

    /** Stops recording and returns the finished m4a file contents. */
    finish(): Promise<Blob>;

    /** Stops recording and throws the take away. */
    cancel(): void;
}

type TakeOptions = {

    /** Called once when the take reaches the maximum length and has been paused for good. */
    onLimit: () => void;

    /** Called if recording fails part-way, for example when the microphone is unplugged. */
    onError: (error: unknown) => void;
};

async function openMicrophone() {
    try {
        return await navigator.mediaDevices.getUserMedia({
            audio: {channelCount: {ideal: CHANNELS}, echoCancellation: true, noiseSuppression: true, autoGainControl: true},
        });
    } catch (error) {
        if (error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'SecurityError')) {
            throw new PermissionError(error.message);
        }
        throw error;
    }
}

/**
 * Records from the microphone into a 44.1 kHz context. Browsers resample the microphone to the context rate,
 * so every strategy starts from 44.1 kHz audio whatever the hardware runs at.
 */
async function openGraph(stream: MediaStream) {
    const context = new AudioContext({sampleRate: SAMPLE_RATE});
    if (context.state !== 'running') {
        await context.resume();
    }
    const source = context.createMediaStreamSource(stream);
    const release = () => {
        stream.getTracks().forEach((track) => track.stop());
        source.disconnect();
        context.close().catch(() => { /* Already closed. */ });
    };
    return {context, source, release};
}

export async function startTake(options: TakeOptions): Promise<Take> {
    const strategy = await getSupport();
    if (!strategy) {
        throw new Error('This browser cannot record AAC audio');
    }
    const stream = await openMicrophone();
    try {
        const graph = await openGraph(stream);
        try {
            return strategy === 'webcodecs' ? await startEncoderTake(graph, options) : startMediaRecorderTake(graph, options);
        } catch (error) {
            graph.release();
            throw error;
        }
    } catch (error) {
        stream.getTracks().forEach((track) => track.stop());
        throw error;
    }
}

type Graph = Awaited<ReturnType<typeof openGraph>>;

function newOutput() {
    // fastStart 'in-memory' writes the moov box before the media data: a plain, non-fragmented m4a that every player
    // can read the length of straight away, like the file the mobile app records.
    return new Output({format: new Mp4OutputFormat({fastStart: 'in-memory'}), target: new BufferTarget()});
}

function outputBlob(output: ReturnType<typeof newOutput>) {
    const buffer = output.target.buffer;
    if (!buffer || buffer.byteLength === 0) {
        throw new Error('Empty voice recording');
    }
    return new Blob([buffer], {type: MIME_TYPE});
}

/** Chrome, Edge and Desktop: mono 44.1 kHz samples go straight into an AAC-LC WebCodecs encoder at 64 kbps. */
async function startEncoderTake({context, source, release}: Graph, {onLimit, onError}: TakeOptions): Promise<Take> {
    const sampleRate = context.sampleRate;
    const maxFrames = Math.round((MAX_DURATION_MS / 1000) * sampleRate);
    const output = newOutput();
    const audio = new AudioSampleSource({
        codec: 'aac',
        bitrate: BITRATE,
        bitrateMode,
        fullCodecString: AAC_CODEC,

        // Only takes effect if the browser ignored the requested context rate.
        transform: {sampleRate: SAMPLE_RATE, numberOfChannels: CHANNELS},
    });
    output.addAudioTrack(audio);
    await output.start();

    // ScriptProcessorNode is deprecated but works everywhere without loading a worklet module, which the
    // Mattermost content security policy would block. It mixes the microphone down to one channel.
    const processor = context.createScriptProcessor(PROCESSOR_FRAMES, 1, 1);
    let frames = 0;
    let paused = false;
    let stopped = false;
    let failure: unknown;
    let queue = Promise.resolve();

    processor.onaudioprocess = (event) => {
        if (paused || stopped || frames >= maxFrames) {
            return;
        }
        const input = event.inputBuffer.getChannelData(0);
        const length = Math.min(input.length, maxFrames - frames);
        const sample = new AudioSample({
            data: input.slice(0, length),
            format: 'f32',
            numberOfChannels: 1,
            sampleRate,
            timestamp: frames / sampleRate,
        });
        frames += length;
        queue = queue.then(() => audio.add(sample)).finally(() => sample.close()).catch((error) => {
            if (!failure) {
                failure = error;
                onError(error);
            }
        });
        if (frames >= maxFrames) {
            paused = true;
            onLimit();
        }
    };
    source.connect(processor);

    // A ScriptProcessorNode only runs while connected to the output; it writes silence, so nothing is heard.
    processor.connect(context.destination);

    const stop = () => {
        stopped = true;
        processor.onaudioprocess = null;
        processor.disconnect();
        release();
    };

    return {
        get durationMs() {
            return (frames / sampleRate) * 1000;
        },
        pause() {
            paused = true;
        },
        resume() {
            if (frames < maxFrames) {
                paused = false;
            }
        },
        async finish() {
            stop();
            await queue;
            if (failure) {
                throw failure;
            }
            await output.finalize();
            return outputBlob(output);
        },
        cancel() {
            stop();
            queue.then(() => output.cancel()).catch(() => { /* Nothing to keep. */ });
        },
    };
}

/**
 * Safari: MediaRecorder writes AAC itself. Its MP4 is fragmented, so once recording stops the AAC frames are copied,
 * without re-encoding, into a plain MP4 with the same layout as the WebCodecs path.
 */
function startMediaRecorderTake({context, source, release}: Graph, {onLimit, onError}: TakeOptions): Take {
    // Recording from a mono destination of the 44.1 kHz context fixes the channel count and the sample rate.
    const destination = context.createMediaStreamDestination();
    destination.channelCount = CHANNELS;
    destination.channelCountMode = 'explicit';
    source.connect(destination);

    const recorder = new MediaRecorder(destination.stream, {mimeType: MEDIA_RECORDER_TYPE, audioBitsPerSecond: BITRATE});
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
            chunks.push(event.data);
        }
    };
    let failed = false;
    recorder.onerror = (event) => {
        failed = true;
        onError((event as Event & {error?: unknown}).error ?? new Error('MediaRecorder error'));
    };
    const stopped = new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
    });

    // MediaRecorder has no duration of its own, so the take keeps a clock that only runs while recording.
    let elapsed = 0;
    let runningSince: number | undefined = performance.now();
    const duration = () => elapsed + (runningSince === undefined ? 0 : performance.now() - runningSince);
    const pauseClock = () => {
        if (runningSince !== undefined) {
            elapsed += performance.now() - runningSince;
            runningSince = undefined;
        }
    };
    const limitTimer = setInterval(() => {
        if (runningSince !== undefined && duration() >= MAX_DURATION_MS) {
            pauseClock();
            elapsed = MAX_DURATION_MS;
            recorder.pause();
            onLimit();
        }
    }, 100);

    // A timeslice makes MediaRecorder hand over data regularly instead of holding it all until stop().
    recorder.start(1000);

    const stop = async () => {
        clearInterval(limitTimer);
        pauseClock();
        if (recorder.state !== 'inactive') {
            recorder.stop();
            await stopped;
        }
        release();
    };

    return {
        get durationMs() {
            return Math.min(duration(), MAX_DURATION_MS);
        },
        pause() {
            if (recorder.state === 'recording') {
                pauseClock();
                recorder.pause();
            }
        },
        resume() {
            if (recorder.state === 'paused' && duration() < MAX_DURATION_MS) {
                runningSince = performance.now();
                recorder.resume();
            }
        },
        async finish() {
            await stop();
            if (failed) {
                throw new Error('Recording failed');
            }
            return remuxToPlainMp4(new Blob(chunks, {type: recorder.mimeType}));
        },
        cancel() {
            stop().catch(() => { /* Nothing to keep. */ });
        },
    };
}

/** Copies the AAC track of a (fragmented) MP4 into a plain, fast-start MP4. Throws if the audio is not AAC. */
export async function remuxToPlainMp4(recording: Blob): Promise<Blob> {
    const input = new Input({source: new BlobSource(recording), formats: [MP4]});
    const track = await input.getPrimaryAudioTrack();
    if (!track || await track.getCodec() !== 'aac') {
        throw new Error('The browser did not record AAC audio');
    }
    const output = newOutput();

    // No re-encoding: only the container changes, so the AAC frames are kept exactly as the browser wrote them.
    const conversion = await Conversion.init({input, output, audio: {forceTranscode: false}});
    if (!conversion.isValid) {
        throw new Error('Unable to rewrite the recording');
    }
    await conversion.execute();
    return outputBlob(output);
}
