import { MathUtils, Vector2 } from '../utils/math.js';
import { Track } from '../track/Track.js';
import { Spline } from '../track/Track.js';
import { Powerup, PowerupType } from '../powerups/PowerupSystem.js';

export const EditorTool = {
    ADD_WAYPOINT: 'add',
    MOVE_WAYPOINT: 'move',
    DELETE_WAYPOINT: 'delete',
    PLACE_POWERUP: 'powerup'
};

export class TrackEditor {
    constructor(canvas, camera) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.camera = camera;
        
        this.waypoints = [];
        this.powerups = [];
        this.trackWidth = 80;
        
        this.currentTool = EditorTool.ADD_WAYPOINT;
        this.selectedWaypointIndex = -1;
        this.draggingWaypoint = false;
        this.powerupType = PowerupType.SPEED_BOOST;
        
        this.hoveredWaypoint = -1;
        
        this.spline = null;
        this._updateSpline();
        
        this._setupEventListeners();
        
        this.onTestTrack = null;
        this.onBack = null;
    }

    _setupEventListeners() {
        this.canvas.addEventListener('mousedown', (e) => this._onMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this._onMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this._onMouseUp(e));
        this.canvas.addEventListener('wheel', (e) => this._onWheel(e));
        
        window.addEventListener('keydown', (e) => this._onKeyDown(e));
    }

    _onMouseDown(e) {
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = (e.clientX - rect.left) * (this.canvas.width / rect.width);
        const mouseY = (e.clientY - rect.top) * (this.canvas.height / rect.height);
        
        const world = this.camera.screenToWorld(
            mouseX, mouseY,
            this.canvas.width, this.canvas.height
        );
        
        if (e.button === 2) {
            this._panStart = { x: mouseX, y: mouseY, camX: this.camera.position.x, camY: this.camera.position.y };
            this._panning = true;
            return;
        }
        
        this.hoveredWaypoint = this._findWaypointAt(world.x, world.y);
        
        switch (this.currentTool) {
            case EditorTool.ADD_WAYPOINT:
                if (this.hoveredWaypoint === -1) {
                    this._addWaypoint(world.x, world.y);
                }
                break;
                
            case EditorTool.MOVE_WAYPOINT:
                if (this.hoveredWaypoint !== -1) {
                    this.selectedWaypointIndex = this.hoveredWaypoint;
                    this.draggingWaypoint = true;
                }
                break;
                
            case EditorTool.DELETE_WAYPOINT:
                if (this.hoveredWaypoint !== -1) {
                    this._deleteWaypoint(this.hoveredWaypoint);
                }
                break;
                
            case EditorTool.PLACE_POWERUP:
                this._addPowerup(world.x, world.y);
                break;
        }
    }

    _onMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = (e.clientX - rect.left) * (this.canvas.width / rect.width);
        const mouseY = (e.clientY - rect.top) * (this.canvas.height / rect.height);
        
        const world = this.camera.screenToWorld(
            mouseX, mouseY,
            this.canvas.width, this.canvas.height
        );
        
        if (this._panning && this._panStart) {
            const dx = (mouseX - this._panStart.x) / this.camera.zoom;
            const dy = (mouseY - this._panStart.y) / this.camera.zoom;
            this.camera.position.x = this._panStart.camX - dx;
            this.camera.position.y = this._panStart.camY - dy;
            return;
        }
        
        if (this.draggingWaypoint && this.selectedWaypointIndex !== -1) {
            this.waypoints[this.selectedWaypointIndex].x = world.x;
            this.waypoints[this.selectedWaypointIndex].y = world.y;
            this._updateSpline();
            return;
        }
        
        this.hoveredWaypoint = this._findWaypointAt(world.x, world.y);
    }

    _onMouseUp(e) {
        this.draggingWaypoint = false;
        this._panning = false;
        this._panStart = null;
    }

    _onWheel(e) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? 0.9 : 1.1;
        const newZoom = MathUtils.clamp(this.camera.zoom * delta, 0.2, 3);
        this.camera.zoom = newZoom;
        this.camera.targetZoom = newZoom;
    }

    _onKeyDown(e) {
        if (e.key === 'Delete' || e.key === 'Backspace') {
            if (this.selectedWaypointIndex !== -1) {
                this._deleteWaypoint(this.selectedWaypointIndex);
            }
        }
        
        if (e.key === '1') this.setTool(EditorTool.ADD_WAYPOINT);
        if (e.key === '2') this.setTool(EditorTool.MOVE_WAYPOINT);
        if (e.key === '3') this.setTool(EditorTool.DELETE_WAYPOINT);
        if (e.key === '4') this.setTool(EditorTool.PLACE_POWERUP);
    }

    _findWaypointAt(x, y, radius = 15) {
        for (let i = 0; i < this.waypoints.length; i++) {
            const wp = this.waypoints[i];
            if (MathUtils.distance(x, y, wp.x, wp.y) < radius) {
                return i;
            }
        }
        return -1;
    }

    _addWaypoint(x, y) {
        let insertIndex = this.waypoints.length;
        
        if (this.waypoints.length >= 2) {
            let minDist = Infinity;
            let bestIndex = -1;
            
            for (let i = 0; i < this.waypoints.length; i++) {
                const p1 = this.waypoints[i];
                const p2 = this.waypoints[(i + 1) % this.waypoints.length];
                
                const result = MathUtils.pointToSegmentDistance(x, y, p1.x, p1.y, p2.x, p2.y);
                if (result.distance < minDist) {
                    minDist = result.distance;
                    bestIndex = i + 1;
                }
            }
            
            if (minDist < 100) {
                insertIndex = bestIndex;
            }
        }
        
        this.waypoints.splice(insertIndex, 0, { x, y });
        this.selectedWaypointIndex = insertIndex;
        this._updateSpline();
    }

    _deleteWaypoint(index) {
        if (this.waypoints.length <= 2) return;
        this.waypoints.splice(index, 1);
        this.selectedWaypointIndex = -1;
        this._updateSpline();
    }

    _addPowerup(x, y) {
        const powerup = new Powerup(this.powerupType, x, y, 0);
        this.powerups.push(powerup);
    }

    _updateSpline() {
        if (this.waypoints.length >= 2) {
            this.spline = new Spline(this.waypoints);
        } else {
            this.spline = null;
        }
    }

    setTool(tool) {
        this.currentTool = tool;
        this.selectedWaypointIndex = -1;
        this.draggingWaypoint = false;
        
        document.querySelectorAll('.editor-tools button').forEach(btn => {
            btn.classList.remove('active');
        });
        
        const toolButtonMap = {
            [EditorTool.ADD_WAYPOINT]: 'editor-add-waypoint',
            [EditorTool.MOVE_WAYPOINT]: 'editor-move-waypoint',
            [EditorTool.DELETE_WAYPOINT]: 'editor-delete-waypoint'
        };
        
        if (toolButtonMap[tool]) {
            const btn = document.getElementById(toolButtonMap[tool]);
            if (btn) btn.classList.add('active');
        }
    }

    setPowerupType(type) {
        this.powerupType = type;
    }

    setTrackWidth(width) {
        this.trackWidth = width;
    }

    clear() {
        this.waypoints = [];
        this.powerups = [];
        this.selectedWaypointIndex = -1;
        this._updateSpline();
    }

    exportJSON() {
        const data = {
            id: 'custom_track_' + Date.now(),
            name: '自定义赛道',
            description: '使用编辑器创建的赛道',
            waypoints: this.waypoints.map(wp => ({ x: wp.x, y: wp.y })),
            width: this.trackWidth,
            theme: 'custom',
            laps: 3,
            powerups: this.powerups.map(p => p.toJSON())
        };
        
        const json = JSON.stringify(data, null, 2);
        
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'track.json';
        a.click();
        URL.revokeObjectURL(url);
        
        return data;
    }

    importJSON(data) {
        try {
            const trackData = typeof data === 'string' ? JSON.parse(data) : data;
            this.waypoints = trackData.waypoints.map(wp => ({ x: wp.x, y: wp.y }));
            this.trackWidth = trackData.width || 80;
            this.powerups = (trackData.powerups || []).map(p => Powerup.fromJSON(p));
            this._updateSpline();
            return true;
        } catch (e) {
            console.error('Failed to import track:', e);
            return false;
        }
    }

    getTrackData() {
        return {
            id: 'editor_test',
            name: '测试赛道',
            description: '编辑器测试赛道',
            waypoints: this.waypoints.map(wp => ({ x: wp.x, y: wp.y })),
            width: this.trackWidth,
            theme: 'custom',
            laps: 3,
            powerups: this.powerups.map(p => p.toJSON())
        };
    }

    update(dt) {
        for (const powerup of this.powerups) {
            powerup.update(dt);
        }
    }

    render() {
        const ctx = this.ctx;
        const canvas = this.canvas;
        
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        this.camera.apply(ctx, canvas.width, canvas.height);
        
        this._drawGrid(ctx);
        
        if (this.spline) {
            this._drawTrack(ctx);
        }
        
        for (const powerup of this.powerups) {
            powerup.draw(ctx);
        }
        
        this._drawWaypoints(ctx);
        
        this.camera.reset(ctx);
        
        this._drawInstructions(ctx);
    }

    _drawGrid(ctx) {
        const gridSize = 50;
        const viewLeft = this.camera.position.x - this.canvas.width / 2 / this.camera.zoom;
        const viewRight = this.camera.position.x + this.canvas.width / 2 / this.camera.zoom;
        const viewTop = this.camera.position.y - this.canvas.height / 2 / this.camera.zoom;
        const viewBottom = this.camera.position.y + this.canvas.height / 2 / this.camera.zoom;
        
        const startX = Math.floor(viewLeft / gridSize) * gridSize;
        const startY = Math.floor(viewTop / gridSize) * gridSize;
        
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        
        for (let x = startX; x < viewRight; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, viewTop);
            ctx.lineTo(x, viewBottom);
            ctx.stroke();
        }
        
        for (let y = startY; y < viewBottom; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(viewLeft, y);
            ctx.lineTo(viewRight, y);
            ctx.stroke();
        }
        
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, viewTop);
        ctx.lineTo(0, viewBottom);
        ctx.moveTo(viewLeft, 0);
        ctx.lineTo(viewRight, 0);
        ctx.stroke();
    }

    _drawTrack(ctx) {
        const points = this.spline.getSegmentPoints(this.waypoints.length * 20);
        
        if (points.length < 2) return;
        
        ctx.beginPath();
        
        const firstNormal = this._getSegmentNormal(points[0], points[1]);
        ctx.moveTo(
            points[0].x + firstNormal.x * this.trackWidth / 2,
            points[0].y + firstNormal.y * this.trackWidth / 2
        );
        
        for (let i = 1; i < points.length; i++) {
            const normal = this._getSegmentNormal(points[i - 1], points[i]);
            ctx.lineTo(
                points[i].x + normal.x * this.trackWidth / 2,
                points[i].y + normal.y * this.trackWidth / 2
            );
        }
        
        for (let i = points.length - 1; i >= 0; i--) {
            const prevIdx = i === points.length - 1 ? 0 : i + 1;
            const normal = this._getSegmentNormal(points[i], points[prevIdx]);
            ctx.lineTo(
                points[i].x - normal.x * this.trackWidth / 2,
                points[i].y - normal.y * this.trackWidth / 2
            );
        }
        
        ctx.closePath();
        ctx.fillStyle = 'rgba(100, 100, 100, 0.6)';
        ctx.fill();
        
        ctx.strokeStyle = 'rgba(233, 69, 96, 0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 10]);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    _getSegmentNormal(p1, p2) {
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        return { x: -dy / len, y: dx / len };
    }

    _drawWaypoints(ctx) {
        for (let i = 0; i < this.waypoints.length; i++) {
            const wp = this.waypoints[i];
            
            const isSelected = i === this.selectedWaypointIndex;
            const isHovered = i === this.hoveredWaypoint;
            
            const radius = isSelected ? 12 : isHovered ? 10 : 8;
            
            if (i > 0) {
                const prev = this.waypoints[i - 1];
                ctx.strokeStyle = 'rgba(0, 255, 136, 0.3)';
                ctx.lineWidth = 2;
                ctx.setLineDash([5, 5]);
                ctx.beginPath();
                ctx.moveTo(prev.x, prev.y);
                ctx.lineTo(wp.x, wp.y);
                ctx.stroke();
                ctx.setLineDash([]);
            }
            
            if (i === 0 && this.waypoints.length > 2) {
                const last = this.waypoints[this.waypoints.length - 1];
                ctx.strokeStyle = 'rgba(255, 200, 0, 0.3)';
                ctx.lineWidth = 2;
                ctx.setLineDash([5, 5]);
                ctx.beginPath();
                ctx.moveTo(last.x, last.y);
                ctx.lineTo(wp.x, wp.y);
                ctx.stroke();
                ctx.setLineDash([]);
            }
            
            ctx.fillStyle = isSelected ? '#ff0' : isHovered ? '#0ff' : '#0f8';
            ctx.beginPath();
            ctx.arc(wp.x, wp.y, radius, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 12px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(i.toString(), wp.x, wp.y);
            
            if (i === 0) {
                ctx.fillStyle = '#ff0';
                ctx.font = 'bold 14px Arial';
                ctx.fillText('起点', wp.x, wp.y - 20);
            }
        }
    }

    _drawInstructions(ctx) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(this.canvas.width - 250, 10, 240, 180);
        
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'left';
        ctx.fillText('操作说明', this.canvas.width - 240, 35);
        
        ctx.font = '12px Arial';
        const instructions = [
            '左键：当前工具操作',
            '右键拖拽：移动视角',
            '滚轮：缩放视图',
            '数字键 1-4：切换工具',
            '',
            '当前工具：' + this._getToolName(),
            '路点数量：' + this.waypoints.length,
            '道具数量：' + this.powerups.length
        ];
        
        for (let i = 0; i < instructions.length; i++) {
            ctx.fillStyle = i === 5 ? '#0f8' : '#aaa';
            ctx.fillText(instructions[i], this.canvas.width - 240, 55 + i * 18);
        }
    }

    _getToolName() {
        const names = {
            [EditorTool.ADD_WAYPOINT]: '添加路点',
            [EditorTool.MOVE_WAYPOINT]: '移动路点',
            [EditorTool.DELETE_WAYPOINT]: '删除路点',
            [EditorTool.PLACE_POWERUP]: '放置道具'
        };
        return names[this.currentTool] || '未知';
    }

    resetCamera() {
        if (this.waypoints.length > 0) {
            let centerX = 0, centerY = 0;
            for (const wp of this.waypoints) {
                centerX += wp.x;
                centerY += wp.y;
            }
            centerX /= this.waypoints.length;
            centerY /= this.waypoints.length;
            
            this.camera.position.set(centerX, centerY);
            this.camera.target.set(centerX, centerY);
        }
    }
}
