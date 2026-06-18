import { input } from './core/input.js';
import { gameState, GameState } from './core/gameState.js';
import { Game } from './core/Game.js';
import { Camera } from './core/Camera.js';
import { TrackEditor, EditorTool } from './editor/TrackEditor.js';
import { PowerupType } from './powerups/PowerupSystem.js';
import { UIManager } from './ui/UIManager.js';
import { TRACKS_DATA, getTrackData, getAllTracks } from './data/tracks.js';
import { MathUtils } from './utils/math.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

let game = null;
let uiManager = null;
let editor = null;
const editorCamera = new Camera();

let lastTime = 0;
let deltaTime = 0;
let customTrackData = null;

const originalGetTrackData = getTrackData;
window._getTrackDataWithCustom = function(trackId) {
    if (customTrackData && customTrackData.id === trackId) {
        return { ...customTrackData };
    }
    return originalGetTrackData(trackId);
};

function init() {
    input.init(canvas);
    
    game = new Game(canvas);
    uiManager = new UIManager();
    game.setUIManager(uiManager);
    
    setupEditor();
    
    window._gameInstance = game;
    window._editorInstance = editor;
    
    requestAnimationFrame(gameLoop);
}

function setupEditor() {
    editor = new TrackEditor(canvas, editorCamera);
    
    const addBtn = document.getElementById('editor-add-waypoint');
    const moveBtn = document.getElementById('editor-move-waypoint');
    const deleteBtn = document.getElementById('editor-delete-waypoint');
    const placePowerupBtn = document.getElementById('editor-place-powerup');
    const powerupType = document.getElementById('editor-powerup-type');
    const trackWidth = document.getElementById('editor-track-width');
    const widthValue = document.getElementById('editor-width-value');
    const saveBtn = document.getElementById('editor-save');
    const loadBtn = document.getElementById('editor-load');
    const clearBtn = document.getElementById('editor-clear');
    const testBtn = document.getElementById('editor-test');
    const backBtn = document.getElementById('editor-back');
    
    addBtn.addEventListener('click', () => {
        editor.setTool(EditorTool.ADD_WAYPOINT);
        setActiveButton(addBtn, [addBtn, moveBtn, deleteBtn, placePowerupBtn]);
    });
    
    moveBtn.addEventListener('click', () => {
        editor.setTool(EditorTool.MOVE_WAYPOINT);
        setActiveButton(moveBtn, [addBtn, moveBtn, deleteBtn, placePowerupBtn]);
    });
    
    deleteBtn.addEventListener('click', () => {
        editor.setTool(EditorTool.DELETE_WAYPOINT);
        setActiveButton(deleteBtn, [addBtn, moveBtn, deleteBtn, placePowerupBtn]);
    });
    
    placePowerupBtn.addEventListener('click', () => {
        editor.setTool(EditorTool.PLACE_POWERUP);
        setActiveButton(placePowerupBtn, [addBtn, moveBtn, deleteBtn, placePowerupBtn]);
    });
    
    powerupType.addEventListener('change', (e) => {
        editor.setPowerupType(e.target.value);
    });
    
    trackWidth.addEventListener('input', (e) => {
        const value = e.target.value;
        widthValue.textContent = value;
        editor.setTrackWidth(parseInt(value));
    });
    
    saveBtn.addEventListener('click', () => {
        editor.exportJSON();
    });
    
    loadBtn.addEventListener('click', () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    try {
                        const data = JSON.parse(event.target.result);
                        editor.importJSON(data);
                        editor.resetCamera();
                    } catch (err) {
                        alert('导入失败：无效的JSON文件');
                    }
                };
                reader.readAsText(file);
            }
        };
        input.click();
    });
    
    clearBtn.addEventListener('click', () => {
        if (confirm('确定要清空赛道吗？')) {
            editor.clear();
        }
    });
    
    testBtn.addEventListener('click', () => {
        if (editor.waypoints.length < 3) {
            alert('至少需要3个路点才能测试赛道！');
            return;
        }
        
        customTrackData = editor.getTrackData();
        
        document.getElementById('editor-ui').classList.add('hidden');
        
        gameState.selectedCarId = 'balanced';
        gameState.selectedTrackId = customTrackData.id;
        
        gameState.setState(GameState.COUNTDOWN);
    });
    
    backBtn.addEventListener('click', () => {
        document.getElementById('editor-ui').classList.add('hidden');
        document.getElementById('main-menu').classList.remove('hidden');
        gameState.setState(GameState.MENU);
    });
    
    function setActiveButton(activeBtn, allBtns) {
        allBtns.forEach(btn => btn.classList.remove('active'));
        activeBtn.classList.add('active');
    }
}

function gameLoop(currentTime) {
    deltaTime = Math.min(0.05, (currentTime - lastTime) / 1000);
    lastTime = currentTime;
    
    if (gameState.isState(GameState.EDITOR)) {
        updateEditor(deltaTime);
        renderEditor();
    } else {
        game.update(deltaTime);
        game.render();
    }
    
    input.endFrame();
    
    requestAnimationFrame(gameLoop);
}

function updateEditor(dt) {
    editor.update(dt);
    editorCamera.update(dt);
    input.setCamera(editorCamera);
}

function renderEditor() {
    editor.render();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
