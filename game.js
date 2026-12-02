const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const BRICK_ROWS = 5;
const BRICK_COLS = 10;
const BRICK_COUNT = BRICK_ROWS * BRICK_COLS;
const BRICK_WIDTH = 60;
const BRICK_HEIGHT = 20;
const BRICK_GAP_X = 30;
const BRICK_GAP_Y = 15;
const BRICK_TOP = 70;

//jedna boja po redu
const BRICK_COLORS = [
  "rgb(153, 51, 0)",    //smedja
  "rgb(255, 0, 0)",     //crvena
  "rgb(255, 153, 204)", //roza
  "rgb(0, 255, 0)",     //zelena
  "rgb(255, 255, 153)", //zuta
];

const PADDLE_WIDTH = 120;
const PADDLE_HEIGHT = 15;
const PADDLE_Y = canvas.height - 40;
const PADDLE_SPEED = 500; //pixeli po sekundi
const PADDLE_COLOR = "rgb(255, 255, 255)";

const BALL_SIZE = 10;
const BALL_START_SPEED = 350;
const BALL_SPEEDUP = 1.02;
const BALL_COLOR = "rgb(255, 255, 255)";

//maksimalni korak lopte prije provjeravanja kolizije
const MAX_BALL_STEP = 2;

const FRAME_INTERVAL = 20;

const BEST_SCORE_KEY = "breakoutBestScore";

let gameState = "start";

let bricks = [];
let paddle;      // { x, y, width, height }
let ball;        // { x, y, width, height, vx, vy }
let score = 0;

let bestScore = Number(localStorage.getItem(BEST_SCORE_KEY)) || 0;

//koje tipke se trenutno drze
const keys = { left: false, right: false };

//stvara sve cigle u mrezi, centrirano po sredini
function createBricks() {
  const gridWidth = BRICK_COLS * BRICK_WIDTH + (BRICK_COLS - 1) * BRICK_GAP_X;
  const gridLeft = (canvas.width - gridWidth) / 2;

  bricks = [];
  for (let row = 0; row < BRICK_ROWS; row++) {
    for (let col = 0; col < BRICK_COLS; col++) {
      bricks.push({
        x: gridLeft + col * (BRICK_WIDTH + BRICK_GAP_X),
        y: BRICK_TOP + row * (BRICK_HEIGHT + BRICK_GAP_Y),
        width: BRICK_WIDTH,
        height: BRICK_HEIGHT,
        color: BRICK_COLORS[row]
      });
    }
  }
}

//stvara palicu na sredini pri dnu
function createPaddle() {
  paddle = {
    x: (canvas.width - PADDLE_WIDTH) / 2,
    y: PADDLE_Y,
    width: PADDLE_WIDTH,
    height: PADDLE_HEIGHT
  };
}

//stvara lopticu na sredini palice, krece gore lijevo ili gore desno pod 45 stupnjeva
function createBall() {
  const component = BALL_START_SPEED * Math.SQRT1_2;
  const direction = Math.random() < 0.5 ? -1 : 1;

  ball = {
    x: paddle.x + (paddle.width - BALL_SIZE) / 2,
    y: paddle.y - BALL_SIZE,
    width: BALL_SIZE,
    height: BALL_SIZE,
    vx: direction * component,
    vy: -component
  };
}

//nulira bodove, stvara objekte i pokrece igru
function startGame() {
  score = 0;
  createBricks();
  createPaddle();
  createBall();
  gameState = "playing";
}

//kad se tipka pritisne pamti smjer palice, space pokrece igru
document.addEventListener("keydown", (event) => {
  if (event.code === "ArrowLeft") keys.left = true;
  if (event.code === "ArrowRight") keys.right = true;
  if (event.code === "Space" && gameState === "start") startGame();

  if (["ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
    event.preventDefault();
  }
});

//kad se tipka pusti palica se prestaje micati
document.addEventListener("keyup", (event) => {
  if (event.code === "ArrowLeft") keys.left = false;
  if (event.code === "ArrowRight") keys.right = false;
});

//dt je vrijeme u sekundama koje jedan frame pokriva jer su brzine u pikselima po sekundi
function movePaddle(dt) {
  if (keys.left) paddle.x -= PADDLE_SPEED * dt;
  if (keys.right) paddle.x += PADDLE_SPEED * dt;

  //paddle mora ostati unutar canvasa
  paddle.x = Math.max(0, Math.min(paddle.x, canvas.width - paddle.width));
}

//pomice lopticu u malim koracima i nakon svakog koraka provjerava sudare
function moveBall(dt) {
  const distance = Math.hypot(ball.vx, ball.vy) * dt;
  const steps = Math.ceil(distance / MAX_BALL_STEP);

  for (let i = 0; i < steps; i++) {
    ball.x += (ball.vx * dt) / steps;
    ball.y += (ball.vy * dt) / steps;
    checkCollisions();

    //ako je zadnji korak zavrsio igru odmah zaustavi
    if (gameState !== "playing") return;
  }
}

//provjerava preklapaju li se dva pravokutnika
function overlaps(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

//provjerava sudare sa zidovima, palicom i ciglama
function checkCollisions() {
  checkWallCollision();
  checkPaddleCollision();
  checkBrickCollision();

  //ako prodjemo kroz pod izgubili smo
  if (ball.y > canvas.height) gameState = "over";
}

//provjeravamo sudar sa zidovima
function checkWallCollision() {
  //lijevi zid
  if (ball.x <= 0) {
    ball.x = 0;
    ball.vx = Math.abs(ball.vx);
  }
  //desni zid
  if (ball.x + ball.width >= canvas.width) {
    ball.x = canvas.width - ball.width;
    ball.vx = -Math.abs(ball.vx);
  }
  //gornji zid
  if (ball.y <= 0) {
    ball.y = 0;
    ball.vy = Math.abs(ball.vy);
  }
}

//provjeravamo sudar s palicom
function checkPaddleCollision() {
  if (!overlaps(ball, paddle)) return;

  //središte loptice iznad palice znači udarac u gornju stranu
  if (ball.y + ball.height / 2 < paddle.y) {
    ball.vy = -Math.abs(ball.vy); //gore
  } else if (ball.x < paddle.x) {
    ball.vx = -Math.abs(ball.vx); //lijeva strana
  } else {
    ball.vx = Math.abs(ball.vx); //desna strana
  }
}

//provjeravamo sudar s ciglama
function checkBrickCollision() {
  //nadji prvu ciglu s kojom se lopta sudara, ako nema vrati se iz funkcije
  const index = bricks.findIndex((brick) => overlaps(ball, brick));
  if (index === -1) return;

  const brick = bricks[index];

  const overlapX =
    Math.min(ball.x + ball.width, brick.x + brick.width) - Math.max(ball.x, brick.x);
  const overlapY =
    Math.min(ball.y + ball.height, brick.y + brick.height) - Math.max(ball.y, brick.y);

  //-1 = lijevo/gore, 1 = desno/dolje , predznak razlika sredista
  const awayX = Math.sign(ball.x + ball.width / 2 - (brick.x + brick.width / 2));
  const awayY = Math.sign(ball.y + ball.height / 2 - (brick.y + brick.height / 2));

  //manje preklapanje pokazuje koja je strana pogođena
  if (overlapX < overlapY) {
    ball.vx = awayX * Math.abs(ball.vx); //lijeva ili desna strana
  } else {
    ball.vy = awayY * Math.abs(ball.vy); //gornja ili donja strana
  }

  const isCorner = overlapX < ball.width / 2 && overlapY < ball.height / 2;
  if (isCorner) speedUpBall();

  bricks.splice(index, 1); //makni ciglu
  addPoint();

  if (bricks.length === 0) gameState = "won";
}

//ubrzava lopticu
function speedUpBall() {
  ball.vx *= BALL_SPEEDUP;
  ball.vy *= BALL_SPEEDUP;
}

//dodaje bod i sprema najbolji rezultat
function addPoint() {
  score++;

  //ako trenutno imamo najbolji score do sada spremamo i tamo
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem(BEST_SCORE_KEY, bestScore);
  }
}

//crta kvadrat sa sjenom za 3d efekt, koristi se za cigle, loptu i palicu
function drawBlock(block, color) {
  //sjena: sivi pravokutnik pomaknut 3 px dolje desno
  ctx.fillStyle = "grey";
  ctx.fillRect(block.x + 3, block.y + 3, block.width, block.height);

  ctx.fillStyle = color;
  ctx.fillRect(block.x, block.y, block.width, block.height);
}

//pise tekst, align za x os, baseline za alignanje na y osi
function drawText(text, x, y, font, color, align, baseline) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(text, x, y);
}

//crta trenutni i najbolji rezultat
function drawScore() {
  //trenutni score
  drawText(`Score: ${score}`, 20, 20, "18px Helvetica", "white", "left", "top");

  //najbolji score
  drawText(`Best: ${bestScore}`, canvas.width - 100, 20, "18px Helvetica", "white", "right", "top");
}

//crta pocetni ekran s naslovom i uputom
function drawStartScreen() {
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;

  drawText("BREAKOUT", centerX, centerY, "bold 36px Helvetica", "white", "center", "middle");

  drawText("Press SPACE to begin", centerX, centerY + 18 + 10, "italic bold 18px Helvetica", "white", "center", "top");
}

//crta poruku na sredini kad igra zavrsi
function drawEndMessage(message) {
  drawText(message, canvas.width / 2, canvas.height / 2, "bold 40px Helvetica", "yellow", "center", "middle");
}

//glavna draw funkcija
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (gameState === "start") {
    drawStartScreen();
    return;
  }

  bricks.forEach((brick) => drawBlock(brick, brick.color));
  drawBlock(paddle, PADDLE_COLOR);
  drawBlock(ball, BALL_COLOR);
  drawScore();

  if (gameState === "over") drawEndMessage("GAME OVER");
  if (gameState === "won") drawEndMessage("YOU WIN!");
}

//jedan korak igre
function gameLoop() {
  const dt = FRAME_INTERVAL / 1000; // milisekunde u sekunde

  if (gameState === "playing") {
    movePaddle(dt);
    moveBall(dt);
  }
  draw();
}

//zapocinje igru
setInterval(gameLoop, FRAME_INTERVAL);
