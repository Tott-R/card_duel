
import React, { useState, useCallback, useRef } from 'react';
import { GameState } from './types';
import { CARDS, INITIAL_LIFE, MAX_CARDS } from './constants';
import Card from './components/Card';

const useSoundEffects = () => {
  const audioCtx = useRef<AudioContext | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  const initAudio = () => {
    if (!audioCtx.current) {
      audioCtx.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  };

  const playTone = (freq: number, type: OscillatorType, duration: number, volume: number = 0.1) => {
    if (isMuted || !audioCtx.current) return;
    const osc = audioCtx.current.createOscillator();
    const gain = audioCtx.current.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.current.currentTime);
    
    gain.gain.setValueAtTime(volume, audioCtx.current.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.current.currentTime + duration);

    osc.connect(gain);
    gain.connect(audioCtx.current.destination);

    osc.start();
    osc.stop(audioCtx.current.currentTime + duration);
  };

  const sounds = {
    select: () => { initAudio(); playTone(600, 'sine', 0.1); },
    reveal: () => { initAudio(); playTone(400, 'triangle', 0.3, 0.05); },
    damage: () => { initAudio(); playTone(150, 'sawtooth', 0.4, 0.15); },
    critical: () => { 
      initAudio(); 
      playTone(100, 'sawtooth', 0.6, 0.2); 
      setTimeout(() => playTone(80, 'sawtooth', 0.6, 0.2), 50);
    },
    heal: () => {
      initAudio();
      [440, 554.37, 659.25].forEach((f, i) => {
        setTimeout(() => playTone(f, 'sine', 0.4, 0.05), i * 100);
      });
    },
    buff: () => {
      initAudio();
      [523.25, 659.25, 783.99].forEach((f, i) => {
        setTimeout(() => playTone(f, 'square', 0.3, 0.03), i * 50);
      });
    },
    negate: () => { initAudio(); playTone(200, 'square', 0.5, 0.05); },
    win: () => {
      initAudio();
      [523.25, 659.25, 783.99, 1046.50].forEach((f, i) => {
        setTimeout(() => playTone(f, 'sine', 0.8, 0.1), i * 150);
      });
    },
    lose: () => {
      initAudio();
      [392, 349.23, 329.63, 261.63].forEach((f, i) => {
        setTimeout(() => playTone(f, 'sawtooth', 0.8, 0.1), i * 200);
      });
    }
  };

  return { sounds, isMuted, setIsMuted };
};

const App: React.FC = () => {
  const { sounds, isMuted, setIsMuted } = useSoundEffects();
  const [state, setState] = useState<GameState>({
    playerLife: INITIAL_LIFE,
    cpuLife: INITIAL_LIFE,
    playerHand: Array.from({ length: MAX_CARDS }, (_, i) => i + 1),
    cpuHand: Array.from({ length: MAX_CARDS }, (_, i) => i + 1),
    playerCard: null,
    cpuCard: null,
    turn: 1,
    log: [],
    gameOver: false,
    winner: null,
    playerBuffs: { powerAdd: 0, nextTurnAdd: 0, opponentDebuff: 0 },
    cpuBuffs: { powerAdd: 0, nextTurnAdd: 0, opponentDebuff: 0 }
  });

  const [phase, setPhase] = useState<'selection' | 'battle' | 'result'>('selection');
  const [roundResult, setRoundResult] = useState<'WIN' | 'LOSE' | 'DRAW' | null>(null);
  const [animating, setAnimating] = useState(false);
  const [activeEffect, setActiveEffect] = useState<string | null>(null);
  const [isRulesOpen, setIsRulesOpen] = useState(false);

  const showEffect = (text: string) => {
    setActiveEffect(text);
    setTimeout(() => setActiveEffect(null), 1500);
  };

  const finishGame = (pLife: number, cLife: number) => {
    let winStatus: 'player' | 'cpu' | 'draw' = 'draw';
    if (pLife > cLife) winStatus = 'player';
    else if (cLife > pLife) winStatus = 'cpu';

    setState(prev => ({ 
      ...prev, 
      gameOver: true, 
      winner: winStatus,
      playerLife: Math.max(0, pLife),
      cpuLife: Math.max(0, cLife)
    }));
    
    if (winStatus === 'player') sounds.win();
    else if (winStatus === 'cpu') sounds.lose();
  };

  const handleBattle = useCallback(async (pCard: number, cCard: number) => {
    setPhase('battle');
    setAnimating(true);
    setRoundResult(null);
    
    await new Promise(r => setTimeout(r, 800));
    sounds.reveal();

    let pLifeChange = 0;
    let cLifeChange = 0;

    // 2または7が出た場合は、相手の効果を封じる
    // 2: 引き分けにし、相手の効果を無効にする
    // 7: 相手のカードの効果を無効にする
    const pEffectActive = cCard !== 7 && cCard !== 2;
    const cEffectActive = pCard !== 7 && pCard !== 2;

    if (pCard === 7 || pCard === 2) sounds.negate();
    if (cCard === 7 || cCard === 2) sounds.negate();

    // カード5 (回復) - バトル判定前
    if (pCard === 5 && pEffectActive) {
      pLifeChange += 1;
      showEffect("ライフ回復 +1");
      sounds.heal();
    }
    if (cCard === 5 && cEffectActive) {
      cLifeChange += 1;
      sounds.heal();
    }

    // カード1 (カウンター) vs カード10
    if (pCard === 1 && cCard === 10 && pEffectActive) {
      cLifeChange -= 3;
      showEffect("カウンター！ -3");
      sounds.critical();
    }
    if (cCard === 1 && pCard === 10 && cEffectActive) {
      pLifeChange -= 3;
      sounds.critical();
    }

    let pPower = pCard + state.playerBuffs.powerAdd + state.playerBuffs.nextTurnAdd - state.cpuBuffs.opponentDebuff;
    let cPower = cCard + state.cpuBuffs.powerAdd + state.cpuBuffs.nextTurnAdd - state.playerBuffs.opponentDebuff;

    // カード2の強制引き分けチェック (2自体が封じられていない場合)
    const isForcedDraw = (pCard === 2 && pEffectActive) || (cCard === 2 && cEffectActive);
    const isReversed = (pCard === 6 && pEffectActive) || (cCard === 6 && cEffectActive);

    if (isReversed) showEffect("強さ反転中");

    let winner: 'player' | 'cpu' | 'draw' = 'draw';
    if (isForcedDraw) {
      winner = 'draw';
    } else if (pPower === cPower) {
      winner = 'draw';
    } else {
      const pWinsNormal = pPower > cPower;
      winner = isReversed ? (pWinsNormal ? 'cpu' : 'player') : (pWinsNormal ? 'player' : 'cpu');
    }

    setRoundResult(winner === 'player' ? 'WIN' : winner === 'cpu' ? 'LOSE' : 'DRAW');

    let newPlayerBuffs = { ...state.playerBuffs, nextTurnAdd: 0 };
    let newCpuBuffs = { ...state.cpuBuffs, nextTurnAdd: 0 };

    // 勝敗によるライフ変動と追加効果 (カード3, 4, 8は「勝てば」発動)
    if (winner === 'player') {
      cLifeChange -= 1;
      sounds.damage();
      
      if (pCard === 8 && pEffectActive) {
        cLifeChange -= 2;
        showEffect("削り発動！ -2");
        sounds.critical();
      }
      if (pCard === 3 && pEffectActive) {
        newPlayerBuffs.powerAdd += 1;
        showEffect("永続パワー+1");
        sounds.buff();
      }
      if (pCard === 4 && pEffectActive) {
        newPlayerBuffs.opponentDebuff += 1;
        showEffect("相手パワー-1");
        sounds.buff();
      }
    } else if (winner === 'cpu') {
      pLifeChange -= 1;
      sounds.damage();

      if (cCard === 8 && cEffectActive) {
        pLifeChange -= 2;
        sounds.critical();
      }
      if (cCard === 3 && cEffectActive) {
        newCpuBuffs.powerAdd += 1;
        sounds.buff();
      }
      if (cCard === 4 && cEffectActive) {
        newCpuBuffs.opponentDebuff += 1;
        sounds.buff();
      }
    }

    // カード9 (次ターン集中) - 勝敗に関わらず発動
    if (pCard === 9 && pEffectActive) {
      newPlayerBuffs.nextTurnAdd = 2;
      showEffect("次パワー+2");
      sounds.buff();
    }
    if (cCard === 9 && cEffectActive) {
      newCpuBuffs.nextTurnAdd = 2;
      sounds.buff();
    }

    const finalPlayerLife = Math.max(0, state.playerLife + pLifeChange);
    const finalCpuLife = Math.max(0, state.cpuLife + cLifeChange);

    setState(prev => ({
      ...prev,
      playerLife: finalPlayerLife,
      cpuLife: finalCpuLife,
      playerBuffs: newPlayerBuffs,
      cpuBuffs: newCpuBuffs,
      turn: prev.turn + 1
    }));

    // 即座にライフが0になったら終了
    if (finalPlayerLife <= 0 || finalCpuLife <= 0) {
      finishGame(finalPlayerLife, finalCpuLife);
    }

    setAnimating(false);
    setPhase('result');
  }, [state.playerBuffs, state.cpuBuffs, state.playerLife, state.cpuLife, sounds]);

  const selectCard = (value: number) => {
    if (phase !== 'selection' || state.gameOver) return;
    sounds.select();

    const cpuIndex = Math.floor(Math.random() * state.cpuHand.length);
    const cpuSelected = state.cpuHand[cpuIndex];

    setState(prev => ({
      ...prev,
      playerCard: value,
      cpuCard: cpuSelected,
      playerHand: prev.playerHand.filter(v => v !== value),
      cpuHand: prev.cpuHand.filter(v => v !== cpuSelected),
    }));

    handleBattle(value, cpuSelected);
  };

  const resetGame = () => {
    sounds.select();
    setState({
      playerLife: INITIAL_LIFE,
      cpuLife: INITIAL_LIFE,
      playerHand: Array.from({ length: MAX_CARDS }, (_, i) => i + 1),
      cpuHand: Array.from({ length: MAX_CARDS }, (_, i) => i + 1),
      playerCard: null,
      cpuCard: null,
      turn: 1,
      log: [],
      gameOver: false,
      winner: null,
      playerBuffs: { powerAdd: 0, nextTurnAdd: 0, opponentDebuff: 0 },
      cpuBuffs: { powerAdd: 0, nextTurnAdd: 0, opponentDebuff: 0 }
    });
    setPhase('selection');
    setRoundResult(null);
  };

  const nextTurn = () => {
    if (state.gameOver) return;
    sounds.select();
    
    // 全てのカードを出し切った場合の判定
    if (state.playerHand.length === 0) {
      finishGame(state.playerLife, state.cpuLife);
      return;
    }

    setState(prev => ({ ...prev, playerCard: null, cpuCard: null }));
    setPhase('selection');
    setRoundResult(null);
  };

  return (
    <div className="h-screen w-screen flex flex-col items-center p-2 lg:p-4 bg-slate-950 text-slate-100 selection:bg-indigo-500/30 relative overflow-hidden">
      
      {/* 遊び方モーダル */}
      {isRulesOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" onClick={() => setIsRulesOpen(false)}></div>
          <div className="relative w-full max-w-2xl bg-slate-900 rounded-[2.5rem] border border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-white/5 flex justify-between items-center bg-slate-900/50">
              <h2 className="text-xl font-bold font-orbitron text-indigo-400">遊び方 & カード効果</h2>
              <button onClick={() => setIsRulesOpen(false)} className="text-slate-400 hover:text-white transition-colors">
                <i className="fa-solid fa-xmark text-2xl"></i>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
              <section>
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-3 border-l-4 border-indigo-500 pl-3">基本ルール</h3>
                <ul className="text-sm text-slate-300 space-y-2 list-disc list-inside">
                  <li>1対1のカードバトル。初期ライフは5。</li>
                  <li>1ターンに1枚ずつカードを出し、数字が大きい方が勝利。</li>
                  <li>勝利すると相手のライフを1削ります。</li>
                  <li>ライフが0になるか、カード10枚を出し切った時点で終了。</li>
                  <li>カードを出し切った場合は、残りライフが多い方の勝ちとなります。</li>
                </ul>
              </section>
              <section>
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4 border-l-4 border-indigo-500 pl-3">全カードリスト</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {Object.values(CARDS).map((card) => (
                    <div key={card.value} className={`${card.color} bg-opacity-20 border border-white/10 rounded-2xl p-3 flex gap-3 items-center`}>
                      <div className={`w-10 h-10 ${card.color} rounded-xl flex items-center justify-center text-lg shrink-0`}>
                        <i className={`fa-solid ${card.icon}`}></i>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="font-orbitron font-bold text-white text-sm">{card.value}</span>
                          <span className="text-[10px] font-bold text-white/80">{card.effect}</span>
                        </div>
                        <p className="text-[9px] text-slate-300 leading-tight">{card.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
            <div className="p-4 bg-slate-900/80 border-t border-white/5">
              <button 
                onClick={() => setIsRulesOpen(false)}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-all active:scale-95"
              >
                了解
              </button>
            </div>
          </div>
        </div>
      )}

      {/* エフェクト通知ポップアップ */}
      {activeEffect && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[60] pointer-events-none animate-in fade-in zoom-in duration-300">
          <div className="bg-indigo-600/90 backdrop-blur-md text-white px-8 py-4 rounded-full font-bold shadow-2xl shadow-indigo-500/50 border-2 border-white/40 text-2xl whitespace-nowrap tracking-wider">
            {activeEffect}
          </div>
        </div>
      )}

      {/* ヘッダー */}
      <header className="w-full max-w-4xl flex justify-between items-center mb-1 lg:mb-4 bg-slate-900/50 p-2 lg:p-3 rounded-xl lg:rounded-2xl border border-white/5 backdrop-blur-sm shadow-xl shrink-0">
        <div className="flex flex-col">
          <h1 className="text-base lg:text-lg font-orbitron font-bold text-indigo-400 tracking-tighter">CARD DUEL</h1>
          <div className="flex items-center gap-2">
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">TURN {state.turn}</span>
            <div className="flex items-center gap-4 ml-1">
              <button onClick={() => setIsMuted(!isMuted)} className="text-slate-500 hover:text-white transition-colors p-1" aria-label="Toggle Sound">
                <i className={`fa-solid ${isMuted ? 'fa-volume-xmark' : 'fa-volume-high'} text-xl`}></i>
              </button>
              <button onClick={() => setIsRulesOpen(true)} className="text-slate-500 hover:text-white transition-colors p-1" aria-label="How to Play">
                <i className="fa-solid fa-circle-question text-xl"></i>
              </button>
            </div>
          </div>
        </div>
        <div className="flex gap-4 lg:gap-6 items-center">
          <div className="flex flex-col items-end">
            <span className="text-[8px] text-indigo-400 font-bold uppercase tracking-widest">Player</span>
            <div className="flex gap-0.5 lg:gap-1 mt-0.5">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className={`h-2 lg:h-3 w-1 lg:w-1.5 rounded-full transition-all duration-300 ${i < state.playerLife ? 'bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)]' : 'bg-slate-800'}`}></div>
              ))}
              <span className="ml-1 lg:ml-2 font-orbitron text-sm lg:text-base leading-none">{state.playerLife}</span>
            </div>
          </div>
          <div className="text-base lg:text-lg font-bold text-slate-700 font-orbitron">VS</div>
          <div className="flex flex-col items-start">
            <span className="text-[8px] text-rose-400 font-bold uppercase tracking-widest">CPU</span>
            <div className="flex gap-0.5 lg:gap-1 mt-0.5">
              <span className="mr-1 lg:mr-2 font-orbitron text-sm lg:text-base leading-none">{state.cpuLife}</span>
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className={`h-2 lg:h-3 w-1 lg:w-1.5 rounded-full transition-all duration-300 ${i < state.cpuLife ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]' : 'bg-slate-800'}`}></div>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* バトルフィールド */}
      <main className="flex-1 w-full max-w-6xl flex flex-col items-center justify-center overflow-hidden relative">
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-indigo-950/20 to-slate-950/40 rounded-[2rem] border border-white/5 p-4 lg:p-6 relative overflow-hidden shadow-inner">
          
          {/* バフステータス表示 */}
          <div className="absolute top-4 left-4 flex flex-col gap-1.5 z-10">
            {state.playerBuffs.powerAdd > 0 && (
              <div className="flex items-center gap-2 bg-green-500/20 px-2 py-0.5 rounded-full border border-green-500/30">
                <i className="fa-solid fa-up-long text-green-400 text-[8px]"></i>
                <span className="text-[8px] font-bold text-green-100">P +{state.playerBuffs.powerAdd}</span>
              </div>
            )}
            {state.playerBuffs.nextTurnAdd > 0 && (
              <div className="flex items-center gap-2 bg-yellow-500/20 px-2 py-0.5 rounded-full border border-yellow-500/30">
                <i className="fa-solid fa-bolt text-yellow-400 text-[8px]"></i>
                <span className="text-[8px] font-bold text-yellow-100">Next +{state.playerBuffs.nextTurnAdd}</span>
              </div>
            )}
            {state.cpuBuffs.opponentDebuff > 0 && (
              <div className="flex items-center gap-2 bg-red-500/20 px-2 py-0.5 rounded-full border border-red-500/30">
                <i className="fa-solid fa-down-long text-red-400 text-[8px]"></i>
                <span className="text-[8px] font-bold text-red-100">Weak -{state.cpuBuffs.opponentDebuff}</span>
              </div>
            )}
          </div>
          
          <div className="absolute top-4 right-4 flex flex-col items-end gap-1.5 z-10">
            {state.cpuBuffs.powerAdd > 0 && (
              <div className="flex items-center gap-2 bg-green-500/20 px-2 py-0.5 rounded-full border border-green-500/30">
                <span className="text-[8px] font-bold text-green-100">P +{state.cpuBuffs.powerAdd}</span>
                <i className="fa-solid fa-up-long text-green-400 text-[8px]"></i>
              </div>
            )}
            {state.cpuBuffs.nextTurnAdd > 0 && (
              <div className="flex items-center gap-2 bg-yellow-500/20 px-2 py-0.5 rounded-full border border-yellow-500/30">
                <span className="text-[8px] font-bold text-yellow-100">Next +{state.cpuBuffs.nextTurnAdd}</span>
                <i className="fa-solid fa-bolt text-yellow-400 text-[8px]"></i>
              </div>
            )}
            {state.playerBuffs.opponentDebuff > 0 && (
              <div className="flex items-center gap-2 bg-red-500/20 px-2 py-0.5 rounded-full border border-red-500/30">
                <span className="text-[8px] font-bold text-red-100">Weak -{state.playerBuffs.opponentDebuff}</span>
                <i className="fa-solid fa-down-long text-red-400 text-[8px]"></i>
              </div>
            )}
          </div>

          <div className="flex gap-4 lg:gap-12 items-center justify-center scale-90 lg:scale-100">
            <div className="flex flex-col items-center gap-2 lg:gap-4">
              <span className="text-[8px] font-bold text-rose-500/60 uppercase tracking-widest">CPU</span>
              <div className={`transition-all duration-500 ${animating ? 'scale-110 rotate-3' : ''}`}>
                <Card value={state.cpuCard} isHidden={phase === 'selection'} isLarge />
              </div>
            </div>

            <div className="flex flex-col items-center justify-center relative w-16 h-16 lg:w-32 lg:h-32">
              {roundResult ? (
                <div className={`absolute inset-0 flex items-center justify-center animate-in zoom-in duration-300 font-orbitron font-black text-2xl lg:text-4xl drop-shadow-xl tracking-tighter
                  ${roundResult === 'WIN' ? 'text-indigo-400' : roundResult === 'LOSE' ? 'text-rose-500' : 'text-slate-400'}`}>
                  {roundResult}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1 opacity-20">
                  <div className="h-4 lg:h-8 w-[1px] bg-slate-700"></div>
                  <span className="text-lg lg:text-xl font-black text-slate-600 italic tracking-widest">VS</span>
                  <div className="h-4 lg:h-8 w-[1px] bg-slate-700"></div>
                </div>
              )}
            </div>

            <div className="flex flex-col items-center gap-2 lg:gap-4">
              <span className="text-[8px] font-bold text-indigo-500/60 uppercase tracking-widest">YOU</span>
              <div className={`transition-all duration-500 ${animating ? 'scale-110 -rotate-3' : ''}`}>
                <Card value={state.playerCard} isLarge />
              </div>
            </div>
          </div>

          {/* 操作UI */}
          <div className="mt-4 lg:mt-8 h-12 lg:h-16 flex items-center justify-center">
            {phase === 'result' && !state.gameOver && (
              <button 
                onClick={nextTurn}
                className="px-8 lg:px-12 py-2 lg:py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl lg:rounded-2xl shadow-xl shadow-indigo-500/40 transition-all hover:scale-105 active:scale-95 flex items-center gap-2 group text-sm lg:text-base"
              >
                次のターンへ
                <i className="fa-solid fa-chevron-right transition-transform group-hover:translate-x-1"></i>
              </button>
            )}
            {phase === 'battle' && animating && (
              <div className="flex gap-2">
                <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
              </div>
            )}
          </div>
        </div>

        {/* ゲームオーバー・オーバーレイ */}
        {state.gameOver && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-500 p-4">
            <div className="flex flex-col items-center animate-in zoom-in duration-500 text-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.5em] mb-2">DUEL END</span>
              <h2 className={`text-5xl lg:text-8xl font-orbitron font-black mb-8 drop-shadow-[0_0_20px_rgba(255,255,255,0.2)]
                ${state.winner === 'player' ? 'text-indigo-400' : state.winner === 'cpu' ? 'text-rose-500' : 'text-slate-400'}`}>
                {state.winner === 'player' ? 'VICTORY' : state.winner === 'cpu' ? 'DEFEAT' : 'DRAW'}
              </h2>
              <div className="flex gap-8 items-center bg-white/5 p-6 rounded-3xl border border-white/10 mb-10 px-12">
                <div className="text-center">
                  <p className="text-[12px] text-indigo-400 font-bold uppercase tracking-wider mb-1">YOU</p>
                  <p className="text-4xl font-orbitron">{state.playerLife}</p>
                </div>
                <div className="text-2xl opacity-10 mx-2">|</div>
                <div className="text-center">
                  <p className="text-[12px] text-rose-400 font-bold uppercase tracking-wider mb-1">CPU</p>
                  <p className="text-4xl font-orbitron">{state.cpuLife}</p>
                </div>
              </div>
              <button 
                onClick={resetGame}
                className="px-16 py-4 lg:py-5 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-2xl lg:rounded-3xl transition-all border border-white/20 shadow-2xl shadow-indigo-500/60 active:scale-95 tracking-[0.3em] text-xl"
              >
                RETRY
              </button>
            </div>
          </div>
        )}
      </main>

      {/* 手札 */}
      <footer className="w-full mt-1 lg:mt-2 flex flex-col items-center shrink-0">
        <div className="text-[8px] font-bold text-slate-600 uppercase tracking-[0.3em] mb-0.5 flex items-center gap-3">
          <div className="h-[1px] w-6 bg-slate-800"></div>
          YOUR HAND
          <div className="h-[1px] w-6 bg-slate-800"></div>
        </div>
        <div className="w-full max-w-[1400px] flex justify-center px-1">
          <div className="flex flex-wrap justify-center gap-1 lg:gap-2 p-1 lg:p-3 bg-slate-900/20 rounded-xl lg:rounded-[2rem] border border-white/5 backdrop-blur-md shadow-2xl transition-all scale-[0.65] origin-bottom sm:scale-[0.8] lg:scale-90">
            {state.playerHand.map((val) => (
              <Card 
                key={val} 
                value={val} 
                onClick={() => selectCard(val)} 
                disabled={phase !== 'selection' || state.gameOver}
                isSelected={state.playerCard === val}
              />
            ))}
            {state.playerHand.length === 0 && !state.gameOver && (
              <div className="text-slate-700 italic py-2 text-xs tracking-widest">FINAL TURN...</div>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
