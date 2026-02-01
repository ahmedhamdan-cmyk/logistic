
import React from 'react';
import { Stats } from '../types';

interface Props {
  stats: Stats;
  t: any;
  extra?: {
      transit: number;
      stopped: number;
      remaining: number;
  };
}

const StatCards: React.FC<Props> = ({ stats, t, extra }) => {
  const cards = [
    { label: t.totalDone, value: stats.totalWeight, unit: t.ton, icon: 'fa-check-double', color: 'green' },
    { label: t.inTransit, value: extra?.transit || 0, unit: t.ton, icon: 'fa-truck-moving', color: 'blue' },
    { label: t.totalStopped, value: extra?.stopped || 0, unit: t.ton, icon: 'fa-pause-circle', color: 'red' },
    { label: t.remaining, value: extra?.remaining || 0, unit: t.ton, icon: 'fa-boxes', color: 'amber' },
    { label: t.tripsCount, value: stats.totalTrips, unit: t.trip, icon: 'fa-list-ol', color: 'indigo' },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4 mb-8">
      {cards.map((card, i) => (
        <div key={i} className={`bg-white p-4 md:p-5 rounded-3xl shadow-sm border-b-4 border-${card.color}-500 flex flex-col justify-between h-32 md:h-auto transition-transform hover:scale-[1.02]`}>
          <div className="flex justify-between items-start">
            <p className="text-[9px] md:text-[10px] text-gray-400 font-black uppercase tracking-widest">{card.label}</p>
            <div className={`w-7 h-7 md:w-9 md:h-9 bg-${card.color}-50 rounded-xl flex items-center justify-center text-${card.color}-600`}>
              <i className={`fas ${card.icon} text-xs md:text-base`}></i>
            </div>
          </div>
          <div className="mt-2">
            <h3 className="text-base md:text-xl font-black text-gray-800 break-words">
              {card.value.toLocaleString()} 
              <span className="text-[9px] md:text-xs font-bold text-gray-400 mr-1">{card.unit}</span>
            </h3>
          </div>
        </div>
      ))}
    </div>
  );
};

export default StatCards;
