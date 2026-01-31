
import React, { useMemo } from 'react';
import { Release, TransportRecord } from '../types';

interface Props {
  releases: Release[];
  records: TransportRecord[];
}

const SiteBalancesDashboard: React.FC<Props> = ({ releases, records }) => {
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

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '--';
    try {
      // التعامل مع ISO strings أو التواريخ العادية
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return date.toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit' });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="bg-indigo-900 text-white p-8 rounded-[48px] shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-700 min-h-[500px]">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
        <div>
          <h3 className="text-2xl font-black mb-1 flex items-center gap-3">
            <i className="fas fa-chart-line text-green-400"></i>
            موقف أرصدة المواقع
          </h3>
          <p className="text-indigo-300 text-xs font-bold uppercase tracking-widest mr-10">تحليل فوري للكميات المتبقية حسب أوامر التوريد</p>
        </div>
        <div className="bg-white/10 px-6 py-3 rounded-2xl border border-white/10 backdrop-blur-sm">
          <span className="text-xs text-indigo-200 font-bold ml-2">عدد المواقع النشطة:</span>
          <span className="text-lg font-black">{Object.keys(siteBalance).length}</span>
        </div>
      </div>
      
      {Object.keys(siteBalance).length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-indigo-300 opacity-50">
          <i className="fas fa-box-open text-5xl mb-4"></i>
          <p className="font-bold">لا يوجد إفراجات مسجلة حالياً</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Object.entries(siteBalance).map(([key, entry]) => {
            const data = entry as { total: number; consumed: number; date: string };
            const parts = key.split('|||');
            const site = parts[0] || 'غير محدد';
            const goods = parts[1] || 'غير محدد';
            const order = parts[2] || 'غير محدد';
            
            const remaining = Math.max(0, data.total - data.consumed);
            const percentage = data.total > 0 ? Math.max(0, Math.min(100, (remaining / data.total) * 100)) : 0;
            
            return (
              <div key={key} className="bg-white/10 backdrop-blur-md border border-white/10 p-6 rounded-3xl hover:bg-white/15 transition-all group">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h4 className="font-black text-xl text-white group-hover:text-amber-300 transition-colors">{site}</h4>
                    <div className="flex flex-col gap-1 mt-2">
                      <span className="text-[10px] text-amber-200/80 font-black uppercase tracking-wider bg-white/5 px-2 py-0.5 rounded-lg w-fit">أمر توريد: {order}</span>
                      <span className="text-[10px] text-indigo-200 font-bold uppercase tracking-wider">{goods}</span>
                      <span className="text-[10px] text-indigo-300/80 font-bold uppercase tracking-wider flex items-center gap-1 mt-1">
                        <i className="far fa-calendar-alt text-[8px]"></i>
                        إفراج بتاريخ: {formatDate(data.date)}
                      </span>
                    </div>
                  </div>
                  <div className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase shadow-lg ${remaining > (data.total * 0.1) ? 'bg-green-500 text-white' : 'bg-red-500 text-white animate-pulse'}`}>
                    {remaining > 0 ? 'رصيد متاح' : 'رصيد منتهي'}
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div className="flex justify-between items-end">
                    <span className="text-xs text-indigo-200 font-bold">المتبقي الصافي:</span>
                    <span className="font-mono font-black text-3xl text-white">
                      {remaining.toLocaleString()} <span className="text-xs font-normal opacity-60">طن</span>
                    </span>
                  </div>
                  
                  <div className="relative pt-1">
                    <div className="w-full bg-indigo-950/50 h-4 rounded-full overflow-hidden p-0.5 border border-white/5">
                      <div className={`h-full rounded-full transition-all duration-1000 ${remaining > (data.total * 0.1) ? 'bg-gradient-to-l from-green-400 to-emerald-500' : 'bg-gradient-to-l from-red-400 to-rose-500'}`} style={{ width: `${percentage}%` }}></div>
                    </div>
                    <span className="absolute -top-4 left-0 text-[10px] font-black text-white/40">{percentage.toFixed(0)}%</span>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/5 mt-2">
                    <div className="flex flex-col">
                      <span className="text-[9px] text-indigo-300 font-black uppercase tracking-widest">إجمالي الإفراج</span>
                      <span className="font-bold text-sm">{data.total.toLocaleString()} طن</span>
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="text-[9px] text-indigo-300 font-black uppercase tracking-widest">إجمالي المنفذ</span>
                      <span className="font-bold text-sm">{data.consumed.toLocaleString()} طن</span>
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
