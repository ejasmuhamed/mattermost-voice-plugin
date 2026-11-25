import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

import {contractProblems, inspect} from '../scripts/check-m4a.mjs';

// Recorded by the plugin in Chrome (WebCodecs path) from a synthetic speech sample.
const fixture = readFileSync(new URL('./fixtures/voice-message.m4a', import.meta.url));

test('should read a plugin recording as plain mono 44.1 kHz AAC-LC', () => {
    const info = inspect(fixture);
    assert.equal(info.sampleEntry, 'mp4a');
    assert.equal(info.audioObjectType, 2);
    assert.equal(info.sampleRate, 44100);
    assert.equal(info.channels, 1);
    assert.equal(info.fragmented, false);
    assert.equal(info.moovBeforeMdat, true);
    assert.deepEqual(contractProblems(info), []);
});

test('should report a recording that breaks the contract', () => {
    const info = {...inspect(fixture), sampleRate: 48000, channels: 2, fragmented: true};
    assert.deepEqual(contractProblems(info), [
        'the MP4 is fragmented',
        'the sample rate is 48000, not 44100',
        'there are 2 channels, not 1',
    ]);
});
