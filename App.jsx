
import React, { useState, useCallback, useRef } from 'react';
import { CARDS, INITIAL_LIFE, MAX_CARDS } from './constants.js';
import Card from './components/Card.js';

const useSoundEffects = () => {
  const audioCtx = useRef(null);
  const [isMuted, setIsMuted] = useState(false);

  const initAudio = () => {
    if (!audioCtx.current) {
      audioCtx.current = new (window.AudioContext || window.webkitAudioContext)();
    }
  };

  const playTone = (freq, type, duration, volume = 0.1) => {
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

const App = () => {
  const { sounds, isMuted, setIsMuted } = useSoundEffects();
  const [state, setState] = useState({
    playerLife: INITIAL_LIFE,
    cpuLife: INITIAL_LIFE,
    playerHand: Array.from({ length: MAX_CARDS }, (_, i) => i + 1),
    cpuHand: Array.from({ length: MAX_CARDS }, (_, i) => i + 1),
    playerCard: null,
    cpuCard: null,
    turn: 1,
    gameOver: false,
    winner: null,
    playerBuffs: { powerAdd: 0, nextTurnAdd: 0, opponentDebuff: 0 },
    cpuBuffs: { powerAdd: 0, nextTurnAdd: 0, opponentDebuff: 0 }
  });

  const [phase, setPhase] = useState('selection');
  const [roundResult, setRoundResult] = useState(null);
  const [animating, setAnimating] = useState(false);
  const [activeEffect, setActiveEffect] = useState(null);
  const [isRulesOpen, setIsRulesOpen] = useState(false);

  const showEffect = (text) => {
    setActiveEffect(text);
    setTimeout(() => setActiveEffect(null), 1500);
  };

  const finishGame = (pLife, cLife) => {
    let winStatus = 'draw';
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

  const handleBattle = useCallback(async (pCard, cCard) => {
    setPhase('battle');
    setAnimating(true);
    setRoundResult(null);
    
    await new Promise(r => setTimeout(r, 800));
    sounds.reveal();

    let pLifeChange = 0;
    let cLifeChange = 0;

    const pEffectActive = cCard !== 7 && cCard !== 2;
    const cEffectActive = pCard !== 7 && pCard !== 2;

    if (pCard === 7 || pCard === 2) sounds.negate();
    if (cCard === 7 || cCard === 2) sounds.negate();

    if (pCard === 5 && pEffectActive) {
      pLifeChange += 1;
      showEffect("ライフ回復 +1");
      sounds.heal();
    }
    if (cCard === 5 && cEffectActive) {
      cLifeChange += 1;
      sounds.heal();
    }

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

    const isForcedDraw = (pCard === 2 && pEffectActive) || (cCard === 2 && cEffectActive);
    const isReversed = (pCard === 6 && pEffectActive) || (cCard === 6 && cEffectActive);

    if (isReversed) showEffect("強さ反転中");

    let winner = 'draw';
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

    if (finalPlayerLife <= 0 || finalCpuLife <= 0) {
      finishGame(finalPlayerLife, finalCpuLife);
    }

    setAnimating(false);
    setPhase('result');
  }, [state.playerBuffs, state.cpuBuffs, state.playerLife, state.cpuLife, sounds]);

  const selectCard = (value) => {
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
          <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl" onClick={() => setIsRulesOpen(false)}></div>
          <div className="relative w-full max-w-2xl bg-slate-900/80 rounded-[2.5rem] border border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-white/5 flex justify-between items-center bg-indigo-950/20">
              <h2 className="text-2xl font-bold font-orbitron text-indigo-400">遊び方 & カード効果</h2>
              <button onClick={() => setIsRulesOpen(false)} className="text-slate-400 hover:text-white transition-colors p-2">
                <i className="fa-solid fa-xmark text-3xl"></i>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-8 scrollbar-hide">
              <section>
                <h3 className="text-xs font-black text-slate-500 uppercase tracking-[0.3em] mb-4 border-l-4 border-indigo-500 pl-3">基本ルール</h3>
                <ul className="text-sm text-slate-300 space-y-3 font-medium">
                  <li className="flex items-start gap-3">
                    <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full mt-1.5 shrink-0"></span>
                    1対1のカードバトル。初期ライフは5。相手のライフを0にするか、全ターン終了時にライフが多い方が勝ち。
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full mt-1.5 shrink-0"></span>
                    1ターンに1枚ずつカードを出し、数字が大きい方が勝利。
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full mt-1.5 shrink-0"></span>
                    勝利すると基本ダメージとして相手のライフを1削ります。
                  </li>
                </ul>
              </section>
              <section>
                <h3 className="text-xs font-black text-slate-500 uppercase tracking-[0.3em] mb-4 border-l-4 border-indigo-500 pl-3">全カードリスト</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {Object.values(CARDS).map((card) => (
                    <div key={card.value} className={`${card.color} bg-opacity-20 border border-white/10 rounded-2xl p-3 flex gap-4 items-center`}>
                      <div className={`w-12 h-12 ${card.color} rounded-xl flex items-center justify-center text-xl shrink-0 shadow-lg`}>
                        <i className={`fa-solid ${card.icon}`}></i>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="font-orbitron font-black text-white text-lg">{card.value}</span>
                          <span className="text-[10px] font-black text-white/80 bg-black/20 rounded px-1">{card.effect}</span>
                        </div>
                        <p className="text-[10px] text-slate-300 leading-snug font-medium">{card.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
            <div className="p-6 bg-slate-900/50 border-t border-white/5">
              <button 
                onClick={() => setIsRulesOpen(false)}
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-2xl transition-all active:scale-95 shadow-lg shadow-indigo-500/20 uppercase tracking-widest"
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
          <div className="bg-indigo-600/95 backdrop-blur-md text-white px-10 py-5 rounded-3xl font-black shadow-[0_0_50px_rgba(99,102,241,0.5)] border-2 border-white/30 text-3xl whitespace-nowrap tracking-wider uppercase font-orbitron">
            {activeEffect}
          </div>
        </div>
      )}

      {/* ヘッダー */}
      <header className="w-full max-w-4xl flex justify-between items-center mb-1 lg:mb-4 bg-slate-900/60 p-3 lg:p-4 rounded-[2rem] border border-white/5 backdrop-blur-md shadow-2xl shrink-0">
        <div className="flex flex-col">
          <h1 className="text-xl lg:text-2xl font-orbitron font-black text-indigo-400 tracking-tighter drop-shadow-[0_0_10px_rgba(99,102,241,0.5)]">DUAL CARD</h1>
          <div className="flex items-center gap-6 mt-1">
            <span className="text-[10px] text-slate-500 font-black uppercase tracking-[0.2em]">TURN {state.turn}</span>
            <div className="flex items-center gap-6">
              <button onClick={() => setIsMuted(!isMuted)} className="text-slate-400 hover:text-white transition-all transform hover:scale-110 active:scale-90" aria-label="Toggle Sound">
                <i className={`fa-solid ${isMuted ? 'fa-volume-xmark' : 'fa-volume-high'} text-3xl`}></i>
              </button>
              <button onClick={() => setIsRulesOpen(true)} className="text-slate-400 hover:text-white transition-all transform hover:scale-110 active:scale-90" aria-label="How to Play">
                <i className="fa-solid fa-circle-question text-3xl"></i>
              </button>
            </div>
          </div>
        </div>
        <div className="flex gap-4 lg:gap-8 items-center">
          <div className="flex flex-col items-end">
            <span className="text-[10px] text-indigo-400 font-black uppercase tracking-widest mb-1">Player</span>
            <div className="flex gap-1 items-center">
              <div className="flex gap-1">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className={`h-3 w-1.5 lg:w-2 rounded-full transition-all duration-500 ${i < state.playerLife ? 'bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.8)]' : 'bg-slate-800'}`}></div>
                ))}
              </div>
              <span className="ml-2 font-orbitron text-xl font-bold text-indigo-400 leading-none">{state.playerLife}</span>
            </div>
          </div>
          <div className="text-2xl font-black text-slate-800 font-orbitron italic">VS</div>
          <div className="flex flex-col items-start">
            <span className="text-[10px] text-rose-400 font-black uppercase tracking-widest mb-1">CPU</span>
            <div className="flex gap-1 items-center">
              <span className="mr-2 font-orbitron text-xl font-bold text-rose-400 leading-none">{state.cpuLife}</span>
              <div className="flex gap-1">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className={`h-3 w-1.5 lg:w-2 rounded-full transition-all duration-500 ${i < state.cpuLife ? 'bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.8)]' : 'bg-slate-800'}`}></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* バトルフィールド */}
      <main className="flex-1 w-full max-w-6xl flex flex-col items-center justify-center overflow-hidden relative">
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-indigo-950/10 via-slate-950/50 to-rose-950/10 rounded-[3rem] border border-white/5 p-4 lg:p-8 relative overflow-hidden shadow-inner">
          
          {/* 背景のグリッド */}
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[linear-gradient(to_right,#808080_1px,transparent_1px),linear-gradient(to_bottom,#808080_1px,transparent_1px)] bg-[size:40px_40px]"></div>

          <div className="flex gap-6 lg:gap-24 items-center justify-center scale-90 lg:scale-100 z-10">
            <div className="flex flex-col items-center gap-4">
              <div className="px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/20">
                <span className="text-[10px] font-black text-rose-500/80 uppercase tracking-widest">CPU UNIT</span>
              </div>
              <div className={`transition-all duration-700 ${animating ? 'scale-110 rotate-6 translate-y-2' : ''}`}>
                <Card value={state.cpuCard} isHidden={phase === 'selection'} isLarge />
              </div>
            </div>

            <div className="flex flex-col items-center justify-center relative w-24 h-24 lg:w-48 lg:h-48">
              {roundResult ? (
                <div className={`absolute inset-0 flex items-center justify-center animate-in zoom-in duration-500 font-orbitron font-black text-4xl lg:text-7xl drop-shadow-[0_0_20px_rgba(0,0,0,0.5)] tracking-tighter
                  ${roundResult === 'WIN' ? 'text-indigo-400' : roundResult === 'LOSE' ? 'text-rose-500' : 'text-slate-400'}`}>
                  {roundResult}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4 opacity-10">
                  <div className="h-10 lg:h-20 w-[2px] bg-gradient-to-t from-slate-500 to-transparent"></div>
                  <span className="text-3xl lg:text-5xl font-black text-slate-500 italic tracking-[0.3em] font-orbitron">CORE</span>
                  <div className="h-10 lg:h-20 w-[2px] bg-gradient-to-b from-slate-500 to-transparent"></div>
                </div>
              )}
            </div>

            <div className="flex flex-col items-center gap-4">
              <div className="px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20">
                <span className="text-[10px] font-black text-indigo-500/80 uppercase tracking-widest">PLAYER UNIT</span>
              </div>
              <div className={`transition-all duration-700 ${animating ? 'scale-110 -rotate-6 translate-y-2' : ''}`}>
                <Card value={state.playerCard} isLarge />
              </div>
            </div>
          </div>

          {/* 操作UIエリア */}
          <div className="mt-8 lg:mt-12 h-16 lg:h-24 flex items-center justify-center z-20">
            {phase === 'result' && !state.gameOver && (
              <button 
                onClick={nextTurn}
                className="px-10 lg:px-16 py-4 lg:py-5 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-[2rem] shadow-2xl shadow-indigo-500/40 transition-all hover:scale-105 active:scale-95 flex items-center gap-4 group text-lg lg:text-xl border-b-4 border-indigo-800 active:border-b-0 uppercase tracking-widest font-orbitron"
              >
                PROCEED
                <i className="fa-solid fa-chevron-right transition-transform group-hover:translate-x-2"></i>
              </button>
            )}
            {phase === 'battle' && animating && (
              <div className="flex gap-4 items-center">
                <div className="w-3 h-3 bg-indigo-500 rounded-full animate-ping"></div>
                <span className="text-xs font-black text-indigo-400 uppercase tracking-[0.5em] animate-pulse">CALCULATING DATA...</span>
                <div className="w-3 h-3 bg-indigo-500 rounded-full animate-ping [animation-delay:-0.3s]"></div>
              </div>
            )}
          </div>
        </div>

        {/* ゲームオーバー・オーバーレイ */}
        {state.gameOver && (
          <div className="absolute inset-0 z-[100] flex items-center justify-center bg-slate-950/90 backdrop-blur-xl animate-in fade-in duration-700 p-6">
            <div className="flex flex-col items-center animate-in zoom-in slide-in-from-bottom-20 duration-700 text-center max-w-lg w-full">
              <span className="text-xs font-black text-slate-500 uppercase tracking-[0.8em] mb-4">DUEL TERMINATED</span>
              <h2 className={`text-6xl lg:text-9xl font-orbitron font-black mb-12 drop-shadow-[0_0_30px_rgba(255,255,255,0.1)]
                ${state.winner === 'player' ? 'text-indigo-400' : state.winner === 'cpu' ? 'text-rose-500' : 'text-slate-400'}`}>
                {state.winner === 'player' ? 'VICTORY' : state.winner === 'cpu' ? 'DEFEAT' : 'STALEMATE'}
              </h2>
              
              <div className="grid grid-cols-2 gap-px bg-white/5 p-px rounded-[3rem] border border-white/10 mb-12 w-full overflow-hidden">
                <div className="bg-slate-900/80 p-8">
                  <p className="text-xs text-indigo-400 font-black uppercase tracking-widest mb-2">USER LIFE</p>
                  <p className="text-6xl font-orbitron font-bold">{state.playerLife}</p>
                </div>
                <div className="bg-slate-900/80 p-8">
                  <p className="text-xs text-rose-400 font-black uppercase tracking-widest mb-2">CPU LIFE</p>
                  <p className="text-6xl font-orbitron font-bold">{state.cpuLife}</p>
                </div>
              </div>

              <button 
                onClick={resetGame}
                className="w-full py-6 lg:py-8 bg-white text-slate-950 font-black rounded-[2.5rem] transition-all hover:scale-105 active:scale-95 shadow-[0_20px_60px_rgba(255,255,255,0.1)] tracking-[0.5em] text-2xl font-orbitron uppercase border-b-8 border-slate-300 active:border-b-0"
              >
                REBOOT
              </button>
            </div>
          </div>
        )}
      </main>

      {/* 手札セクション */}
      <footer className="w-full mt-2 lg:mt-4 flex flex-col items-center shrink-0">
        <div className="text-[10px] font-black text-slate-700 uppercase tracking-[0.5em] mb-2 flex items-center gap-4">
          <div className="h-[1px] w-12 bg-slate-900"></div>
          COMMAND HAND
          <div className="h-[1px] w-12 bg-slate-900"></div>
        </div>
        <div className="w-full max-w-[1400px] flex justify-center px-4 pb-4">
          <div className="flex flex-wrap justify-center gap-2 lg:gap-4 p-4 lg:p-6 bg-slate-900/30 rounded-[3rem] border border-white/5 backdrop-blur-md shadow-inner transition-all scale-[0.7] origin-bottom sm:scale-[0.85] lg:scale-100">
            {state.playerHand.length > 0 ? (
              state.playerHand.map((val) => (
                <Card 
                  key={val} 
                  value={val} 
                  onClick={() => selectCard(val)} 
                  disabled={phase !== 'selection' || state.gameOver}
                  isSelected={state.playerCard === val}
                />
              ))
            ) : !state.gameOver ? (
              <div className="text-slate-600 font-black italic py-6 uppercase tracking-[0.5em] animate-pulse">
                Final Protocol Engaged...
              </div>
            ) : null}
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
