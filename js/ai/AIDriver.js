import { MathUtils, Vector2 } from '../utils/math.js';
import { Car } from '../physics/CarPhysics.js';

export const AIDifficulty = {
    EASY: 'easy',
    NORMAL: 'normal',
    HARD: 'hard',
    EXPERT: 'expert'
};

const DIFFICULTY_SETTINGS = {
    [AIDifficulty.EASY]: {
        speedMultiplier: 0.7,
        steerSmoothness: 0.1,
        brakeAggression: 0.8,
        lookAheadDistance: 100,
        driftThreshold: 0.6,
        reactionTime: 0.3,
        useNitro: false
    },
    [AIDifficulty.NORMAL]: {
        speedMultiplier: 0.85,
        steerSmoothness: 0.2,
        brakeAggression: 0.6,
        lookAheadDistance: 150,
        driftThreshold: 0.4,
        reactionTime: 0.15,
        useNitro: true
    },
    [AIDifficulty.HARD]: {
        speedMultiplier: 0.95,
        steerSmoothness: 0.35,
        brakeAggression: 0.4,
        lookAheadDistance: 200,
        driftThreshold: 0.3,
        reactionTime: 0.08,
        useNitro: true
    },
    [AIDifficulty.EXPERT]: {
        speedMultiplier: 1.02,
        steerSmoothness: 0.5,
        brakeAggression: 0.3,
        lookAheadDistance: 250,
        driftThreshold: 0.25,
        reactionTime: 0.05,
        useNitro: true
    }
};

export class AIDriver {
    constructor(car, track, difficulty = AIDifficulty.NORMAL) {
        this.car = car;
        this.track = track;
        this.difficulty = difficulty;
        this.settings = { ...DIFFICULTY_SETTINGS[difficulty] };
        
        this.targetWaypointIndex = 0;
        this.targetPoint = new Vector2();
        this.currentTrackT = 0;
        
        this.steerOutput = 0;
        this.throttleOutput = 0;
        this.brakeOutput = 0;
        this.handbrakeOutput = 0;
        
        this.lookAheadDistance = this.settings.lookAheadDistance;
        
        this.avoidanceSteer = 0;
        this.nearbyCars = [];
        
        this.raceProgress = 0;
        
        this._rubberBandOffset = 0;
    }

    setDifficulty(difficulty) {
        this.difficulty = difficulty;
        this.settings = { ...DIFFICULTY_SETTINGS[difficulty] };
        this.lookAheadDistance = this.settings.lookAheadDistance;
    }

    setRubberBand(offset) {
        this._rubberBandOffset = MathUtils.clamp(offset, -0.3, 0.3);
    }

    update(dt, allCars = []) {
        if (this.car.finished) {
            this.car.physics.setInputs(0, 0, 0);
            return;
        }
        
        this._updateTrackProgress();
        this._calculateTargetPoint();
        this._detectNearbyCars(allCars);
        this._calculateSteering(dt);
        this._calculateThrottleAndBrake(dt);
        this._handleNitro();
        
        this.car.physics.setInputs(
            this.steerOutput,
            this.throttleOutput,
            this.brakeOutput,
            this.handbrakeOutput
        );
    }

    _updateTrackProgress() {
        const carPos = this.car.physics.position;
        this.currentTrackT = this.track.spline.findClosestT(carPos.x, carPos.y);
    }

    _calculateTargetPoint() {
        const carPos = this.car.physics.position;
        const trackLength = this.track.getLength();
        const currentDistance = this.currentTrackT * trackLength;
        const targetDistance = currentDistance + this.lookAheadDistance;
        
        this.targetPoint = this.track.spline.getPointAtDistance(targetDistance);
    }

    _detectNearbyCars(allCars) {
        this.nearbyCars = [];
        const detectRadius = 150;
        const carPos = this.car.physics.position;
        
        for (const other of allCars) {
            if (other === this.car) continue;
            
            const dist = MathUtils.distance(
                carPos.x, carPos.y,
                other.physics.position.x, other.physics.position.y
            );
            
            if (dist < detectRadius) {
                this.nearbyCars.push({ car: other, distance: dist });
            }
        }
        
        this.nearbyCars.sort((a, b) => a.distance - b.distance);
    }

    _calculateSteering(dt) {
        const carPos = this.car.physics.position;
        const carAngle = this.car.physics.angle;
        
        const toTarget = new Vector2(
            this.targetPoint.x - carPos.x,
            this.targetPoint.y - carPos.y
        );
        
        const targetAngle = toTarget.angle();
        let angleDiff = MathUtils.angleDiff(carAngle, targetAngle);
        
        let avoidanceBias = 0;
        if (this.nearbyCars.length > 0) {
            avoidanceBias = this._calculateAvoidanceBias();
        }
        
        angleDiff += avoidanceBias * 0.5;
        
        const speed = this.car.physics.speed;
        const maxSteer = 1;
        
        let targetSteer = MathUtils.clamp(angleDiff / 0.5, -maxSteer, maxSteer);
        
        const smoothFactor = this.settings.steerSmoothness;
        this.steerOutput = MathUtils.lerp(this.steerOutput, targetSteer, smoothFactor);
        
        if (Math.abs(angleDiff) > this.settings.driftThreshold && speed > 100) {
            this.handbrakeOutput = Math.min(1, (Math.abs(angleDiff) - 0.3) * 2);
        } else {
            this.handbrakeOutput *= 0.9;
        }
    }

    _calculateAvoidanceBias() {
        let bias = 0;
        const carPos = this.car.physics.position;
        const carAngle = this.car.physics.angle;
        
        for (const nearby of this.nearbyCars) {
            const other = nearby.car;
            const dist = nearby.distance;
            
            const toOther = new Vector2(
                other.physics.position.x - carPos.x,
                other.physics.position.y - carPos.y
            );
            
            const relativeAngle = MathUtils.angleDiff(carAngle, toOther.angle());
            
            if (Math.abs(relativeAngle) < Math.PI / 2) {
                const influence = 1 - dist / 150;
                
                if (relativeAngle > 0) {
                    bias -= influence;
                } else {
                    bias += influence;
                }
                
                const side = Math.sign(relativeAngle) > 0 ? 1 : -1;
                const isInFront = Math.abs(relativeAngle) < Math.PI / 4;
                
                if (isInFront && dist < 80) {
                    bias += side * influence * 0.5;
                }
            }
        }
        
        return MathUtils.clamp(bias, -1, 1);
    }

    _calculateThrottleAndBrake(dt) {
        const speed = this.car.physics.speed;
        const carPos = this.car.physics.position;
        
        const lookFarDistance = this.lookAheadDistance * 2;
        const currentDistance = this.currentTrackT * this.track.getLength();
        const farPoint = this.track.spline.getPointAtDistance(
            currentDistance + lookFarDistance
        );
        const farPoint2 = this.track.spline.getPointAtDistance(
            currentDistance + lookFarDistance * 1.5
        );
        
        const dir1 = new Vector2(
            farPoint.x - carPos.x,
            farPoint.y - carPos.y
        ).normalized();
        const dir2 = new Vector2(
            farPoint2.x - farPoint.x,
            farPoint2.y - farPoint.y
        ).normalized();
        
        const cornerSharpness = 1 - Math.abs(dir1.dot(dir2));
        
        const effectiveMaxSpeed = this.car.carData.maxSpeed * 
            this.settings.speedMultiplier * 
            (1 + this._rubberBandOffset);
        
        const cornerSpeedFactor = 1 - cornerSharpness * 0.6;
        const targetSpeed = effectiveMaxSpeed * cornerSpeedFactor;
        
        if (speed < targetSpeed * 0.8) {
            this.throttleOutput = 1;
            this.brakeOutput = 0;
        } else if (speed > targetSpeed * 1.1) {
            this.throttleOutput = 0;
            this.brakeOutput = (speed - targetSpeed) / effectiveMaxSpeed * 
                this.settings.brakeAggression;
        } else {
            this.throttleOutput = 0.5 + 0.5 * (targetSpeed - speed) / (targetSpeed * 0.3);
            this.brakeOutput = 0;
        }
        
        if (this.nearbyCars.length > 0) {
            const nearest = this.nearbyCars[0];
            const nearestDist = nearest.distance;
            
            const carAngle = this.car.physics.angle;
            const toNearest = new Vector2(
                nearest.car.physics.position.x - carPos.x,
                nearest.car.physics.position.y - carPos.y
            );
            const relativeAngle = Math.abs(MathUtils.angleDiff(carAngle, toNearest.angle()));
            
            if (relativeAngle < Math.PI / 3 && nearestDist < 100) {
                const otherSpeed = nearest.car.physics.speed;
                if (speed > otherSpeed && nearestDist < 60) {
                    this.throttleOutput *= 0.5;
                    this.brakeOutput = Math.max(this.brakeOutput, 0.3);
                }
            }
        }
        
        this.throttleOutput = MathUtils.clamp(this.throttleOutput, 0, 1);
        this.brakeOutput = MathUtils.clamp(this.brakeOutput, 0, 1);
    }

    _handleNitro() {
        if (!this.settings.useNitro) return;
        
        const speed = this.car.physics.speed;
        const nitroRatio = this.car.physics.getNitroRatio();
        
        if (nitroRatio >= 0.8 && this.throttleOutput > 0.8 && this.brakeOutput < 0.1) {
            const lookFar = this.track.spline.getPointAtDistance(
                this.currentTrackT * this.track.getLength() + 300
            );
            const toFar = new Vector2(
                lookFar.x - this.car.physics.position.x,
                lookFar.y - this.car.physics.position.y
            );
            const angleToFar = Math.abs(MathUtils.angleDiff(
                this.car.physics.angle,
                toFar.angle()
            ));
            
            if (angleToFar < 0.3) {
                this.car.physics.activateNitro();
            }
        }
    }

    getProgress() {
        return this.car.lap + this.currentTrackT;
    }

    drawDebug(ctx) {
        ctx.strokeStyle = 'rgba(255, 255, 0, 0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.car.physics.position.x, this.car.physics.position.y);
        ctx.lineTo(this.targetPoint.x, this.targetPoint.y);
        ctx.stroke();
        
        ctx.fillStyle = '#ff0';
        ctx.beginPath();
        ctx.arc(this.targetPoint.x, this.targetPoint.y, 8, 0, Math.PI * 2);
        ctx.fill();
    }
}

export function createAIOpponents(track, count, baseCarId = 'balanced') {
    const opponents = [];
    const aiNames = [
        { name: '闪电侠', carId: 'speeder', difficulty: AIDifficulty.HARD },
        { name: '弯道王', carId: 'drifter', difficulty: AIDifficulty.NORMAL },
        { name: '稳如山', carId: 'tank', difficulty: AIDifficulty.NORMAL },
        { name: '加速狂', carId: 'accelerator', difficulty: AIDifficulty.HARD },
        { name: '全能手', carId: 'balanced', difficulty: AIDifficulty.NORMAL },
        { name: '神秘人', carId: 'phantom', difficulty: AIDifficulty.EXPERT }
    ];
    
    const startPositions = track.getStartPositions(count + 1, 60);
    
    for (let i = 0; i < count; i++) {
        const aiInfo = aiNames[i % aiNames.length];
        const car = new Car(aiInfo.carId, false);
        car.name = aiInfo.name;
        
        const pos = startPositions[i + 1];
        car.reset(pos.x, pos.y, pos.angle);
        
        const driver = new AIDriver(car, track, aiInfo.difficulty);
        car.aiController = driver;
        
        opponents.push(car);
    }
    
    return opponents;
}
