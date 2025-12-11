
export enum GameState {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  GAME_OVER = 'GAME_OVER'
}

export interface Bird {
  x: number;
  y: number;
  velocity: number;
  rotation: number;
  width: number;
  height: number;
}

export interface Pipe {
  x: number;
  topHeight: number;
  passed: boolean;
  id: number;
}

export interface Coin {
  x: number;
  y: number;
  id: number;
  collected: boolean;
}

export interface GameDimensions {
  width: number;
  height: number;
}
