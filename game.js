// YoYo-Girl
// Run out of the safe zone, draw a loop with your trace, and run back in.
// Every zombie inside the loop gets hit.

let canvas = document.getElementById("canvas");
let ctx = canvas.getContext("2d");

let WIDTH = 800;
let HEIGHT = 600;
let HUD_HEIGHT = 36;

// ---------------- LEVEL DATA ----------------
// Edit these numbers to change the levels.
// normal, fast, big, boss = how many of each zombie
// bossHealth = health of the boss (never more than 4)
// spawnTime = frames between new zombies (60 frames is about 1 second)
let levels = [
  { normal: 4,  fast: 0, big: 0, boss: 0, bossHealth: 0, spawnTime: 120 },
  { normal: 6,  fast: 2, big: 0, boss: 0, bossHealth: 0, spawnTime: 110 },
  { normal: 6,  fast: 3, big: 2, boss: 1, bossHealth: 3, spawnTime: 100 },
  { normal: 8,  fast: 5, big: 3, boss: 0, bossHealth: 0, spawnTime: 90 },
  { normal: 10, fast: 6, big: 4, boss: 1, bossHealth: 4, spawnTime: 80 }
];

// ---------------- ZOMBIE TYPES ----------------
// damage = how much safe zone health it removes each frame while attacking
let zombieTypes = {
  normal: { color: "#6a9c3a", speed: 0.6,  radius: 12, health: 1, damage: 0.03 },
  fast:   { color: "#d9a520", speed: 1.3,  radius: 10, health: 1, damage: 0.03 },
  big:    { color: "#4a6b9a", speed: 0.45, radius: 18, health: 2, damage: 0.05 },
  boss:   { color: "#9b2c2c", speed: 0.4,  radius: 30, health: 3, damage: 0.08 }
};

// settings for the custom boss (filled in by the boss maker screen)
let customBoss = { color: "#9b2c2c", health: 3, speed: 0.5, radius: 30, helpers: 3 };
let playingCustom = false; // true while fighting the custom boss

// ---------------- GAME VARIABLES ----------------
// states: title, tutorial, playing, levelComplete, gameOver, win,
//         cheat, bossMaker, customWin
let state = "title";
let currentLevel = 0;
let frameCount = 0; // goes up by 1 every frame, used for animations

let player = { x: 400, y: 320, radius: 9, speed: 5, outside: false, dirX: 1, trail: [] };
let safeZone = { x: 400, y: 320, radius: 60, health: 100, maxHealth: 100, hurtTimer: 0 };

let trace = [];       // list of points {x, y} the player has run over
let zombies = [];
let spawnQueue = [];  // zombie types still waiting to appear
let spawnTimer = 0;
let medPacks = [];
let medTimer = 0;

let flashTrace = [];  // copy of the last closed circle, drawn for a moment
let flashTimer = 0;
let bossLabelTimer = 0;

// effects
let particles = [];     // little squares that fly out when something happens
let floatingTexts = []; // text like "+25" that floats up and fades
let shakeTimer = 0;     // the screen shakes while this is above 0

// grass tufts for the background, placed randomly once
let grass = [];
for (let i = 0; i < 90; i++) {
  grass.push({ x: Math.random() * WIDTH, y: HUD_HEIGHT + Math.random() * (HEIGHT - HUD_HEIGHT) });
}

let keys = { left: false, right: false, up: false, down: false };
let mouseDown = false;
let mouseX = 0;
let mouseY = 0;

// the Restart button drawn in the top bar
let restartBox = { x: 535, y: 6, width: 100, height: 24 };

// the "Safe Zone" words in the top bar (click them 7 times for the secret code)
let secretBox = { x: 225, y: 0, width: 92, height: 36 };

// secret code
let safeZoneClicks = 0;
let cheatTyped = "";
let SECRET_CODE = "harvest";
let cheatReturnState = "playing"; // where Esc goes back to
let cheatReturnScreen = null;
let customUnlocked = false;       // true after beating level 5 or using the code

// ---------------- SCREENS ----------------
let titleScreen = document.getElementById("titleScreen");
let tutorialScreen = document.getElementById("tutorialScreen");
let messageScreen = document.getElementById("messageScreen");
let messageTitle = document.getElementById("messageTitle");
let messageText = document.getElementById("messageText");
let messageButton = document.getElementById("messageButton");
let customBossButton = document.getElementById("customBossButton");
let cheatScreen = document.getElementById("cheatScreen");
let cheatInfo = document.getElementById("cheatInfo");
let cheatText = document.getElementById("cheatText");
let levelButtons = document.getElementById("levelButtons");
let bossScreen = document.getElementById("bossScreen");
let previewCanvas = document.getElementById("bossPreview");
let previewCtx = previewCanvas.getContext("2d");

function hideAllScreens() {
  titleScreen.style.display = "none";
  tutorialScreen.style.display = "none";
  messageScreen.style.display = "none";
  cheatScreen.style.display = "none";
  bossScreen.style.display = "none";
}

function showMessage(title, text, buttonText) {
  hideAllScreens();
  messageTitle.textContent = title;
  messageText.textContent = text;
  messageButton.textContent = buttonText;
  customBossButton.style.display = "none";
  messageScreen.style.display = "block";
}

function goToTitle() {
  hideAllScreens();
  titleScreen.style.display = "block";
  state = "title";
  playingCustom = false;
  zombies = [];
  trace = [];
  medPacks = [];
  player.trail = [];
}

document.getElementById("startButton").onclick = function () {
  hideAllScreens();
  tutorialScreen.style.display = "block";
  state = "tutorial";
};

function startGame() {
  playingCustom = false;
  currentLevel = 0;
  startLevel();
}

document.getElementById("playButton").onclick = startGame;
document.getElementById("skipButton").onclick = startGame;

messageButton.onclick = function () {
  if (state == "levelComplete") {
    currentLevel = currentLevel + 1;
    startLevel();
  } else if (state == "gameOver") {
    startLevel(); // try the same level again
  } else if (state == "win") {
    goToTitle();
  } else if (state == "customWin") {
    openBossMaker();
  }
};

customBossButton.onclick = function () {
  openBossMaker();
};

// make one button for each level on the secret code screen
for (let i = 0; i < levels.length; i++) {
  let button = document.createElement("button");
  button.textContent = "Level " + (i + 1);
  button.onclick = function () {
    playingCustom = false;
    currentLevel = i;
    startLevel();
  };
  levelButtons.appendChild(button);
}
levelButtons.appendChild(document.createElement("br"));
let cheatBossButton = document.createElement("button");
cheatBossButton.textContent = "Make Custom Boss";
cheatBossButton.onclick = function () {
  openBossMaker();
};
levelButtons.appendChild(cheatBossButton);

// the custom boss button on the title screen
let titleBossButton = document.getElementById("titleBossButton");
titleBossButton.onclick = function () {
  openBossMaker();
};

// call this when the custom boss maker is unlocked
// (by beating level 5 or by using the secret code)
function unlockCustomBoss() {
  customUnlocked = true;
  titleBossButton.style.display = "inline-block";
}

// ---------------- SECRET CODE ----------------
function openCheat() {
  // remember where we were, so Esc can go back there
  cheatReturnState = state;
  cheatReturnScreen = null;
  if (titleScreen.style.display == "block") cheatReturnScreen = titleScreen;
  if (tutorialScreen.style.display == "block") cheatReturnScreen = tutorialScreen;
  if (messageScreen.style.display == "block") cheatReturnScreen = messageScreen;

  state = "cheat";
  keys.left = false;
  keys.right = false;
  keys.up = false;
  keys.down = false;
  mouseDown = false;
  cheatTyped = "";
  cheatText.textContent = "_";
  cheatInfo.textContent = "Type the secret code. Press Esc to go back.";
  levelButtons.style.display = "none";
  hideAllScreens();
  cheatScreen.style.display = "block";
}

function closeCheat() {
  cheatScreen.style.display = "none";
  state = cheatReturnState;
  if (cheatReturnScreen != null) {
    cheatReturnScreen.style.display = "block";
  }
}

function handleCheatKey(key) {
  if (key == "Escape") {
    closeCheat();
    return;
  }

  // the code was already right, so only the level buttons matter now
  if (cheatTyped == SECRET_CODE) return;

  if (key == "Backspace") {
    cheatTyped = cheatTyped.substring(0, cheatTyped.length - 1);
  } else if (key.length == 1) {
    // only single letters (not keys like Shift or Enter)
    cheatTyped = cheatTyped + key.toLowerCase();
  }

  cheatText.textContent = cheatTyped + "_";

  if (cheatTyped == SECRET_CODE) {
    cheatText.textContent = "Code accepted!";
    soundWin();
    cheatInfo.textContent = "Pick any level, or make your own boss. Press Esc to go back.";
    levelButtons.style.display = "block";
    unlockCustomBoss();
  } else if (cheatTyped.length >= SECRET_CODE.length) {
    cheatTyped = "";
    cheatText.textContent = "_";
    cheatInfo.textContent = "Wrong code. Try again or press Esc.";
    soundLose();
  }
}

// ---------------- BOSS MAKER ----------------
function openBossMaker() {
  hideAllScreens();
  bossScreen.style.display = "block";
  state = "bossMaker";
  zombies = [];
  trace = [];
  medPacks = [];
}

// copy the choices from the boss maker screen into customBoss
function readBossSettings() {
  customBoss.color = document.getElementById("bossColor").value;
  customBoss.health = Number(document.getElementById("bossHealth").value);
  customBoss.speed = Number(document.getElementById("bossSpeed").value);
  customBoss.radius = Number(document.getElementById("bossSize").value);
  customBoss.helpers = Number(document.getElementById("bossHelpers").value);
}

document.getElementById("fightButton").onclick = function () {
  readBossSettings();
  playingCustom = true;
  startLevel();
};

document.getElementById("bossBackButton").onclick = function () {
  goToTitle();
};

// draw the boss on the small preview canvas so you can see your choices
function drawBossPreview() {
  readBossSettings();
  previewCtx.fillStyle = "#2f4f2f";
  previewCtx.fillRect(0, 0, previewCanvas.width, previewCanvas.height);
  let fakeBoss = {
    x: 80,
    y: 88,
    type: "boss",
    color: customBoss.color,
    radius: customBoss.radius,
    health: customBoss.health,
    maxHealth: customBoss.health,
    hitTimer: 0,
    wobble: 0,
    dirX: 0,
    dirY: 1
  };
  drawZombie(previewCtx, fakeBoss);
}

// ---------------- INPUT ----------------
window.addEventListener("keydown", function (e) {
  // while the secret code screen is open, keys are used for typing
  if (state == "cheat") {
    handleCheatKey(e.key);
    e.preventDefault();
    return;
  }

  setKey(e.key, true);

  // M turns the sound on or off
  if (e.key == "m" || e.key == "M") {
    muted = !muted;
  }

  // R restarts the current level (while playing or after losing)
  if (e.key == "r" || e.key == "R") {
    if (state == "playing" || state == "gameOver") {
      startLevel();
    }
  }

  // Enter presses the button on the message screen
  if (e.key == "Enter" && messageScreen.style.display == "block") {
    messageButton.click();
  }

  // stop the arrow keys and space from scrolling the page
  if (e.key == "ArrowLeft" || e.key == "ArrowRight" || e.key == "ArrowUp" || e.key == "ArrowDown" || e.key == " ") {
    e.preventDefault();
  }
});

window.addEventListener("keyup", function (e) {
  setKey(e.key, false);
});

function setKey(key, isDown) {
  if (key == "ArrowLeft" || key == "a" || key == "A") keys.left = isDown;
  if (key == "ArrowRight" || key == "d" || key == "D") keys.right = isDown;
  if (key == "ArrowUp" || key == "w" || key == "W") keys.up = isDown;
  if (key == "ArrowDown" || key == "s" || key == "S") keys.down = isDown;
}

// if the window loses focus, let go of all keys
window.addEventListener("blur", function () {
  keys.left = false;
  keys.right = false;
  keys.up = false;
  keys.down = false;
  mouseDown = false;
});

// mouse: hold the button down to run toward the pointer
function updateMousePosition(e) {
  let rect = canvas.getBoundingClientRect();
  mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
  mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
}

canvas.addEventListener("mousedown", function (e) {
  updateMousePosition(e);
  if (state != "playing") return;

  // clicking the Restart box in the top bar restarts the level
  if (mouseX > restartBox.x && mouseX < restartBox.x + restartBox.width &&
      mouseY > restartBox.y && mouseY < restartBox.y + restartBox.height) {
    startLevel();
    return;
  }

  // clicks on the "Safe Zone" words are for the secret code, not for running
  if (isInsideSecretBox(mouseX, mouseY)) return;

  mouseDown = true;
});

// is the point on the "Safe Zone" words in the top bar?
function isInsideSecretBox(x, y) {
  return x > secretBox.x && x < secretBox.x + secretBox.width &&
         y > secretBox.y && y < secretBox.y + secretBox.height;
}

// secret: click the "Safe Zone" words in the top bar 7 times in a row.
// This listens on the whole game box, so it also works when a message
// screen (like Level Complete) is on top of the game.
document.getElementById("game").addEventListener("mousedown", function (e) {
  if (!isHUDVisible() || state == "cheat") return;
  if (e.target.tagName == "BUTTON") return;

  updateMousePosition(e);
  if (isInsideSecretBox(mouseX, mouseY)) {
    safeZoneClicks = safeZoneClicks + 1;
    // show the count so you can see each click worked
    addFloatingText(secretBox.x + secretBox.width / 2, 58, safeZoneClicks + " / 7", "#ffffff");
    soundClick();
    if (safeZoneClicks >= 7) {
      safeZoneClicks = 0;
      openCheat();
    }
  } else {
    safeZoneClicks = 0;
  }
});

canvas.addEventListener("mousemove", function (e) {
  updateMousePosition(e);
});

window.addEventListener("mouseup", function () {
  mouseDown = false;
});

// ---------------- HELPERS ----------------
function distance(x1, y1, x2, y2) {
  let dx = x2 - x1;
  let dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

function randomNumber(min, max) {
  return min + Math.random() * (max - min);
}

// the level we are playing: a normal level, or the custom boss fight
function getLevelData() {
  if (playingCustom) {
    return {
      normal: customBoss.helpers,
      fast: 0,
      big: 0,
      boss: 1,
      bossHealth: customBoss.health,
      spawnTime: 100
    };
  }
  return levels[currentLevel];
}

// ---------------- SOUND ----------------
// All sounds are made by the browser with simple tones (no sound files).
// The browser only allows sound after the player clicks or presses a key,
// so the audio is started on the first click or key press.
let audio = null;
let muted = false;

function startAudio() {
  if (audio == null) {
    let AudioType = window.AudioContext || window.webkitAudioContext;
    if (AudioType) audio = new AudioType();
  }
  if (audio != null && audio.state == "suspended") {
    audio.resume();
  }
}

window.addEventListener("mousedown", startAudio);
window.addEventListener("keydown", startAudio);

// Play one tone.
// startFreq / endFreq: the pitch slides from one to the other (in Hz)
// duration: how long it lasts in seconds
// wave: "sine", "square", "triangle" or "sawtooth" (each sounds different)
// volume: 0 to 1
// delay: seconds to wait before playing (used to make little tunes)
function playSound(startFreq, endFreq, duration, wave, volume, delay) {
  if (audio == null || muted) return;

  let osc = audio.createOscillator(); // makes the tone
  let gain = audio.createGain();      // controls the volume
  let t = audio.currentTime + delay;

  osc.type = wave;
  osc.frequency.setValueAtTime(startFreq, t);
  osc.frequency.linearRampToValueAtTime(endFreq, t + duration);

  // start at the volume and fade to silent
  gain.gain.setValueAtTime(volume, t);
  gain.gain.linearRampToValueAtTime(0, t + duration);

  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(t);
  osc.stop(t + duration);
}

// a few named sounds so the rest of the code is easy to read
function soundLeaveZone() { playSound(300, 500, 0.08, "square", 0.05, 0); }
function soundCircle()    { playSound(400, 900, 0.15, "triangle", 0.15, 0); }
function soundHit()       { playSound(600, 200, 0.12, "square", 0.1, 0.05); }
function soundKO()        { playSound(220, 50, 0.3, "sawtooth", 0.12, 0.05); }
function soundSpawn()     { playSound(90, 70, 0.15, "sawtooth", 0.04, 0); }
function soundZoneHurt()  { playSound(110, 70, 0.1, "sine", 0.2, 0); }
function soundBoss()      { playSound(130, 55, 0.9, "sawtooth", 0.18, 0); }
function soundClick()     { playSound(800, 800, 0.03, "square", 0.05, 0); }

function soundMedPack() {
  playSound(660, 660, 0.08, "sine", 0.2, 0);
  playSound(990, 990, 0.12, "sine", 0.2, 0.08);
}

function soundLose() {
  playSound(400, 300, 0.2, "triangle", 0.25, 0);
  playSound(300, 100, 0.5, "triangle", 0.25, 0.2);
}

function soundLevelComplete() {
  playSound(523, 523, 0.1, "square", 0.08, 0);
  playSound(659, 659, 0.1, "square", 0.08, 0.12);
  playSound(784, 784, 0.2, "square", 0.08, 0.24);
}

function soundWin() {
  let notes = [523, 659, 784, 1047, 784, 1047];
  for (let i = 0; i < notes.length; i++) {
    playSound(notes[i], notes[i], 0.15, "square", 0.08, i * 0.15);
  }
}

// every button on the menus makes a click sound
document.addEventListener("click", function (e) {
  if (e.target.tagName == "BUTTON") soundClick();
});

// ---------------- EFFECTS ----------------
function addParticles(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    let angle = Math.random() * Math.PI * 2;
    let speed = randomNumber(1, 4);
    particles.push({
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 30,
      color: color,
      size: randomNumber(2, 5)
    });
  }
}

function addFloatingText(x, y, text, color) {
  floatingTexts.push({ x: x, y: y, text: text, color: color, life: 45 });
}

function updateEffects() {
  for (let i = particles.length - 1; i >= 0; i--) {
    let p = particles[i];
    p.x = p.x + p.vx;
    p.y = p.y + p.vy;
    p.vx = p.vx * 0.95; // slow down a little each frame
    p.vy = p.vy * 0.95;
    p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }

  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    let t = floatingTexts[i];
    t.y = t.y - 0.7;
    t.life--;
    if (t.life <= 0) floatingTexts.splice(i, 1);
  }

  if (shakeTimer > 0) shakeTimer--;
  if (safeZone.hurtTimer > 0) safeZone.hurtTimer--;
}

// remember the last few places the player was, for the speed trail
function updateTrail() {
  player.trail.push({ x: player.x, y: player.y });
  if (player.trail.length > 8) {
    player.trail.shift();
  }
}

// ---------------- LEVEL SETUP ----------------
function startLevel() {
  let data = getLevelData();

  player.x = safeZone.x;
  player.y = safeZone.y;
  player.outside = false;
  player.trail = [];
  safeZone.health = safeZone.maxHealth;

  trace = [];
  zombies = [];
  medPacks = [];
  medTimer = 0;
  flashTrace = [];
  flashTimer = 0;
  bossLabelTimer = 0;
  particles = [];
  floatingTexts = [];
  shakeTimer = 0;

  // build the list of zombies for this level
  spawnQueue = [];
  for (let i = 0; i < data.normal; i++) spawnQueue.push("normal");
  for (let i = 0; i < data.fast; i++) spawnQueue.push("fast");
  for (let i = 0; i < data.big; i++) spawnQueue.push("big");

  // mix the list up by swapping each item with a random one
  for (let i = 0; i < spawnQueue.length; i++) {
    let j = Math.floor(Math.random() * spawnQueue.length);
    let temp = spawnQueue[i];
    spawnQueue[i] = spawnQueue[j];
    spawnQueue[j] = temp;
  }

  // put the boss in the middle of the list
  for (let i = 0; i < data.boss; i++) {
    let middle = Math.floor(spawnQueue.length / 2);
    spawnQueue.splice(middle, 0, "boss");
  }

  spawnTimer = 60; // first zombie after about 1 second
  hideAllScreens();
  state = "playing";
}

function spawnZombie(type) {
  let info = zombieTypes[type];
  let z = {
    x: 0,
    y: 0,
    type: type,
    color: info.color,
    speed: info.speed,
    radius: info.radius,
    health: info.health,
    maxHealth: info.health,
    damage: info.damage,
    hitTimer: 0,
    wobble: Math.random() * 6, // so zombies do not all bob at the same time
    dirX: 0,                   // direction it is walking
    dirY: 1
  };

  if (type == "boss") {
    if (playingCustom) {
      z.health = customBoss.health;
      z.radius = customBoss.radius;
      z.speed = customBoss.speed;
      z.color = customBoss.color;
    } else {
      z.health = levels[currentLevel].bossHealth;
      z.radius = 18 + z.health * 4; // a boss with more health is bigger
    }
    z.maxHealth = z.health;
    bossLabelTimer = 120; // show the "Boss" text for 2 seconds
    soundBoss();
    shakeTimer = 20;
  }

  // pick a random side of the screen
  let side = Math.floor(Math.random() * 4);
  if (side == 0) { // top
    z.x = randomNumber(z.radius, WIDTH - z.radius);
    z.y = HUD_HEIGHT + z.radius;
  } else if (side == 1) { // bottom
    z.x = randomNumber(z.radius, WIDTH - z.radius);
    z.y = HEIGHT - z.radius;
  } else if (side == 2) { // left
    z.x = z.radius;
    z.y = randomNumber(HUD_HEIGHT + z.radius, HEIGHT - z.radius);
  } else { // right
    z.x = WIDTH - z.radius;
    z.y = randomNumber(HUD_HEIGHT + z.radius, HEIGHT - z.radius);
  }

  addParticles(z.x, z.y, "#8a6a4a", 10); // dirt when it climbs out
  soundSpawn();
  zombies.push(z);
}

function spawnMedPack() {
  let x = randomNumber(30, WIDTH - 30);
  let y = randomNumber(HUD_HEIGHT + 30, HEIGHT - 30);
  // keep trying until the med pack is not on top of the safe zone
  while (distance(x, y, safeZone.x, safeZone.y) < safeZone.radius + 40) {
    x = randomNumber(30, WIDTH - 30);
    y = randomNumber(HUD_HEIGHT + 30, HEIGHT - 30);
  }
  medPacks.push({ x: x, y: y, life: 600 }); // stays for about 10 seconds
}

// ---------------- UPDATE ----------------
function update() {
  movePlayer();
  checkSafeZone();
  updateSpawning();
  updateZombies();
  if (state != "playing") return; // the level was lost
  updateMedPacks();

  if (flashTimer > 0) flashTimer--;
  if (bossLabelTimer > 0) bossLabelTimer--;

  // level is won when no zombies are left and none are waiting to appear
  if (spawnQueue.length == 0 && zombies.length == 0) {
    if (playingCustom) {
      state = "customWin";
      soundWin();
      showMessage("Custom Boss Defeated!", "Nice work. Want to build a tougher one?", "Make Another Boss");
    } else if (currentLevel == levels.length - 1) {
      state = "win";
      soundWin();
      showMessage("You Win!", "YoYo-Girl cleared every level. You unlocked the custom boss maker!", "Back to Title");
      customBossButton.style.display = "inline-block";
      unlockCustomBoss();
    } else {
      state = "levelComplete";
      soundLevelComplete();
      showMessage("Level " + (currentLevel + 1) + " Complete!", "Get ready for the next level.", "Next Level");
    }
  }
}

function movePlayer() {
  let dx = 0;
  let dy = 0;
  if (keys.left) dx = dx - 1;
  if (keys.right) dx = dx + 1;
  if (keys.up) dy = dy - 1;
  if (keys.down) dy = dy + 1;

  // no keys pressed, so use the mouse if it is held down
  if (dx == 0 && dy == 0 && mouseDown) {
    dx = mouseX - player.x;
    dy = mouseY - player.y;
    if (distance(player.x, player.y, mouseX, mouseY) < player.speed) {
      dx = 0;
      dy = 0;
    }
  }

  // divide by the length so she always runs at the same speed (even diagonally)
  let length = Math.sqrt(dx * dx + dy * dy);
  if (length > 0) {
    player.x = player.x + (dx / length) * player.speed;
    player.y = player.y + (dy / length) * player.speed;
    if (dx != 0) player.dirX = dx / length; // which way she is facing
  }

  // keep her on the screen
  if (player.x < player.radius) player.x = player.radius;
  if (player.x > WIDTH - player.radius) player.x = WIDTH - player.radius;
  if (player.y < HUD_HEIGHT + player.radius) player.y = HUD_HEIGHT + player.radius;
  if (player.y > HEIGHT - player.radius) player.y = HEIGHT - player.radius;

  updateTrail();
}

function checkSafeZone() {
  let inside = distance(player.x, player.y, safeZone.x, safeZone.y) < safeZone.radius;

  if (!inside && !player.outside) {
    // she just left the safe zone: start a new trace
    player.outside = true;
    soundLeaveZone();
    trace = [{ x: player.x, y: player.y }];
    medTimer = 0;
  } else if (!inside && player.outside) {
    // still outside: add a point when she has moved far enough
    let last = trace[trace.length - 1];
    if (distance(last.x, last.y, player.x, player.y) >= 4) {
      trace.push({ x: player.x, y: player.y });
    }
  } else if (inside && player.outside) {
    // she came back: close the circle
    player.outside = false;
    trace.push({ x: player.x, y: player.y });
    closeCircle();
    trace = [];
  }
}

// Is the point (x, y) inside the closed trace?
// Imagine a line going from the point straight to the right.
// Count how many trace segments that line crosses.
// An odd number of crossings means the point is inside the shape.
// (The last point is joined back to the first point to close the shape.)
function isInsideTrace(x, y) {
  let crossings = 0;
  for (let i = 0; i < trace.length; i++) {
    let a = trace[i];
    let b;
    if (i == trace.length - 1) {
      b = trace[0];
    } else {
      b = trace[i + 1];
    }

    // does this segment go across the height y?
    if ((a.y > y) != (b.y > y)) {
      // find the x where the segment crosses height y
      let crossX = a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y);
      if (crossX > x) {
        crossings = crossings + 1;
      }
    }
  }
  return crossings % 2 == 1;
}

function closeCircle() {
  if (trace.length < 3) return; // too small to be a circle

  let hits = 0;
  let kills = 0;
  for (let i = 0; i < zombies.length; i++) {
    let z = zombies[i];
    if (isInsideTrace(z.x, z.y)) {
      z.health = z.health - 1;
      z.hitTimer = 15;
      hits = hits + 1;
      if (z.health <= 0) {
        kills = kills + 1;
        addParticles(z.x, z.y, z.color, 25);
        addFloatingText(z.x, z.y - z.radius, "KO!", "#ffffff");
      } else {
        addParticles(z.x, z.y, z.color, 10);
        addFloatingText(z.x, z.y - z.radius, "-1", "#ff8080");
      }
    }
  }

  // remove dead zombies (go backwards so splice does not skip any)
  for (let i = zombies.length - 1; i >= 0; i--) {
    if (zombies[i].health <= 0) {
      zombies.splice(i, 1);
    }
  }

  // pink sparkles along the closed loop
  for (let i = 0; i < trace.length; i = i + 8) {
    addParticles(trace[i].x, trace[i].y, "#ff69b4", 2);
  }

  soundCircle();
  if (kills > 0) {
    soundKO();
  } else if (hits > 0) {
    soundHit();
  }

  if (hits > 0) shakeTimer = 10;
  flashTrace = trace;
  flashTimer = 20;
}

function updateSpawning() {
  if (spawnQueue.length == 0) return;
  spawnTimer--;
  if (spawnTimer <= 0) {
    spawnZombie(spawnQueue.shift());
    spawnTimer = getLevelData().spawnTime;
  }
}

function updateZombies() {
  let traceTouched = false;
  let zoneAttacked = false;

  for (let i = 0; i < zombies.length; i++) {
    let z = zombies[i];

    // walk toward the safe zone, stop at its edge and attack it
    let d = distance(z.x, z.y, safeZone.x, safeZone.y);
    let stopDistance = safeZone.radius + z.radius;
    if (d > stopDistance) {
      z.dirX = (safeZone.x - z.x) / d;
      z.dirY = (safeZone.y - z.y) / d;
      z.x = z.x + z.dirX * z.speed;
      z.y = z.y + z.dirY * z.speed;
    } else {
      safeZone.health = safeZone.health - z.damage;
      safeZone.hurtTimer = 10;
      zoneAttacked = true;
    }

    if (z.hitTimer > 0) z.hitTimer--;

    // check if this zombie touches the trace or the player
    if (player.outside) {
      for (let j = 0; j < trace.length; j++) {
        if (distance(z.x, z.y, trace[j].x, trace[j].y) < z.radius + 2) {
          traceTouched = true;
        }
      }
      if (distance(z.x, z.y, player.x, player.y) < z.radius + player.radius) {
        traceTouched = true;
      }
    }
  }

  // a thud about every 3/4 of a second while the safe zone is being attacked
  if (zoneAttacked && frameCount % 45 == 0) soundZoneHurt();

  if (traceTouched) {
    state = "gameOver";
    shakeTimer = 15;
    addParticles(player.x, player.y, "#ffd84a", 20);
    soundLose();
    showMessage("Level Failed", "A zombie touched your trace. Try this level again.", "Retry");
  } else if (safeZone.health <= 0) {
    safeZone.health = 0;
    state = "gameOver";
    shakeTimer = 15;
    addParticles(safeZone.x, safeZone.y, "#64b4ff", 30);
    soundLose();
    showMessage("Level Failed", "The safe zone was destroyed. Try this level again.", "Retry");
  }
}

function updateMedPacks() {
  // new med packs only appear while she is outside
  if (player.outside) {
    medTimer++;
    if (medTimer >= 180) { // about every 3 seconds
      medTimer = 0;
      if (medPacks.length < 2) {
        spawnMedPack();
      }
    }
  }

  for (let i = medPacks.length - 1; i >= 0; i--) {
    let m = medPacks[i];
    m.life--;
    if (m.life <= 0) {
      medPacks.splice(i, 1);
    } else if (distance(m.x, m.y, player.x, player.y) < player.radius + 12) {
      safeZone.health = safeZone.health + 25;
      if (safeZone.health > safeZone.maxHealth) safeZone.health = safeZone.maxHealth;
      addParticles(m.x, m.y, "#40ff40", 15);
      addFloatingText(m.x, m.y - 10, "+25", "#60ff60");
      soundMedPack();
      medPacks.splice(i, 1);
    }
  }
}

// on the title screen the girl runs in a circle around the safe zone
function updateTitleDemo() {
  let angle = frameCount * 0.03;
  player.x = safeZone.x + Math.cos(angle) * 150;
  player.y = safeZone.y + Math.sin(angle) * 150;
  player.dirX = -Math.sin(angle);
  updateTrail();
}

// ---------------- DRAWING ----------------
function draw() {
  // shake the whole world (not the top bar) by moving it a little
  ctx.save();
  if (shakeTimer > 0) {
    ctx.translate(randomNumber(-4, 4), randomNumber(-4, 4));
  }

  drawBackground();
  drawSafeZone();
  drawMedPacks();
  drawFlash();
  drawTrace();
  for (let i = 0; i < zombies.length; i++) {
    drawZombie(ctx, zombies[i]);
  }
  drawPlayer();
  drawParticles();
  drawFloatingTexts();

  ctx.restore();

  // the top bar only shows during a level (or the screens right after one)
  if (isHUDVisible()) {
    drawHUD();
  }

  if (bossLabelTimer > 0 && state == "playing") {
    // the text grows and shrinks a little
    let size = 48 + Math.sin(frameCount * 0.2) * 6;
    ctx.fillStyle = "#ff4040";
    ctx.font = "bold " + size + "px Arial";
    ctx.textAlign = "center";
    ctx.fillText("Boss", WIDTH / 2, 110);
  }
}

// the top bar only shows during a level (or the screens right after one)
function isHUDVisible() {
  if (state == "title" || state == "tutorial" || state == "bossMaker") return false;
  if (state == "cheat" && (cheatReturnState == "title" || cheatReturnState == "tutorial")) return false;
  return true;
}

function drawBackground() {
  ctx.fillStyle = "#2f4f2f";
  ctx.fillRect(-10, -10, WIDTH + 20, HEIGHT + 20);

  // little grass tufts made of 3 short lines
  ctx.strokeStyle = "#3f6a3f";
  ctx.lineWidth = 2;
  for (let i = 0; i < grass.length; i++) {
    let g = grass[i];
    ctx.beginPath();
    ctx.moveTo(g.x - 4, g.y - 6);
    ctx.lineTo(g.x, g.y);
    ctx.lineTo(g.x, g.y - 8);
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x + 4, g.y - 6);
    ctx.stroke();
  }
}

function drawSafeZone() {
  // outer ring that slowly pulses in and out
  let pulse = Math.sin(frameCount * 0.05) * 4;
  ctx.beginPath();
  ctx.arc(safeZone.x, safeZone.y, safeZone.radius + 10 + pulse, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(100, 180, 255, 0.3)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // inside of the zone (blinks red while zombies are attacking it)
  ctx.beginPath();
  ctx.arc(safeZone.x, safeZone.y, safeZone.radius, 0, Math.PI * 2);
  if (safeZone.hurtTimer > 0 && frameCount % 10 < 5) {
    ctx.fillStyle = "rgba(255, 80, 80, 0.35)";
  } else {
    ctx.fillStyle = "rgba(100, 180, 255, 0.3)";
  }
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#64b4ff";
  ctx.stroke();

  // health ring around the edge: a full circle means full health
  let healthPart = safeZone.health / safeZone.maxHealth;
  ctx.beginPath();
  ctx.arc(safeZone.x, safeZone.y, safeZone.radius - 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * healthPart);
  if (healthPart < 0.3) {
    ctx.strokeStyle = "#ff5050";
  } else {
    ctx.strokeStyle = "#40c040";
  }
  ctx.lineWidth = 5;
  ctx.stroke();
}

function drawMedPacks() {
  for (let i = 0; i < medPacks.length; i++) {
    let m = medPacks[i];
    let bob = Math.sin(frameCount * 0.1 + m.x) * 3; // float up and down
    let y = m.y + bob;

    // blink when it is about to disappear
    if (m.life < 120 && frameCount % 10 < 5) continue;

    // green glow
    ctx.beginPath();
    ctx.arc(m.x, y, 16 + Math.sin(frameCount * 0.15) * 2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(80, 255, 80, 0.25)";
    ctx.fill();

    ctx.fillStyle = "white";
    ctx.fillRect(m.x - 10, y - 10, 20, 20);
    ctx.fillStyle = "red";
    ctx.fillRect(m.x - 2, y - 7, 4, 14);
    ctx.fillRect(m.x - 7, y - 2, 14, 4);
  }
}

function drawFlash() {
  if (flashTimer <= 0 || flashTrace.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(flashTrace[0].x, flashTrace[0].y);
  for (let i = 1; i < flashTrace.length; i++) {
    ctx.lineTo(flashTrace[i].x, flashTrace[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = "rgba(255, 105, 180, " + (flashTimer / 40) + ")";
  ctx.fill();
}

function drawTrace() {
  if (trace.length == 0) return;

  // draw the line twice: a wide see-through pink glow, then a thin yellow line
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    ctx.moveTo(trace[0].x, trace[0].y);
    for (let i = 1; i < trace.length; i++) {
      ctx.lineTo(trace[i].x, trace[i].y);
    }
    ctx.lineTo(player.x, player.y);
    if (pass == 0) {
      ctx.strokeStyle = "rgba(255, 105, 180, 0.35)";
      ctx.lineWidth = 9;
    } else {
      ctx.strokeStyle = "#ffd84a";
      ctx.lineWidth = 3;
    }
    ctx.stroke();
  }
}

// c is the canvas context to draw on, so this also works for the boss preview
function drawZombie(c, z) {
  let bob = Math.sin(frameCount * 0.1 + z.wobble) * 2; // bounce while walking
  let x = z.x;
  let y = z.y + bob;
  let r = z.radius;

  // shadow
  c.beginPath();
  c.ellipse(z.x, z.y + r * 0.9, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
  c.fillStyle = "rgba(0, 0, 0, 0.3)";
  c.fill();

  // arms reaching forward
  // (-dirY, dirX) points to the side of the zombie
  let sideX = -z.dirY;
  let sideY = z.dirX;
  c.strokeStyle = z.color;
  c.lineWidth = r * 0.35;
  c.lineCap = "round";
  for (let s = -1; s <= 1; s = s + 2) {
    let startX = x + sideX * r * 0.7 * s;
    let startY = y + sideY * r * 0.7 * s;
    c.beginPath();
    c.moveTo(startX, startY);
    c.lineTo(startX + z.dirX * r * 0.9, startY + z.dirY * r * 0.9);
    c.stroke();
  }
  c.lineCap = "butt";

  // body (white for a moment after being hit)
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  if (z.hitTimer > 0) {
    c.fillStyle = "white";
  } else {
    c.fillStyle = z.color;
  }
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = "black";
  c.stroke();

  // eyes look the way it is walking
  let lookX = z.dirX * r * 0.2;
  let lookY = z.dirY * r * 0.2;
  c.fillStyle = "#ff3030";
  c.beginPath();
  c.arc(x - r * 0.35 + lookX, y - r * 0.2 + lookY, r * 0.16, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(x + r * 0.35 + lookX, y - r * 0.2 + lookY, r * 0.16, 0, Math.PI * 2);
  c.fill();

  // mouth
  c.strokeStyle = "black";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x - r * 0.3 + lookX, y + r * 0.35 + lookY);
  c.lineTo(x + r * 0.3 + lookX, y + r * 0.35 + lookY);
  c.stroke();

  // bosses wear a crown
  if (z.type == "boss") {
    c.fillStyle = "#ffd700";
    c.beginPath();
    c.moveTo(x - r * 0.5, y - r * 0.8);
    c.lineTo(x - r * 0.5, y - r * 1.25);
    c.lineTo(x - r * 0.25, y - r * 1.0);
    c.lineTo(x, y - r * 1.35);
    c.lineTo(x + r * 0.25, y - r * 1.0);
    c.lineTo(x + r * 0.5, y - r * 1.25);
    c.lineTo(x + r * 0.5, y - r * 0.8);
    c.closePath();
    c.fill();
  }

  // health boxes above zombies that have more than 1 health
  if (z.maxHealth > 1) {
    let boxY = y - r - 12;
    if (z.type == "boss") boxY = y - r * 1.35 - 12;
    for (let h = 0; h < z.maxHealth; h++) {
      let boxX = x - z.maxHealth * 5 + h * 10;
      if (h < z.health) {
        c.fillStyle = "#ff4040";
      } else {
        c.fillStyle = "#444444";
      }
      c.fillRect(boxX, boxY, 8, 6);
    }
  }
}

function drawPlayer() {
  // speed trail: fading pink circles where she just was
  for (let i = 0; i < player.trail.length; i++) {
    let t = player.trail[i];
    let alpha = (i / player.trail.length) * 0.4;
    ctx.beginPath();
    ctx.arc(t.x, t.y, player.radius * 0.8, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 105, 180, " + alpha + ")";
    ctx.fill();
  }

  // shadow
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 9, 8, 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  ctx.fill();

  // yo-yo spinning around her on a string
  let spin = frameCount * 0.25;
  let yoyoX = player.x + Math.cos(spin) * 18;
  let yoyoY = player.y + Math.sin(spin) * 18;
  ctx.strokeStyle = "white";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(yoyoX, yoyoY);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(yoyoX, yoyoY, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#e03030";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(yoyoX, yoyoY, 1.5, 0, Math.PI * 2);
  ctx.fillStyle = "white";
  ctx.fill();

  // ponytail behind her head, swinging a little
  let tailX = player.x - player.dirX * 9;
  let tailY = player.y - 4 + Math.sin(frameCount * 0.3) * 1.5;
  ctx.beginPath();
  ctx.arc(tailX, tailY, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#5a3020";
  ctx.fill();

  // face
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
  ctx.fillStyle = "#ff69b4";
  ctx.fill();

  // hair (top half of the circle)
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius, Math.PI, Math.PI * 2);
  ctx.fillStyle = "#5a3020";
  ctx.fill();

  // eyes look the way she is running
  let look = player.dirX * 2;
  ctx.fillStyle = "black";
  ctx.fillRect(player.x - 4 + look, player.y + 1, 2, 2);
  ctx.fillRect(player.x + 2 + look, player.y + 1, 2, 2);
}

function drawParticles() {
  for (let i = 0; i < particles.length; i++) {
    let p = particles[i];
    ctx.globalAlpha = p.life / 30; // fade out
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloatingTexts() {
  ctx.font = "bold 18px Arial";
  ctx.textAlign = "center";
  for (let i = 0; i < floatingTexts.length; i++) {
    let t = floatingTexts[i];
    ctx.globalAlpha = t.life / 45;
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

function drawHUD() {
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  ctx.fillRect(0, 0, WIDTH, HUD_HEIGHT);

  ctx.fillStyle = "white";
  ctx.font = "18px Arial";
  ctx.textAlign = "left";
  if (playingCustom) {
    ctx.fillText("Custom Boss", 12, 24);
  } else {
    ctx.fillText("Level " + (currentLevel + 1) + " / " + levels.length, 12, 24);
  }

  // sound on / off
  ctx.font = "14px Arial";
  if (muted) {
    ctx.fillStyle = "#999999";
    ctx.fillText("Sound Off (M)", 125, 23);
  } else {
    ctx.fillStyle = "#cccccc";
    ctx.fillText("Sound On (M)", 125, 23);
  }

  // safe zone health bar
  ctx.font = "18px Arial";
  ctx.fillStyle = "white";
  ctx.fillText("Safe Zone", 230, 24);
  ctx.fillStyle = "#802020";
  ctx.fillRect(320, 10, 200, 16);
  ctx.fillStyle = "#40c040";
  ctx.fillRect(320, 10, 200 * (safeZone.health / safeZone.maxHealth), 16);
  ctx.strokeStyle = "white";
  ctx.lineWidth = 1;
  ctx.strokeRect(320, 10, 200, 16);

  // restart button (lighter when the mouse is over it)
  let overRestart = mouseX > restartBox.x && mouseX < restartBox.x + restartBox.width &&
                    mouseY > restartBox.y && mouseY < restartBox.y + restartBox.height;
  if (overRestart) {
    ctx.fillStyle = "#ff69b4";
  } else {
    ctx.fillStyle = "#555555";
  }
  ctx.fillRect(restartBox.x, restartBox.y, restartBox.width, restartBox.height);
  ctx.strokeRect(restartBox.x, restartBox.y, restartBox.width, restartBox.height);
  ctx.fillStyle = "white";
  ctx.font = "16px Arial";
  ctx.textAlign = "center";
  ctx.fillText("Restart (R)", restartBox.x + restartBox.width / 2, 24);

  ctx.font = "18px Arial";
  ctx.fillStyle = "white";
  ctx.textAlign = "right";
  ctx.fillText("Zombies left: " + (zombies.length + spawnQueue.length), WIDTH - 12, 24);
}

// ---------------- MAIN LOOP ----------------
function gameLoop() {
  frameCount++;

  if (state == "playing") {
    update();
  } else if (state == "title") {
    updateTitleDemo();
  } else if (state == "bossMaker") {
    drawBossPreview();
  }

  updateEffects();
  draw();
  requestAnimationFrame(gameLoop);
}

titleScreen.style.display = "block";
gameLoop();
