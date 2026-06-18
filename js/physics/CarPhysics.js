import { MathUtils, Vector2 } from '../utils/math.js';
import { getCarData } from '../data/cars.js';

export class CarPhysics {
    constructor(carData) {
        this.params = { ...carData };
        
        this.position = new Vector2();
        this.velocity = new Vector2();
        this.angle = 0;
        this.angularVelocity = 0;
        
        this.speed = 0;
        this.forwardSpeed = 0;
        this.sideSpeed = 0;
        this.driftAngle = 0;
        this.isDrifting = false;
        this.isOffTrack = false;
        
        this.steerInput = 0;
        this.throttleInput = 0;
        this.brakeInput = 0;
        this.handbrakeInput = 0;
        
        this.nitro = this.params.maxNitro;
        this.nitroActive = false;
        this.nitroTimer = 0;
        
        this.wheelAngle = 0;
        this.maxWheelAngle = 0.5;
        
        this.skidMarkTimer = 0;
    }

    reset(x, y, angle) {
        this.position.set(x, y);
        this.velocity.set(0, 0);
        this.angle = angle;
        this.angularVelocity = 0;
        this.speed = 0;
        this.forwardSpeed = 0;
        this.sideSpeed = 0;
        this.driftAngle = 0;
        this.isDrifting = false;
        this.steerInput = 0;
        this.throttleInput = 0;
        this.brakeInput = 0;
        this.handbrakeInput = 0;
        this.nitro = this.params.maxNitro;
        this.nitroActive = false;
        this.nitroTimer = 0;
        this.wheelAngle = 0;
    }

    setInputs(steer, throttle, brake, handbrake = 0) {
        this.steerInput = MathUtils.clamp(steer, -1, 1);
        this.throttleInput = MathUtils.clamp(throttle, 0, 1);
        this.brakeInput = MathUtils.clamp(brake, 0, 1);
        this.handbrakeInput = MathUtils.clamp(handbrake, 0, 1);
    }

    activateNitro() {
        if (this.nitro >= this.params.maxNitro * 0.2 && !this.nitroActive) {
            this.nitroActive = true;
            this.nitroTimer = this.params.nitroDuration;
        }
    }

    update(dt) {
        if (this.nitroActive) {
            this.nitroTimer -= dt * 1000;
            if (this.nitroTimer <= 0) {
                this.nitroActive = false;
                this.nitroTimer = 0;
            }
        }
        
        if (!this.nitroActive && this.nitro < this.params.maxNitro) {
            this.nitro = Math.min(this.params.maxNitro, this.nitro + this.params.nitroRechargeRate * dt * 60);
        }

        const speedRatio = Math.abs(this.forwardSpeed) / this.params.maxSpeed;
        
        const targetWheelAngle = this.steerInput * this.maxWheelAngle;
        this.wheelAngle = MathUtils.lerp(this.wheelAngle, targetWheelAngle, 0.3);

        let acceleration = this.params.acceleration;
        let maxSpeed = this.params.maxSpeed;
        
        if (this.nitroActive) {
            acceleration *= this.params.nitroBoost;
            maxSpeed *= this.params.nitroBoost;
        }

        if (this.throttleInput > 0 && this.forwardSpeed >= 0) {
            this.velocity.x += Math.cos(this.angle) * acceleration * this.throttleInput * dt;
            this.velocity.y += Math.sin(this.angle) * acceleration * this.throttleInput * dt;
        } else if (this.throttleInput > 0 && this.forwardSpeed < 0) {
            this.velocity.x += Math.cos(this.angle) * this.params.brakeForce * 0.5 * this.throttleInput * dt;
            this.velocity.y += Math.sin(this.angle) * this.params.brakeForce * 0.5 * this.throttleInput * dt;
        }

        if (this.brakeInput > 0) {
            const brakeForce = this.params.brakeForce * this.brakeInput;
            if (this.forwardSpeed > 0) {
                this.velocity.x -= Math.cos(this.angle) * brakeForce * dt;
                this.velocity.y -= Math.sin(this.angle) * brakeForce * dt;
            } else if (this.forwardSpeed < 0) {
                this.velocity.x += Math.cos(this.angle) * brakeForce * dt;
                this.velocity.y += Math.sin(this.angle) * brakeForce * dt;
            }
        }

        if (this.handbrakeInput > 0) {
            this.velocity.x *= 1 - 0.02 * this.handbrakeInput;
            this.velocity.y *= 1 - 0.02 * this.handbrakeInput;
        }

        this.speed = this.velocity.length();
        this.forwardSpeed = this.velocity.dot(new Vector2(Math.cos(this.angle), Math.sin(this.angle)));
        this.sideSpeed = this.velocity.dot(new Vector2(-Math.sin(this.angle), Math.cos(this.angle)));

        this.driftAngle = Math.abs(this.sideSpeed) / Math.max(this.speed, 1);
        this.isDrifting = this.driftAngle > this.params.driftThreshold || this.handbrakeInput > 0.5;

        let grip = this.params.grip;
        if (this.isDrifting) {
            grip = MathUtils.lerp(this.params.grip, this.params.driftGrip, Math.min(1, this.driftAngle * 2 + this.handbrakeInput));
        }
        
        if (this.isOffTrack) {
            grip *= 0.7;
        }

        const sideVelocity = this.sideSpeed;
        const sideForce = -sideVelocity * grip * 3;
        this.velocity.x += -Math.sin(this.angle) * sideForce * dt;
        this.velocity.y += Math.cos(this.angle) * sideForce * dt;

        let friction = this.params.friction;
        if (this.isOffTrack) {
            friction = this.params.offTrackFriction;
        }
        
        this.velocity.x *= Math.pow(friction, dt * 60);
        this.velocity.y *= Math.pow(friction, dt * 60);

        const turnFactor = MathUtils.lerp(1, this.params.turnSpeedAtMaxSpeed, speedRatio);
        let turnSpeed = this.params.turnSpeed * turnFactor;
        
        if (this.isDrifting) {
            turnSpeed *= 1.3;
        }
        
        if (this.handbrakeInput > 0.5) {
            turnSpeed *= 1.5;
        }

        const turnDirection = this.steerInput * Math.sign(this.forwardSpeed || 1);
        this.angularVelocity = turnDirection * turnSpeed * speedRatio;
        
        if (Math.abs(this.forwardSpeed) < 10) {
            this.angularVelocity *= Math.abs(this.forwardSpeed) / 10;
        }
        
        this.angle += this.angularVelocity * dt;

        this.position.x += this.velocity.x * dt;
        this.position.y += this.velocity.y * dt;

        this.speed = this.velocity.length();
        this.forwardSpeed = this.velocity.dot(new Vector2(Math.cos(this.angle), Math.sin(this.angle)));
    }

    getSpeedKmh() {
        return Math.abs(this.forwardSpeed) * 3.6;
    }

    getCorners() {
        const halfWidth = this.params.width / 2;
        const halfLength = this.params.length / 2;
        
        const cos = Math.cos(this.angle);
        const sin = Math.sin(this.angle);
        
        const corners = [
            { x:  halfLength, y: -halfWidth },
            { x:  halfLength, y:  halfWidth },
            { x: -halfLength, y:  halfWidth },
            { x: -halfLength, y: -halfWidth }
        ];
        
        return corners.map(c => ({
            x: this.position.x + c.x * cos - c.y * sin,
            y: this.position.y + c.x * sin + c.y * cos
        }));
    }

    getNitroRatio() {
        return this.nitro / this.params.maxNitro;
    }

    applySpeedBoost(multiplier, duration = 500) {
        const boostVelocity = new Vector2(
            Math.cos(this.angle),
            Math.sin(this.angle)
        ).mul(this.speed * (multiplier - 1));
        
        this.velocity.add(boostVelocity);
    }

    slowDown(factor) {
        this.velocity.mul(factor);
    }

    setOffTrack(isOff) {
        this.isOffTrack = isOff;
    }
}

export class Car {
    constructor(carId, isPlayer = false) {
        this.id = carId;
        this.isPlayer = isPlayer;
        this.carData = getCarData(carId);
        this.physics = new CarPhysics(this.carData);
        
        this.lap = 0;
        this.checkpointIndex = -1;
        this.bestLapTime = Infinity;
        this.currentLapTime = 0;
        this.totalTime = 0;
        this.finished = false;
        this.positionRank = 1;
        
        this.aiController = null;
        this.color = this.carData.color;
        this.name = this.carData.name;
        
        this.skidMarks = [];
        this.maxSkidMarks = 200;
        
        this.ghostData = null;
        this.isGhost = false;
    }

    reset(x, y, angle) {
        this.physics.reset(x, y, angle);
        this.lap = 0;
        this.checkpointIndex = -1;
        this.bestLapTime = Infinity;
        this.currentLapTime = 0;
        this.totalTime = 0;
        this.finished = false;
        this.positionRank = 1;
        this.skidMarks = [];
    }

    update(dt, track = null) {
        if (this.finished) return;
        
        this.physics.update(dt);
        this.currentLapTime += dt * 1000;
        
        if (this.physics.isDrifting && this.physics.speed > 50) {
            this.physics.skidMarkTimer += dt;
            if (this.physics.skidMarkTimer > 0.03) {
                this.physics.skidMarkTimer = 0;
                this._addSkidMarks();
            }
        }
        
        if (this.skidMarks.length > this.maxSkidMarks) {
            this.skidMarks.splice(0, this.skidMarks.length - this.maxSkidMarks);
        }
    }

    _addSkidMarks() {
        const corners = this.physics.getCorners();
        this.skidMarks.push(
            { x: corners[2].x, y: corners[2].y, alpha: 0.6 },
            { x: corners[3].x, y: corners[3].y, alpha: 0.6 }
        );
    }

    completeLap() {
        if (this.currentLapTime < this.bestLapTime) {
            this.bestLapTime = this.currentLapTime;
        }
        this.totalTime += this.currentLapTime;
        this.lap++;
        this.currentLapTime = 0;
        this.checkpointIndex = -1;
    }

    getCheckpointProgress(track) {
        if (!track || track.waypoints.length === 0) return 0;
        
        const totalCheckpoints = track.checkpoints.length;
        const progressPerCheckpoint = 1 / totalCheckpoints;
        const baseProgress = this.checkpointIndex * progressPerCheckpoint;
        
        if (this.checkpointIndex >= 0 && this.checkpointIndex < totalCheckpoints - 1) {
            const nextCp = track.checkpoints[this.checkpointIndex + 1];
            const distToNext = MathUtils.distance(
                this.physics.position.x, this.physics.position.y,
                nextCp.x, nextCp.y
            );
        }
        
        return this.lap + baseProgress;
    }

    draw(ctx, showSkidMarks = true) {
        if (showSkidMarks && this.skidMarks.length > 0) {
            for (const mark of this.skidMarks) {
                ctx.fillStyle = `rgba(30, 30, 30, ${mark.alpha})`;
                ctx.beginPath();
                ctx.arc(mark.x, mark.y, 6, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        
        ctx.save();
        ctx.translate(this.physics.position.x, this.physics.position.y);
        ctx.rotate(this.physics.angle);
        
        const w = this.carData.width;
        const l = this.carData.length;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.fillRect(-l / 2 + 4, -w / 2 + 4, l, w);
        
        const gradient = ctx.createLinearGradient(-l / 2, 0, l / 2, 0);
        gradient.addColorStop(0, this._darkenColor(this.color, 0.7));
        gradient.addColorStop(0.5, this.color);
        gradient.addColorStop(1, this._darkenColor(this.color, 0.7));
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(l / 2, 0);
        ctx.lineTo(l / 3, -w / 2);
        ctx.lineTo(-l / 3, -w / 2);
        ctx.lineTo(-l / 2, -w / 3);
        ctx.lineTo(-l / 2, w / 3);
        ctx.lineTo(-l / 3, w / 2);
        ctx.lineTo(l / 3, w / 2);
        ctx.closePath();
        ctx.fill();
        
        ctx.fillStyle = 'rgba(100, 200, 255, 0.6)';
        ctx.fillRect(l / 6, -w / 3, l / 3, w * 0.6);
        
        ctx.fillStyle = '#222';
        ctx.fillRect(l / 6, -w / 2 - 3, 8, 5);
        ctx.fillRect(l / 6, w / 2 - 2, 8, 5);
        ctx.fillRect(-l / 4, -w / 2 - 3, 8, 5);
        ctx.fillRect(-l / 4, w / 2 - 2, 8, 5);
        
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(l / 2 - 2, -w / 4, 3, 0, Math.PI * 2);
        ctx.arc(l / 2 - 2, w / 4, 3, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#ff3333';
        ctx.fillRect(-l / 2 - 1, -w / 4, 3, w / 2);
        
        if (this.physics.nitroActive) {
            const flameLength = 15 + Math.random() * 10;
            const gradient = ctx.createLinearGradient(-l / 2, 0, -l / 2 - flameLength, 0);
            gradient.addColorStop(0, 'rgba(255, 200, 0, 1)');
            gradient.addColorStop(0.5, 'rgba(255, 100, 0, 0.8)');
            gradient.addColorStop(1, 'rgba(255, 0, 0, 0)');
            
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.moveTo(-l / 2 - 2, -w / 4);
            ctx.lineTo(-l / 2 - flameLength, 0);
            ctx.lineTo(-l / 2 - 2, w / 4);
            ctx.closePath();
            ctx.fill();
        }
        
        if (this.isPlayer) {
            ctx.strokeStyle = '#00ff88';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(l / 2 + 2, 0);
            ctx.lineTo(l / 3 + 2, -w / 2 - 2);
            ctx.lineTo(-l / 3 - 2, -w / 2 - 2);
            ctx.lineTo(-l / 2 - 2, -w / 3 - 2);
            ctx.lineTo(-l / 2 - 2, w / 3 + 2);
            ctx.lineTo(-l / 3 - 2, w / 2 + 2);
            ctx.lineTo(l / 3 + 2, w / 2 + 2);
            ctx.closePath();
            ctx.stroke();
        }
        
        ctx.restore();
    }

    _darkenColor(hex, factor) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgb(${Math.floor(r * factor)}, ${Math.floor(g * factor)}, ${Math.floor(b * factor)})`;
    }
}
