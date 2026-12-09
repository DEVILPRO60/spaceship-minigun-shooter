const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const gameOverScreen = document.getElementById('game-over');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const levelEl = document.getElementById('level');
const finalScoreEl = document.getElementById('final-score');
const tapHint = document.getElementById('tap-hint');
const adminBadge = document.getElementById('admin-badge');
const adminModal = document.getElementById('admin-modal');
const adminPanel = document.getElementById('admin-panel');
const adminPassInput = document.getElementById('admin-pass');
const adminError = document.getElementById('admin-error');

let gameRunning = false;
let paused = false;
let score = 0;
let lives = 3;
let level = 1;
let frame = 0;
let spawnTimer = 0;
let spawnRate = 55;
let enemySpeed = 1.5;

// Admin Mode
let adminUnlocked = false;
let godMode = false;
let maxFireRate = false;
const ADMIN_PASSWORD = 'DEVILPRO60';

const player = {
  x: canvas.width / 2,
  y: canvas.height - 80,
  width: 40,
  height: 40,
  speed: 5.5,
  cooldown: 0,
  angle: -Math.PI / 2
};

let bullets = [];
let enemies = [];
let particles = [];
let stars = [];

const keys = {};
let isFiring = false;
let aimX = canvas.width / 2;
let aimY = 100;

function getCanvasPos(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) * (canvas.width / rect.width),
    y: (clientY - rect.top) * (canvas.height / rect.height)
  };
}

function updateAim(x, y) {
  aimX = x;
  aimY = y;
  const dx = aimX - player.x;
  const dy = aimY - player.y;
  player.angle = Math.atan2(dy, dx);
}

// Keyboard
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyP' && gameRunning) paused = !paused;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', e => {
  keys[e.code] = false;
});

// Touch - Minigun
canvas.addEventListener('touchstart', e => {
  e.preventDefault();
  if (!gameRunning || paused) return;
  const touch = e.changedTouches[0];
  const pos = getCanvasPos(touch.clientX, touch.clientY);
  isFiring = true;
  updateAim(pos.x, pos.y);
  player.x = Math.max(30, Math.min(canvas.width - 30, pos.x));
}, { passive: false });

canvas.addEventListener('touchmove', e => {
  e.preventDefault();
  if (!gameRunning || !isFiring) return;
  const touch = e.changedTouches[0];
  const pos = getCanvasPos(touch.clientX, touch.clientY);
  updateAim(pos.x, pos.y);
  player.x += (pos.x - player.x) * 0.18;
  player.x = Math.max(30, Math.min(canvas.width - 30, player.x));
}, { passive: false });

canvas.addEventListener('touchend', e => {
  e.preventDefault();
  isFiring = false;
});
canvas.addEventListener('touchcancel', () => { isFiring = false; });

// Mouse - Minigun
canvas.addEventListener('mousedown', e => {
  if (!gameRunning || paused) return;
  isFiring = true;
  const pos = getCanvasPos(e.clientX, e.clientY);
  updateAim(pos.x, pos.y);
});

canvas.addEventListener('mousemove', e => {
  if (!gameRunning || !isFiring) return;
  const pos = getCanvasPos(e.clientX, e.clientY);
  updateAim(pos.x, pos.y);
});

window.addEventListener('mouseup', () => { isFiring = false; });

function createStars() {
  stars = [];
  for (let i = 0; i < 130; i++) {
    stars.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      size: Math.random() * 2 + 0.4,
      speed: Math.random() * 1.6 + 0.3,
      brightness: Math.random()
    });
  }
}

function shoot() {
  if (player.cooldown > 0) return;

  const speed = 14;
  const spread = (level >= 4 || maxFireRate) ? 0.12 : 0.05;

  bullets.push({
    x: player.x,
    y: player.y - 8,
    vx: Math.cos(player.angle) * speed,
    vy: Math.sin(player.angle) * speed,
    r: 4,
    life: 90,
    color: '#0ff'
  });

  if (level >= 2 || maxFireRate) {
    bullets.push({
      x: player.x, y: player.y - 8,
      vx: Math.cos(player.angle + spread) * speed,
      vy: Math.sin(player.angle + spread) * speed,
      r: 3.5, life: 80, color: '#08f'
    });
  }
  if (level >= 3 || maxFireRate) {
    bullets.push({
      x: player.x, y: player.y - 8,
      vx: Math.cos(player.angle - spread) * speed,
      vy: Math.sin(player.angle - spread) * speed,
      r: 3.5, life: 80, color: '#08f'
    });
  }
  if (level >= 5 || maxFireRate) {
    bullets.push({
      x: player.x, y: player.y - 8,
      vx: Math.cos(player.angle + spread * 1.8) * (speed - 1),
      vy: Math.sin(player.angle + spread * 1.8) * (speed - 1),
      r: 3, life: 70, color: '#4df'
    });
  }

  // Faster cooldown in admin max fire
  player.cooldown = maxFireRate ? 2 : (level >= 6 ? 3 : level >= 4 ? 5 : level >= 2 ? 7 : 9);
}

function spawnEnemy() {
  const types = [
    { w: 34, h: 34, hp: 1, speedMult: 1.0, color: '#f44', points: 100 },
    { w: 44, h: 38, hp: 2, speedMult: 0.75, color: '#f84', points: 200 },
    { w: 28, h: 28, hp: 1, speedMult: 1.5, color: '#f0f', points: 150 }
  ];
  if (level >= 4) types.push({ w: 56, h: 46, hp: 4, speedMult: 0.55, color: '#fa0', points: 400 });
  if (level >= 6) types.push({ w: 30, h: 30, hp: 2, speedMult: 1.8, color: '#f0a', points: 250 });

  const type = types[Math.floor(Math.random() * types.length)];
  enemies.push({
    x: Math.random() * (canvas.width - 60) + 30,
    y: -type.h,
    width: type.w,
    height: type.h,
    hp: type.hp,
    maxHp: type.hp,
    speed: enemySpeed * type.speedMult,
    color: type.color,
    points: type.points,
    wobble: Math.random() * Math.PI * 2,
    wobbleSpeed: 0.04 + Math.random() * 0.06
  });
}

function createExplosion(x, y, color, count = 16) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const speed = 2.5 + Math.random() * 5.5;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 22 + Math.random() * 25,
      maxLife: 50,
      size: 2 + Math.random() * 4,
      color
    });
  }
}

function drawPlayer() {
  const x = player.x;
  const y = player.y;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(player.angle + Math.PI / 2);

  ctx.shadowColor = godMode ? '#0f0' : '#0af';
  ctx.shadowBlur = 16;

  ctx.fillStyle = godMode ? '#0f6' : '#2af';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(-18, 16);
  ctx.lineTo(-8, 9);
  ctx.lineTo(8, 9);
  ctx.lineTo(18, 16);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#8ff';
  ctx.beginPath();
  ctx.ellipse(0, -6, 6, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#06c';
  ctx.beginPath();
  ctx.moveTo(-18, 6);
  ctx.lineTo(-30, 20);
  ctx.lineTo(-10, 13);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18, 6);
  ctx.lineTo(30, 20);
  ctx.lineTo(10, 13);
  ctx.closePath();
  ctx.fill();

  if (isFiring || Math.random() > 0.3) {
    ctx.fillStyle = `rgba(0, 220, 255, ${0.6 + Math.random() * 0.4})`;
    ctx.beginPath();
    ctx.moveTo(-7, 13);
    ctx.lineTo(0, 28 + Math.random() * 12);
    ctx.lineTo(7, 13);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  if (isFiring && gameRunning) {
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(aimX, aimY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(aimX, aimY, 16, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(aimX, aimY, 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 255, 255, 0.8)';
    ctx.fill();
    ctx.restore();
  }
}

function drawEnemy(e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.fillStyle = e.color;
  ctx.shadowColor = e.color;
  ctx.shadowBlur = 12;

  ctx.beginPath();
  ctx.ellipse(0, 0, e.width / 2, e.height / 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(200, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.ellipse(0, -e.height / 6, e.width / 4, e.height / 3, 0, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = '#fff';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(i * e.width / 4, e.height / 8, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (e.hp < e.maxHp) {
    ctx.shadowBlur = 0;
    const barW = e.width;
    ctx.fillStyle = '#333';
    ctx.fillRect(-barW / 2, -e.height / 2 - 10, barW, 5);
    ctx.fillStyle = '#0f0';
    ctx.fillRect(-barW / 2, -e.height / 2 - 10, barW * (e.hp / e.maxHp), 5);
  }
  ctx.restore();
}

function drawBullet(b) {
  ctx.save();
  ctx.shadowColor = b.color;
  ctx.shadowBlur = 12;
  ctx.fillStyle = b.color;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.arc(b.x - b.vx * 0.35, b.y - b.vy * 0.35, b.r * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function collides(a, b) {
  return Math.abs(a.x - b.x) < (a.width + b.width) / 2 &&
         Math.abs(a.y - b.y) < (a.height + b.height) / 2;
}

function update() {
  if (!gameRunning || paused) return;
  frame++;

  if (keys['ArrowLeft'] || keys['KeyA']) player.x -= player.speed;
  if (keys['ArrowRight'] || keys['KeyD']) player.x += player.speed;
  player.x = Math.max(30, Math.min(canvas.width - 30, player.x));

  if (player.cooldown > 0) player.cooldown--;

  if (keys['Space'] || keys['KeyW']) {
    if (!isFiring) player.angle = -Math.PI / 2;
    shoot();
  }

  if (isFiring) {
    shoot();
  }

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx;
    b.y += b.vy;
    b.life--;
    if (b.life <= 0 || b.x < -30 || b.x > canvas.width + 30 || b.y < -30 || b.y > canvas.height + 30) {
      bullets.splice(i, 1);
    }
  }

  spawnTimer++;
  if (spawnTimer >= spawnRate) {
    spawnEnemy();
    spawnTimer = 0;
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.y += e.speed;
    e.wobble += e.wobbleSpeed;
    e.x += Math.sin(e.wobble) * 0.9;

    if (e.y > canvas.height + 40) {
      enemies.splice(i, 1);
      if (!godMode) {
        lives--;
        updateUI();
        if (lives <= 0) endGame();
      }
      continue;
    }

    for (let j = bullets.length - 1; j >= 0; j--) {
      const b = bullets[j];
      if (Math.abs(b.x - e.x) < e.width / 2 + 7 && Math.abs(b.y - e.y) < e.height / 2 + 7) {
        e.hp--;
        createExplosion(b.x, b.y, '#0ff', 6);
        bullets.splice(j, 1);
        if (e.hp <= 0) {
          createExplosion(e.x, e.y, e.color, 18);
          score += e.points;
          enemies.splice(i, 1);
          updateUI();
          if (score >= level * 1600) {
            level++;
            enemySpeed += 0.3;
            spawnRate = Math.max(16, spawnRate - 5);
            updateUI();
          }
        }
        break;
      }
    }

    if (collides(player, e)) {
      createExplosion(e.x, e.y, e.color, 20);
      createExplosion(player.x, player.y, '#0af', 14);
      enemies.splice(i, 1);
      if (!godMode) {
        lives--;
        updateUI();
        if (lives <= 0) endGame();
      }
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.05;
    p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }

  stars.forEach(s => {
    s.y += s.speed;
    if (s.y > canvas.height) {
      s.y = 0;
      s.x = Math.random() * canvas.width;
    }
  });
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  stars.forEach(s => {
    ctx.fillStyle = `rgba(200, 220, 255, ${0.3 + s.brightness * 0.7})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  });

  bullets.forEach(drawBullet);
  enemies.forEach(drawEnemy);
  if (gameRunning) drawPlayer();

  particles.forEach(p => {
    const alpha = p.life / p.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  if (paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0ff';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2);
  }
}

function updateUI() {
  scoreEl.textContent = 'Score: ' + score;
  levelEl.textContent = 'Level ' + level;
  livesEl.textContent = '❤ '.repeat(Math.max(0, lives)).trim() || '💀';
}

function startGame() {
  overlay.style.display = 'none';
  gameOverScreen.style.display = 'none';
  tapHint.style.display = 'block';
  score = 0;
  lives = adminUnlocked ? 99 : 3;
  level = 1;
  frame = 0;
  spawnTimer = 0;
  spawnRate = 55;
  enemySpeed = 1.5;
  bullets = [];
  enemies = [];
  particles = [];
  player.x = canvas.width / 2;
  player.angle = -Math.PI / 2;
  player.cooldown = 0;
  isFiring = false;
  gameRunning = true;
  paused = false;
  updateUI();
  createStars();

  if (adminUnlocked) {
    adminBadge.style.display = 'block';
    adminPanel.style.display = 'flex';
  }
}

function endGame() {
  gameRunning = false;
  isFiring = false;
  tapHint.style.display = 'none';
  adminPanel.style.display = 'none';
  finalScoreEl.textContent = 'Score: ' + score;
  gameOverScreen.style.display = 'flex';
}

// ========== ADMIN FUNCTIONS ==========
document.getElementById('admin-login-btn').addEventListener('click', () => {
  adminModal.style.display = 'flex';
  adminPassInput.value = '';
  adminError.style.display = 'none';
  adminPassInput.focus();
});

document.getElementById('admin-cancel').addEventListener('click', () => {
  adminModal.style.display = 'none';
});

document.getElementById('admin-submit').addEventListener('click', () => {
  const pass = adminPassInput.value.trim();
  if (pass === ADMIN_PASSWORD) {
    adminUnlocked = true;
    adminModal.style.display = 'none';
    adminBadge.style.display = 'block';
    alert('Admin Mode Unlocked!');
  } else {
    adminError.style.display = 'block';
  }
});

adminPassInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('admin-submit').click();
});

document.getElementById('btn-god').addEventListener('click', function() {
  godMode = !godMode;
  this.textContent = 'God Mode: ' + (godMode ? 'ON' : 'OFF');
  this.style.background = godMode ? '#0a0' : '#063';
});

document.getElementById('btn-lives').addEventListener('click', () => {
  lives += 5;
  updateUI();
});

document.getElementById('btn-level').addEventListener('click', () => {
  level++;
  enemySpeed += 0.3;
  spawnRate = Math.max(16, spawnRate - 5);
  updateUI();
});

document.getElementById('btn-maxfire').addEventListener('click', function() {
  maxFireRate = !maxFireRate;
  this.textContent = maxFireRate ? 'Max Fire: ON' : 'Max Fire Rate';
  this.style.background = maxFireRate ? '#0a0' : '#063';
});

document.getElementById('btn-clear').addEventListener('click', () => {
  enemies.forEach(e => createExplosion(e.x, e.y, e.color, 12));
  enemies = [];
});

document.getElementById('btn-close-admin').addEventListener('click', () => {
  adminPanel.style.display = 'none';
});

// Show admin panel again if unlocked (double tap score or something)
scoreEl.style.pointerEvents = 'auto';
scoreEl.addEventListener('click', () => {
  if (adminUnlocked && gameRunning) {
    adminPanel.style.display = adminPanel.style.display === 'none' ? 'flex' : 'none';
  }
});

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

createStars();
tapHint.style.display = 'none';
loop();
