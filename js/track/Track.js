import { MathUtils, Vector2 } from '../utils/math.js';

export class Spline {
    constructor(points = []) {
        this.points = points.map(p => ({ x: p.x, y: p.y }));
        this._cachedLength = 0;
        this._lengthDirty = true;
    }

    addPoint(x, y) {
        this.points.push({ x, y });
        this._lengthDirty = true;
    }

    insertPoint(index, x, y) {
        this.points.splice(index, 0, { x, y });
        this._lengthDirty = true;
    }

    removePoint(index) {
        this.points.splice(index, 1);
        this._lengthDirty = true;
    }

    getPoint(t) {
        const n = this.points.length;
        if (n < 2) return { x: 0, y: 0 };

        const scaledT = t * n;
        const i = Math.floor(scaledT) % n;
        const localT = scaledT - Math.floor(scaledT);

        const p0 = this.points[(i - 1 + n) % n];
        const p1 = this.points[i];
        const p2 = this.points[(i + 1) % n];
        const p3 = this.points[(i + 2) % n];

        return MathUtils.catmullRom(p0, p1, p2, p3, localT);
    }

    getTangent(t) {
        const n = this.points.length;
        if (n < 2) return { x: 1, y: 0 };

        const scaledT = t * n;
        const i = Math.floor(scaledT) % n;
        const localT = scaledT - Math.floor(scaledT);

        const p0 = this.points[(i - 1 + n) % n];
        const p1 = this.points[i];
        const p2 = this.points[(i + 1) % n];
        const p3 = this.points[(i + 2) % n];

        const derivative = MathUtils.catmullRomDerivative(p0, p1, p2, p3, localT);
        const len = Math.sqrt(derivative.x ** 2 + derivative.y ** 2);
        if (len === 0) return { x: 1, y: 0 };
        
        return { x: derivative.x / len, y: derivative.y / len };
    }

    getNormal(t) {
        const tangent = this.getTangent(t);
        return { x: -tangent.y, y: tangent.x };
    }

    getLength() {
        if (!this._lengthDirty) return this._cachedLength;
        
        let length = 0;
        const steps = this.points.length * 20;
        
        for (let i = 0; i < steps; i++) {
            const t1 = i / steps;
            const t2 = (i + 1) / steps;
            const p1 = this.getPoint(t1);
            const p2 = this.getPoint(t2);
            length += MathUtils.distance(p1.x, p1.y, p2.x, p2.y);
        }
        
        this._cachedLength = length;
        this._lengthDirty = false;
        return length;
    }

    getPointAtDistance(distance) {
        const totalLength = this.getLength();
        const t = (distance % totalLength) / totalLength;
        return this.getPoint(t);
    }

    findClosestT(x, y, precision = 100) {
        let closestT = 0;
        let closestDist = Infinity;
        
        const steps = Math.max(precision, this.points.length * 10);
        
        for (let i = 0; i < steps; i++) {
            const t = i / steps;
            const point = this.getPoint(t);
            const dist = MathUtils.distanceSq(x, y, point.x, point.y);
            if (dist < closestDist) {
                closestDist = dist;
                closestT = t;
            }
        }
        
        for (let i = 0; i < 3; i++) {
            const step = 1 / (steps * Math.pow(2, i + 1));
            const t1 = Math.max(0, closestT - step);
            const t2 = Math.min(1, closestT + step);
            
            const p1 = this.getPoint(t1);
            const p2 = this.getPoint(t2);
            
            const d1 = MathUtils.distanceSq(x, y, p1.x, p1.y);
            const d2 = MathUtils.distanceSq(x, y, p2.x, p2.y);
            
            if (d1 < closestDist) {
                closestDist = d1;
                closestT = t1;
            }
            if (d2 < closestDist) {
                closestDist = d2;
                closestT = t2;
            }
        }
        
        return closestT;
    }

    getSegmentPoints(segmentCount = null) {
        const count = segmentCount || this.points.length * 10;
        const result = [];
        for (let i = 0; i <= count; i++) {
            result.push(this.getPoint(i / count));
        }
        return result;
    }
}

export class Track {
    constructor(trackData) {
        this.id = trackData.id;
        this.name = trackData.name;
        this.description = trackData.description || '';
        this.waypoints = trackData.waypoints || [];
        this.width = trackData.width || 80;
        this.theme = trackData.theme || 'asphalt';
        this.laps = trackData.laps || 3;
        this.powerups = trackData.powerups || [];
        this.bestTime = trackData.bestTime || null;
        
        this.spline = new Spline(this.waypoints);
        this.checkpoints = [];
        this.startPoint = null;
        this.startAngle = 0;
        
        this._generateCheckpoints();
        this._calculateStartPosition();
    }

    _generateCheckpoints() {
        this.checkpoints = [];
        const numCheckpoints = Math.max(8, Math.floor(this.spline.getLength() / 200));
        
        for (let i = 0; i < numCheckpoints; i++) {
            const t = i / numCheckpoints;
            const point = this.spline.getPoint(t);
            const tangent = this.spline.getTangent(t);
            
            this.checkpoints.push({
                index: i,
                t,
                x: point.x,
                y: point.y,
                angle: Math.atan2(tangent.y, tangent.x),
                width: this.width,
                isFinishLine: i === 0
            });
        }
    }

    _calculateStartPosition() {
        if (this.checkpoints.length > 0) {
            this.startPoint = { ...this.checkpoints[0] };
            this.startAngle = this.checkpoints[0].angle;
        }
    }

    getLength() {
        return this.spline.getLength();
    }

    getStartPositions(count, spacing = 50) {
        const positions = [];
        const startDist = 80;
        const rowSpacing = spacing;
        const laneOffset = this.width * 0.3;
        
        for (let i = 0; i < count; i++) {
            const row = Math.floor(i / 2);
            const lane = i % 2;
            
            const dist = startDist + row * rowSpacing;
            const point = this.spline.getPointAtDistance(this.getLength() - dist);
            const tangent = this.spline.getTangent(this.spline.findClosestT(point.x, point.y));
            const normal = { x: -tangent.y, y: tangent.x };
            
            const offset = (lane === 0 ? -1 : 1) * laneOffset;
            
            positions.push({
                x: point.x + normal.x * offset,
                y: point.y + normal.y * offset,
                angle: Math.atan2(tangent.y, tangent.x)
            });
        }
        
        return positions;
    }

    getTrackPoint(t) {
        return this.spline.getPoint(t);
    }

    getTrackTangent(t) {
        return this.spline.getTangent(t);
    }

    getTrackNormal(t) {
        return this.spline.getNormal(t);
    }

    distanceToTrack(x, y) {
        const t = this.spline.findClosestT(x, y);
        const point = this.spline.getPoint(t);
        const dist = MathUtils.distance(x, y, point.x, point.y);
        return { distance: dist, t, point };
    }

    isOnTrack(x, y, margin = 0) {
        const { distance } = this.distanceToTrack(x, y);
        return distance <= this.width / 2 + margin;
    }

    checkCheckpoint(car, lastCheckpointIndex) {
        let closestIndex = -1;
        let closestDist = Infinity;
        
        for (let i = 0; i < this.checkpoints.length; i++) {
            const cp = this.checkpoints[i];
            const dist = MathUtils.distanceSq(
                car.physics.position.x, car.physics.position.y,
                cp.x, cp.y
            );
            
            if (dist < closestDist && dist < (this.width * 1.5) ** 2) {
                const cpDir = new Vector2(
                    Math.cos(cp.angle),
                    Math.sin(cp.angle)
                );
                const carToCp = new Vector2(
                    car.physics.position.x - cp.x,
                    car.physics.position.y - cp.y
                );
                
                if (cpDir.dot(carToCp) > 0) {
                    closestDist = dist;
                    closestIndex = i;
                }
            }
        }
        
        if (closestIndex === -1) return { passed: false, index: lastCheckpointIndex };
        
        const nextExpected = (lastCheckpointIndex + 1) % this.checkpoints.length;
        
        if (closestIndex === nextExpected) {
            const isLapComplete = closestIndex === 0 && lastCheckpointIndex === this.checkpoints.length - 1;
            return {
                passed: true,
                index: closestIndex,
                isLapComplete,
                isFinishLine: this.checkpoints[closestIndex].isFinishLine
            };
        }
        
        return { passed: false, index: lastCheckpointIndex };
    }

    resolveBoundaryCollision(car) {
        const result = this.distanceToTrack(car.physics.position.x, car.physics.position.y);
        const halfWidth = this.width / 2;
        
        if (result.distance > halfWidth) {
            const pushDist = result.distance - halfWidth;
            const dx = car.physics.position.x - result.point.x;
            const dy = car.physics.position.y - result.point.y;
            const len = Math.sqrt(dx * dx + dy * dy) || 1;
            
            car.physics.position.x -= (dx / len) * pushDist * 0.5;
            car.physics.position.y -= (dy / len) * pushDist * 0.5;
            
            const normal = { x: dx / len, y: dy / len };
            const dot = car.physics.velocity.x * normal.x + car.physics.velocity.y * normal.y;
            
            if (dot > 0) {
                car.physics.velocity.x -= normal.x * dot * 0.8;
                car.physics.velocity.y -= normal.y * dot * 0.8;
            }
            
            return { collided: true, distance: result.distance };
        }
        
        return { collided: false, distance: result.distance };
    }

    draw(ctx) {
        this._drawGround(ctx);
        this._drawTrackSurface(ctx);
        this._drawTrackBorders(ctx);
        this._drawCheckpoints(ctx);
        this._drawStartLine(ctx);
    }

    _drawGround(ctx) {
        const gradient = ctx.createRadialGradient(
            0, 0, 0,
            0, 0, 2000
        );
        gradient.addColorStop(0, '#3a5a3a');
        gradient.addColorStop(1, '#2a4a2a');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(-3000, -3000, 6000, 6000);
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
        for (let i = -3000; i < 3000; i += 50) {
            for (let j = -3000; j < 3000; j += 50) {
                if ((i + j) % 100 === 0) {
                    ctx.fillRect(i, j, 50, 50);
                }
            }
        }
    }

    _drawTrackSurface(ctx) {
        const points = this.spline.getSegmentPoints(this.waypoints.length * 20);
        
        if (points.length < 2) return;
        
        ctx.beginPath();
        
        const firstNormal = this._getSegmentNormal(points[0], points[1]);
        ctx.moveTo(
            points[0].x + firstNormal.x * this.width / 2,
            points[0].y + firstNormal.y * this.width / 2
        );
        
        for (let i = 1; i < points.length; i++) {
            const normal = this._getSegmentNormal(
                points[i - 1],
                points[i]
            );
            ctx.lineTo(
                points[i].x + normal.x * this.width / 2,
                points[i].y + normal.y * this.width / 2
            );
        }
        
        for (let i = points.length - 1; i >= 0; i--) {
            const prevIdx = i === points.length - 1 ? 0 : i + 1;
            const normal = this._getSegmentNormal(
                points[i],
                points[prevIdx]
            );
            ctx.lineTo(
                points[i].x - normal.x * this.width / 2,
                points[i].y - normal.y * this.width / 2
            );
        }
        
        ctx.closePath();
        
        const gradient = ctx.createLinearGradient(-this.width / 2, 0, this.width / 2, 0);
        gradient.addColorStop(0, '#333');
        gradient.addColorStop(0.3, '#444');
        gradient.addColorStop(0.5, '#555');
        gradient.addColorStop(0.7, '#444');
        gradient.addColorStop(1, '#333');
        
        ctx.fillStyle = '#444';
        ctx.fill();
        
        ctx.strokeStyle = '#222';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        this._drawLaneMarkings(ctx, points);
    }

    _getSegmentNormal(p1, p2) {
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        return { x: -dy / len, y: dx / len };
    }

    _drawLaneMarkings(ctx, points) {
        ctx.save();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.setLineDash([20, 20]);
        
        ctx.beginPath();
        
        const firstNormal = this._getSegmentNormal(points[0], points[1]);
        ctx.moveTo(points[0].x, points[0].y);
        
        for (let i = 1; i < points.length; i++) {
            ctx.lineTo(points[i].x, points[i].y);
        }
        
        ctx.stroke();
        ctx.restore();
    }

    _drawTrackBorders(ctx) {
        const points = this.spline.getSegmentPoints(this.waypoints.length * 40);
        
        ctx.save();
        ctx.strokeStyle = '#e94560';
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 10]);
        
        ctx.beginPath();
        for (let i = 0; i < points.length; i++) {
            const t = i / (points.length - 1);
            const normal = this.spline.getNormal(t);
            const x = points[i].x + normal.x * this.width / 2;
            const y = points[i].y + normal.y * this.width / 2;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
        
        ctx.beginPath();
        for (let i = 0; i < points.length; i++) {
            const t = i / (points.length - 1);
            const normal = this.spline.getNormal(t);
            const x = points[i].x - normal.x * this.width / 2;
            const y = points[i].y - normal.y * this.width / 2;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
        
        ctx.restore();
    }

    _drawCheckpoints(ctx) {
        for (let i = 0; i < this.checkpoints.length; i++) {
            const cp = this.checkpoints[i];
            if (cp.isFinishLine) continue;
            
            const normal = { x: -Math.sin(cp.angle), y: Math.cos(cp.angle) };
            
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            
            ctx.beginPath();
            ctx.moveTo(
                cp.x + normal.x * this.width / 2,
                cp.y + normal.y * this.width / 2
            );
            ctx.lineTo(
                cp.x - normal.x * this.width / 2,
                cp.y - normal.y * this.width / 2
            );
            ctx.stroke();
            
            ctx.restore();
        }
    }

    _drawStartLine(ctx) {
        if (this.checkpoints.length === 0) return;
        
        const cp = this.checkpoints[0];
        const normal = { x: -Math.sin(cp.angle), y: Math.cos(cp.angle) };
        
        const startX1 = cp.x + normal.x * this.width / 2;
        const startY1 = cp.y + normal.y * this.width / 2;
        const startX2 = cp.x - normal.x * this.width / 2;
        const startY2 = cp.y - normal.y * this.width / 2;
        
        const segments = 10;
        const dx = (startX2 - startX1) / segments;
        const dy = (startY2 - startY1) / segments;
        
        for (let i = 0; i < segments; i++) {
            ctx.fillStyle = i % 2 === 0 ? '#fff' : '#333';
            ctx.fillRect(
                startX1 + dx * i,
                startY1 + dy * i - 5,
                dx + 1,
                10
            );
        }
    }

    drawMinimap(ctx, width, height) {
        const points = this.spline.getSegmentPoints(this.waypoints.length * 10);
        
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const p of points) {
            minX = Math.min(minX, p.x);
            minY = Math.min(minY, p.y);
            maxX = Math.max(maxX, p.x);
            maxY = Math.max(maxY, p.y);
        }
        
        const padding = 20;
        const scaleX = (width - padding * 2) / (maxX - minX);
        const scaleY = (height - padding * 2) / (maxY - minY);
        const scale = Math.min(scaleX, scaleY);
        
        const offsetX = (width - (maxX - minX) * scale) / 2 - minX * scale;
        const offsetY = (height - (maxY - minY) * scale) / 2 - minY * scale;
        
        ctx.strokeStyle = '#555';
        ctx.lineWidth = this.width * scale * 0.8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        ctx.beginPath();
        ctx.moveTo(points[0].x * scale + offsetX, points[0].y * scale + offsetY);
        for (let i = 1; i < points.length; i++) {
            ctx.lineTo(points[i].x * scale + offsetX, points[i].y * scale + offsetY);
        }
        ctx.stroke();
        
        ctx.strokeStyle = '#e94560';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        return { scale, offsetX, offsetY };
    }

    toJSON() {
        return {
            id: this.id,
            name: this.name,
            description: this.description,
            waypoints: this.waypoints.map(wp => ({ x: wp.x, y: wp.y })),
            width: this.width,
            theme: this.theme,
            laps: this.laps,
            powerups: this.powerups
        };
    }

    static fromJSON(data) {
        return new Track(data);
    }
}
