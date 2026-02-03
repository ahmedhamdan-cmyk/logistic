
import React, { useMemo } from 'react';
import { Release, TransportRecord } from '../types';

interface Props {
  releases: Release[];
  records: TransportRecord[];
  t: any;
  lang: string;
}

interface BalanceItem {
  total: number;
  consumed: number;
  site: string;
  order: string;
  goods: string;
  date: string;
}

const SiteBalancesDashboard: React.FC<Props> = ({ releases, records, t }) => {
  const balances = useMemo(() => {
    const consumption: Record<string, number> = {};
    records.forEach(r => {
      // تحويل القيم إلى نصوص لتجنب خطأ trim()
      const site = String(r.unloadingSite || '').trim();
      const order = String(r.orderNo || '').trim();
      const key = `${site}||${order}`;
      consumption[key] = (consumption[key] || 0) + Number(r.weight || 0);
    });

    const bal: Record<string, BalanceItem> = {};
    releases.forEach(rel => {
      const site = String(rel.siteName || '').trim();
      const order = String(rel.orderNo || '').trim();
      const key = `${site}||${order}`;
      
      if (!bal[key]) {
        bal[key] = { 
          total: 0, 
          consumed: consumption[key] || 0, 
          site: site, 
          order: order,
          goods: String(rel.goodsType || ''),
          date: String(rel.date || '').split('T')[0]
        };
      } else {
        // في حال وجود أكثر من إفراج لنفس الموقع وأمر التوريد، نجمع الكميات
        // ونبقي على تاريخ أحدث إفراج تم تسجيله
        if (new Date(rel.date) > new Date(bal[key].date)) {
            bal[key].date = String(rel.date || '').split('T')[0];
        }
      }
      bal[key].total += Number(rel.totalQuantity || 0);
    });

    // تصفية العناصر التي نفذ رصيدها بالكامل (اختياري، يفضل إظهارها إذا كانت النسبة أقل من 100%)
    return (Object.values(bal) as BalanceItem[]).filter(item => (item.total - item.consumed) > 0);
  }, [releases, records]);

  return (
    <div className="bg-[#0f172a] text-white p-6 md:p-10 rounded-[40px] shadow-2xl min-h-[500px] border border-white/5 relative overflow-hidden">
      {/* تأثيرات جمالية للخلفية */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-[100px] -mr-32 -mt-32"></div>
      
      <div className="flex flex-col md:flex-row items-center justify-between mb-16 relative z-10 gap-6">
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 bg-white/5 rounded-3xl flex items-center justify-center border border-white/10 shadow-2xl">
            <i className="fas fa-layer-group text-3xl text-emerald-400"></i>
          </div>
          <div className="text-right">
            <h3 className="text-4xl md:text-5xl font-black tracking-tight mb-2">موقف أرصدة المواقع</h3>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-[0.4em]">متابعة فورية للكميات المتبقية وتواريخ الإفراج</p>
          </div>
        </div>
        <div className="bg-white/5 px-6 py-3 rounded-2xl border border-white/5 flex items-center gap-3">
            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-300">مزامنة البيانات نشطة</span>
        </div>
      </div>

      {balances.length === 0 ? (
        <div className="h-96 flex flex-col items-center justify-center text-slate-600 relative z-10">
          <i className="fas fa-box-open text-6xl mb-4 opacity-20"></i>
          <p className="font-black text-2xl text-slate-400">لا توجد أرصدة متاحة حالياً</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8 relative z-10">
          {balances.map((b, i) => {
            const remaining = Math.max(0, b.total - b.consumed);
            const progress = b.total > 0 ? ((b.consumed) / b.total) * 100 : 0;
            
            return (
              <div key={i} className="group bg-[#1e293b]/40 backdrop-blur-2xl border border-white/5 p-8 md:p-10 rounded-[45px] hover:border-emerald-500/30 transition-all duration-500 shadow-2xl flex flex-col justify-between min-h-[340px]">
                <div className="flex justify-between items-start mb-8">
                  <div className="space-y-3">
                    <h4 className="text-4xl font-black text-amber-400 group-hover:text-amber-300 transition-colors">{b.site}</h4>
                    <div className="flex flex-col gap-2">
                      <div className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-2">
                        <i className="fas fa-file-contract text-[10px] opacity-40"></i>
                        أمر توريد: {b.order}
                      </div>
                      <div className="text-[11px] font-black text-emerald-400 tracking-widest flex items-center gap-2">
                        <i className="fas fa-leaf text-[10px] opacity-60"></i>
                        {b.goods}
                      </div>
                      {/* عرض تاريخ الإفراج المضاف حديثاً */}
                      <div className="text-[11px] font-black text-indigo-400 tracking-widest flex items-center gap-2 mt-1">
                        <i className="fas fa-calendar-alt text-[10px] opacity-60"></i>
                        إفراج بتاريخ: {b.date}
                      </div>
                    </div>
                  </div>
                  <div className="text-left bg-black/40 p-5 rounded-[28px] border border-white/5 min-w-[130px] shadow-inner">
                    <p className="text-[10px] font-black text-slate-500 uppercase mb-2">المتبقي</p>
                    <div className="flex items-baseline justify-end gap-1.5">
                      <span className="text-4xl font-black text-white">{remaining.toLocaleString()}</span>
                      <span className="text-[10px] font-bold text-slate-500 uppercase">طن</span>
                    </div>
                  </div>
                </div>
                
                <div className="space-y-6">
                  <div className="relative w-full bg-slate-900/80 h-3 rounded-full overflow-hidden border border-white/5">
                    <div 
                        className="absolute top-0 right-0 h-full bg-gradient-to-l from-emerald-400 to-emerald-600 rounded-full transition-all duration-1000 shadow-[0_0_15px_rgba(52,211,153,0.3)]" 
                        style={{ width: `${Math.min(100, progress)}%` }}
                    ></div>
                  </div>
                  <div className="flex justify-between items-center px-2">
                    <div className="flex flex-col">
                        <span className="text-[9px] font-black text-slate-500 uppercase mb-1">المنفذ فعلياً</span>
                        <span className="text-sm font-black text-emerald-400">{b.consumed.toLocaleString()} طن</span>
                    </div>
                    <div className="flex flex-col text-left">
                        <span className="text-[9px] font-black text-slate-500 uppercase mb-1">إجمالي الإفراج</span>
                        <span className="text-sm font-black text-slate-300">{b.total.toLocaleString()} طن</span>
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
