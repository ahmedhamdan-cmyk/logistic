
import React, { useState, useMemo } from 'react';
import { Release, TransportRecord } from '../types';

interface Props {
  releases: Release[];
  records: TransportRecord[];
}

const PeriodicReport: React.FC<Props> = ({ releases, records }) => {
  const [dateRange, setDateRange] = useState({
    from: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    to: new Date().toISOString().split('T')[0]
  });

  const reportData = useMemo(() => {
    const from = new Date(dateRange.from);
    const to = new Date(dateRange.to);
    to.setHours(23, 59, 59, 999);

    const periodReleases = releases.filter(r => {
      const d = new Date(r.date);
      return d >= from && d <= to;
    });

    const periodRecords = records.filter(r => {
      const d = new Date(r.date);
      return d >= from && d <= to;
    });

    const totalReleased = periodReleases.reduce((sum, r) => sum + (r.totalQuantity || 0), 0);
    const totalAdded = periodRecords.reduce((sum, r) => sum + (r.weight || 0), 0);
    const totalTrips = periodRecords.length;

    // Site breakdown
    const siteBreakdown: Record<string, { released: number; added: number; trips: number }> = {};
    
    periodReleases.forEach(r => {
      if (!siteBreakdown[r.siteName]) siteBreakdown[r.siteName] = { released: 0, added: 0, trips: 0 };
      siteBreakdown[r.siteName].released += (r.totalQuantity || 0);
    });

    periodRecords.forEach(r => {
      if (!siteBreakdown[r.unloadingSite]) siteBreakdown[r.unloadingSite] = { released: 0, added: 0, trips: 0 };
      siteBreakdown[r.unloadingSite].added += (r.weight || 0);
      siteBreakdown[r.unloadingSite].trips += 1;
    });

    return { totalReleased, totalAdded, totalTrips, siteBreakdown, periodReleases, periodRecords };
  }, [releases, records, dateRange]);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Date Picker Header */}
      <div className="bg-white p-6 rounded-[32px] shadow-sm border border-gray-100 flex flex-col md:flex-row items-center justify-between gap-6">
        <div>
          <h2 className="text-xl font-black text-gray-800">تقرير الأداء والكميات</h2>
          <p className="text-xs text-gray-400 font-bold uppercase mt-1">تحليل الإفراجات والإضافات للفترة المحددة</p>
        </div>
        <div className="flex flex-wrap items-center gap-4 bg-gray-50 p-2 rounded-2xl">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black text-gray-400 uppercase">من:</span>
            <input type="date" value={dateRange.from} onChange={e => setDateRange({...dateRange, from: e.target.value})} className="bg-white border-none text-xs font-bold p-2 rounded-xl shadow-sm outline-none" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black text-gray-400 uppercase">إلى:</span>
            <input type="date" value={dateRange.to} onChange={e => setDateRange({...dateRange, to: e.target.value})} className="bg-white border-none text-xs font-bold p-2 rounded-xl shadow-sm outline-none" />
          </div>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-amber-500 text-white p-6 rounded-[32px] shadow-xl shadow-amber-100 flex flex-col justify-between h-40">
          <div className="flex justify-between items-start">
            <span className="text-xs font-black uppercase tracking-widest">إجمالي الإفراجات</span>
            <i className="fas fa-file-contract text-amber-200/50 text-2xl"></i>
          </div>
          <div>
            <span className="text-3xl font-black">{reportData.totalReleased.toLocaleString()}</span>
            <span className="text-xs font-bold mr-2">طن</span>
          </div>
        </div>

        <div className="bg-indigo-600 text-white p-6 rounded-[32px] shadow-xl shadow-indigo-100 flex flex-col justify-between h-40">
          <div className="flex justify-between items-start">
            <span className="text-xs font-black uppercase tracking-widest">إجمالي الإضافات (المنفذ)</span>
            <i className="fas fa-truck-loading text-indigo-200/50 text-2xl"></i>
          </div>
          <div>
            <span className="text-3xl font-black">{reportData.totalAdded.toLocaleString()}</span>
            <span className="text-xs font-bold mr-2">طن</span>
          </div>
        </div>

        <div className="bg-green-600 text-white p-6 rounded-[32px] shadow-xl shadow-green-100 flex flex-col justify-between h-40">
          <div className="flex justify-between items-start">
            <span className="text-xs font-black uppercase tracking-widest">عدد النقلات المنفذة</span>
            <i className="fas fa-route text-green-200/50 text-2xl"></i>
          </div>
          <div>
            <span className="text-3xl font-black">{reportData.totalTrips.toLocaleString()}</span>
            <span className="text-xs font-bold mr-2">نقلة</span>
          </div>
        </div>
      </div>

      {/* Site Breakdown Table */}
      <div className="bg-white rounded-[32px] shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-50 bg-gray-50/30 flex justify-between items-center">
          <h3 className="font-black text-gray-800 flex items-center gap-2">
            <i className="fas fa-map-marked-alt text-indigo-500"></i>
            تحليل الكميات حسب الموقع
          </h3>
          <span className="text-[10px] text-gray-400 font-black uppercase">خلال الفترة المختارة</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead className="bg-gray-50 text-[10px] font-black text-gray-400 uppercase tracking-widest">
              <tr>
                <th className="px-6 py-4">الموقع</th>
                <th className="px-6 py-4">الكمية المفرجة</th>
                <th className="px-6 py-4">الكمية المضافة (المنفذ)</th>
                <th className="px-6 py-4">عدد النقلات</th>
                <th className="px-6 py-4">معدل الإنجاز</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 text-sm">
              {/* Added explicit type casting for rawData to resolve TypeScript "unknown" property access errors */}
              {Object.entries(reportData.siteBreakdown).map(([site, rawData]) => {
                const data = rawData as { released: number; added: number; trips: number };
                const completion = data.released > 0 ? (data.added / data.released) * 100 : 0;
                return (
                  <tr key={site} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 font-black text-gray-800">{site}</td>
                    <td className="px-6 py-4 font-bold text-amber-600">{data.released.toLocaleString()} طن</td>
                    <td className="px-6 py-4 font-bold text-indigo-600">{data.added.toLocaleString()} طن</td>
                    <td className="px-6 py-4 font-bold text-gray-600">{data.trips}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-gray-100 h-1.5 rounded-full overflow-hidden">
                          <div className="bg-green-500 h-full" style={{ width: `${Math.min(100, completion)}%` }}></div>
                        </div>
                        <span className="text-[10px] font-black text-gray-400">{completion.toFixed(1)}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {Object.keys(reportData.siteBreakdown).length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-300 italic font-bold">لا توجد بيانات للفترة المحددة</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Activity Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
        {/* Latest Releases in Period */}
        <div className="bg-white rounded-[32px] shadow-sm border border-gray-100 p-6">
          <h4 className="font-black text-gray-800 mb-6 flex items-center gap-2">
            <i className="fas fa-plus-circle text-amber-500"></i>
            الإفراجات (خلال الفترة)
          </h4>
          <div className="space-y-4 max-h-[400px] overflow-y-auto no-scrollbar">
            {reportData.periodReleases.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map((rel, i) => (
              <div key={i} className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100">
                <div>
                  <div className="text-xs font-black text-gray-800">{rel.siteName}</div>
                  <div className="text-[9px] text-gray-400 font-bold">{rel.date} | {rel.releaseNo}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-black text-amber-600">+{rel.totalQuantity} طن</div>
                  <div className="text-[9px] text-gray-400 font-bold uppercase">{rel.goodsType}</div>
                </div>
              </div>
            ))}
            {reportData.periodReleases.length === 0 && <p className="text-center text-gray-300 text-xs py-10">لا توجد إفراجات</p>}
          </div>
        </div>

        {/* Latest Additions in Period */}
        <div className="bg-white rounded-[32px] shadow-sm border border-gray-100 p-6">
          <h4 className="font-black text-gray-800 mb-6 flex items-center gap-2">
            <i className="fas fa-history text-indigo-500"></i>
            الإضافات المنفذة (خلال الفترة)
          </h4>
          <div className="space-y-4 max-h-[400px] overflow-y-auto no-scrollbar">
            {reportData.periodRecords.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map((rec, i) => (
              <div key={i} className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100">
                <div>
                  <div className="text-xs font-black text-gray-800">{rec.unloadingSite}</div>
                  <div className="text-[9px] text-gray-400 font-bold">{rec.date} | {rec.carNumber}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-black text-indigo-600">-{rec.weight} طن</div>
                  <div className="text-[9px] text-gray-400 font-bold uppercase">{rec.status}</div>
                </div>
              </div>
            ))}
            {reportData.periodRecords.length === 0 && <p className="text-center text-gray-300 text-xs py-10">لا توجد عمليات منفذة</p>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PeriodicReport;
