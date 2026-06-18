import { MathUtils } from '../utils/math.js';

export const PowerupType = {
    SPEED_BOOST: 'speedboost',
    NITRO: 'nitro',
    OBSTACLE: 'obstacle'
};

export class Powerup {
    constructor(type, x, y, rotation = 0) {
        this.type = type;
        this.x = x;
        this.y = y;
        this.rotation = rotation;
        this.active = true;
        this.cooldown = 0;
        this.maxCooldown = 5000;
        
        this.width = this._getWidth();
        this.height = this._getHeight();
        
        this.pulsePhase = Math.random() * Math.PI * 2;
        this.collected = false;
    }

    _getWidth() {
        switch (this.type) {
            case PowerupType.SPEED_BOOST:
                return 120;
            case PowerupType.NITRO:
                return 30;
            case PowerupType.OBSTACLE:
                return 50;
            default:
                return 30;
        }
    }

    _getHeight() {
        switch (this.type) {
            case PowerupType.SPEED_BOOST:
                return 30;
            case PowerupType.NITRO:
                return 30;
            case PowerupType.OBSTACLE:
                return 50;
            default:
                return 30;
        }
    }

    update(dt) {
        this.pulsePhase += dt * 3;
        
        if (!this.active) {
            this.cooldown -= dt * 1000;
            if (this.cooldown <= 0) {
                this.active = true;
                this.cooldown = 0;
            }
        }
    }

    checkCollision(car) {
        if (!this.active) return false;
        
        const dx = car.physics.position.x - this.x;
        const dy = car.physics.position.y - this.y;
        
        const cos = Math.cos(-this.rotation);
        const sin = Math.sin(-this.rotation);
        const localX = dx * cos - dy * sin;
        const localY = dx * sin + dy * cos;
        
        const halfW = this.width / 2;
        const halfH = this.height / 2;
        const carRadius = Math.max(car.carData.width, car.carData.length) / 2;
        
        const closestX = MathUtils.clamp(localX, -halfW, halfW);
        const closestY = MathUtils.clamp(localY, -halfH, halfH);
        
        const distSq = (localX - closestX) ** 2 + (localY - closestY) ** 2;
        const collided = distSq < carRadius * carRadius;
        
        if (collided) {
            this._applyEffect(car);
            this._onCollect();
            return true;
        }
        
        return false;
    }

    _applyEffect(car) {
        switch (this.type) {
            case PowerupType.SPEED_BOOST:
                car.physics.applySpeedBoost(1.4, 800);
                break;
            case PowerupType.NITRO:
                car.physics.nitro = Math.min(
                    car.carData.maxNitro,
                    car.physics.nitro + car.carData.maxNitro * 0.5
                );
                break;
            case PowerupType.OBSTACLE:
                car.physics.slowDown(0.5);
                break;
        }
    }

    _onCollect() {
        if (this.type === PowerupType.OBSTACLE) {
            return;
        }
        
        this.active = false;
        this.cooldown = this.maxCooldown;
        this.collected = true;
        
        setTimeout(() => {
            this.collected = false;
        }, 300);
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        
        const pulse = 1 + Math.sin(this.pulsePhase) * 0.05;
        
        if (!this.active) {
            ctx.globalAlpha = 0.3;
        }
        
        switch (this.type) {
            case PowerupType.SPEED_BOOST:
                this._drawSpeedBoost(ctx, pulse);
                break;
            case PowerupType.NITRO:
                this._drawNitro(ctx, pulse);
                break;
            case PowerupType.OBSTACLE:
                this._drawObstacle(ctx);
                break;
        }
        
        ctx.restore();
    }

    _drawSpeedBoost(ctx, pulse) {
        const w = this.width * pulse;
        const h = this.height * pulse;
        
        const gradient = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
        gradient.addColorStop(0, 'rgba(0, 200, 255, 0)');
        gradient.addColorStop(0.3, 'rgba(0, 200, 255, 0.6)');
        gradient.addColorStop(0.5, 'rgba(0, 255, 200, 0.9)');
        gradient.addColorStop(0.7, 'rgba(0, 200, 255, 0.6)');
        gradient.addColorStop(1, 'rgba(0, 200, 255, 0)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡ BOOST ⚡', 0, 0);
        
        ctx.strokeStyle = '#0ff';
        ctx.lineWidth = 2;
        ctx.strokeRect(-w / 2, -h / 2, w, h);
    }

    _drawNitro(ctx, pulse) {
        const size = this.width * pulse;
        
        ctx.fillStyle = '#00c8ff';
        ctx.beginPath();
        ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#00ff88';
        ctx.beginPath();
        ctx.arc(0, 0, size / 3, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('N', 0, 0);
        
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
        ctx.stroke();
    }

    _drawObstacle(ctx) {
        const size = this.width;
        
        ctx.fillStyle = '#8B4513';
        ctx.fillRect(-size / 2, -size / 2, size, size);
        
        ctx.fillStyle = '#ff0';
        ctx.fillRect(-size / 2, -size / 2, size / 2, size / 2);
        ctx.fillRect(0, 0, size / 2, size / 2);
        
        ctx.strokeStyle = '#f00';
        ctx.lineWidth = 3;
        ctx.strokeRect(-size / 2, -size / 2, size, size);
        
        ctx.fillStyle = '#f00';
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', 0, 0);
    }

    toJSON() {
        return {
            type: this.type,
            x: this.x,
            y: this.y,
            rotation: this.rotation
        };
    }

    static fromJSON(data) {
        return new Powerup(data.type, data.x, data.y, data.rotation || 0);
    }
}

export class PowerupSystem {
    constructor() {
        this.powerups = [];
    }

    addPowerup(powerup) {
        this.powerups.push(powerup);
    }

    addPowerups(powerupData) {
        for (const data of powerupData) {
            this.powerups.push(Powerup.fromJSON(data));
        }
    }

    removePowerup(index) {
        this.powerups.splice(index, 1);
    }

    clear() {
        this.powerups = [];
    }

    update(dt, cars) {
        for (const powerup of this.powerups) {
            powerup.update(dt);
            
            for (const car of cars) {
                if (car.finished) continue;
                powerup.checkCollision(car);
            }
        }
    }

    draw(ctx) {
        for (const powerup of this.powerups) {
            powerup.draw(ctx);
        }
    }

    toJSON() {
        return this.powerups.map(p => p.toJSON());
    }

    getActivePowerups() {
        return this.powerups.filter(p => p.active);
    }
}
