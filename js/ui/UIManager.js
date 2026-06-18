import { MathUtils } from '../utils/math.js';
import { gameState, GameState } from '../core/gameState.js';
import { CARS_DATA } from '../data/cars.js';
import { getAllTracks } from '../data/tracks.js';

export class UIManager {
    constructor() {
        this.elements = {};
        this._cacheElements();
        this._setupEventListeners();
        
        this.selectedCarId = CARS_DATA[0].id;
        this.selectedTrackId = getAllTracks()[0].id;
        
        this._populateCarList();
        this._populateTrackList();
    }

    _cacheElements() {
        const ids = [
            'main-menu', 'car-select', 'track-select',
            'hud', 'countdown', 'results', 'editor-ui', 'pause-menu',
            'hud-speed', 'hud-lap', 'hud-position',
            'hud-lap-time', 'hud-best-lap', 'hud-total-time',
            'nitro-fill', 'countdown-text',
            'results-table', 'car-list', 'track-list',
            'minimap-canvas',
            'btn-quick-race', 'btn-time-trial', 'btn-championship', 'btn-editor',
            'btn-car-back', 'btn-car-confirm',
            'btn-track-back', 'btn-track-confirm',
            'btn-results-retry', 'btn-results-menu',
            'btn-resume', 'btn-quit'
        ];
        
        for (const id of ids) {
            this.elements[id] = document.getElementById(id);
        }
    }

    _setupEventListeners() {
        const { elements } = this;
        
        elements['btn-quick-race'].addEventListener('click', () => {
            gameState.gameMode = 'quick_race';
            this._showCarSelect();
        });
        
        elements['btn-time-trial'].addEventListener('click', () => {
            gameState.gameMode = 'time_trial';
            this._showCarSelect();
        });
        
        elements['btn-championship'].addEventListener('click', () => {
            gameState.gameMode = 'championship';
            gameState.resetChampionship();
            this._showCarSelect();
        });
        
        elements['btn-editor'].addEventListener('click', () => {
            gameState.setState(GameState.EDITOR);
            this._showEditor();
        });
        
        elements['btn-car-back'].addEventListener('click', () => {
            this._showMainMenu();
        });
        
        elements['btn-car-confirm'].addEventListener('click', () => {
            gameState.selectedCarId = this.selectedCarId;
            this._showTrackSelect();
        });
        
        elements['btn-track-back'].addEventListener('click', () => {
            this._showCarSelect();
        });
        
        elements['btn-track-confirm'].addEventListener('click', () => {
            gameState.selectedTrackId = this.selectedTrackId;
            gameState.setState(GameState.COUNTDOWN);
        });
        
        elements['btn-results-retry'].addEventListener('click', () => {
            gameState.setState(GameState.COUNTDOWN);
        });
        
        elements['btn-results-menu'].addEventListener('click', () => {
            this._showMainMenu();
        });
        
        elements['btn-resume'].addEventListener('click', () => {
            gameState.setState(GameState.RACING);
        });
        
        elements['btn-quit'].addEventListener('click', () => {
            this._showMainMenu();
        });
    }

    _populateCarList() {
        const container = this.elements['car-list'];
        container.innerHTML = '';
        
        for (const car of CARS_DATA) {
            const card = document.createElement('div');
            card.className = 'car-card';
            card.dataset.carId = car.id;
            
            if (car.id === this.selectedCarId) {
                card.classList.add('selected');
            }
            
            card.innerHTML = `
                <h3>${car.name}</h3>
                <p style="color:#888; font-size:12px; margin-bottom:10px;">${car.description}</p>
                <div class="car-stats">
                    <div>极速 <span class="stat-bar"><span class="stat-fill" style="width:${car.stats.speed}%"></span></span></div>
                    <div>加速 <span class="stat-bar"><span class="stat-fill" style="width:${car.stats.acceleration}%"></span></span></div>
                    <div>操控 <span class="stat-bar"><span class="stat-fill" style="width:${car.stats.handling}%"></span></span></div>
                    <div>抓地 <span class="stat-bar"><span class="stat-fill" style="width:${car.stats.grip}%"></span></span></div>
                </div>
            `;
            
            card.addEventListener('click', () => {
                this.selectedCarId = car.id;
                this._updateCarSelection();
            });
            
            container.appendChild(card);
        }
    }

    _populateTrackList() {
        const container = this.elements['track-list'];
        container.innerHTML = '';
        
        const tracks = getAllTracks();
        
        for (const track of tracks) {
            const card = document.createElement('div');
            card.className = 'track-card';
            card.dataset.trackId = track.id;
            
            if (track.id === this.selectedTrackId) {
                card.classList.add('selected');
            }
            
            card.innerHTML = `
                <h3>${track.name}</h3>
                <p>${track.description}</p>
                <p style="margin-top:10px; font-size:12px;">
                    圈数: ${track.laps} · 宽度: ${track.width}px
                </p>
            `;
            
            card.addEventListener('click', () => {
                this.selectedTrackId = track.id;
                this._updateTrackSelection();
            });
            
            container.appendChild(card);
        }
    }

    _updateCarSelection() {
        const cards = this.elements['car-list'].querySelectorAll('.car-card');
        cards.forEach(card => {
            card.classList.toggle('selected', card.dataset.carId === this.selectedCarId);
        });
    }

    _updateTrackSelection() {
        const cards = this.elements['track-list'].querySelectorAll('.track-card');
        cards.forEach(card => {
            card.classList.toggle('selected', card.dataset.trackId === this.selectedTrackId);
        });
    }

    _showMainMenu() {
        this._hideAllOverlays();
        this.elements['main-menu'].classList.remove('hidden');
        gameState.setState(GameState.MENU);
    }

    _showCarSelect() {
        this._hideAllOverlays();
        this.elements['car-select'].classList.remove('hidden');
        gameState.setState(GameState.CAR_SELECT);
    }

    _showTrackSelect() {
        this._hideAllOverlays();
        this.elements['track-select'].classList.remove('hidden');
        gameState.setState(GameState.TRACK_SELECT);
    }

    _showEditor() {
        this._hideAllOverlays();
        this.elements['editor-ui'].classList.remove('hidden');
    }

    _hideAllOverlays() {
        const overlays = ['main-menu', 'car-select', 'track-select', 'hud', 'countdown', 'results', 'editor-ui', 'pause-menu'];
        for (const id of overlays) {
            this.elements[id].classList.add('hidden');
        }
    }

    showHUD() {
        this._hideAllOverlays();
        this.elements['hud'].classList.remove('hidden');
    }

    hideHUD() {
        this.elements['hud'].classList.add('hidden');
    }

    updateHUD(playerCar, totalLaps) {
        const physics = playerCar.physics;
        
        this.elements['hud-speed'].textContent = Math.round(physics.getSpeedKmh());
        this.elements['hud-lap'].textContent = `${playerCar.lap + 1}/${totalLaps}`;
        this.elements['hud-position'].textContent = MathUtils.ordinalSuffix(playerCar.positionRank);
        
        this.elements['hud-lap-time'].textContent = MathUtils.formatTime(playerCar.currentLapTime);
        
        if (playerCar.bestLapTime < Infinity) {
            this.elements['hud-best-lap'].textContent = MathUtils.formatTime(playerCar.bestLapTime);
        } else {
            this.elements['hud-best-lap'].textContent = '--:--.---';
        }
        
        this.elements['hud-total-time'].textContent = MathUtils.formatTime(playerCar.totalTime + playerCar.currentLapTime);
        
        const nitroRatio = physics.getNitroRatio();
        this.elements['nitro-fill'].style.width = `${nitroRatio * 100}%`;
        
        if (physics.nitroActive) {
            this.elements['nitro-fill'].style.boxShadow = '0 0 20px rgba(0, 255, 136, 0.8)';
        } else {
            this.elements['nitro-fill'].style.boxShadow = '0 0 10px rgba(0, 200, 255, 0.8)';
        }
    }

    showCountdown(text) {
        this._hideAllOverlays();
        this.elements['countdown'].classList.remove('hidden');
        this.elements['countdown-text'].textContent = text;
    }

    hideCountdown() {
        this.elements['countdown'].classList.add('hidden');
    }

    showPauseMenu() {
        this.elements['pause-menu'].classList.remove('hidden');
    }

    hidePauseMenu() {
        this.elements['pause-menu'].classList.add('hidden');
    }

    showResults(results) {
        this._hideAllOverlays();
        this.elements['results'].classList.remove('hidden');
        
        const table = this.elements['results-table'];
        table.innerHTML = `
            <div class="result-row header">
                <span>排名</span>
                <span>车手</span>
                <span>总时间</span>
                <span>最佳圈</span>
            </div>
        `;
        
        for (let i = 0; i < results.length; i++) {
            const result = results[i];
            const row = document.createElement('div');
            row.className = 'result-row' + (result.isPlayer ? ' player' : '');
            
            row.innerHTML = `
                <span class="position">${i + 1}</span>
                <span class="name">${result.name}</span>
                <span class="time">${MathUtils.formatTime(result.totalTime)}</span>
                <span class="best-lap">${result.bestLap < Infinity ? MathUtils.formatTime(result.bestLap) : '--:--.---'}</span>
            `;
            
            table.appendChild(row);
        }
    }

    drawMinimap(track, cars, playerCar) {
        const canvas = this.elements['minimap-canvas'];
        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(0, 0, width, height);
        
        const transform = track.drawMinimap(ctx, width, height);
        
        for (const car of cars) {
            const x = car.physics.position.x * transform.scale + transform.offsetX;
            const y = car.physics.position.y * transform.scale + transform.offsetY;
            
            ctx.fillStyle = car.isPlayer ? '#00ff88' : car.color;
            ctx.beginPath();
            ctx.arc(x, y, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
            ctx.fill();
            
            if (car.isPlayer) {
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        }
    }
}
