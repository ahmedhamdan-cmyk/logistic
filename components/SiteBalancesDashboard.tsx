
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
      const site = r.unloadingSite || '';
      const order = r.orderNo || '';
      const key = `${site.trim()}||${order.trim()}`;
      consumption[key] = (consumption[key] || 0) + Number(r.weight || 0);
    });

    const bal: Record<string, BalanceItem> = {};
    releases.forEach(rel => {
      const site = (rel.siteName || '').trim();
      const order = (rel.orderNo || '').trim();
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
        // نأخذ أحدث تاريخ متاح في المجموعة
        if (new Date(rel.date) > new Date(bal[key].date)) {
          bal[key].date = String(rel.date || '').split('T')[0];
        }
      }
      bal[key].total += Number(rel.totalQuantity || 0);
    });

    // تحويل الكائن إلى مصفوفة وتصفية العناصر التي نفذ رصيدها بالكامل
    return (Object.values(bal) as BalanceItem[]).filter(item => (item.total - item.consumed) > 0);
  }, [releases, records]);

  return (
    <div className="bg-[#0f172a] text-white p-6 md:p-10 rounded-[40px] shadow-2xl min-h-[500px] border border-white/5 relative overflow-hidden">
      {/* تأثير خلفية إضافي */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-[120px] -mr-48 -mt-48"></div>
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-[100px] -ml-32 -mb-32"></div>
      
      <div className="flex flex-col md:flex-row items-center justify-between mb-16 relative z-10 gap-6">
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 bg-white/5 rounded-3xl flex items-center justify-center border border-white/10 shadow-2xl">
            <i className="fas fa-layer-group text-3xl text-emerald-400"></i>
          </div>
          <div className="text-right md:text-right text-center">
            <h3 className="text-4xl md:text-5xl font-black tracking-tight mb-2">موقف أرصدة المواقع</h3>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-[0.4em]">{t.siteBalancesSub}</p>
          </div>
        </div>
        
        <div className="bg-white/5 border border-white/10 px-8 py-4 rounded-[24px] flex items-center gap-3 backdrop-blur-md">
          <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
          <span className="text-[11px] font-black text-slate-300 uppercase tracking-widest">تحديث تلقائي مفعل</span>
        </div>
      </div>

      {balances.length === 0 ? (
        <div className="h-96 flex flex-col items-center justify-center text-slate-600 relative z-10">
          <div className="w-24 h-24 bg-white/5 rounded-full flex items-center justify-center mb-8 border border-white/5">
            <i className="fas fa-box-open text-4xl opacity-20"></i>
          </div>
          <p className="font-black text-2xl text-slate-400">لا توجد أرصدة متاحة حالياً</p>
          <p className="text-xs mt-3 opacity-40 uppercase tracking-widest font-bold">تم تنفيذ كافة الإفراجات المسجلة أو لا توجد بيانات</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8 relative z-10">
          {balances.map((b, i) => {
            const remaining = Math.max(0, b.total - b.consumed);
            const progress = b.total > 0 ? ((b.consumed) / b.total) * 100 : 0;
            
            return (
              <div key={i} className="group bg-[#1e293b]/40 backdrop-blur-2xl border border-white/5 p-8 md:p-10 rounded-[45px] hover:border-emerald-500/30 transition-all duration-500 hover:translate-y-[-6px] shadow-2xl flex flex-col justify-between min-h-[300px]">
                <div className="flex justify-between items-start mb-10">
                  <div className="space-y-2">
                    <h4 className="text-4xl font-black text-amber-400 group-hover:text-amber-300 transition-colors">{b.site}</h4>
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-2 text-[11px] font-black text-slate-400 uppercase tracking-wider">
                        <i className="fas fa-tag text-[9px] opacity-50"></i>
                        أمر توريد: {b.order}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-black text-emerald-500/90 uppercase tracking-widest">
                        <i className="fas fa-leaf text-[9px]"></i>
                        {b.goods}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-black text-indigo-400 uppercase tracking-widest mt-1">
                        <i className="fas fa-calendar-alt text-[9px]"></i>
                        بتاريخ: {b.date}
                      </div>
                    </div>
                  </div>
                  
                  <div className="text-left bg-black/40 p-5 rounded-[28px] border border-white/5 min-w-[120px] shadow-inner">
                    <p className="text-[10px] font-black text-slate-500 uppercase mb-2 tracking-tighter">الرصيد المتبقي</p>
                    <div className="flex items-baseline justify-end gap-1.5">
                      <span className="text-4xl font-black text-white">{remaining.toLocaleString()}</span>
                      <span className="text-[11px] font-bold text-slate-500">طن</span>
                    </div>
                  </div>
                </div>
                
                <div className="space-y-6">
                  <div className="relative w-full bg-slate-900/80 h-3 rounded-full overflow-hidden border border-white/5">
                    <div 
                      className="absolute top-0 right-0 h-full bg-gradient-to-l from-emerald-400 to-emerald-600 rounded-full transition-all duration-1000 shadow-[0_0_20px_rgba(16,185,129,0.4)]" 
                      style={{ width: `${Math.min(100, progress)}%` }}
                    ></div>
                  </div>
                  
                  <div className="flex justify-between items-center px-2">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">المنفذ فعلياً</span>
                      <span className="text-sm font-black text-emerald-400">{b.consumed.toLocaleString()} طن</span>
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">الإجمالي المعتمد</span>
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
