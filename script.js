const menuScreen = document.getElementById("menuScreen");
const instructionsScreen = document.getElementById("instructionsScreen");
const gameScreen = document.getElementById("gameScreen");
const factScreen = document.getElementById("factScreen");
const gameOverScreen = document.getElementById("gameOverScreen");

const startBtn = document.getElementById("startBtn");
const instructionsBtn = document.getElementById("instructionsBtn");
const backToMenuBtn = document.getElementById("backToMenuBtn");
const restartBtn = document.getElementById("restartBtn");
const menuBtn = document.getElementById("menuBtn");
const nextLevelBtn = document.getElementById("nextLevelBtn");

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Set canvas to proper dimensions and keep them stable
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 450;

// Only set canvas dimensions once at startup
if (canvas.width !== CANVAS_WIDTH || canvas.height !== CANVAS_HEIGHT) {
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
}

const scoreText = document.getElementById("score");
const levelText = document.getElementById("level");
const timeText = document.getElementById("time");

const storageMeter = document.getElementById("storageMeter");
const meterValue = document.getElementById("meterValue");

const factText = document.getElementById("factText");
const finalScoreText = document.getElementById("finalScore");
const livesText = document.getElementById("lives");

let score = 0;
let level = 1;
let timeLeft = 30;
let storage = 0;
let lives = 3;

let specialRound = false;
let specialMsgTimer = 0;
let avoidRound = false;
let avoidTarget = "spleen";
let avoidMsgTimer = 0;
let endlessMode = false;

let gameRunning = false;
let timerInterval = null;
let animationId = null;

let keys = {};

let wasteItems = [];
let powerUps = [];
let particles = [];

let wasteSpawnRate = 60; // lower = faster spawn
let frameCount = 0;
const MAX_LEVEL = 10;

let srtActive = false;
let srtTimer = 0;

const facts = [
  "Lysosomes contain enzymes that break down waste materials inside cells.",
  "Gaucher's Disease happens when the enzyme glucocerebrosidase is missing or defective.",
  "Without the enzyme, fatty substances (glucocerebroside) build up inside lysosomes, forming Gaucher cells.",
  "This buildup causes enlarged spleen and liver, anemia, bone pain, and sometimes neurological problems."
];

const player = {
  x: CANVAS_WIDTH / 2 - 40,
  y: CANVAS_HEIGHT - 60,
  width: 80,
  height: 24,
  speed: 14
};

const basePlayerWidth = 80;
const basePlayerSpeed = 14;
let specialBuffTimer = 0;

// Waste object factory
function createWaste(isAvoid = false) {
  return {
    x: Math.random() * (CANVAS_WIDTH - 25),
    y: -30,
    width: 25,
    height: 25,
    speed: 2 + level * 0.8,
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed: (Math.random() - 0.5) * 0.1,
    avoid: isAvoid
  };
}

// Powerup object factory
function createPowerUp(type) {
  return {
    type: type,
    x: Math.random() * (CANVAS_WIDTH - 25),
    y: -30,
    width: 30,
    height: 30,
    speed: 2,
    pulse: 0
  };
}

// Particle effect
function createParticle(x, y, vx, vy, color) {
  return {
    x: x,
    y: y,
    vx: vx,
    vy: vy,
    life: 30,
    maxLife: 30,
    color: color,
    size: 4
  };
}

function showScreen(screen) {
  menuScreen.classList.remove("active");
  instructionsScreen.classList.remove("active");
  gameScreen.classList.remove("active");
  factScreen.classList.remove("active");
  gameOverScreen.classList.remove("active");

  screen.classList.add("active");
}

// MENU BUTTONS
instructionsBtn.addEventListener("click", () => {
  showScreen(instructionsScreen);
});

backToMenuBtn.addEventListener("click", () => {
  showScreen(menuScreen);
});

startBtn.addEventListener("click", () => {
  resetGame();
  showScreen(gameScreen);
  startLevel();
});

restartBtn.addEventListener("click", () => {
  resetGame();
  showScreen(gameScreen);
  startLevel();
});

menuBtn.addEventListener("click", () => {
  stopGame();
  showScreen(menuScreen);
});

nextLevelBtn.addEventListener("click", () => {
  if (level < MAX_LEVEL) {
    level++;
  } else {
    level = MAX_LEVEL;
  }
  resetForNewLevel();
  showScreen(gameScreen);
  startLevel();
});

// KEY CONTROLS
document.addEventListener("keydown", (e) => {
  keys[e.key.toLowerCase()] = true;
});

document.addEventListener("keyup", (e) => {
  keys[e.key.toLowerCase()] = false;
});

// RESET GAME
function resetGame() {
  score = 0;
  level = 1;
  storage = 0;
  lives = 3;
  resetForNewLevel();
}

function resetForNewLevel() {
  timeLeft = 30;
  wasteItems = [];
  powerUps = [];
  frameCount = 0;
  srtActive = false;
  srtTimer = 0;
  specialRound = false;
  specialMsgTimer = 0;
  avoidRound = false;
  avoidMsgTimer = 0;
  specialBuffTimer = 0;
  endlessMode = false;

  player.x = CANVAS_WIDTH / 2 - player.width / 2;

  updateHUD();
  updateStorageMeter();
}

// START LEVEL
function startLevel() {
  gameRunning = true;

  wasteSpawnRate = Math.max(18, 60 - (level - 1) * 3);

  // Special round every 3rd level (bonus round)
  specialRound = (level % 3 === 0);
  if (specialRound) {
    specialMsgTimer = 180; // show special message for ~3 seconds
    timeLeft += 10;
    powerUps.push(createPowerUp("ERT"));
    specialBuffTimer = 300; // frames (~5 seconds)
    // Heavy rain of fats/lipids during the bonus round
    wasteSpawnRate = Math.max(10, Math.floor(wasteSpawnRate * 0.4));
  }

  // Avoid round every 2nd level (spleen or liver dodges the enzyme)
  avoidRound = (level % 2 === 0);
  if (avoidRound) {
    avoidTarget = Math.random() < 0.5 ? "spleen" : "liver";
    avoidMsgTimer = 120;
  }

  if (level === 6) {
    const wantsEndless = window.confirm("Level 6 is the Endless Round. Play endless mode with both normal fats and avoiding fats together?");
    endlessMode = wantsEndless;
    if (endlessMode) {
      timeText.textContent = "∞";
    }
  }

  if (!endlessMode) {
    timerInterval = setInterval(() => {
      if (!gameRunning) return;

      timeLeft--;
      timeText.textContent = timeLeft;

      if (timeLeft <= 0) {
        clearInterval(timerInterval);
        levelComplete();
      }
    }, 1000);
  } else {
    timeText.textContent = "∞";
  }

  gameLoop();
}

// STOP GAME
function stopGame() {
  gameRunning = false;
  clearInterval(timerInterval);
  cancelAnimationFrame(animationId);
}

// LEVEL COMPLETE
function levelComplete() {
  stopGame();

  let factIndex = level - 1;
  if (factIndex >= facts.length) factIndex = facts.length - 1;

  factText.textContent = facts[factIndex];
  if (specialRound) {
    lives = 3;
    updateHUD();
  }
  showScreen(factScreen);
}

// GAME OVER
function gameOver() {
  stopGame();
  finalScoreText.textContent = score;
  showScreen(gameOverScreen);
}

// UPDATE HUD
function updateHUD() {
  scoreText.textContent = score;
  levelText.textContent = level;
  timeText.textContent = timeLeft;
  if (livesText) livesText.textContent = lives;
}

// STORAGE METER
function updateStorageMeter() {
  storageMeter.value = storage;
  meterValue.textContent = storage + "%";
}

// Draw particles
function drawParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    let p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.2; // gravity
    p.life--;

    const alpha = p.life / p.maxLife;
    ctx.fillStyle = p.color.replace('1)', `${alpha})`);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
    ctx.fill();

    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

// COLLISION DETECTION
function isColliding(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

// APPLY POWERUP
function applyPowerUp(type) {
  if (type === "ERT") {
    // Clears many wastes
    wasteItems.splice(0, Math.min(8, wasteItems.length));
    score += 50;
  }

  if (type === "SRT") {
    srtActive = true;
    srtTimer = 300; // frames (approx 5 seconds)
  }

  updateHUD();
}

// DRAW PLAYER (Enzyme)
function drawPlayer() {
  const x = player.x + player.width / 2;
  const y = player.y + player.height / 2;

  // Glowing aura
  const gradient = ctx.createRadialGradient(x, y, 5, x, y, 45);
  gradient.addColorStop(0, 'rgba(0, 255, 204, 0.4)');
  gradient.addColorStop(1, 'rgba(0, 255, 204, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - 40, y - 40, 80, 80);

  // Main enzyme body (rounded diamond)
  ctx.save();
  ctx.translate(x, y);

  // Outer glow
  ctx.fillStyle = 'rgba(0, 255, 204, 0.3)';
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();

  // Gradient fill
  const enzymeGradient = ctx.createRadialGradient(0, -5, 0, 0, 0, 20);
  enzymeGradient.addColorStop(0, '#00ffff');
  enzymeGradient.addColorStop(0.5, '#00ccff');
  enzymeGradient.addColorStop(1, '#0099ff');

  ctx.fillStyle = enzymeGradient;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();

  // Shine highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.beginPath();
  ctx.arc(-6, -8, 6, 0, Math.PI * 2);
  ctx.fill();

  // Text label
  ctx.fillStyle = 'white';
  ctx.font = 'bold 9px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ENZYME', 0, 0);

  ctx.restore();
}

// DRAW WASTE (Fat molecules with rotation)
function drawWaste(w) {
  ctx.save();
  ctx.translate(w.x + w.width / 2, w.y + w.height / 2);
  ctx.rotate(w.rotation);

  // Glow effect
  const wasteGlow = ctx.createRadialGradient(0, 0, 3, 0, 0, 18);
  wasteGlow.addColorStop(0, 'rgba(255, 107, 107, 0.5)');
  wasteGlow.addColorStop(1, 'rgba(255, 107, 107, 0)');
  ctx.fillStyle = wasteGlow;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();

  // Main fat droplet
  const fatGradient = ctx.createRadialGradient(-4, -4, 2, 0, 0, 12);
  fatGradient.addColorStop(0, '#ff8888');
  fatGradient.addColorStop(0.6, '#ff6b6b');
  fatGradient.addColorStop(1, '#cc3333');

  ctx.fillStyle = fatGradient;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();

  // Shine effect
  ctx.fillStyle = 'rgba(255, 200, 200, 0.7)';
  ctx.beginPath();
  ctx.arc(-3, -3, 3, 0, Math.PI * 2);
  ctx.fill();

  // Label
  ctx.fillStyle = 'white';
  ctx.font = 'bold 7px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FAT', 0, 0);

  ctx.restore();

  // Update rotation
  w.rotation += w.rotationSpeed;
}

// DRAW POWERUP with pulsing effect
function drawPowerUp(p) {
  p.pulse = (p.pulse + 0.08) % (Math.PI * 2);
  const pulseScale = 1 + Math.sin(p.pulse) * 0.2;

  ctx.save();
  ctx.translate(p.x + p.width / 2, p.y + p.height / 2);
  ctx.scale(pulseScale, pulseScale);

  // Determine color
  let color1, color2, glowColor;
  if (p.type === "ERT") {
    color1 = '#ffff00';
    color2 = '#ffcc00';
    glowColor = 'rgba(255, 255, 0, 0.4)';
  } else {
    color1 = '#00ccff';
    color2 = '#0099ff';
    glowColor = 'rgba(0, 200, 255, 0.4)';
  }

  // Glow
  const powerupGlow = ctx.createRadialGradient(0, 0, 5, 0, 0, 20);
  powerupGlow.addColorStop(0, glowColor);
  powerupGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = powerupGlow;
  ctx.fillRect(-18, -18, 36, 36);

  // Main powerup body (rounded square)
  const powerupGradient = ctx.createLinearGradient(-15, -15, 15, 15);
  powerupGradient.addColorStop(0, color1);
  powerupGradient.addColorStop(1, color2);
  ctx.fillStyle = powerupGradient;
  ctx.beginPath();
  ctx.moveTo(-12, -15);
  ctx.lineTo(12, -15);
  ctx.lineTo(15, -12);
  ctx.lineTo(15, 12);
  ctx.lineTo(12, 15);
  ctx.lineTo(-12, 15);
  ctx.lineTo(-15, 12);
  ctx.lineTo(-15, -12);
  ctx.closePath();
  ctx.fill();

  // Border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Shine
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.beginPath();
  ctx.arc(-6, -6, 4, 0, Math.PI * 2);
  ctx.fill();

  // Text
  ctx.fillStyle = '#000';
  ctx.font = 'bold 10px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.type, 0, 0);

  ctx.restore();
}

// GAME LOOP
function gameLoop() {
  if (!gameRunning) return;

  animationId = requestAnimationFrame(gameLoop);

  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Apply special buff if active
  if (specialBuffTimer > 0) {
    specialBuffTimer--;
    player.speed = basePlayerSpeed + 4;
    player.width = basePlayerWidth + 12;
    // subtle glow for buff
    ctx.fillStyle = "rgba(0,255,150,0.08)";
    ctx.fillRect(player.x - 6, player.y - 10, player.width + 12, player.height + 20);
  } else {
    player.speed = basePlayerSpeed;
    player.width = basePlayerWidth;
  }

  // Player movement
  if (keys["arrowleft"] || keys["a"]) {
    player.x -= player.speed;
  }
  if (keys["arrowright"] || keys["d"]) {
    player.x += player.speed;
  }

  // Boundaries
  if (player.x < 0) player.x = 0;
  if (player.x + player.width > CANVAS_WIDTH) player.x = CANVAS_WIDTH - player.width;

  // Spawn waste
  frameCount++;

  let spawnRate = wasteSpawnRate;
  if (srtActive) spawnRate += 20;

  if (frameCount % spawnRate === 0) {
    let count = specialRound ? 3 : 1;
    for (let r = 0; r < count; r++) {
      let isAvoid = false;
      if (endlessMode) {
        isAvoid = Math.random() < 0.5;
      } else if (avoidRound) {
        isAvoid = Math.random() < 0.7;
      }
      wasteItems.push(createWaste(isAvoid));
    }
  }

  if (specialRound && frameCount % 35 === 0) {
    for (let r = 0; r < 2; r++) {
      let isAvoid = false;
      if (endlessMode) {
        isAvoid = Math.random() < 0.5;
      } else if (avoidRound) {
        isAvoid = Math.random() < 0.7;
      }
      wasteItems.push(createWaste(isAvoid));
    }
  }

  // Random powerups
  if (frameCount % 400 === 0) {
    let type = Math.random() < 0.5 ? "ERT" : "SRT";
    powerUps.push(createPowerUp(type));
  }

  // Update SRT timer
  if (srtActive) {
    srtTimer--;
    if (srtTimer <= 0) {
      srtActive = false;
    }
  }

  // Update and draw waste
  for (let i = wasteItems.length - 1; i >= 0; i--) {
    let w = wasteItems[i];
    w.y += w.speed;

    if (avoidRound || endlessMode) {
      if (w.avoid) {
        const playerCenter = player.x + player.width / 2;
        const wasteCenter = w.x + w.width / 2;
        const avoidDistance = wasteCenter - playerCenter;
        const avoidSpeed = 1.2;
        if (Math.abs(avoidDistance) < 180) {
          w.x += avoidDistance > 0 ? avoidSpeed : -avoidSpeed;
          w.x = Math.max(0, Math.min(CANVAS_WIDTH - w.width, w.x));
        }
      }
    }

    drawWaste(w);

    // Collision with player
    if (isColliding(player, w)) {
      // Create particle effects
      for (let j = 0; j < 8; j++) {
        const angle = (Math.PI * 2 / 8) * j;
        const speed = 2 + Math.random() * 3;
        particles.push(createParticle(
          w.x + w.width / 2,
          w.y + w.height / 2,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          'rgba(255, 107, 107, 1)'
        ));
      }
      wasteItems.splice(i, 1);
      score += 10;
      updateHUD();
      continue;
    }

    // Missed waste
    if (w.y > CANVAS_HEIGHT) {
      wasteItems.splice(i, 1);
      storage += 10;

      if (storage > 100) storage = 100;
      updateStorageMeter();

          if (storage >= 100) {
        if (!specialRound) {
          lives--;
          updateHUD();
          storage = 0;
          updateStorageMeter();

          if (lives <= 0) {
            gameOver();
            return;
          }
        } else {
          // In the bonus round, you cannot lose health; reset the meter and keep playing for score
          storage = 0;
          updateStorageMeter();
        }
      }
    }
  }

  // Update and draw powerups
  for (let i = powerUps.length - 1; i >= 0; i--) {
    let p = powerUps[i];
    p.y += p.speed;

    drawPowerUp(p);

    if (isColliding(player, p)) {
      // Create particle effects for powerup
      for (let j = 0; j < 12; j++) {
        const angle = (Math.PI * 2 / 12) * j;
        const speed = 2.5 + Math.random() * 2;
        const color = p.type === 'ERT' ? 'rgba(255, 255, 0, 1)' : 'rgba(0, 200, 255, 1)';
        particles.push(createParticle(
          p.x + p.width / 2,
          p.y + p.height / 2,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          color
        ));
      }
      applyPowerUp(p.type);
      powerUps.splice(i, 1);
      continue;
    }

    if (p.y > CANVAS_HEIGHT) {
      powerUps.splice(i, 1);
    }
  }

  // Draw player
  drawPlayer();

  // Draw particles
  drawParticles();

  // Show SRT active indicator
  if (srtActive) {
    ctx.fillStyle = "rgba(0, 170, 255, 0.7)";
    ctx.font = "18px Arial";
    ctx.fillText("SRT ACTIVE: Waste Spawns Slower!", 20, 30);
  }

  // Special round behavior: show indicator and apply temporary buff, spawn occasional extra waste less frequently
  if (specialRound) {
    ctx.fillStyle = "rgba(255, 165, 0, 0.9)";
    ctx.font = "20px Arial";
    ctx.textAlign = "center";
    ctx.fillText("Special Round! Earn as much score as possible!", CANVAS_WIDTH / 2, 40);

    // occasional light extra spawns for challenge (much less frequent)
    if (frameCount % 90 === 0) {
      wasteItems.push(createWaste());
    }

    // apply buff visual / handled in gameLoop via specialBuffTimer
  }

  if (avoidRound) {
    ctx.fillStyle = "rgba(255, 100, 100, 0.9)";
    ctx.font = "18px Arial";
    ctx.textAlign = "center";
    ctx.fillText("Fats are avoiding you!", CANVAS_WIDTH / 2, 70);
  }
}

// ============= QUIZ FUNCTIONALITY =============

const quizQuestions = [
  {
    question: "What is the primary enzyme deficient in Gaucher's Disease?",
    options: ["Amylase", "Glucocerebrosidase", "Lactase", "Protease"],
    correct: 1,
    explanation: "Glucocerebrosidase (also called β-glucosidase) is the enzyme missing or defective in Gaucher's Disease."
  },
  {
    question: "Which organelle is primarily affected in Gaucher's Disease?",
    options: ["Mitochondria", "Lysosome", "Golgi Apparatus", "Endoplasmic Reticulum"],
    correct: 1,
    explanation: "Lysosomes are the cellular compartments where glucocerebrosidase normally breaks down fatty substances."
  },
  {
    question: "What substance accumulates in Gaucher cells?",
    options: ["Glucose", "Glucocerebroside (lipid)", "Protein", "DNA"],
    correct: 1,
    explanation: "Glucocerebroside, a fatty lipid, accumulates because the enzyme cannot break it down efficiently."
  },
  {
    question: "Which gene mutation causes Gaucher's Disease?",
    options: ["HEXA gene", "GBA gene", "CFTR gene", "HTT gene"],
    correct: 1,
    explanation: "Mutations in the GBA gene lead to deficiency of the glucocerebrosidase enzyme."
  },
  {
    question: "What is the inheritance pattern of Type 1 Gaucher's Disease?",
    options: ["Autosomal dominant", "Autosomal recessive", "X-linked", "Mitochondrial"],
    correct: 1,
    explanation: "Gaucher's Disease is inherited in an autosomal recessive pattern, requiring two copies of the mutant gene."
  },
  {
    question: "Which type of Gaucher's Disease is the most common?",
    options: ["Type 1", "Type 2", "Type 3", "Type 4"],
    correct: 0,
    explanation: "Type 1 is the most common form, accounting for 90% of cases, and does not involve the nervous system."
  },
  {
    question: "What is the primary role of lysosomes?",
    options: ["Protein synthesis", "Cellular waste breakdown and digestion", "Energy production", "Cell division"],
    correct: 1,
    explanation: "Lysosomes contain digestive enzymes that break down cellular waste, dead organelles, and pathogens."
  },
  {
    question: "Which organs are commonly enlarged in Gaucher's Disease?",
    options: ["Heart and lungs", "Spleen and liver", "Kidneys and pancreas", "Brain and thyroid"],
    correct: 1,
    explanation: "Accumulation of Gaucher cells causes hepatosplenomegaly (enlarged spleen and liver)."
  },
  {
    question: "What is Enzyme Replacement Therapy (ERT)?",
    options: ["Replacing defective genes with healthy ones", "Injecting functional enzymes to break down accumulated lipids", "Removing the spleen", "Antibiotics to kill bacteria"],
    correct: 1,
    explanation: "ERT involves administering functional glucocerebrosidase to break down accumulated glucocerebroside."
  },
  {
    question: "What does SRT stand for?",
    options: ["Severe Treatment Response", "Substrate Reduction Therapy", "Systematic Repair Treatment", "Symptom Response Test"],
    correct: 1,
    explanation: "SRT reduces the production of glucocerebroside, lowering the burden on diseased cells."
  },
  {
    question: "In which ethnic group is Gaucher's Disease most prevalent?",
    options: ["East Asian", "Ashkenazi Jewish", "Native American", "Sub-Saharan African"],
    correct: 1,
    explanation: "Ashkenazi Jewish individuals have the highest prevalence, about 1 in 850 people."
  },
  {
    question: "What percentage of people with the Gaucher gene mutation develop symptoms?",
    options: ["100%", "Less than 30%", "50-70%", "90%"],
    correct: 1,
    explanation: "Only a small percentage of people with two mutant GBA genes actually develop symptoms (incomplete penetrance)."
  },
  {
    question: "Which symptom is NOT typical of Gaucher's Disease Type 1?",
    options: ["Bone pain", "Cognitive decline", "Anemia", "Fatigue"],
    correct: 1,
    explanation: "Type 1 Gaucher's Disease does not typically involve cognitive decline; that occurs in neurological types (2 and 3)."
  },
  {
    question: "At what age does Type 1 Gaucher's Disease typically appear?",
    options: ["Before age 1", "Between ages 2-10", "Adolescence", "Can appear at any age"],
    correct: 3,
    explanation: "Type 1 can present in childhood or later in life, making it highly variable in presentation."
  },
  {
    question: "What is the function of lysosomes?",
    options: ["Store glucose for energy", "Break down cellular waste using enzymes", "Transport proteins", "Store calcium"],
    correct: 1,
    explanation: "Lysosomes use hydrolytic enzymes to digest waste materials, bacteria, and damaged organelles."
  },
  {
    question: "How many copies of the mutant GBA gene are needed to have Gaucher's Disease?",
    options: ["One copy", "Two copies", "Three copies", "Depends on the mutation"],
    correct: 1,
    explanation: "Since Gaucher's Disease is autosomal recessive, individuals must inherit two mutant copies (one from each parent)."
  },
  {
    question: "What causes the accumulation of waste in Gaucher's Disease?",
    options: ["Increased production of glucocerebroside", "Defective enzyme cannot break it down", "Damaged lysosomes", "Immune system attacks"],
    correct: 1,
    explanation: "The defective or missing glucocerebrosidase enzyme cannot break down glucocerebroside efficiently."
  },
  {
    question: "What are Gaucher cells?",
    options: ["Cancer cells", "Immune cells that produce antibodies", "Macrophages filled with accumulated glucocerebroside", "Red blood cells"],
    correct: 2,
    explanation: "Gaucher cells are lipid-laden macrophages that accumulate in tissues due to the enzyme deficiency."
  },
  {
    question: "Which treatment approach involves reducing substrate production?",
    options: ["Gene therapy", "Bone marrow transplant", "Substrate Reduction Therapy (SRT)", "Dialysis"],
    correct: 2,
    explanation: "SRT inhibits the first step in glucocerebroside synthesis, reducing the burden on cells."
  },
  {
    question: "What bone problems can Gaucher's Disease cause?",
    options: ["Osteoporosis and pathological fractures", "Only rickets", "Muscle weakness only", "No bone involvement"],
    correct: 0,
    explanation: "Bone infiltration by Gaucher cells causes osteoporosis, bone pain, and pathological fractures."
  },
  {
    question: "Is there a cure for Gaucher's Disease?",
    options: ["Yes, antibiotics cure it", "Yes, with ERT alone", "Not currently, but treatments manage symptoms", "No treatments exist"],
    correct: 2,
    explanation: "There is no cure yet, but ERT and SRT effectively manage symptoms and slow disease progression."
  },
  {
    question: "What is the relationship between lysosomes and cellular health?",
    options: ["Lysosomes cause disease", "Healthy lysosomes are essential for cellular waste management and survival", "Lysosomes store energy", "No important function"],
    correct: 1,
    explanation: "Proper lysosomal function is critical for cell health; without it, toxic waste accumulates and cells die."
  },
  {
    question: "How is Gaucher's Disease diagnosed?",
    options: ["Blood tests", "Enzyme activity assays and genetic testing", "X-rays only", "Physical examination only"],
    correct: 1,
    explanation: "Low glucocerebrosidase enzyme activity in blood cells and GBA gene mutations confirm diagnosis."
  },
  {
    question: "What is a major complication in untreated Gaucher's Disease?",
    options: ["Temporary fatigue", "Organ failure due to lipid accumulation", "Hair loss", "All symptoms resolve spontaneously"],
    correct: 1,
    explanation: "Untreated accumulation leads to organ enlargement, bone disease, and potentially organ failure."
  },
  {
    question: "Which medication is an example of ERT?",
    options: ["Imiglucerase", "Ibuprofen", "Aspirin", "Vitamins"],
    correct: 0,
    explanation: "Imiglucerase is a recombinant glucocerebrosidase used in Enzyme Replacement Therapy."
  }
];

// Shuffle quiz options so correct answer is in different positions
function shuffleQuizOptions() {
  quizQuestions.forEach(question => {
    const correctAnswer = question.options[question.correct];
    
    // Fisher-Yates shuffle
    for (let i = question.options.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [question.options[i], question.options[j]] = [question.options[j], question.options[i]];
    }
    
    // Update correct index to new position
    question.correct = question.options.indexOf(correctAnswer);
  });
}

// Shuffle options when page loads
shuffleQuizOptions();

let currentQuizIndex = 0;
let quizScore = 0;
let selectedAnswers = [];
let quizAnswered = false;

const quizMainScreen = document.getElementById("quizMainScreen");
const quizResultsScreen = document.getElementById("quizResultsScreen");
const questionText = document.getElementById("questionText");
const optionsContainer = document.getElementById("optionsContainer");
const nextQuestionBtn = document.getElementById("nextQuestionBtn");
const currentQuestionSpan = document.getElementById("currentQuestion");
const totalQuestionsSpan = document.getElementById("totalQuestions");
const feedbackText = document.getElementById("feedbackText");
const retakeQuizBtn = document.getElementById("retakeQuizBtn");
const backToHomeBtn = document.getElementById("backToHomeBtn");

totalQuestionsSpan.textContent = quizQuestions.length;

function displayQuestion() {
  const currentQ = quizQuestions[currentQuizIndex];
  questionText.textContent = currentQ.question;
  optionsContainer.innerHTML = "";
  quizAnswered = false;
  feedbackText.textContent = "";
  nextQuestionBtn.textContent = currentQuizIndex === quizQuestions.length - 1 ? "Finish Quiz" : "Next Question";
  currentQuestionSpan.textContent = currentQuizIndex + 1;

  currentQ.options.forEach((option, index) => {
    const optionDiv = document.createElement("div");
    optionDiv.style.cssText = "margin-bottom: 15px;";
    optionDiv.innerHTML = `
      <button style="width: 100%; padding: 14px; text-align: left; background: rgba(255, 215, 0, 0.1); border: 2px solid rgba(255, 215, 0, 0.3); color: #d0d8ff; border-radius: 8px; cursor: pointer; transition: all 0.3s; font-size: 0.95rem;" id="option-${index}">
        ${String.fromCharCode(65 + index)}) ${option}
      </button>
    `;
    optionsContainer.appendChild(optionDiv);

    document.getElementById(`option-${index}`).addEventListener("click", () => selectAnswer(index));
  });
}

function selectAnswer(index) {
  if (quizAnswered) return;
  quizAnswered = true;
  selectedAnswers[currentQuizIndex] = index;
  const currentQ = quizQuestions[currentQuizIndex];

  const buttons = optionsContainer.querySelectorAll("button");
  buttons.forEach((btn, idx) => {
    if (idx === currentQ.correct) {
      btn.style.background = "rgba(0, 255, 100, 0.4)";
      btn.style.borderColor = "#00ff64";
      btn.style.color = "#00ff64";
    } else if (idx === index && index !== currentQ.correct) {
      btn.style.background = "rgba(255, 100, 100, 0.4)";
      btn.style.borderColor = "#ff6464";
      btn.style.color = "#ff6464";
    }
    btn.style.cursor = "default";
  });

  if (index === currentQ.correct) {
    quizScore++;
    feedbackText.innerHTML = "<span style='color: #00ff64; font-weight: bold;'>✓ Good Job!</span> " + currentQ.explanation;
    feedbackText.style.color = "#00ff64";
    feedbackText.style.borderLeftColor = "#00ff64";
  } else {
    const correctAnswer = currentQ.options[currentQ.correct];
    feedbackText.innerHTML = "<span style='color: #ff6464; font-weight: bold;'>✗ Incorrect.</span> The correct answer is <span style='color: #ffeb3b;'><b>" + String.fromCharCode(65 + currentQ.correct) + ") " + correctAnswer + "</b></span>. " + currentQ.explanation;
    feedbackText.style.color = "#d0d8ff";
    feedbackText.style.borderLeftColor = "#ff6464";
  }
}

nextQuestionBtn.addEventListener("click", () => {
  if (!quizAnswered) {
    alert("Please select an answer first!");
    return;
  }

  if (currentQuizIndex < quizQuestions.length - 1) {
    currentQuizIndex++;
    displayQuestion();
  } else {
    showQuizResults();
  }
});

function showQuizResults() {
  quizMainScreen.style.display = "none";
  quizResultsScreen.style.display = "block";

  const percentage = Math.round((quizScore / quizQuestions.length) * 100);
  document.getElementById("quizScore").textContent = quizScore;
  document.getElementById("quizTotal").textContent = quizQuestions.length;
  document.getElementById("quizPercentage").textContent = "Percentage: " + percentage + "%";

  let message = "";
  if (percentage === 100) {
    message = "🏆 Perfect Score! You are a Gaucher's Disease expert!";
  } else if (percentage >= 80) {
    message = "🎓 Excellent! You have a strong understanding of Gaucher's Disease!";
  } else if (percentage >= 60) {
    message = "📚 Good job! Consider reviewing the Learn More section for deeper knowledge.";
  } else if (percentage >= 40) {
    message = "🔬 Nice try! Review the information page to strengthen your knowledge.";
  } else {
    message = "📖 Keep learning! Visit the Learn More section to study more about Gaucher's Disease.";
  }
  document.getElementById("quizMessage").textContent = message;
}

retakeQuizBtn.addEventListener("click", () => {
  currentQuizIndex = 0;
  quizScore = 0;
  selectedAnswers = [];
  quizResultsScreen.style.display = "none";
  quizMainScreen.style.display = "block";
  displayQuestion();
});

backToHomeBtn.addEventListener("click", () => {
  quizResultsScreen.style.display = "none";
  quizMainScreen.style.display = "block";
  currentQuizIndex = 0;
  quizScore = 0;
  selectedAnswers = [];
  document.querySelector("#home").scrollIntoView({ behavior: "smooth" });
});

// Initialize quiz by displaying first question when page loads
document.addEventListener("DOMContentLoaded", function() {
  if (quizMainScreen && quizMainScreen.style.display !== "none") {
    displayQuestion();
  }
});
