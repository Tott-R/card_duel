
import React from 'react';
import { CardData } from '../types';
import { CARDS } from '../constants';

interface CardProps {
  value: number | null;
  isHidden?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  isLarge?: boolean;
  isSelected?: boolean;
}

const Card: React.FC<CardProps> = ({ value, isHidden, onClick, disabled, isLarge, isSelected }) => {
  if (value === null) {
    return (
      <div className={`
        ${isLarge ? 'w-32 h-48' : 'w-24 h-36'} 
        rounded-xl border-2 border-dashed border-slate-700 flex items-center justify-center
      `}>
        <span className="text-slate-700 font-bold">空き</span>
      </div>
    );
  }

  const card = CARDS[value];

  if (isHidden) {
    return (
      <div className={`
        ${isLarge ? 'w-32 h-48' : 'w-24 h-36'} 
        bg-gradient-to-br from-indigo-900 to-slate-900
        rounded-xl border-2 border-indigo-500 shadow-lg shadow-indigo-500/20
        flex items-center justify-center overflow-hidden relative
      `}>
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white to-transparent"></div>
        <i className="fa-solid fa-crown text-3xl text-indigo-400 opacity-50"></i>
      </div>
    );
  }

  return (
    <div 
      onClick={!disabled ? onClick : undefined}
      className={`
        ${isLarge ? 'w-32 h-48' : 'w-24 h-36'} 
        ${card.color}
        ${!disabled ? 'cursor-pointer hover:-translate-y-2 hover:brightness-110 active:scale-95' : ''}
        ${isSelected ? 'ring-4 ring-white -translate-y-4 brightness-125' : ''}
        rounded-xl border-2 border-white/20 shadow-xl transition-all duration-200
        flex flex-col items-center justify-between p-2 text-white relative overflow-hidden
      `}
    >
      <div className="absolute top-0 right-0 p-1 opacity-20">
        <i className={`fa-solid ${card.icon} text-4xl`}></i>
      </div>
      
      <div className="flex justify-between w-full items-start">
        <span className="text-2xl font-bold font-orbitron">{value}</span>
        <i className={`fa-solid ${card.icon} text-sm`}></i>
      </div>
      
      <div className="text-center py-1">
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1 leading-none">{card.effect}</p>
        <p className="text-[8px] leading-tight opacity-90">{card.description}</p>
      </div>

      <div className="w-full h-1 bg-white/20 rounded-full mt-auto"></div>
    </div>
  );
};

export default Card;
