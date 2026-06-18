import { input } from '../core/input.js';
import { gameState, GameState, GameMode } from '../core/gameState.js';
import { Camera } from '../core/Camera.js';
import { Car } from '../physics/CarPhysics.js';
import { Track } from '../track/Track.js';
import { getTrackData as getTrackDataOriginal } from '../data/tracks.js';
import { AIDriver, AIDifficulty } from '../ai/AIDriver.js';
import { PowerupSystem } from '../powerups/PowerupSystem.js';
import { UIManager } from '../ui/UIManager.js';
import { MathUtils, Vector2 } from '../utils/math.js';

function getTrackData(trackId) {
    if (window._getTrackDataWithCustom) {
        return window._getTrackDataWithCustom(trackId);
    }
    return getTrackDataOriginal(trackId);
}

export class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        
        this.camera = new Camera();
        this.ui = null;
        
        this.track = null;
        this.playerCar = null;
        this.aiCars = [];
        this.allCars = [];
        
        this.powerupSystem = new PowerupSystem();
        
        this.countdownTimer = 0;
        this.countdownStage = 3;
        this.raceTime = 0;
        
        this.totalLaps = 3;
        this.aiCount = 4;
        
        this.rubberBandStrength = 0.15;
        
        this.ghostCar = null;
        this.ghostData = null;
        
        this._setupStateListeners();
    }

    setUIManager(uiManager) {
        this.ui = uiManager;
    }

    _setupStateListeners() {
        gameState.on('enter_countdown', () => this._startCountdown());
        gameState.on('enter_racing', () => this._startRace());
    }

    update(dt) {
        switch (gameState.currentState) {
            case GameState.MENU:
            case GameState.CAR_SELECT:
            case GameState.TRACK_SELECT:
            case GameState.RESULTS:
                break;
                
            case GameState.COUNTDOWN:
                this._updateCountdown(dt);
                break;
                
            case GameState.RACING:
                this._updateRace(dt);
                break;
                
            case GameState.PAUSED:
                this._updatePaused(dt);
                break;
        }
    }

    render() {
        const ctx = this.ctx;
        const canvas = this.canvas;
        
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        switch (gameState.currentState) {
            case GameState.MENU:
            case GameState.CAR_SELECT:
            case GameState.TRACK_SELECT:
            case GameState.RESULTS:
                this._renderMenuBackground();
                break;
                
            case GameState.COUNTDOWN:
            case GameState.RACING:
            case GameState.PAUSED:
                this._renderRace();
                break;
        }
    }

    _startCountdown() {
        const trackData = getTrackData(gameState.selectedTrackId);
        this.track = new Track(trackData);
        this.totalLaps = this.track.laps;
        
        const startPositions = this.track.getStartPositions(this.aiCount + 1, 60);
        
        this.playerCar = new Car(gameState.selectedCarId, true);
        const playerPos = startPositions[0];
        this.playerCar.reset(playerPos.x, playerPos.y, playerPos.angle);
        this.playerCar.name = '玩家';
        
        this.aiCars = [];
        const aiNames = [
            { name: '闪电侠', carId: 'speeder', difficulty: AIDifficulty.NORMAL },
            { name: '弯道王', carId: 'drifter', difficulty: AIDifficulty.NORMAL },
            { name: '稳如山', carId: 'tank', difficulty: AIDifficulty.EASY },
            { name: '加速狂', carId: 'accelerator', difficulty: AIDifficulty.HARD },
            { name: '全能手', carId: 'balanced', difficulty: AIDifficulty.NORMAL },
            { name: '神秘人', carId: 'phantom', difficulty: AIDifficulty.HARD }
        ];
        
        for (let i = 0; i < this.aiCount; i++) {
            const aiInfo = aiNames[i % aiNames.length];
            const car = new Car(aiInfo.carId, false);
            car.name = aiInfo.name;
            
            const pos = startPositions[i + 1];
            car.reset(pos.x, pos.y, pos.angle);
            
            const driver = new AIDriver(car, this.track, aiInfo.difficulty);
            car.aiController = driver;
            
            this.aiCars.push(car);
        }
        
        this.allCars = [this.playerCar, ...this.aiCars];
        
        this.powerupSystem.clear();
        this.powerupSystem.addPowerups(trackData.powerups || []);
        
        this.countdownTimer = 0;
        this.countdownStage = 3;
        this.raceTime = 0;
        
        this.camera.setTarget(playerPos.x, playerPos.y);
        this.camera.position.set(playerPos.x, playerPos.y);
        this.camera.zoom = 1;
        
        if (this.ui) {
            this.ui.showCountdown('3');
            this.ui.showHUD();
        }
    }

    _updateCountdown(dt) {
        this.countdownTimer += dt;
        
        const stageDuration = 1;
        const stage = 3 - Math.floor(this.countdownTimer / stageDuration);
        
        if (stage !== this.countdownStage) {
            this.countdownStage = stage;
            
            if (stage > 0) {
                if (this.ui) this.ui.showCountdown(stage.toString());
            } else if (stage === 0) {
                if (this.ui) this.ui.showCountdown('GO!');
            } else {
                if (this.ui) this.ui.hideCountdown();
                gameState.setState(GameState.RACING);
            }
        }
    }

    _startRace() {
        this.raceTime = 0;
    }

    _updateRace(dt) {
        if (input.wasPressed('escape') || input.wasPressed('p')) {
            gameState.setState(GameState.PAUSED);
            if (this.ui) this.ui.showPauseMenu();
            return;
        }
        
        this.raceTime += dt * 1000;
        
        this._updatePlayerInput();
        
        for (const car of this.aiCars) {
            if (car.aiController) {
                car.aiController.update(dt, this.allCars);
            }
        }
        
        this._applyRubberBand(dt);
        
        for (const car of this.allCars) {
            car.update(dt, this.track);
            
            const collision = this.track.resolveBoundaryCollision(car);
            car.physics.setOffTrack(!this.track.isOnTrack(
                car.physics.position.x,
                car.physics.position.y
            ));
            
            if (collision.collided && car.isPlayer) {
                this.camera.shake(0.3);
            }
            
            this._updateCheckpoints(car);
        }
        
        this._updateCarCollisions();
        
        this.powerupSystem.update(dt, this.allCars);
        
        this._updateRankings();
        
        this.camera.followTarget(this.playerCar, dt);
        
        if (this.ui) {
            this.ui.updateHUD(this.playerCar, this.totalLaps);
            this.ui.drawMinimap(this.track, this.allCars, this.playerCar);
        }
        
        this._checkRaceEnd();
    }

    _updatePlayerInput() {
        if (!this.playerCar || this.playerCar.finished) return;
        
        let steer = 0;
        let throttle = 0;
        let brake = 0;
        
        if (input.isDown('arrowleft') || input.isDown('a')) {
            steer = -1;
        }
        if (input.isDown('arrowright') || input.isDown('d')) {
            steer = 1;
        }
        
        if (input.isDown('arrowup') || input.isDown('w')) {
            throttle = 1;
        }
        if (input.isDown('arrowdown') || input.isDown('s')) {
            brake = 1;
        }
        
        let handbrake = 0;
        if (input.isDown('shift')) {
            handbrake = 1;
        }
        
        this.playerCar.physics.setInputs(steer, throttle, brake, handbrake);
        
        if (input.wasPressed(' ')) {
            this.playerCar.physics.activateNitro();
        }
    }

    _updateCheckpoints(car) {
        const result = this.track.checkCheckpoint(car, car.checkpointIndex);
        
        if (result.passed) {
            car.checkpointIndex = result.index;
            
            if (result.isLapComplete) {
                car.completeLap();
                
                if (car.lap >= this.totalLaps) {
                    car.finished = true;
                    car.totalTime += car.currentLapTime;
                }
            }
        }
    }

    _updateCarCollisions() {
        for (let i = 0; i < this.allCars.length; i++) {
            for (let j = i + 1; j < this.allCars.length; j++) {
                const carA = this.allCars[i];
                const carB = this.allCars[j];
                
                const dist = MathUtils.distance(
                    carA.physics.position.x, carA.physics.position.y,
                    carB.physics.position.x, carB.physics.position.y
                );
                
                const minDist = (carA.carData.width + carB.carData.width) / 2;
                
                if (dist < minDist && dist > 0) {
                    const overlap = minDist - dist;
                    const dx = carB.physics.position.x - carA.physics.position.x;
                    const dy = carB.physics.position.y - carA.physics.position.y;
                    
                    const nx = dx / dist;
                    const ny = dy / dist;
                    
                    carA.physics.position.x -= nx * overlap * 0.5;
                    carA.physics.position.y -= ny * overlap * 0.5;
                    carB.physics.position.x += nx * overlap * 0.5;
                    carB.physics.position.y += ny * overlap * 0.5;
                    
                    const relVelX = carB.physics.velocity.x - carA.physics.velocity.x;
                    const relVelY = carB.physics.velocity.y - carA.physics.velocity.y;
                    const relVelAlongNormal = relVelX * nx + relVelY * ny;
                    
                    if (relVelAlongNormal > 0) continue;
                    
                    const restitution = 0.3;
                    const totalMass = carA.carData.mass + carB.carData.mass;
                    const impulse = -(1 + restitution) * relVelAlongNormal / totalMass;
                    
                    carA.physics.velocity.x -= impulse * nx * carB.carData.mass;
                    carA.physics.velocity.y -= impulse * ny * carB.carData.mass;
                    carB.physics.velocity.x += impulse * nx * carA.carData.mass;
                    carB.physics.velocity.y += impulse * ny * carA.carData.mass;
                }
            }
        }
    }

    _applyRubberBand(dt) {
        if (this.allCars.length < 2) return;
        
        let maxProgress = -Infinity;
        let minProgress = Infinity;
        
        for (const car of this.allCars) {
            const progress = this._getCarProgress(car);
            maxProgress = Math.max(maxProgress, progress);
            minProgress = Math.min(minProgress, progress);
        }
        
        const spread = maxProgress - minProgress;
        const maxSpread = 1.5;
        
        if (spread > maxSpread * 0.5) {
            for (const car of this.allCars) {
                if (car.isPlayer) continue;
                
                const progress = this._getCarProgress(car);
                const distFromFront = maxProgress - progress;
                const rubberBandFactor = Math.min(1, distFromFront / maxSpread);
                
                if (car.aiController) {
                    car.aiController.setRubberBand(
                        rubberBandFactor * this.rubberBandStrength
                    );
                }
            }
        }
    }

    _getCarProgress(car) {
        let progress = car.lap;
        
        if (this.track && car.checkpointIndex >= 0) {
            const cpProgress = car.checkpointIndex / this.track.checkpoints.length;
            progress += cpProgress;
        }
        
        return progress;
    }

    _updateRankings() {
        const sorted = [...this.allCars].sort((a, b) => {
            const progressA = this._getCarProgress(a);
            const progressB = this._getCarProgress(b);
            
            if (progressB !== progressA) {
                return progressB - progressA;
            }
            
            return a.currentLapTime - b.currentLapTime;
        });
        
        for (let i = 0; i < sorted.length; i++) {
            sorted[i].positionRank = i + 1;
        }
    }

    _checkRaceEnd() {
        const allFinished = this.allCars.every(car => car.finished);
        const playerFinished = this.playerCar.finished;
        
        if (playerFinished || allFinished) {
            const results = this._getResults();
            if (this.ui) {
                this.ui.showResults(results);
            }
            gameState.setState(GameState.RESULTS);
            
            if (gameState.gameMode === GameMode.CHAMPIONSHIP) {
                this._updateChampionshipScores(results);
            }
        }
    }

    _getResults() {
        const results = [...this.allCars].map(car => ({
            name: car.name,
            isPlayer: car.isPlayer,
            totalTime: car.finished ? car.totalTime : this.raceTime,
            bestLap: car.bestLapTime,
            lapsCompleted: car.lap,
            finished: car.finished
        }));
        
        results.sort((a, b) => {
            if (a.finished && b.finished) {
                return a.totalTime - b.totalTime;
            }
            if (a.finished) return -1;
            if (b.finished) return 1;
            if (b.lapsCompleted !== a.lapsCompleted) {
                return b.lapsCompleted - a.lapsCompleted;
            }
            return a.totalTime - b.totalTime;
        });
        
        return results;
    }

    _updateChampionshipScores(results) {
        const points = [25, 18, 15, 12, 10, 8];
        
        for (let i = 0; i < results.length; i++) {
            const pts = points[i] || 0;
            gameState.addChampionshipScore(results[i].name, pts);
        }
    }

    _updatePaused(dt) {
        if (input.wasPressed('escape') || input.wasPressed('p')) {
            gameState.setState(GameState.RACING);
            if (this.ui) this.ui.hidePauseMenu();
        }
    }

    _renderMenuBackground() {
        const ctx = this.ctx;
        const canvas = this.canvas;
        
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, '#16213e');
        gradient.addColorStop(1, '#0f3460');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        const time = Date.now() / 1000;
        ctx.fillStyle = 'rgba(233, 69, 96, 0.1)';
        for (let i = 0; i < 5; i++) {
            const x = (Math.sin(time * 0.5 + i) * 0.5 + 0.5) * canvas.width;
            const y = (Math.cos(time * 0.3 + i * 1.5) * 0.5 + 0.5) * canvas.height;
            const r = 50 + Math.sin(time + i) * 20;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    _renderRace() {
        if (!this.track) return;
        
        const ctx = this.ctx;
        const canvas = this.canvas;
        
        this.camera.apply(ctx, canvas.width, canvas.height);
        
        this.track.draw(ctx);
        
        this.powerupSystem.draw(ctx);
        
        const sortedCars = [...this.allCars].sort((a, b) => {
            return a.physics.position.y - b.physics.position.y;
        });
        
        for (const car of sortedCars) {
            car.draw(ctx);
        }
        
        this.camera.reset(ctx);
    }
}
