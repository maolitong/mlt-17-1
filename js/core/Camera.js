import { MathUtils, Vector2 } from '../utils/math.js';

export class Camera {
    constructor() {
        this.position = new Vector2();
        this.target = new Vector2();
        this.zoom = 1;
        this.targetZoom = 1;
        this.rotation = 0;
        this.targetRotation = 0;
        
        this.smoothFactor = 0.1;
        this.zoomSmoothFactor = 0.05;
        this.rotationSmoothFactor = 0.05;
        
        this.shakeIntensity = 0;
        this.shakeDecay = 0.9;
        
        this.minZoom = 0.5;
        this.maxZoom = 2;
    }

    setTarget(x, y) {
        this.target.set(x, y);
    }

    setTargetRotation(angle) {
        this.targetRotation = angle;
    }

    setZoom(zoom) {
        this.targetZoom = MathUtils.clamp(zoom, this.minZoom, this.maxZoom);
    }

    shake(intensity) {
        this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    }

    update(dt) {
        const factor = this.smoothFactor * dt * 60;
        this.position.x = MathUtils.lerp(this.position.x, this.target.x, factor);
        this.position.y = MathUtils.lerp(this.position.y, this.target.y, factor);
        
        const zoomFactor = this.zoomSmoothFactor * dt * 60;
        this.zoom = MathUtils.lerp(this.zoom, this.targetZoom, zoomFactor);
        
        const rotFactor = this.rotationSmoothFactor * dt * 60;
        this.rotation = MathUtils.lerp(this.rotation, this.targetRotation, rotFactor);
        
        if (this.shakeIntensity > 0.1) {
            this.shakeIntensity *= this.shakeDecay;
        } else {
            this.shakeIntensity = 0;
        }
    }

    apply(ctx, canvasWidth, canvasHeight) {
        let shakeX = 0;
        let shakeY = 0;
        
        if (this.shakeIntensity > 0) {
            shakeX = (Math.random() - 0.5) * this.shakeIntensity * 20;
            shakeY = (Math.random() - 0.5) * this.shakeIntensity * 20;
        }
        
        ctx.save();
        ctx.translate(canvasWidth / 2 + shakeX, canvasHeight / 2 + shakeY);
        ctx.scale(this.zoom, this.zoom);
        ctx.rotate(this.rotation);
        ctx.translate(-this.position.x, -this.position.y);
    }

    reset(ctx) {
        ctx.restore();
    }

    screenToWorld(screenX, screenY, canvasWidth, canvasHeight) {
        const x = (screenX - canvasWidth / 2) / this.zoom + this.position.x;
        const y = (screenY - canvasHeight / 2) / this.zoom + this.position.y;
        return { x, y };
    }

    worldToScreen(worldX, worldY, canvasWidth, canvasHeight) {
        const x = (worldX - this.position.x) * this.zoom + canvasWidth / 2;
        const y = (worldY - this.position.y) * this.zoom + canvasHeight / 2;
        return { x, y };
    }

    followTarget(target, dt, lookAhead = true) {
        let targetX = target.physics.position.x;
        let targetY = target.physics.position.y;
        
        if (lookAhead && target.physics.speed > 10) {
            const lookDist = Math.min(target.physics.speed * 0.3, 200);
            const angle = target.physics.angle;
            targetX += Math.cos(angle) * lookDist;
            targetY += Math.sin(angle) * lookDist;
        }
        
        this.setTarget(targetX, targetY);
        
        const speedRatio = Math.min(1, target.physics.speed / target.carData.maxSpeed);
        const dynamicZoom = MathUtils.lerp(1, 0.85, speedRatio);
        this.setZoom(dynamicZoom);
        
        this.update(dt);
    }
}
