export class InputManager {
    constructor() {
        this.keys = new Map();
        this.keysPressed = new Set();
        this.keysReleased = new Set();
        this.mouse = {
            x: 0,
            y: 0,
            worldX: 0,
            worldY: 0,
            left: false,
            right: false,
            leftPressed: false,
            rightPressed: false
        };
        this.canvas = null;
        this.camera = null;
        
        this._onKeyDown = this._onKeyDown.bind(this);
        this._onKeyUp = this._onKeyUp.bind(this);
        this._onMouseMove = this._onMouseMove.bind(this);
        this._onMouseDown = this._onMouseDown.bind(this);
        this._onMouseUp = this._onMouseUp.bind(this);
        this._onContextMenu = this._onContextMenu.bind(this);
    }

    init(canvas, camera = null) {
        this.canvas = canvas;
        this.camera = camera;
        
        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
        canvas.addEventListener('mousemove', this._onMouseMove);
        canvas.addEventListener('mousedown', this._onMouseDown);
        canvas.addEventListener('mouseup', this._onMouseUp);
        canvas.addEventListener('contextmenu', this._onContextMenu);
    }

    destroy() {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
        if (this.canvas) {
            this.canvas.removeEventListener('mousemove', this._onMouseMove);
            this.canvas.removeEventListener('mousedown', this._onMouseDown);
            this.canvas.removeEventListener('mouseup', this._onMouseUp);
            this.canvas.removeEventListener('contextmenu', this._onContextMenu);
        }
    }

    setCamera(camera) {
        this.camera = camera;
    }

    _onKeyDown(e) {
        const key = e.key.toLowerCase();
        if (!this.keys.get(key)) {
            this.keysPressed.add(key);
        }
        this.keys.set(key, true);
        
        if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
            e.preventDefault();
        }
    }

    _onKeyUp(e) {
        const key = e.key.toLowerCase();
        this.keys.set(key, false);
        this.keysReleased.add(key);
    }

    _onMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.x = (e.clientX - rect.left) * (this.canvas.width / rect.width);
        this.mouse.y = (e.clientY - rect.top) * (this.canvas.height / rect.height);
        
        if (this.camera) {
            this.mouse.worldX = (this.mouse.x - this.canvas.width / 2) / this.camera.zoom + this.camera.x;
            this.mouse.worldY = (this.mouse.y - this.canvas.height / 2) / this.camera.zoom + this.camera.y;
        } else {
            this.mouse.worldX = this.mouse.x;
            this.mouse.worldY = this.mouse.y;
        }
    }

    _onMouseDown(e) {
        if (e.button === 0) {
            this.mouse.left = true;
            this.mouse.leftPressed = true;
        } else if (e.button === 2) {
            this.mouse.right = true;
            this.mouse.rightPressed = true;
        }
    }

    _onMouseUp(e) {
        if (e.button === 0) {
            this.mouse.left = false;
        } else if (e.button === 2) {
            this.mouse.right = false;
        }
    }

    _onContextMenu(e) {
        e.preventDefault();
    }

    isDown(key) {
        return this.keys.get(key.toLowerCase()) || false;
    }

    wasPressed(key) {
        return this.keysPressed.has(key.toLowerCase());
    }

    wasReleased(key) {
        return this.keysReleased.has(key.toLowerCase());
    }

    getAxis(positiveKey, negativeKey) {
        let value = 0;
        if (this.isDown(positiveKey)) value += 1;
        if (this.isDown(negativeKey)) value -= 1;
        return value;
    }

    endFrame() {
        this.keysPressed.clear();
        this.keysReleased.clear();
        this.mouse.leftPressed = false;
        this.mouse.rightPressed = false;
    }
}

export const input = new InputManager();
