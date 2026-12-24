# Corc the Cyborg: the avatar

Corc is a small toad with a robot eye and a robot arm. This repository holds the character: one layered SVG, and plain
JavaScript that moves it. There are 18 animations. No library, no build step for the rig, no image frames.

<img src="corc.png" width="420" alt="Corc, a green cartoon toad with a robot eye and an antenna, waves a robot arm">

## See it move

Download the repository and open `index.html` in a browser. It works from disk, without a server.

Pick an animation, change the speed, or drag the timeline to hold one frame.

## How it works

| File | What it does |
| --- | --- |
| `rig/corc-vector.svg` | The drawing, cut into named parts |
| `rig/corc-arm-3d.js` | The robot arm: joints solved in 3D, then drawn flat |
| `rig/corc-renderer.js` | Puts one pose on the drawing, and takes it off again without a trace |
| `rig/corc-animations.js` | The 18 animations. Each one turns a time into a pose |
| `rig/corc-controller.js` | The clock: play, pause, seek, speed, stop |
| `rig/corc-capture.js` | Optional: saves the current frame as a PNG |

The drawing is flat, so a part that turns would tear away from its neighbor. The renderer bends both sides of each cut
through the same curve instead. `test/seams.test.js` checks that they stay together.

## Use the rig on a page

Serve the repository from a local server, for example with `npx serve`, and put this in a page at its root:

```html
<div id="corc" style="width: 300px; margin: 60px"></div>

<script src="rig/corc-arm-3d.js"></script>
<script src="rig/corc-renderer.js"></script>
<script src="rig/corc-animations.js"></script>
<script src="rig/corc-controller.js"></script>
<script>
  fetch('rig/corc-vector.svg')
    .then((response) => response.text())
    .then((drawing) => {
      const box = document.querySelector('#corc');
      box.innerHTML = drawing;
      const svg = box.querySelector('svg');
      svg.setAttribute('viewBox', '-176 0 1664 1199'); // room for the wave
      svg.removeAttribute('width');
      svg.removeAttribute('height');

      const corc = new CorcAnimationController(svg);
      corc.setPlaybackMode('reset'); // a short animation plays once
      corc.playAnimation('wave');
    });
</script>
```

Keep these four things in mind:

- The SVG has to be inside the page. An `<img>` can't be animated this way.
- Load the scripts in the order above.
- Put one Corc on a page. The parts have fixed names, so a second one needs its own `<iframe>`.
- Don't let a framework redraw the SVG. Insert it once, and call `stopAnimation()` before you remove it.

### Controller

```js
corc.playAnimation('talking'); // one at a time
corc.pause();
corc.seek(1200); // milliseconds
corc.resume();
corc.setAnimationSpeed(1.5); // 0.25 to 2.5
corc.setPlaybackMode('replay'); // or 'reset'
corc.stopAnimation(); // back to rest
```

A function as the second argument of `CorcAnimationController` hears about every change.

### Animations

These go on until you stop them: `idle`, `talking`, `listening`, `thinking`, `processing`, `reading-lens`, `confused`,
`sleep`.

These are short: `blink`, `happy`, `surprised`, `yawn`, `settle`, `wave`, `arm-stretch`, `tiny-hop`, `notification`,
`inflate-throat`. They play once with `'reset'` and repeat with `'replay'`.

## Change something

You need Node.js 22 or newer. There is nothing to install.

```sh
npm run build   # writes index.html again, after a change to the SVG or to demo/
npm test
```

`npm test` plays all 18 animations without a browser. It checks that each one ends exactly at rest, that the arm keeps
its length, and that the parts stay together. It can't see how a frame looks, so also look at the page.

## Known limits

- When you enlarge a frame, you can find hairlines between parts, for example between the robot fingers.
- The robot arm and a tilted head can't move at the same time. The renderer refuses that pose.

## Where Corc comes from

Chase Jepson made Corc with AI help. The first image came from ChatGPT. The vector drawing, the rig and the animations
were built from it with AI tools. Corc is the character in Corc the Cyborg, a Mac app for running AI agents.

This repository starts from one commit. The earlier history, the review pictures and the image-comparison tests that
need them are not here.

## License

The code is under the [MIT License](LICENSE). The character, the drawing and the animations are not, and this
repository gives no license to reuse them. They started as an AI-generated image, so parts of them may have no
copyright. Chase Jepson reserves the rights that exist. [NOTICE](NOTICE) lists the files.
