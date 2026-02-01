
import React, { useMemo } from 'react';
import { Release, TransportRecord } from '../types';

interface Props {
  releases: Release[];
  records: TransportRecord[];
  t: any;
  lang: string;
}

const SiteBalancesDashboard: React.FC<Props> = ({ releases, records, t, lang }) => {
  const consumptionMap = useMemo(() => {
    const map: Record<string, number> = {};
    records.forEach(rec => {
      const key = `${rec.unloadingSite}|||${rec.goodsType}|||${rec.orderNo}`;
      map[key] = (map[key] || 0) + Number(rec.weight || 0);
    });
    return map;
  }, [records]);

  const siteBalance = useMemo(() => {
    const balance: Record<string, { total: number; consumed: number; date: string }> = {};
    releases.forEach(rel => {
      if (!rel.siteName || !rel.orderNo) return;
      const key = `${rel.siteName}|||${rel.goodsType}|||${rel.orderNo}`;
      if (!balance[key]) {
        balance[key] = { 
          total: 0, 
          consumed: consumptionMap[key] || 0, 
          date: rel.date 
        };
      }
      balance[key].total += Number(rel.totalQuantity || 0);
    });
    return balance;
  }, [releases, consumptionMap]);

  // دالة لتنظيف وتنسيق التاريخ وإزالة الأجزاء الزائدة
  const formatDisplayDate = (dateStr: string) => {
    if (!dateStr) return '--';
    // نأخذ الجزء الأول فقط قبل حرف T أو المسافة لإزالة الوقت والرموز الزائدة
    const cleanDate = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr.split(' ')[0];
    return cleanDate;
  };

  return (
    <div className="bg-indigo-900 text-white p-8 rounded-[48px] shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-700 min-h-[500px]">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
        <div>
          <h3 className="text-2xl font-black mb-1 flex items-center gap-3">
            <i className="fas fa-chart-line text-green-400"></i>
            {t.siteBalancesTitle}
          </h3>
          <p className="text-indigo-300 text-xs font-bold uppercase tracking-widest">{t.siteBalancesSub}</p>
        </div>
        <div className="bg-white/10 px-6 py-3 rounded-2xl border border-white/10 backdrop-blur-sm">
          <span className="text-xs text-indigo-200 font-bold ml-2">{t.activeSitesCount}:</span>
          <span className="text-lg font-black">{Object.keys(siteBalance).length}</span>
        </div>
      </div>
      
      {Object.keys(siteBalance).length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-indigo-300 opacity-50">
          <i className="fas fa-box-open text-5xl mb-4"></i>
          <p className="font-bold">{t.noReleasesYet}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Object.entries(siteBalance).map(([key, entry]) => {
            const data = entry as { total: number; consumed: number; date: string };
            const [site, goods, order] = key.split('|||');
            const remaining = Math.max(0, data.total - data.consumed);
            const percentage = data.total > 0 ? Math.max(0, Math.min(100, (remaining / data.total) * 100)) : 0;
            
            return (
              <div key={key} className="bg-white/10 backdrop-blur-md border border-white/10 p-6 rounded-3xl hover:bg-white/15 transition-all group">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h4 className="font-black text-xl text-white group-hover:text-amber-300 transition-colors">{site}</h4>
                    <div className="flex flex-col gap-1.5 mt-2">
                      <span className="text-[10px] text-amber-200/80 font-black uppercase tracking-wider bg-white/5 px-2 py-0.5 rounded-lg w-fit">{t.orderPrefix}: {order}</span>
                      <span className="text-[10px] text-indigo-200 font-bold uppercase tracking-wider">{goods}</span>
                      {/* عرض التاريخ بحجم أكبر وتنسيق نظيف خالي من الرموز الزائدة */}
                      <span className="text-sm text-indigo-100 font-black uppercase tracking-wider flex items-center gap-2 mt-2">
                        <i className="far fa-calendar-alt text-amber-400"></i> 
                        {t.releaseDatePrefix}: <span className="text-amber-300 underline decoration-white/20 underline-offset-4">{formatDisplayDate(data.date)}</span>
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div className="flex justify-between items-end">
                    <span className="text-xs text-indigo-200 font-bold">{t.remainingNet}:</span>
                    <span className="font-mono font-black text-3xl text-white">
                      {remaining.toLocaleString()} <span className="text-xs font-normal opacity-60">{t.ton}</span>
                    </span>
                  </div>
                  
                  <div className="relative pt-1">
                    <div className="w-full bg-indigo-950/50 h-4 rounded-full overflow-hidden p-0.5">
                      <div className={`h-full rounded-full transition-all duration-1000 ${remaining > (data.total * 0.1) ? 'bg-gradient-to-l from-green-400 to-emerald-500' : 'bg-gradient-to-l from-red-400 to-rose-500'}`} style={{ width: `${percentage}%` }}></div>
                    </div>
                    <span className={`absolute -top-4 ${lang === 'ar' ? 'left-0' : 'right-0'} text-[10px] font-black text-white/40`}>{percentage.toFixed(0)}%</span>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/5 mt-2">
                    <div className="flex flex-col">
                      <span className="text-[9px] text-indigo-300 font-black uppercase tracking-widest">{t.totalRelease}</span>
                      <span className="font-bold text-sm">{data.total.toLocaleString()} {t.ton}</span>
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="text-[9px] text-indigo-300 font-black uppercase tracking-widest">{t.totalExecuted}</span>
                      <span className="font-bold text-sm">{data.consumed.toLocaleString()} {t.ton}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SiteBalancesDashboard;
