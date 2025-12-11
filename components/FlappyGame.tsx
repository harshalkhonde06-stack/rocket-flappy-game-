
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { GameState, Bird, Pipe, Coin } from '../types';
import {
  GRAVITY,
  JUMP_STRENGTH,
  BASE_SPEED,
  SPEED_INCREMENT,
  MAX_SPEED,
  BIRD_SIZE,
  PIPE_WIDTH,
  PIPE_GAP,
  GROUND_HEIGHT,
  PIPE_SPAWN_DISTANCE,
  POINTS_PER_LEVEL,
  COIN_SIZE,
  COIN_BONUS
} from '../constants';
import { playSound, initAudio } from '../utils/audio';
import { Play, RotateCcw, Trophy, Volume2, VolumeX, Rocket, Keyboard, MousePointer2, Gauge, Zap } from 'lucide-react';

interface Star {
  x: number;
  y: number;
  size: number;
  opacity: number;
  speed: number;
}

interface BackgroundPlanet {
  id: number;
  x: number;
  y: number;
  radius: number;
  type: 'gas' | 'ringed' | 'crater' | 'ice';
  color: string;
  secondaryColor: string;
  speed: number;
}

interface TrailParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const FlappyGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Game State
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [highScore, setHighScore] = useState(0);
  const [isGlowing, setIsGlowing] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  // Mutable game state (refs for performance in game loop)
  const birdRef = useRef<Bird>({
    x: 50,
    y: 150,
    velocity: 0,
    rotation: 0,
    width: BIRD_SIZE,
    height: BIRD_SIZE
  });
  const pipesRef = useRef<Pipe[]>([]);
  const coinsRef = useRef<Coin[]>([]);
  const trailRef = useRef<TrailParticle[]>([]);
  const scoreRef = useRef(0);
  const speedRef = useRef(BASE_SPEED);
  const groundOffsetRef = useRef(0);
  const starsRef = useRef<Star[]>([]);
  const planetsRef = useRef<BackgroundPlanet[]>([]);

  // Initialize Stars & Planets
  useEffect(() => {
    const initEnvironment = () => {
        const width = window.innerWidth;
        const height = window.innerHeight;

        // Stars
        const starCount = 100;
        const newStars: Star[] = [];
        for (let i = 0; i < starCount; i++) {
            newStars.push({
                x: Math.random() * width,
                y: Math.random() * height,
                size: Math.random() * 2 + 0.5,
                opacity: Math.random(),
                speed: Math.random() * 0.5 + 0.1
            });
        }
        starsRef.current = newStars;

        // Planets
        const newPlanets: BackgroundPlanet[] = [];
        const planetColors = [
            { main: '#E53E3E', sec: '#9B2C2C', type: 'crater' }, // Red Mars-like
            { main: '#F6AD55', sec: '#DD6B20', type: 'gas' },    // Orange Jupiter-like
            { main: '#63B3ED', sec: '#3182CE', type: 'ice' },    // Blue Neptune-like
            { main: '#D6BCFA', sec: '#805AD5', type: 'ringed' }  // Purple Ringed
        ] as const;

        // Generate 3 random planets
        for (let i = 0; i < 3; i++) {
            const theme = planetColors[Math.floor(Math.random() * planetColors.length)];
            newPlanets.push({
                id: i,
                x: Math.random() * width * 2, // Spread out widely
                y: Math.random() * (height - 200),
                radius: Math.random() * 40 + 30, // 30-70px radius
                type: theme.type,
                color: theme.main,
                secondaryColor: theme.sec,
                speed: Math.random() * 0.2 + 0.05 // Very slow parallax
            });
        }
        planetsRef.current = newPlanets;
    };
    initEnvironment();
  }, []);

  const playGameSound = useCallback((type: 'jump' | 'score' | 'hit' | 'coin') => {
    if (!isMuted) {
      playSound(type);
    }
  }, [isMuted]);

  // Initialize Game
  const resetGame = useCallback(() => {
    birdRef.current = {
      x: window.innerWidth < 768 ? 60 : 100,
      y: window.innerHeight / 2,
      velocity: 0,
      rotation: 0,
      width: BIRD_SIZE,
      height: BIRD_SIZE
    };
    pipesRef.current = [];
    coinsRef.current = [];
    trailRef.current = [];
    scoreRef.current = 0;
    speedRef.current = BASE_SPEED;
    setScore(0);
    setLevel(1);
    setIsGlowing(false);
    
    // Initial pipe
    addPipe(window.innerWidth + 200);
  }, []);

  const addPipe = (xOffset: number) => {
    const canvasHeight = canvasRef.current?.height || window.innerHeight;
    const currentLevel = Math.floor(scoreRef.current / POINTS_PER_LEVEL) + 1;
    
    // Reduce pipe gap slightly for high levels
    const gapModifier = currentLevel > 5 ? 20 : 0;
    const effectiveGap = PIPE_GAP - gapModifier;

    const minPipeHeight = 50;
    const maxPipeHeight = canvasHeight - GROUND_HEIGHT - effectiveGap - minPipeHeight;
    const topHeight = Math.floor(Math.random() * (maxPipeHeight - minPipeHeight + 1)) + minPipeHeight;

    pipesRef.current.push({
      x: xOffset,
      topHeight,
      passed: false,
      id: Date.now() + Math.random()
    });

    // Spawn Coins (80% chance)
    if (Math.random() > 0.2) {
        // Spawn 1 to 3 coins in a row
        const numCoins = Math.floor(Math.random() * 3) + 1;
        
        for (let i = 0; i < numCoins; i++) {
             coinsRef.current.push({
                x: xOffset + PIPE_WIDTH / 2 + (i * 35), // Space them out horizontally
                y: topHeight + effectiveGap / 2, // Center vertically in gap
                id: Date.now() + Math.random() + i,
                collected: false
            });
        }
    }
  };

  const handleJump = useCallback(() => {
    initAudio();

    if (gameState === GameState.PLAYING) {
      birdRef.current.velocity = JUMP_STRENGTH;
      playGameSound('jump');
    } else if (gameState === GameState.MENU || gameState === GameState.GAME_OVER) {
      setGameState(GameState.PLAYING);
      resetGame();
      birdRef.current.velocity = JUMP_STRENGTH;
      playGameSound('jump');
    }
  }, [gameState, resetGame, playGameSound]);

  // Input Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault(); 
        handleJump();
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
        e.preventDefault(); 
        handleJump();
    };

    const handleMouseDown = (e: MouseEvent) => {
        if (e.target === canvasRef.current) {
             handleJump();
        }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('touchstart', handleTouchStart, { passive: false });
    window.addEventListener('mousedown', handleMouseDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('mousedown', handleMouseDown);
    };
  }, [handleJump]);

  // Game Loop
  const update = useCallback(() => {
    if (gameState !== GameState.PLAYING) {
        if (gameState === GameState.MENU) {
            draw();
            birdRef.current.y = (canvasRef.current?.height || 500) / 2 + Math.sin(Date.now() / 300) * 10;
            groundOffsetRef.current = (groundOffsetRef.current + 1) % 80;
            
            // Add idle trail particles in menu
            const { x, y } = birdRef.current;
            trailRef.current.push({
                x: x - 25,
                y: y,
                vx: -2 - Math.random(),
                vy: (Math.random() - 0.5) * 2,
                life: 1.0,
                maxLife: 1.0,
                size: Math.random() * 3 + 2,
                color: '246, 173, 85'
            });
            updateTrailParticles();

            requestRef.current = requestAnimationFrame(update);
        }
        return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    // 1. Update Rocket Physics
    birdRef.current.velocity += GRAVITY;
    birdRef.current.y += birdRef.current.velocity;
    birdRef.current.rotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, (birdRef.current.velocity * 0.1)));

    // 2. Update Trail
    const { x, y, rotation } = birdRef.current;
    
    // Calculate engine position based on rotation
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    const engineOffset = -22; // Distance from center to tail
    const engineX = x + (engineOffset * cos);
    const engineY = y + (engineOffset * sin);
    
    // Spawn particles
    const particleCount = 2; // Particles per frame
    const isHighSpeed = speedRef.current > 6;
    
    for(let i=0; i<particleCount; i++) {
         const spread = 4;
         trailRef.current.push({
             x: engineX,
             y: engineY + (Math.random() - 0.5) * spread,
             vx: -(speedRef.current * 0.5) - Math.random() * 2, // Move left relative to ship
             vy: (Math.random() - 0.5) * 2 + (sin * 2), // Add some ejection velocity direction
             life: 1.0,
             maxLife: 1.0,
             size: Math.random() * 4 + 3,
             color: isHighSpeed ? '66, 153, 225' : (Math.random() > 0.4 ? '246, 173, 85' : '237, 137, 54')
         });
    }
    updateTrailParticles();

    // 3. Update Environment
    groundOffsetRef.current = (groundOffsetRef.current + speedRef.current) % 80;
    
    planetsRef.current.forEach(planet => {
        planet.x -= planet.speed;
        if (planet.x + planet.radius < -50) {
            planet.x = canvas.width + 50 + Math.random() * 200;
            planet.y = Math.random() * (canvas.height - GROUND_HEIGHT - 100);
        }
    });

    // 4. Leveling System
    const newLevel = Math.floor(scoreRef.current / POINTS_PER_LEVEL) + 1;
    if (newLevel !== level) {
        setLevel(newLevel);
        const calculatedSpeed = Math.min(MAX_SPEED, BASE_SPEED + (newLevel - 1) * SPEED_INCREMENT);
        speedRef.current = calculatedSpeed;
        setIsGlowing(true);
        setTimeout(() => setIsGlowing(false), 2000);
    }

    // 5. Update Coins
    for (let i = coinsRef.current.length - 1; i >= 0; i--) {
        const coin = coinsRef.current[i];
        coin.x -= speedRef.current;

        // Check Collection
        if (!coin.collected && checkCoinCollision(birdRef.current, coin)) {
            coin.collected = true;
            scoreRef.current += COIN_BONUS;
            setScore(scoreRef.current);
            playGameSound('coin');
        }

        // Remove off-screen coins
        if (coin.x < -50 || coin.collected) {
             if (coin.x < -50) coinsRef.current.splice(i, 1);
             if (coin.collected) coinsRef.current.splice(i, 1);
        }
    }

    // 6. Update Pipes (Asteroids)
    const pipes = pipesRef.current;
    
    // Spawn
    if (pipes.length > 0) {
      const lastPipe = pipes[pipes.length - 1];
      if (canvas.width - lastPipe.x >= PIPE_SPAWN_DISTANCE) {
         addPipe(canvas.width);
      }
    } else {
        addPipe(canvas.width);
    }

    // Move
    for (let i = pipes.length - 1; i >= 0; i--) {
      pipes[i].x -= speedRef.current;

      if (pipes[i].x + PIPE_WIDTH < 0) {
        pipes.splice(i, 1);
        continue;
      }

      // Check Score (Passing Pipe)
      if (!pipes[i].passed && pipes[i].x + PIPE_WIDTH < birdRef.current.x) {
        pipes[i].passed = true;
        scoreRef.current += 1;
        setScore(scoreRef.current);
        playGameSound('score');
      }

      // Collision
      if (checkCollision(birdRef.current, pipes[i], canvas.height)) {
        gameOver();
        return;
      }
    }

    // Ground/Ceiling Collision
    if (birdRef.current.y + birdRef.current.height / 2 >= canvas.height - GROUND_HEIGHT || birdRef.current.y - birdRef.current.height / 2 <= 0) {
      gameOver();
      return;
    }

    draw();
    requestRef.current = requestAnimationFrame(update);
  }, [gameState, level, playGameSound]);

  const updateTrailParticles = () => {
      for (let i = trailRef.current.length - 1; i >= 0; i--) {
          const p = trailRef.current[i];
          p.x -= speedRef.current; // Move with world scrolling
          p.x += p.vx; // Add individual velocity
          p.y += p.vy;
          
          p.life -= 0.04;
          p.size *= 0.95;

          if(p.life <= 0) {
              trailRef.current.splice(i, 1);
          }
      }
  };

  const checkCoinCollision = (bird: Bird, coin: Coin) => {
      const dx = bird.x - coin.x;
      const dy = bird.y - coin.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      return distance < (bird.width / 2 + COIN_SIZE / 2);
  };

  const checkCollision = (bird: Bird, pipe: Pipe, canvasHeight: number) => {
    const rocketWidth = bird.width - 12;
    const rocketHeight = bird.height - 8;
    
    const birdLeft = bird.x - rocketWidth / 2;
    const birdRight = bird.x + rocketWidth / 2;
    const birdTop = bird.y - rocketHeight / 2;
    const birdBottom = bird.y + rocketHeight / 2;

    const pipeLeft = pipe.x;
    const pipeRight = pipe.x + PIPE_WIDTH;
    const topPipeBottom = pipe.topHeight;
    const bottomPipeTop = pipe.topHeight + PIPE_GAP;

    const hitsTopPipe = birdRight > pipeLeft + 5 && birdLeft < pipeRight - 5 && birdTop < topPipeBottom;
    const hitsBottomPipe = birdRight > pipeLeft + 5 && birdLeft < pipeRight - 5 && birdBottom > bottomPipeTop;

    return hitsTopPipe || hitsBottomPipe;
  };

  const gameOver = () => {
    playGameSound('hit');
    setGameState(GameState.GAME_OVER);
    if (scoreRef.current > highScore) {
      setHighScore(scoreRef.current);
    }
  };

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    // Clear
    ctx.clearRect(0, 0, width, height);

    // --- Background (Deep Space) ---
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#0B1026'); 
    gradient.addColorStop(0.5, '#1A204C'); 
    gradient.addColorStop(1, '#2B32B2');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Stars
    ctx.fillStyle = '#FFFFFF';
    starsRef.current.forEach(star => {
        ctx.globalAlpha = Math.abs(Math.sin(Date.now() / 1000 * star.speed + star.x));
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1.0;

    // --- Planets ---
    planetsRef.current.forEach(planet => {
        ctx.save();
        ctx.translate(planet.x, planet.y);
        ctx.beginPath();
        ctx.arc(0, 0, planet.radius, 0, Math.PI * 2);
        const pGrad = ctx.createRadialGradient(-planet.radius/3, -planet.radius/3, planet.radius/10, 0, 0, planet.radius);
        pGrad.addColorStop(0, planet.color);
        pGrad.addColorStop(1, planet.secondaryColor);
        ctx.fillStyle = pGrad;
        ctx.fill();

        if (planet.type === 'ringed') {
            ctx.beginPath();
            ctx.ellipse(0, 0, planet.radius * 1.6, planet.radius * 0.4, Math.PI / 6, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.lineWidth = 4;
            ctx.stroke();
        } else if (planet.type === 'gas') {
            ctx.globalAlpha = 0.2;
            ctx.fillStyle = planet.secondaryColor;
            ctx.fillRect(-planet.radius, -planet.radius * 0.2, planet.radius * 2, planet.radius * 0.1);
            ctx.fillRect(-planet.radius, planet.radius * 0.3, planet.radius * 2, planet.radius * 0.1);
            ctx.globalAlpha = 1.0;
        } else if (planet.type === 'crater') {
            ctx.fillStyle = 'rgba(0,0,0,0.1)';
            ctx.beginPath();
            ctx.arc(-10, -10, planet.radius * 0.2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    });

    // --- Pipes ---
    pipesRef.current.forEach(pipe => {
      const seed = pipe.id; 
      const rockGradient = ctx.createLinearGradient(pipe.x, 0, pipe.x + PIPE_WIDTH, 0);
      rockGradient.addColorStop(0, '#4A5568');
      rockGradient.addColorStop(0.3, '#718096');
      rockGradient.addColorStop(1, '#2D3748');

      ctx.fillStyle = rockGradient;
      ctx.strokeStyle = '#1A202C';
      ctx.lineWidth = 2;

      // Top Asteroid
      ctx.beginPath();
      ctx.moveTo(pipe.x, 0);
      for (let y = 0; y < pipe.topHeight; y += 15) {
          ctx.lineTo(pipe.x + Math.sin(y * 0.1 + seed) * 3, y);
      }
      for (let x = pipe.x; x <= pipe.x + PIPE_WIDTH; x += 10) {
          ctx.lineTo(x, pipe.topHeight + Math.cos(x * 0.2 + seed) * 4);
      }
      for (let y = pipe.topHeight; y > 0; y -= 15) {
          ctx.lineTo(pipe.x + PIPE_WIDTH + Math.sin(y * 0.15 + seed + 10) * 3, y);
      }
      ctx.lineTo(pipe.x + PIPE_WIDTH, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bottom Asteroid
      const bottomY = pipe.topHeight + PIPE_GAP;
      ctx.beginPath();
      ctx.moveTo(pipe.x, height - GROUND_HEIGHT);
      for (let y = height - GROUND_HEIGHT; y > bottomY; y -= 15) {
          ctx.lineTo(pipe.x + Math.sin(y * 0.12 + seed + 5) * 3, y);
      }
      for (let x = pipe.x; x <= pipe.x + PIPE_WIDTH; x += 10) {
          ctx.lineTo(x, bottomY + Math.cos(x * 0.25 + seed + 2) * 4);
      }
      for (let y = bottomY; y < height - GROUND_HEIGHT; y += 15) {
          ctx.lineTo(pipe.x + PIPE_WIDTH + Math.sin(y * 0.1 + seed + 20) * 3, y);
      }
      ctx.lineTo(pipe.x + PIPE_WIDTH, height - GROUND_HEIGHT);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Craters
      const drawCrater = (cx: number, cy: number, r: number) => {
          ctx.fillStyle = 'rgba(0,0,0,0.2)';
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
      }
      for(let j=0; j<2; j++) {
         const cy = (pipe.topHeight / 2) + Math.sin(seed + j) * 20;
         if (cy > 0 && cy < pipe.topHeight - 10) drawCrater(pipe.x + PIPE_WIDTH/2 + Math.cos(seed + j)*10, cy, 6);
         
         const by = bottomY + ((height - GROUND_HEIGHT - bottomY) / 2) + Math.sin(seed + j + 50) * 20;
         if (by > bottomY + 10 && by < height - GROUND_HEIGHT) drawCrater(pipe.x + PIPE_WIDTH/2 + Math.cos(seed + j + 20)*10, by, 6);
      }
    });

    // --- Coins ---
    coinsRef.current.forEach(coin => {
        if (coin.collected) return;
        
        const cx = coin.x;
        const cy = coin.y;
        
        // Spinning Animation
        const spin = Math.sin(Date.now() / 150) * 0.3 + 1; // 0.7 to 1.3 scale width
        
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(spin, 1);
        
        // Outer glow
        ctx.shadowColor = '#F6E05E';
        ctx.shadowBlur = 10;
        
        // Gold Coin Body
        ctx.beginPath();
        ctx.arc(0, 0, COIN_SIZE / 2, 0, Math.PI * 2);
        const coinGrad = ctx.createRadialGradient(-5, -5, 2, 0, 0, COIN_SIZE/2);
        coinGrad.addColorStop(0, '#FFF5F5'); // Shine
        coinGrad.addColorStop(0.3, '#ECC94B');
        coinGrad.addColorStop(1, '#B7791F');
        ctx.fillStyle = coinGrad;
        ctx.fill();
        
        // Inner rim
        ctx.strokeStyle = '#D69E2E';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // Symbol ($)
        ctx.fillStyle = '#744210';
        ctx.font = 'bold 16px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 1);
        
        ctx.restore();
    });

    // --- Ground ---
    const groundY = height - GROUND_HEIGHT;
    const groundGradient = ctx.createLinearGradient(0, groundY, 0, height);
    groundGradient.addColorStop(0, '#A0AEC0'); 
    groundGradient.addColorStop(1, '#4A5568'); 
    
    ctx.fillStyle = groundGradient;
    ctx.fillRect(0, groundY, width, GROUND_HEIGHT);
    
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(width, groundY);
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, groundY, width, GROUND_HEIGHT);
    ctx.clip();
    
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    const craterSpacing = 80;
    const offset = groundOffsetRef.current;
    for (let i = -1; i < Math.ceil(width / craterSpacing) + 1; i++) {
        const cx = i * craterSpacing - offset + (i % 2 === 0 ? 0 : 40); 
        const cy = groundY + 30 + (i % 3) * 10;
        const radius = 10 + (i % 3) * 5;
        ctx.beginPath();
        ctx.ellipse(cx, cy, radius, radius * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    // --- Trail ---
    trailRef.current.forEach(p => {
        ctx.globalAlpha = p.life * 0.8;
        ctx.fillStyle = `rgba(${p.color}, 1)`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1.0;

    // --- Rocket ---
    const { x, y, rotation } = birdRef.current;
    
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    const scale = 0.8;
    ctx.scale(scale, scale);

    // Rocket Body
    ctx.fillStyle = '#E2E8F0'; 
    ctx.beginPath();
    ctx.ellipse(0, 0, 25, 12, 0, 0, Math.PI * 2); 
    ctx.fill();
    const bodyGrad = ctx.createLinearGradient(0, -12, 0, 12);
    bodyGrad.addColorStop(0, 'rgba(255,255,255,0.8)');
    bodyGrad.addColorStop(1, 'rgba(0,0,0,0.1)');
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Fins
    ctx.fillStyle = '#F56565';
    ctx.beginPath();
    ctx.moveTo(-15, -8);
    ctx.lineTo(-25, -20);
    ctx.lineTo(-5, -10);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-15, 8);
    ctx.lineTo(-25, 20);
    ctx.lineTo(-5, 10);
    ctx.fill();
    
    // Window
    ctx.fillStyle = '#4299E1';
    ctx.beginPath();
    ctx.arc(10, -2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(12, -4, 2, 0, Math.PI * 2);
    ctx.fill();

    // Nose Cone detail
    ctx.fillStyle = '#F56565';
    ctx.beginPath();
    ctx.moveTo(18, -8);
    ctx.quadraticCurveTo(35, 0, 18, 8);
    ctx.fill();

    ctx.restore();
  };

  // Canvas Sizing
  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current && containerRef.current) {
        canvasRef.current.width = containerRef.current.clientWidth;
        canvasRef.current.height = containerRef.current.clientHeight;
        if (gameState === GameState.MENU) {
            draw();
        }
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    requestRef.current = requestAnimationFrame(update);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(requestRef.current);
    };
  }, [gameState, update]);

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        className={`block w-full h-full ${isGlowing ? 'shadow-[0_0_50px_rgba(79,209,197,0.4)_inset] transition-shadow duration-500' : ''}`}
      />
      
      {/* Dashboard HUD */}
      <div className="absolute top-0 left-0 w-full p-2 z-10 pointer-events-none flex flex-col gap-2">
        <div className="w-full bg-[#1A202C]/90 backdrop-blur-xl border border-blue-500/20 shadow-2xl p-2 md:p-3 rounded-2xl flex items-center justify-between gap-4">
            
            {/* Left: Level Status */}
            <div className="flex items-center gap-3 min-w-[100px] md:min-w-[140px]">
                <div className="bg-blue-600/20 p-2 rounded-lg border border-blue-500/30 hidden sm:block">
                    <Trophy size={20} className="text-blue-400" />
                </div>
                <div className="flex flex-col w-full">
                    <div className="flex justify-between items-baseline">
                         <span className="text-blue-200 text-[10px] md:text-xs font-mono font-bold uppercase">Level {level}</span>
                         <span className="text-blue-400 text-[9px] md:text-[10px] font-mono">{score % POINTS_PER_LEVEL}/{POINTS_PER_LEVEL}</span>
                    </div>
                    {/* Progress Bar */}
                    <div className="w-full h-1.5 bg-slate-700 rounded-full mt-1 overflow-hidden">
                        <div 
                            className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 shadow-[0_0_10px_rgba(56,178,172,0.8)] transition-all duration-300 ease-out"
                            style={{ width: `${((score % POINTS_PER_LEVEL) / POINTS_PER_LEVEL) * 100}%` }}
                        />
                    </div>
                </div>
            </div>

            {/* Center: Score */}
            <div className="flex flex-col items-center flex-1">
                 <span className="text-slate-400 text-[8px] md:text-[9px] uppercase tracking-[0.2em] font-mono mb-0.5">Mission Score</span>
                 <div className="text-2xl md:text-3xl font-mono font-bold text-white leading-none drop-shadow-[0_0_10px_rgba(255,255,255,0.3)]">
                    {score}
                 </div>
            </div>

            {/* Right: Telemetry */}
            <div className="flex items-center justify-end gap-3 min-w-[100px] md:min-w-[140px]">
                 {/* Speed Indicator */}
                 <div className="hidden sm:flex flex-col items-end mr-1">
                    <div className="flex items-center gap-1 mb-1">
                         <span className="text-slate-400 text-[9px] uppercase tracking-widest font-mono">Thruster</span>
                         <Gauge size={10} className="text-slate-500"/>
                    </div>
                    <div className="flex gap-1">
                        {[...Array(5)].map((_, i) => {
                            // Calculate active bars based on speed ratio
                            const activeBars = 1 + Math.floor(((speedRef.current - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)) * 4);
                            const barActive = i < activeBars;
                            
                            return (
                                <div 
                                    key={i} 
                                    className={`w-1.5 h-4 rounded-sm transition-colors duration-300 ${barActive ? 'bg-gradient-to-t from-green-500 to-emerald-300 shadow-[0_0_5px_rgba(72,187,120,0.6)]' : 'bg-slate-700'}`} 
                                />
                            )
                        })}
                    </div>
                 </div>

                 <button 
                  onClick={(e) => {
                     e.stopPropagation();
                     setIsMuted(!isMuted);
                     initAudio();
                  }}
                  className="pointer-events-auto p-2.5 rounded-lg bg-slate-800/50 border border-slate-600 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                >
                    {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                 </button>
            </div>
        </div>
        
        {/* Warning Banner */}
        {isGlowing && (
             <div className="w-full flex justify-center">
                <span className="bg-yellow-500/20 text-yellow-300 border border-yellow-500/50 px-4 py-1 rounded-full text-xs font-bold animate-bounce shadow-[0_0_15px_rgba(236,201,75,0.4)] backdrop-blur-sm flex items-center gap-2">
                    <Zap size={14} className="fill-current" /> SPEED INCREASING
                </span>
             </div>
        )}
      </div>

      {/* Menu Overlay */}
      {gameState === GameState.MENU && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm z-20">
          <Rocket size={64} className="text-red-500 mb-4 animate-bounce" />
          <h1 className="text-4xl md:text-6xl text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-orange-400 to-yellow-400 font-bold mb-8 drop-shadow-[0_4px_0_rgba(0,0,0,0.5)] tracking-wider text-center px-4 font-mono">
            ROCKET RUSH
          </h1>
          <button 
            onClick={(e) => {
                e.stopPropagation();
                handleJump();
            }}
            className="group relative px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl border-b-4 border-blue-800 active:border-b-0 active:translate-y-1 transition-all flex items-center gap-3 shadow-[0_0_20px_rgba(66,153,225,0.5)]"
          >
            <Play size={24} className="fill-current" />
            <span className="text-xl">LAUNCH</span>
          </button>
        </div>
      )}

      {/* Game Over Overlay */}
      {gameState === GameState.GAME_OVER && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 backdrop-blur-md z-20">
          <div className="bg-[#1A202C] p-6 rounded-2xl border-4 border-[#4A5568] shadow-[0_0_50px_rgba(0,0,0,0.8)] flex flex-col items-center max-w-sm w-[90%] mx-auto relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-yellow-500 via-black to-yellow-500 opacity-50"></div>
            
            <h2 className="text-3xl text-red-500 font-bold mb-6 drop-shadow-sm font-mono tracking-tighter">CRITICAL FAILURE</h2>
            
            <div className="flex gap-8 mb-6 w-full justify-center">
              <div className="flex flex-col items-center">
                <span className="text-gray-400 text-xs mb-1 font-mono">SCORE</span>
                <span className="text-2xl text-white font-bold font-mono">{score}</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-gray-400 text-xs mb-1 font-mono">BEST</span>
                <span className="text-2xl text-white font-bold font-mono">{highScore}</span>
                {score >= highScore && score > 0 && (
                    <div className="absolute top-[110px] right-[80px]">
                        <Trophy size={20} className="text-yellow-500 animate-bounce" />
                    </div>
                )}
              </div>
            </div>

            <button 
              onClick={(e) => {
                  e.stopPropagation();
                  handleJump();
              }}
              className="w-full py-4 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl border-b-4 border-red-800 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 shadow-lg"
            >
               <RotateCcw size={20} />
               RETRY MISSION
            </button>
          </div>
        </div>
      )}

      {(gameState === GameState.MENU || gameState === GameState.GAME_OVER) && (
         <div className="absolute bottom-12 left-0 w-full flex justify-center z-40 pointer-events-none">
            <div className="bg-black/50 backdrop-blur-md px-6 py-3 rounded-full border border-white/20 text-white font-mono text-sm shadow-lg flex items-center gap-3 animate-pulse">
               <span className="bg-white/20 px-2 py-1 rounded text-xs flex items-center gap-1">
                  <Keyboard size={12} /> SPACE
               </span>
               <span className="text-white/60 text-xs">OR</span>
               <span className="bg-white/20 px-2 py-1 rounded text-xs flex items-center gap-1">
                  <MousePointer2 size={12} /> TAP
               </span>
               <span className="text-blue-200 ml-1">TO {gameState === GameState.MENU ? 'START' : 'RETRY'}</span>
            </div>
         </div>
      )}
    </div>
  );
};

export default FlappyGame;
