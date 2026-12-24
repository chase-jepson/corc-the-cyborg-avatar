/* Writes index.html from demo/template.html and the artwork.
 * The artwork has to be inside the page: a page opened from disk can't fetch a file. */
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const SCRIPTS = [
  'rig/corc-arm-3d.js',
  'rig/corc-renderer.js',
  'rig/corc-animations.js',
  'rig/corc-controller.js',
  'rig/corc-capture.js',
  'demo/playground.js',
];
const SIZES = [64, 100, 150, 200, 300, 400];
const FIRST_SIZE = 300;
const GROUPS = {
  Communication: { talking: 'Talking', listening: 'Listening', thinking: 'Thinking', 'reading-lens': 'Reading Lens', processing: 'Processing' },
  Expressions: { blink: 'Blink', happy: 'Happy', surprised: 'Surprised', confused: 'Confused', yawn: 'Yawn' },
  Movement: { idle: 'Idle', settle: 'Settle', 'arm-stretch': 'Arm Stretch', wave: 'Wave', 'tiny-hop': 'Tiny Hop' },
  System: { notification: 'Notification', sleep: 'Sleep', 'inflate-throat': 'Inflate Throat' },
};

const button = (key, label) => `<button type="button" data-animation="${key}" aria-pressed="false">${label}</button>`;
const sections = Object.entries(GROUPS)
  .map(([name, items]) => {
    const buttons = Object.entries(items).map(([key, label]) => button(key, label)).join('');
    return `<section class="category"><h3>${name}</h3><div class="animation-grid">${buttons}</div></section>`;
  })
  .join('\n');
const sizes = SIZES.map(
  (size) => `<button type="button" data-size="${size}" aria-pressed="${size === FIRST_SIZE}">${size}</button>`,
).join('');
const scripts = SCRIPTS.map((file) => `<script src="${file}"></script>`).join('\n');

function buildPage() {
  const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
  const parts = {
    SVG: read('rig/corc-vector.svg').replace('<svg ', '<svg class="avatar" '),
    SECTIONS: sections,
    SIZES: sizes,
    SCRIPTS: scripts,
  };
  return read('demo/template.html').replace(/<!-- (SVG|SECTIONS|SIZES|SCRIPTS) -->/g, (_, name) => parts[name]);
}

module.exports = { buildPage };

if (require.main === module) {
  fs.writeFileSync(path.join(root, 'index.html'), buildPage());
  console.log('Wrote index.html');
}
