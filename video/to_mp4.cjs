// footage/<name>/frames + frames.json → intro/assets/<name>.mp4 (constant 30 fps, real timing).
// Prints each mark's time in the clip, for placing narration and Sunita's voice.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const name = process.argv[2];
const DIR = path.join(__dirname, 'footage', name);
const frames = JSON.parse(fs.readFileSync(path.join(DIR, 'frames.json'), 'utf8'));
const marks = JSON.parse(fs.readFileSync(path.join(DIR, 'marks.json'), 'utf8'));
const t0 = frames[0].t;

const lines = ['ffconcat version 1.0'];
frames.forEach((f, i) => {
  const next = frames[i + 1] ? frames[i + 1].t : f.t + 1 / 30;
  lines.push(`file 'frames/${f.file}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
});
lines.push(`file 'frames/${frames[frames.length - 1].file}'`);
fs.writeFileSync(path.join(DIR, 'list.ffconcat'), lines.join('\n'));

const out = path.join(__dirname, 'intro', 'assets', `${name}.mp4`);
execFileSync(
  'ffmpeg',
  ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'list.ffconcat',
    '-vf', 'scale=1920:1080:flags=lanczos,fps=30,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-movflags', '+faststart', out],
  { cwd: DIR, stdio: 'inherit' },
);
const at = Object.fromEntries(marks.map((m) => [m.name, +(m.t - t0).toFixed(2)]));
fs.writeFileSync(path.join(DIR, 'at.json'), JSON.stringify(at, null, 1));
console.log(out, `length ${(frames[frames.length - 1].t - t0).toFixed(1)}s`);
console.log(at);
