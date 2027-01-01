import { createPlatform } from './src/platform.js';
import { createGameEngine } from './src/engine.js';

const platform = createPlatform();
const engine = createGameEngine(platform);
engine.start();
