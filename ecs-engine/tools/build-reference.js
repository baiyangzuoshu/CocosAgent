// Build a clean Creator project using only the source assets under test.
// Keep the editor cache, web build, and build settings private to .m0.
import { spawn } from 'node:child_process';
import { mkdir, copyFile, readFile, access, mkdtemp, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { checkSources, manifest, project as source, scratch as temp } from './trace-input.js';

const exe = process.env.CREATOR_EXE || 'D:/Cocos/Creator/2.4.15/CocosCreator.exe';
const version = JSON.parse(await readFile(join(dirname(exe), 'resources/engine/package.json'), 'utf8')).version;
if (version !== manifest.reference) throw new Error('Expected Creator ' + manifest.reference + ', got ' + version);

const hashes = await checkSources();
await mkdir(temp, { recursive: true });
const target = await mkdtemp(join(temp, 'creator-'));
for (const file of Object.keys(hashes)) {
  const dest = join(target, file);
  await mkdir(dirname(dest), { recursive: true });
  await copyFile(join(source, file), dest);
}
const entry = manifest.cases.find(c => c.id === 'hello');
const scene = JSON.parse(await readFile(join(target, entry.scene + '.meta'), 'utf8')).uuid;
const build = 'platform=web-mobile;debug=true;sourceMaps=false;md5Cache=false;startScene=' + scene + ';';
console.log('Building isolated Creator ' + version + ' project in ' + target);
await new Promise((resolve, reject) => {
  const proc = spawn(exe, ['--path', target, '--build', build], {
    windowsHide: true, cwd: target, stdio: 'inherit'
  });
  proc.once('error', reject);
  proc.once('exit', code => code === 0 || code === 36 ? resolve() : reject(new Error('Creator exit ' + code)));
});
const output = join(target, 'build', 'web-mobile');
for (const file of ['index.html', 'main.js', 'src/settings.js', 'cocos2d-js.js', 'physics.js', 'assets/BundleMain/config.json']) {
  await access(join(output, file));
}
await writeFile(join(temp, 'reference.json'), JSON.stringify({
  version, project: relative(temp, target), files: hashes
}, null, 2));
console.log('Reference ready: ' + output);
