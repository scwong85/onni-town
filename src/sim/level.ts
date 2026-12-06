import data from '../data/testIsland.json';

export interface Box { pos: [number, number, number]; size: [number, number, number]; color: string }
export interface Level { spawn: [number, number, number]; boxes: Box[] }

export const level = data as Level;
