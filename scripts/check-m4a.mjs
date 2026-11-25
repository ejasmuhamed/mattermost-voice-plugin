#!/usr/bin/env node
// Checks that a file follows the voice message format contract: AAC-LC in a plain (non-fragmented) MP4,
// mono, 44.1 kHz, about 64 kbps. Where the moov box sits is reported but not required: the plugin writes it first
// (fast start), while iOS writes it at the end of the file, and both play everywhere.
//
// Usage: node scripts/check-m4a.mjs voice-message-<id>.m4a [more files...]
// Exits with 1 if any file breaks the contract.

import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const SAMPLE_RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
const AAC_LC = 2;

// How far the average bitrate may be from 64 kbps. Encoders vary a little, and very short takes carry more overhead.
const BITRATE_RANGE = [48000, 80000];

function readBoxes(buffer, start = 0, end = buffer.length) {
    const boxes = [];
    let offset = start;
    while (offset + 8 <= end) {
        let size = buffer.readUInt32BE(offset);
        const type = buffer.toString('latin1', offset + 4, offset + 8);
        let header = 8;
        if (size === 1) {
            size = Number(buffer.readBigUInt64BE(offset + 8));
            header = 16;
        } else if (size === 0) {
            size = end - offset;
        }
        if (size < header || offset + size > end) {
            throw new Error(`Broken ${type} box at byte ${offset}`);
        }
        boxes.push({type, start: offset, body: offset + header, end: offset + size});
        offset += size;
    }
    return boxes;
}

function child(buffer, box, type, skip = 0) {
    const found = readBoxes(buffer, box.body + skip, box.end).find((b) => b.type === type);
    if (!found) {
        throw new Error(`Missing ${type} box inside ${box.type}`);
    }
    return found;
}

function path(buffer, box, ...types) {
    return types.reduce((parent, type) => child(buffer, parent, type), box);
}

// Reads an MPEG-4 descriptor (ISO/IEC 14496-1): a tag byte, then a length of up to four 7-bit bytes.
function readDescriptor(buffer, offset) {
    const tag = buffer[offset];
    let length = 0;
    let cursor = offset + 1;
    for (let i = 0; i < 4; i++) {
        const byte = buffer[cursor++];
        length = (length << 7) | (byte & 0x7f);
        if (!(byte & 0x80)) {
            break;
        }
    }
    return {tag, body: cursor, end: cursor + length};
}

export function inspect(buffer) {
    const top = readBoxes(buffer);
    const types = top.map((b) => b.type);
    const moov = top.find((b) => b.type === 'moov');
    if (!moov) {
        throw new Error('No moov box');
    }
    const trak = child(buffer, moov, 'trak');
    const mdia = child(buffer, trak, 'mdia');
    const mdhd = child(buffer, mdia, 'mdhd');
    const version = buffer[mdhd.body];
    const timescale = buffer.readUInt32BE(mdhd.body + (version === 1 ? 20 : 12));
    const mediaDuration = version === 1 ? Number(buffer.readBigUInt64BE(mdhd.body + 24)) : buffer.readUInt32BE(mdhd.body + 16);
    const handler = buffer.toString('latin1', child(buffer, mdia, 'hdlr').body + 8, child(buffer, mdia, 'hdlr').body + 12);
    const stsd = path(buffer, mdia, 'minf', 'stbl', 'stsd');

    // stsd: version/flags (4) + entry count (4), then sample entries.
    const entry = readBoxes(buffer, stsd.body + 8, stsd.end)[0];

    // An audio sample entry has 28 bytes of fields before its child boxes.
    const esds = child(buffer, entry, 'esds', 28);

    // esds: version/flags (4), then ES_Descriptor (0x03) > DecoderConfigDescriptor (0x04) > DecoderSpecificInfo (0x05).
    const es = readDescriptor(buffer, esds.body + 4);
    let cursor = es.body + 3;
    const esFlags = buffer[es.body + 2];
    if (esFlags & 0x80) {
        cursor += 2;
    }
    if (esFlags & 0x40) {
        cursor += 1 + buffer[cursor];
    }
    if (esFlags & 0x20) {
        cursor += 2;
    }
    const config = readDescriptor(buffer, cursor);
    const objectTypeIndication = buffer[config.body];
    const maxBitrate = buffer.readUInt32BE(config.body + 5);
    const avgBitrate = buffer.readUInt32BE(config.body + 9);
    const specific = readDescriptor(buffer, config.body + 13);
    const asc = (buffer[specific.body] << 8) | buffer[specific.body + 1];
    const audioObjectType = asc >> 11;
    const frequencyIndex = (asc >> 7) & 0x0f;
    const channelConfiguration = (asc >> 3) & 0x0f;
    const mdat = top.find((b) => b.type === 'mdat');
    const durationSeconds = mediaDuration / timescale;

    return {
        boxes: types,
        fragmented: types.includes('moof') || readBoxes(buffer, moov.body, moov.end).some((b) => b.type === 'mvex'),
        moovBeforeMdat: Boolean(mdat) && moov.start < mdat.start,
        handler,
        sampleEntry: entry.type,
        objectTypeIndication,
        audioObjectType,
        sampleRate: SAMPLE_RATES[frequencyIndex],
        channels: channelConfiguration,
        durationSeconds,
        avgBitrate,
        maxBitrate,
        measuredBitrate: mdat ? Math.round(((mdat.end - mdat.body) * 8) / durationSeconds) : 0,
    };
}

export function contractProblems(info) {
    const problems = [];
    const expect = (condition, message) => condition || problems.push(message);
    expect(info.boxes[0] === 'ftyp', 'the file does not start with an ftyp box');
    expect(!info.fragmented, 'the MP4 is fragmented');
    expect(info.handler === 'soun', `the track is "${info.handler}", not audio`);
    expect(info.sampleEntry === 'mp4a', `the sample entry is ${info.sampleEntry}, not mp4a`);
    expect(info.objectTypeIndication === 0x40, 'the audio is not MPEG-4 audio');
    expect(info.audioObjectType === AAC_LC, `the audio object type is ${info.audioObjectType}, not AAC-LC (2)`);
    expect(info.sampleRate === 44100, `the sample rate is ${info.sampleRate}, not 44100`);
    expect(info.channels === 1, `there are ${info.channels} channels, not 1`);
    expect(info.measuredBitrate >= BITRATE_RANGE[0] && info.measuredBitrate <= BITRATE_RANGE[1], `the bitrate is ${info.measuredBitrate} bps, not about 64000`);
    return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    const files = process.argv.slice(2);
    if (!files.length) {
        console.error('Usage: node scripts/check-m4a.mjs <file.m4a> [...]');
        process.exit(2);
    }
    let failed = false;
    for (const file of files) {
        try {
            const info = inspect(readFileSync(file));
            const problems = contractProblems(info);
            console.log(`${problems.length ? 'FAIL' : 'OK  '} ${file}`);
            console.log(`     AAC object type ${info.audioObjectType}, ${info.sampleRate} Hz, ${info.channels} ch, ${info.durationSeconds.toFixed(2)} s, ${Math.round(info.measuredBitrate / 1000)} kbps, boxes ${info.boxes.join(' ')}`);
            problems.forEach((problem) => console.log(`     - ${problem}`));
            failed ||= problems.length > 0;
        } catch (error) {
            console.log(`FAIL ${file}\n     - ${error.message}`);
            failed = true;
        }
    }
    process.exit(failed ? 1 : 0);
}
