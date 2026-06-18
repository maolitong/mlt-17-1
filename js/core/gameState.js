export const GameState = {
    MENU: 'menu',
    CAR_SELECT: 'car_select',
    TRACK_SELECT: 'track_select',
    COUNTDOWN: 'countdown',
    RACING: 'racing',
    PAUSED: 'paused',
    RESULTS: 'results',
    EDITOR: 'editor'
};

export const GameMode = {
    QUICK_RACE: 'quick_race',
    TIME_TRIAL: 'time_trial',
    CHAMPIONSHIP: 'championship'
};

export class GameStateManager {
    constructor() {
        this.currentState = GameState.MENU;
        this.previousState = null;
        this.listeners = new Map();
        this.gameMode = GameMode.QUICK_RACE;
        this.selectedCarId = null;
        this.selectedTrackId = null;
        this.totalLaps = 3;
        this.aiCount = 4;
        this.championshipRound = 0;
        this.championshipScores = [];
    }

    setState(newState) {
        if (this.currentState === newState) return;
        
        this.previousState = this.currentState;
        const oldState = this.currentState;
        this.currentState = newState;
        
        this._emit('change', { oldState, newState });
        this._emit(`enter_${newState}`, { oldState });
        this._emit(`exit_${oldState}`, { newState });
    }

    on(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(callback);
        return () => this.off(event, callback);
    }

    off(event, callback) {
        const listeners = this.listeners.get(event);
        if (listeners) {
            const index = listeners.indexOf(callback);
            if (index !== -1) {
                listeners.splice(index, 1);
            }
        }
    }

    _emit(event, data = {}) {
        const listeners = this.listeners.get(event);
        if (listeners) {
            for (const callback of listeners) {
                callback(data);
            }
        }
    }

    isState(state) {
        return this.currentState === state;
    }

    resetChampionship() {
        this.championshipRound = 0;
        this.championshipScores = [];
    }

    addChampionshipScore(driverId, points) {
        let entry = this.championshipScores.find(s => s.driverId === driverId);
        if (!entry) {
            entry = { driverId, points: 0 };
            this.championshipScores.push(entry);
        }
        entry.points += points;
    }

    getChampionshipStandings() {
        return [...this.championshipScores].sort((a, b) => b.points - a.points);
    }
}

export const gameState = new GameStateManager();
