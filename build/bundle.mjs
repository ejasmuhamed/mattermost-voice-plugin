// Packs the plugin into dist/<id>-<version>.tar.gz, the file Mattermost accepts as a plugin upload.
// The archive holds a single <id>/ folder with plugin.json, the assets and the webapp bundle. There is no server binary.
import {execFileSync} from 'node:child_process';
import {cpSync, existsSync, mkdirSync, readFileSync, rmSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(root, 'plugin.json'), 'utf8'));
const bundle = join(root, manifest.webapp.bundle_path);
if (!existsSync(bundle)) {
    throw new Error(`Missing ${manifest.webapp.bundle_path}. Run the webapp build first.`);
}

const dist = join(root, 'dist');
const staging = join(dist, manifest.id);
rmSync(staging, {recursive: true, force: true});
mkdirSync(join(staging, dirname(manifest.webapp.bundle_path)), {recursive: true});
cpSync(join(root, 'plugin.json'), join(staging, 'plugin.json'));
cpSync(join(root, 'assets'), join(staging, 'assets'), {recursive: true});
cpSync(bundle, join(staging, manifest.webapp.bundle_path));

const archive = join(dist, `${manifest.id}-${manifest.version}.tar.gz`);
rmSync(archive, {force: true});

// COPYFILE_DISABLE keeps macOS tar from adding ._ resource-fork files, which Mattermost would reject.
execFileSync('tar', ['-czf', archive, '-C', dist, manifest.id], {env: {...process.env, COPYFILE_DISABLE: '1'}, stdio: 'inherit'});
console.log(`Plugin built at: ${archive}`);
