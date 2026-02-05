
export interface CardData {
  value: number;
  effect: string;
  description: string;
  icon: string;
  color: string;
}

export interface GameState {
  playerLife: number;
  cpuLife: number;
  playerHand: number[];
  cpuHand: number[];
  playerCard: number | null;
  cpuCard: number | null;
  turn: number;
  log: string[];
  gameOver: boolean;
  winner: 'player' | 'cpu' | 'draw' | null;
  playerBuffs: {
    powerAdd: number; // For card 3
    nextTurnAdd: number; // For card 9
    opponentDebuff: number; // For card 4
  };
  cpuBuffs: {
    powerAdd: number;
    nextTurnAdd: number;
    opponentDebuff: number;
  };
}

export type PlayerType = 'player' | 'cpu';
