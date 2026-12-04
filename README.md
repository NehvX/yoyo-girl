# YoYo-Girl

![YoYo-Girl cover](cover.png)

A small browser game I made with plain HTML, CSS and JavaScript. No engine, no libraries, no image or sound files. Everything you see is drawn on a canvas with basic shapes, and the sounds are made by the browser on the fly.

## The idea

YoYo-Girl can only move at super speed. Whenever she leaves her safe zone she leaves a glowing trace behind her. Run a loop around some zombies, get back to the safe zone, and the trace closes into a circle. Every zombie caught inside it takes a hit.

The catch is that the trace is also your weak spot. If a zombie touches it while you're out there, the level starts over. And while you're busy drawing loops, the zombies keep walking toward the safe zone and chewing on it. If its health runs out, you lose too.

![Drawing a loop around a boss](screenshots/gameplay.png)

## How to play

- **Arrow keys or WASD** to run (or hold the mouse button to run toward the pointer)
- Leave the safe zone to start drawing a trace
- Go back into the safe zone to close the circle and hit everything inside it
- Don't let zombies touch your trace (or you)
- Grab med packs to repair the safe zone. They only show up while you're outside.
- **R** restarts the level, **M** turns sound on or off

![Closing the circle](screenshots/circle.png)

## Zombies

| Zombie | What's different about it |
|---|---|
| Normal (green) | Slow, one hit |
| Fast (yellow) | Quick, one hit |
| Big (blue) | Slow, takes two hits |
| Boss (red, with a crown) | Shows up on levels 3 and 5, takes three or four hits |

There are 5 levels. Each one throws more zombies at you, and the bosses get bigger.

![Level 5 boss](screenshots/4_boss_fight.png)

## Custom boss

Beat level 5 and you unlock a boss maker. Pick the color, health, speed, size and how many helper zombies come along, then fight it. There's a live preview so you can see your boss before you take it on.

![Custom boss maker](screenshots/custom-boss.png)

There's also a secret hiding somewhere in the top bar. I'm not going to say more than that.

## Running it

Download or clone the repo and open `index.html` in any browser. That's it, nothing to install.

```
git clone https://github.com/NehvX/yoyo-girl.git
```

## Changing the levels

All the level data is in one array near the top of `game.js`, so it's easy to mess with:

```js
let levels = [
  { normal: 4,  fast: 0, big: 0, boss: 0, bossHealth: 0, spawnTime: 120 },
  { normal: 6,  fast: 2, big: 0, boss: 0, bossHealth: 0, spawnTime: 110 },
  ...
];
```

Change the numbers to add more zombies, make them show up faster (`spawnTime` is in frames, 60 is about a second) or give a boss more health. Add a new line to add a new level.

![Title screen](screenshots/title.png)

## Files

- `index.html` - the page and the menu screens
- `style.css` - the styling
- `game.js` - the whole game
- `screenshots/` and `cover.png` - just for this page
