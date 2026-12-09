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
let shotCount = 0; // for critical hits

// Admin Mode
let adminUnlocked = false;
let godMode = false;
let maxFireRate = false;
const ADMIN_PASSWORD = 'DEVILPRO60';

// ========== BOSS ==========
let boss = null;
let bossActive = false;
let bossDefeated = false;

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
let bossBullets = [];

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

// Mouse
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

function spawnBoss() {
  boss = {
    x: canvas.width / 2,
    y: 120,
    width: 140,
    height: 90,
    hp: 10000,
    maxHp: 10000,
    shootTimer: 0,
    moveDir: 1,
    defeated: false
  };
  bossActive = true;
  enemies = []; // clear normal enemies during boss
}

function shoot() {
  if (player.cooldown > 0) return;

  shotCount++;
  const isCritical = (shotCount % 10 === 0);
  const damage = isCritical ? 800 : (100 + Math.floor(Math.random() * 50));

  const speed = 14;
  const spread = (level >= 4 || maxFireRate) ? 0.12 : 0.05;

  const makeBullet = (angleOffset, r, color) => {
    bullets.push({
      x: player.x,
      y: player.y - 8,
      vx: Math.cos(player.angle + angleOffset) * speed,
      vy: Math.sin(player.angle + angleOffset) * speed,
      r: isCritical ? r + 2 : r,
      life: 90,
      color: isCritical ? '#ff0' : color,
      damage: damage,
      critical: isCritical
    });
  };

  makeBullet(0, 4, '#0ff');

  if (level >= 2 || maxFireRate) makeBullet(spread, 3.5, '#08f');
  if (level >= 3 || maxFireRate) makeBullet(-spread, 3.5, '#08f');
  if (level >= 5 || maxFireRate) makeBullet(spread * 1.8, 3, '#4df');

  player.cooldown = maxFireRate ? 2 : (level >= 6 ? 3 : level >= 4 ? 5 : level >= 2 ? 7 : 9);
}

function spawnEnemy() {
  if (bossActive) return; // no normal enemies during boss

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

function drawBoss() {
  if (!boss || boss.defeated) return;

  const b = boss;
  ctx.save();
  ctx.translate(b.x, b.y);

  // Main body
  ctx.fillStyle = '#444';
  ctx.shadowColor = '#f00';
  ctx.shadowBlur = 25;

  // Big ship body
  ctx.beginPath();
  ctx.moveTo(0, -45);
  ctx.lineTo(-70, 20);
  ctx.lineTo(-50, 40);
  ctx.lineTo(50, 40);
  ctx.lineTo(70, 20);
  ctx.closePath();
  ctx.fill();

  // Core
  ctx.fillStyle = '#f33';
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();

  // Wings
  ctx.fillStyle = '#666';
  ctx.fillRect(-85, 5, 30, 12);
  ctx.fillRect(55, 5, 30, 12);

  // Guns
  ctx.fillStyle = '#222';
  ctx.fillRect(-25, 30, 8, 20);
  ctx.fillRect(17, 30, 8, 20);

  ctx.restore();

  // Boss HP Bar (top of screen)
  const barWidth = 300;
  const barX = (canvas.width - barWidth) / 2;
  ctx.fillStyle = '#333';
  ctx.fillRect(barX, 12, barWidth, 16);
  ctx.fillStyle = '#f00';
  ctx.fillRect(barX, 12, barWidth * (b.hp / b.maxHp), 16);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.strokeRect(barX, 12, barWidth, 16);

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`BOSS HP: ${Math.ceil(b.hp)} / 10000`, canvas.width / 2, 25);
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
  ctx.shadowBlur = b.critical ? 20 : 12;
  ctx.fillStyle = b.color;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.fill();
  if (b.critical) {
    ctx.fillStyle = '#ff0';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('CRIT!', b.x - 12, b.y - 12);
  }
  ctx.restore();
}

function collides(a, b) {
  return Math.abs(a.x - b.x) < (a.width + b.width) / 2 &&
         Math.abs(a.y - b.y) < (a.height + b.height) / 2;
}

function update() {
  if (!gameRunning || paused) return;
  frame++;

  // Player movement
  if (keys['ArrowLeft'] || keys['KeyA']) player.x -= player.speed;
  if (keys['ArrowRight'] || keys['KeyD']) player.x += player.speed;
  player.x = Math.max(30, Math.min(canvas.width - 30, player.x));

  if (player.cooldown > 0) player.cooldown--;

  if (keys['Space'] || keys['KeyW']) {
    if (!isFiring) player.angle = -Math.PI / 2;
    shoot();
  }
  if (isFiring) shoot();

  // Bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx;
    b.y += b.vy;
    b.life--;
    if (b.life <= 0 || b.x < -30 || b.x > canvas.width + 30 || b.y < -30 || b.y > canvas.height + 30) {
      bullets.splice(i, 1);
    }
  }

  // Boss logic
  if (bossActive && boss && !boss.defeated) {
    // Move side to side
    boss.x += boss.moveDir * 1.8;
    if (boss.x > canvas.width - 80 || boss.x < 80) boss.moveDir *= -1;

    // Boss shooting
    boss.shootTimer++;
    if (boss.shootTimer > 40) {
      boss.shootTimer = 0;
      const dmg = 500 + Math.floor(Math.random() * 200);
      bossBullets.push({
        x: boss.x,
        y: boss.y + 40,
        vx: (player.x - boss.x) * 0.02,
        vy: 4 + Math.random() * 2,
        r: 8,
        damage: dmg,
        life: 120
      });
    }

    // Player bullets hit boss
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      if (Math.abs(b.x - boss.x) < boss.width / 2 && Math.abs(b.y - boss.y) < boss.height / 2) {
        boss.hp -= b.damage;
        createExplosion(b.x, b.y, b.critical ? '#ff0' : '#0ff', b.critical ? 14 : 6);
        bullets.splice(i, 1);

        if (boss.hp <= 0) {
          boss.hp = 0;
          boss.defeated = true;
          bossActive = false;
          bossDefeated = true;
          createExplosion(boss.x, boss.y, '#f00', 60);
          createExplosion(boss.x, boss.y, '#ff0', 40);
          score += 50000;
          updateUI();
        }
      }
    }
  }

  // Boss bullets
  for (let i = bossBullets.length - 1; i >= 0; i--) {
    const bb = bossBullets[i];
    bb.x += bb.vx;
    bb.y += bb.vy;
    bb.life--;

    if (Math.abs(bb.x - player.x) < 20 && Math.abs(bb.y - player.y) < 20) {
      if (!godMode) {
        lives--;
        updateUI();
        createExplosion(player.x, player.y, '#f00', 15);
        if (lives <= 0) endGame();
      }
      bossBullets.splice(i, 1);
      continue;
    }

    if (bb.life <= 0 || bb.y > canvas.height + 20) {
      bossBullets.splice(i, 1);
    }
  }

  // Normal enemies (only if no boss)
  if (!bossActive) {
    spawnTimer++;
    if (spawnTimer >= spawnRate) {
      spawnEnemy();
      spawnTimer = 0;
    }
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
        e.hp -= 1;
        createExplosion(b.x, b.y, '#0ff', 6);
        bullets.splice(j, 1);
        if (e.hp <= 0) {
          createExplosion(e.x, e.y, e.color, 18);
          score += e.points;
          enemies.splice(i, 1);
          updateUI();

          // Level up
          if (score >= level * 1600 && !bossActive) {
            level++;
            enemySpeed += 0.3;
            spawnRate = Math.max(16, spawnRate - 5);
            updateUI();

            // Spawn boss at level 10
            if (level >= 10 && !bossDefeated && !bossActive) {
              spawnBoss();
            }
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

  // Particles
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

  // Boss
  if (bossActive && boss) drawBoss();

  // Boss bullets
  bossBullets.forEach(bb => {
    ctx.save();
    ctx.shadowColor = '#f00';
    ctx.shadowBlur = 15;
    ctx.fillStyle = '#f55';
    ctx.beginPath();
    ctx.arc(bb.x, bb.y, bb.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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

  // Boss warning
  if (bossActive && boss && frame % 40 < 20) {
    ctx.fillStyle = '#f00';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ BOSS FIGHT ⚠', canvas.width / 2, 55);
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
  shotCount = 0;
  bullets = [];
  enemies = [];
  particles = [];
  bossBullets = [];
  boss = null;
  bossActive = false;
  bossDefeated = false;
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

// Admin functions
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
  if (level >= 10 && !bossDefeated && !bossActive) {
    spawnBoss();
  }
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
