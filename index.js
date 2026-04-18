<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Super Mario JS</title>
<style>
* { box-sizing: border-box; }
body {
	margin: 0;
	min-height: 100vh;
	display: grid;
	place-items: center;
	background:
		radial-gradient(circle at 20% 20%, rgba(255,255,255,0.25), transparent 30%),
		linear-gradient(#7bd5ff, #9ae2ff 35%, #cef5ff 100%);
	font-family: "Trebuchet MS", "Segoe UI", sans-serif;
}
canvas {
	width: min(96vw, 1100px);
	height: calc(min(96vw, 1100px) * 0.56);
	max-height: 88vh;
	border: 4px solid #1d4f7a;
	border-radius: 10px;
	box-shadow: 0 14px 32px rgba(0, 0, 0, 0.25);
	display: block;
}
</style>
</head>
<body>
<canvas id="game"></canvas>
<script>
const canvas = document.getElementById('game');
const c = canvas.getContext('2d');

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;
canvas.width = LOGICAL_WIDTH;
canvas.height = LOGICAL_HEIGHT;

const gravity = 0.65;
const worldWidth = 4200;
const camera = { x: 0 };

const controls = {
	left: false,
	right: false,
	jump: false
};

const state = {
	score: 0,
	coins: 0,
	lives: 3,
	gameStatus: 'playing',
	message: ''
};

const colors = {
	ground: '#28a041',
	brick: '#b15629',
	question: '#ffcc43',
	enemy: '#7c4a2a',
	playerCap: '#d62d20',
	playerShirt: '#1f66e5',
	playerSkin: '#ffd7b2',
	coin: '#ffd740',
	flag: '#3cc44c',
	pole: '#ececec'
};

class Player {
	constructor() {
		this.width = 34;
		this.height = 46;
		this.spawnX = 100;
		this.spawnY = 260;
		this.reset();
		this.moveSpeed = 5;
		this.jumpPower = 13;
	}

	reset() {
		this.x = this.spawnX;
		this.y = this.spawnY;
		this.vx = 0;
		this.vy = 0;
		this.onGround = false;
		this.invulnerableUntil = 0;
	}

	getRect() {
		return { x: this.x, y: this.y, w: this.width, h: this.height };
	}

	draw(now) {
		const screenX = this.x - camera.x;
		if (now < this.invulnerableUntil && Math.floor(now / 80) % 2 === 0) {
			return;
		}

		// Leg animation based on movement
		const legSwing = Math.sin((this.x * 0.15 + now * 0.008)) * 2;
		const leftLegOffset = Math.abs(this.vx) > 0 ? legSwing : 0;
		const rightLegOffset = Math.abs(this.vx) > 0 ? -legSwing : 0;

		// Cap
		c.fillStyle = colors.playerCap;
		c.fillRect(screenX + 4, this.y + 0, 26, 10);
		c.fillRect(screenX + 2, this.y + 8, 6, 8);
		c.fillRect(screenX + 28, this.y + 8, 6, 8);

		// Face
		c.fillStyle = colors.playerSkin;
		c.fillRect(screenX + 8, this.y + 8, 18, 10);

		// Eyes
		c.fillStyle = '#000';
		c.fillRect(screenX + 11, this.y + 10, 3, 3);
		c.fillRect(screenX + 20, this.y + 10, 3, 3);

		// Mustache
		c.fillStyle = '#000';
		c.fillRect(screenX + 9, this.y + 14, 4, 2);
		c.fillRect(screenX + 21, this.y + 14, 4, 2);

		// Body/Shirt
		c.fillStyle = colors.playerShirt;
		c.fillRect(screenX + 4, this.y + 18, 26, 14);

		// Arms
		c.fillStyle = colors.playerSkin;
		const armSwing = Math.sin((this.x * 0.15 + now * 0.008)) * 1.5;
		const leftArmOffset = Math.abs(this.vx) > 0 ? armSwing : 0;
		const rightArmOffset = Math.abs(this.vx) > 0 ? -armSwing : 0;
		c.fillRect(screenX + 2, this.y + 18 + leftArmOffset, 4, 10);
		c.fillRect(screenX + 28, this.y + 18 + rightArmOffset, 4, 10);

		c.fillStyle = '#c42c1f';
		c.fillRect(screenX + 6 + leftLegOffset, this.y + 32, 8, 6);
		c.fillRect(screenX + 20 + rightLegOffset, this.y + 32, 8, 6);

		c.fillStyle = '#5d2f12';
		c.fillRect(screenX + 5 + leftLegOffset, this.y + 38, 9, 6);
		c.fillRect(screenX + 20 + rightLegOffset, this.y + 38, 9, 6);

		c.fillStyle = '#000';
		c.fillRect(screenX + 5 + leftLegOffset, this.y + 43, 9, 2);
		c.fillRect(screenX + 20 + rightLegOffset, this.y + 43, 9, 2);
	}
}

class Platform {
	constructor(x, y, w, h, type = 'ground') {
		this.x = x;
		this.y = y;
		this.w = w;
		this.h = h;
		this.type = type;
	}

	draw() {
		const sx = this.x - camera.x;
		if (sx + this.w < -80 || sx > canvas.width + 80) return;

		c.fillStyle = this.type === 'ground' ? colors.ground : this.type === 'question' ? colors.question : colors.brick;
		c.fillRect(sx, this.y, this.w, this.h);

		if (this.type !== 'ground') {
			c.strokeStyle = 'rgba(0, 0, 0, 0.25)';
			c.lineWidth = 2;
			c.strokeRect(sx + 1, this.y + 1, this.w - 2, this.h - 2);
		}
	}
}

class Coin {
	constructor(x, y) {
		this.x = x;
		this.y = y;
		this.r = 10;
		this.collected = false;
	}

	draw(tick) {
		if (this.collected) return;
		const sx = this.x - camera.x;
		if (sx < -30 || sx > canvas.width + 30) return;

		const bob = Math.sin(tick / 200 + this.x * 0.02) * 4;
		c.beginPath();
		c.fillStyle = colors.coin;
		c.ellipse(sx, this.y + bob, this.r, this.r + 3, 0, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = '#cc9e1f';
		c.stroke();
	}
}

class Enemy {
	constructor(x, y, minX, maxX) {
		this.x = x;
		this.y = y;
		this.w = 34;
		this.h = 28;
		this.vx = 1.5;
		this.minX = minX;
		this.maxX = maxX;
		this.alive = true;
	}

	getRect() {
		return { x: this.x, y: this.y, w: this.w, h: this.h };
	}

	update() {
		if (!this.alive) return;
		this.x += this.vx;
		if (this.x < this.minX || this.x + this.w > this.maxX) {
			this.vx *= -1;
			this.x = Math.max(this.minX, Math.min(this.x, this.maxX - this.w));
		}
	}

	draw() {
		if (!this.alive) return;
		const sx = this.x - camera.x;
		if (sx + this.w < -60 || sx > canvas.width + 60) return;

		c.fillStyle = colors.enemy;
		c.fillRect(sx, this.y, this.w, this.h);
		c.fillStyle = '#fff';
		c.fillRect(sx + 7, this.y + 8, 6, 6);
		c.fillRect(sx + 21, this.y + 8, 6, 6);
		c.fillStyle = '#111';
		c.fillRect(sx + 9, this.y + 10, 2, 2);
		c.fillRect(sx + 23, this.y + 10, 2, 2);
	}
}

function rectsOverlap(a, b) {
	return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function buildLevel() {
	const platforms = [];
	const enemies = [];
	const coins = [];

	platforms.push(new Platform(0, 500, 850, 60, 'ground'));
	platforms.push(new Platform(980, 500, 700, 60, 'ground'));
	platforms.push(new Platform(1820, 500, 460, 60, 'ground'));
	platforms.push(new Platform(2400, 500, 930, 60, 'ground'));
	platforms.push(new Platform(3480, 500, 720, 60, 'ground'));

	platforms.push(new Platform(420, 400, 60, 20, 'brick'));
	platforms.push(new Platform(500, 400, 60, 20, 'question'));
	platforms.push(new Platform(580, 400, 60, 20, 'brick'));

	platforms.push(new Platform(1240, 420, 80, 18, 'brick'));
	platforms.push(new Platform(1360, 360, 80, 18, 'question'));
	platforms.push(new Platform(1480, 300, 80, 18, 'brick'));

	platforms.push(new Platform(1960, 430, 70, 18, 'brick'));
	platforms.push(new Platform(2080, 370, 70, 18, 'question'));
	platforms.push(new Platform(2200, 310, 70, 18, 'brick'));

	platforms.push(new Platform(2840, 430, 70, 18, 'brick'));
	platforms.push(new Platform(2940, 380, 70, 18, 'question'));
	platforms.push(new Platform(3040, 330, 70, 18, 'brick'));

	[450, 530, 610, 1260, 1380, 1500, 1980, 2100, 2220, 2860, 2960, 3060, 3650, 3730, 3810].forEach((x, i) => {
		const y = i < 3 ? 360 : i < 6 ? 260 : i < 9 ? 240 : i < 12 ? 290 : 360;
		coins.push(new Coin(x, y));
	});

	enemies.push(new Enemy(1120, 472, 1000, 1650));
	enemies.push(new Enemy(2060, 472, 1840, 2270));
	enemies.push(new Enemy(2580, 472, 2420, 3290));
	enemies.push(new Enemy(3600, 472, 3500, 4100));

	return {
		platforms,
		enemies,
		coins,
		flag: { x: 4020, y: 300, w: 12, h: 200 }
	};
}

let level = buildLevel();
const player = new Player();

function restartLevel(fullReset) {
	if (fullReset) {
		state.score = 0;
		state.coins = 0;
		state.lives = 3;
	}
	state.gameStatus = 'playing';
	state.message = '';
	level = buildLevel();
	player.reset();
	camera.x = 0;
}

function loseLife() {
	state.lives -= 1;
	if (state.lives <= 0) {
		state.gameStatus = 'gameover';
		state.message = 'Game Over - Press R or Enter to Restart';
		return;
	}

	state.message = 'Life Lost!';
	player.reset();
	camera.x = Math.max(0, player.x - 250);
	setTimeout(() => {
		if (state.gameStatus === 'playing') state.message = '';
	}, 900);
}

function updatePlayer(now) {
	if (state.gameStatus !== 'playing') return;

	player.vx = 0;
	if (controls.left) player.vx -= player.moveSpeed;
	if (controls.right) player.vx += player.moveSpeed;

	if (controls.jump && player.onGround) {
		player.vy = -player.jumpPower;
		player.onGround = false;
	}

	player.x += player.vx;
	player.x = Math.max(0, Math.min(player.x, worldWidth - player.width));

	for (const p of level.platforms) {
		if (rectsOverlap(player.getRect(), { x: p.x, y: p.y, w: p.w, h: p.h })) {
			if (player.vx > 0) player.x = p.x - player.width;
			if (player.vx < 0) player.x = p.x + p.w;
		}
	}

	player.vy += gravity;
	player.y += player.vy;
	player.onGround = false;

	for (const p of level.platforms) {
		if (rectsOverlap(player.getRect(), { x: p.x, y: p.y, w: p.w, h: p.h })) {
			if (player.vy > 0) {
				player.y = p.y - player.height;
				player.vy = 0;
				player.onGround = true;
			} else if (player.vy < 0) {
				player.y = p.y + p.h;
				player.vy = 0;
			}
		}
	}

	if (player.y > canvas.height + 120) {
		loseLife();
		return;
	}

	for (const coin of level.coins) {
		if (coin.collected) continue;
		const coinRect = { x: coin.x - coin.r, y: coin.y - coin.r, w: coin.r * 2, h: coin.r * 2 };
		if (rectsOverlap(player.getRect(), coinRect)) {
			coin.collected = true;
			state.coins += 1;
			state.score += 100;
		}
	}

	for (const enemy of level.enemies) {
		enemy.update();
		if (!enemy.alive) continue;
		const overlap = rectsOverlap(player.getRect(), enemy.getRect());
		if (!overlap) continue;

		const stomp = player.vy > 0 && player.y + player.height - enemy.y < 18;
		if (stomp) {
			enemy.alive = false;
			player.vy = -9;
			state.score += 250;
			continue;
		}

		if (now > player.invulnerableUntil) {
			player.invulnerableUntil = now + 1100;
			loseLife();
			return;
		}
	}

	const flagRect = level.flag;
	if (rectsOverlap(player.getRect(), flagRect)) {
		state.gameStatus = 'won';
		state.score += 1000;
		state.message = 'You Win! Press R or Enter to Play Again';
	}

	camera.x = player.x - canvas.width * 0.35;
	camera.x = Math.max(0, Math.min(camera.x, worldWidth - canvas.width));
}

function drawBackground(tick) {
	c.clearRect(0, 0, canvas.width, canvas.height);

	const sky = c.createLinearGradient(0, 0, 0, canvas.height);
	sky.addColorStop(0, '#7bd5ff');
	sky.addColorStop(1, '#bfefff');
	c.fillStyle = sky;
	c.fillRect(0, 0, canvas.width, canvas.height);

	c.fillStyle = 'rgba(255, 255, 255, 0.85)';
	for (let i = 0; i < 7; i += 1) {
		const x = (i * 240 - (camera.x * 0.22) + (tick * 0.02)) % (canvas.width + 260) - 120;
		const y = 80 + (i % 3) * 35;
		c.beginPath();
		c.arc(x, y, 26, 0, Math.PI * 2);
		c.arc(x + 22, y - 10, 22, 0, Math.PI * 2);
		c.arc(x + 48, y, 26, 0, Math.PI * 2);
		c.fill();
	}
}

function drawFlag() {
	const sx = level.flag.x - camera.x;
	c.fillStyle = colors.pole;
	c.fillRect(sx, level.flag.y, level.flag.w, level.flag.h);
	c.fillStyle = colors.flag;
	c.fillRect(sx + 12, level.flag.y + 18, 50, 28);
}

function drawHud() {
	c.fillStyle = 'rgba(0, 0, 0, 0.45)';
	c.fillRect(16, 12, 350, 44);

	c.fillStyle = '#fff';
	c.font = 'bold 20px Trebuchet MS';
	c.fillText('Score: ' + state.score, 28, 40);
	c.fillText('Coins: ' + state.coins, 152, 40);
	c.fillText('Lives: ' + state.lives, 265, 40);

	c.fillStyle = 'rgba(0, 0, 0, 0.5)';
	c.fillRect(18, 468, 560, 56);
	c.fillStyle = '#ffffff';
	c.font = '18px Trebuchet MS';
	c.fillText('Move: A/D or Left/Right  |  Jump: W, Up, or Space  |  Restart: R', 30, 502);

	if (state.message) {
		c.fillStyle = 'rgba(0, 0, 0, 0.65)';
		c.fillRect(220, 210, 520, 78);
		c.fillStyle = '#ffe082';
		c.font = 'bold 28px Trebuchet MS';
		c.fillText(state.message, 240, 258);
	}
}

function drawLevel(tick, now) {
	drawBackground(tick);
	level.platforms.forEach((p) => p.draw());
	level.coins.forEach((coin) => coin.draw(tick));
	level.enemies.forEach((enemy) => enemy.draw());
	drawFlag();
	player.draw(now);
	drawHud();
}

function gameLoop(now) {
	updatePlayer(now);
	drawLevel(now, now);
	requestAnimationFrame(gameLoop);
}

function setControl(key, pressed) {
	if (key === 'a' || key === 'ArrowLeft') controls.left = pressed;
	if (key === 'd' || key === 'ArrowRight') controls.right = pressed;
	if (key === 'w' || key === 'ArrowUp' || key === ' ') controls.jump = pressed;

	if (pressed && (key === 'r' || key === 'Enter')) {
		restartLevel(true);
	}
}

window.addEventListener('keydown', (e) => {
	const key = e.key;
	if ([' ', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(key)) {
		e.preventDefault();
	}
	setControl(key, true);
});

window.addEventListener('keyup', (e) => {
	setControl(e.key, false);
});

window.addEventListener('blur', () => {
	controls.left = false;
	controls.right = false;
	controls.jump = false;
});

restartLevel(true);
requestAnimationFrame(gameLoop);
</script>
</body>
</html>