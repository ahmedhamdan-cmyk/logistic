
import React from 'react';
import { Stats } from '../types';

interface Props {
  stats: Stats;
  extra?: {
      transit: number;
      remaining: number;
  };
}

const StatCards: React.FC<Props> = ({ stats, extra }) => {
  const cards = [
    { label: 'إجمالي المنفذ', value: stats.totalWeight, unit: 'طن', icon: 'fa-check-double', color: 'green' },
    { label: 'بضاعة بالطريق', value: extra?.transit || 0, unit: 'طن', icon: 'fa-truck-moving', color: 'blue' },
    { label: 'إجمالي المتبقي', value: extra?.remaining || 0, unit: 'طن', icon: 'fa-boxes', color: 'amber' },
    { label: 'عدد النقلات', value: stats.totalTrips, unit: 'نقلة', icon: 'fa-list-ol', color: 'indigo' },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-8">
      {cards.map((card, i) => (
        <div key={i} className={`bg-white p-4 md:p-6 rounded-3xl shadow-sm border-b-4 border-${card.color}-500 flex flex-col justify-between h-32 md:h-auto`}>
          <div className="flex justify-between items-start">
            <p className="text-[9px] md:text-[10px] text-gray-400 font-black uppercase tracking-widest">{card.label}</p>
            <div className={`w-7 h-7 md:w-10 md:h-10 bg-${card.color}-50 rounded-xl flex items-center justify-center text-${card.color}-600`}>
              <i className={`fas ${card.icon} text-xs md:text-lg`}></i>
            </div>
          </div>
          <div className="mt-2">
            <h3 className="text-lg md:text-2xl font-black text-gray-800">
              {card.value.toLocaleString()} 
              <span className="text-[10px] md:text-sm font-bold text-gray-400 mr-1">{card.unit}</span>
            </h3>
          </div>
        </div>
      ))}
    </div>
  );
};

export default StatCards;
