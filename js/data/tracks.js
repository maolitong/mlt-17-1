export const TRACKS_DATA = [
    {
        id: 'oval',
        name: '标准椭圆赛道',
        description: '经典的椭圆形赛道，适合练习基础驾驶技巧',
        theme: 'asphalt',
        width: 90,
        laps: 3,
        bestTime: null,
        waypoints: generateOvalTrack(0, 0, 600, 350, 16),
        powerups: [
            { type: 'speedboost', x: 0, y: -340, rotation: 0 },
            { type: 'nitro', x: 580, y: 0, rotation: Math.PI / 2 },
            { type: 'obstacle', x: -580, y: 0, rotation: -Math.PI / 2 }
        ]
    },
    {
        id: 'circuit',
        name: '城市环道',
        description: '多弯道的城市赛道，考验过弯技术',
        theme: 'city',
        width: 80,
        laps: 3,
        bestTime: null,
        waypoints: generateCircuitTrack(),
        powerups: [
            { type: 'speedboost', x: 300, y: -200, rotation: 0 },
            { type: 'nitro', x: -200, y: 250, rotation: Math.PI / 4 },
            { type: 'obstacle', x: 100, y: 300, rotation: 0 },
            { type: 'speedboost', x: -400, y: -100, rotation: -Math.PI / 2 }
        ]
    },
    {
        id: 'snake',
        name: '蛇形赛道',
        description: '蜿蜒曲折的赛道，漂移爱好者的天堂',
        theme: 'forest',
        width: 70,
        laps: 4,
        bestTime: null,
        waypoints: generateSnakeTrack(),
        powerups: [
            { type: 'nitro', x: 0, y: -300, rotation: 0 },
            { type: 'speedboost', x: 0, y: 0, rotation: 0 },
            { type: 'obstacle', x: 0, y: 300, rotation: 0 }
        ]
    }
];

function generateOvalTrack(centerX, centerY, radiusX, radiusY, segments) {
    const waypoints = [];
    for (let i = 0; i < segments; i++) {
        const angle = (i / segments) * Math.PI * 2;
        waypoints.push({
            x: centerX + Math.cos(angle) * radiusX,
            y: centerY + Math.sin(angle) * radiusY
        });
    }
    return waypoints;
}

function generateCircuitTrack() {
    return [
        { x: 0, y: -300 },
        { x: 250, y: -280 },
        { x: 400, y: -150 },
        { x: 380, y: 50 },
        { x: 250, y: 200 },
        { x: 50, y: 280 },
        { x: -200, y: 250 },
        { x: -380, y: 100 },
        { x: -400, y: -100 },
        { x: -300, y: -250 },
        { x: -100, y: -320 }
    ];
}

function generateSnakeTrack() {
    const waypoints = [];
    const amplitude = 200;
    const width = 500;
    const segments = 12;
    
    for (let i = 0; i < segments; i++) {
        const t = i / segments;
        const y = -350 + t * 700;
        const x = Math.sin(t * Math.PI * 3) * amplitude;
        waypoints.push({ x, y });
    }
    
    const bottom = waypoints[waypoints.length - 1];
    waypoints.push({ x: bottom.x + 150, y: bottom.y + 50 });
    waypoints.push({ x: bottom.x + 200, y: bottom.y - 100 });
    waypoints.push({ x: bottom.x + 100, y: bottom.y - 200 });
    
    for (let i = segments - 1; i >= 0; i--) {
        const t = i / segments;
        const y = -350 + t * 700;
        const x = Math.sin(t * Math.PI * 3 + Math.PI) * amplitude + 300;
        waypoints.push({ x, y });
    }
    
    const top = waypoints[0];
    waypoints.push({ x: top.x + 150, y: top.y - 50 });
    waypoints.push({ x: top.x + 100, y: top.y - 150 });
    
    return waypoints;
}

export function getTrackData(trackId) {
    const track = TRACKS_DATA.find(t => t.id === trackId);
    if (!track) {
        console.warn(`Track ${trackId} not found, using default`);
        return TRACKS_DATA[0];
    }
    return { ...track };
}

export function getAllTracks() {
    return TRACKS_DATA.map(t => ({ ...t }));
}
