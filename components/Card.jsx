
import React from 'react';
import { CARDS } from '../constants.js';

const Card = ({ value, isHidden, onClick, disabled, isLarge, isSelected }) => {
  if (value === null) {
    return (
      <div className={`
        ${isLarge ? 'w-32 h-48 lg:w-40 lg:h-60' : 'w-24 h-36'} 
        rounded-xl border-2 border-dashed border-slate-700 flex items-center justify-center
      `}>
        <span className="text-slate-700 font-bold opacity-30 tracking-widest">EMPTY</span>
      </div>
    );
  }

  const card = CARDS[value];

  if (isHidden) {
    return (
      <div className={`
        ${isLarge ? 'w-32 h-48 lg:w-40 lg:h-60' : 'w-24 h-36'} 
        bg-gradient-to-br from-slate-900 to-indigo-950
        rounded-xl border-2 border-indigo-500 shadow-[0_0_20px_rgba(99,102,241,0.3)]
        flex items-center justify-center overflow-hidden relative
      `}>
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_center,_white_1px,_transparent_1px)] bg-[size:10px_10px]"></div>
        <i className="fa-solid fa-crown text-4xl text-indigo-400/50"></i>
      </div>
    );
  }

  return (
    <button 
      onClick={!disabled ? onClick : undefined}
      disabled={disabled}
      className={`
        ${isLarge ? 'w-32 h-48 lg:w-40 lg:h-60' : 'w-24 h-36'} 
        ${card.color}
        ${!disabled ? 'cursor-pointer hover:-translate-y-2 hover:brightness-110 hover:shadow-2xl hover:shadow-white/10 active:scale-95' : ''}
        ${isSelected ? 'ring-4 ring-white -translate-y-4 brightness-125 z-10' : ''}
        rounded-xl border-2 border-white/20 shadow-xl transition-all duration-300
        flex flex-col items-center justify-between p-3 text-white relative overflow-hidden
      `}
    >
      <div className="absolute top-0 right-0 p-1 opacity-10">
        <i className={`fa-solid ${card.icon} text-6xl`}></i>
      </div>
      
      <div className="flex justify-between w-full items-start z-10">
        <span className="text-3xl font-bold font-orbitron drop-shadow-md">{value}</span>
        <i className={`fa-solid ${card.icon} text-lg`}></i>
      </div>
      
      <div className="text-center py-2 z-10">
        <p className="text-[10px] font-black uppercase tracking-widest mb-1 leading-none bg-black/20 rounded px-1">{card.effect}</p>
        <p className="text-[8px] leading-tight font-bold opacity-90 drop-shadow-sm">{card.description}</p>
      </div>

      <div className="w-full h-1.5 bg-white/30 rounded-full mt-auto z-10"></div>
    </button>
  );
};

export default Card;
