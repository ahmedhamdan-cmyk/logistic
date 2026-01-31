
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { transportService } from './firebase';
import { TransportRecord, OperationStatus, MasterData, Release } from './types';
import TransportForm from './components/TransportForm';
import StatCards from './components/StatCards';
import MasterDataUpload from './components/MasterDataUpload';
import ReleasesManager from './components/ReleasesManager';
import SiteBalancesDashboard from './components/SiteBalancesDashboard';
import PeriodicReport from './components/PeriodicReport';
import { exportToExcel } from './utils/excelExport';

type ViewType = 'home' | 'dashboard' | 'add' | 'releases' | 'reports' | 'settings';

const App: React.FC = () => {
  const [records, setRecords] = useState<TransportRecord[]>([]);
  const [releases, setReleases] = useState<Release[]>([]);
  const [masterData, setMasterData] = useState<MasterData>({ 
    drivers: [], cars: [], loadingSites: [], unloadingSites: [], goodsTypes: [], orderNumbers: [], contractors: []
  });
  const [activeTab, setActiveTab] = useState<ViewType>('home');
  const [filter, setFilter] = useState({ car: '', driver: '', date: '', goods: '', status: '' });
  const [isQuickStatusEnabled, setIsQuickStatusEnabled] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchFromServer = useCallback(async () => {
    setIsRefreshing(true);
    setErrorMsg(null);
    try {
      const data = await transportService.getAllData();
      if (data) {
        setRecords(data.transports || []);
        setReleases(data.releases || []);
        if (data.masterData) setMasterData(data.masterData);
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchFromServer();
    const interval = setInterval(fetchFromServer, 300000); 
    return () => clearInterval(interval);
  }, [fetchFromServer]);

  const filteredRecords = useMemo(() => {
    return records.filter(rec => {
      return (
        (!filter.car || String(rec.carNumber).includes(filter.car)) &&
        (!filter.driver || String(rec.driverName).includes(filter.driver)) &&
        (!filter.date || String(rec.date).includes(filter.date)) &&
        (!filter.goods || String(rec.goodsType).includes(filter.goods)) &&
        (!filter.status || rec.status === filter.status)
      );
    });
  }, [records, filter]);

  const stats = useMemo(() => {
    const s = { 
      totalReleased: releases.reduce((sum, r) => sum + Number(r.totalQuantity || 0), 0),
      totalDone: 0, totalTransit: 0, totalStopped: 0, totalTrips: 0, 
      carStats: {} as Record<string, number>, driverStats: {} as Record<string, number> 
    };
    records.forEach(rec => {
      const w = Number(rec.weight || 0);
      if (rec.status === OperationStatus.DONE) s.totalDone += w;
      if (rec.status === OperationStatus.IN_PROGRESS) s.totalTransit += w;
      if (rec.status === OperationStatus.STOPPED) s.totalStopped += w;
      s.totalTrips += 1;
      s.carStats[rec.carNumber] = (s.carStats[rec.carNumber] || 0) + w;
      s.driverStats[rec.driverName] = (s.driverStats[rec.driverName] || 0) + 1;
    });
    return s;
  }, [records, releases]);

  const toggleStatus = async (id: string, currentStatus: OperationStatus) => {
    if (!isQuickStatusEnabled) return;
    let nextStatus: OperationStatus;
    if (currentStatus === OperationStatus.IN_PROGRESS) nextStatus = OperationStatus.DONE;
    else if (currentStatus === OperationStatus.DONE) nextStatus = OperationStatus.STOPPED;
    else nextStatus = OperationStatus.IN_PROGRESS;

    setRecords(prev => prev.map(r => r.autoId === id ? { ...r, status: nextStatus } : r));
    await transportService.updateRecordStatus(id, nextStatus);
  };

  const tabs = [
    { id: 'home', label: 'الرصيد الحالي', icon: 'fa-home' },
    { id: 'dashboard', label: 'السجلات', icon: 'fa-list' },
    { id: 'add', label: 'إضافة نقلة', icon: 'fa-plus' },
    { id: 'releases', label: 'الإفراجات', icon: 'fa-file-invoice' },
    { id: 'reports', label: 'التقارير', icon: 'fa-chart-pie' },
    { id: 'settings', label: 'الإعدادات', icon: 'fa-cog' }
  ];

  return (
    <div className="min-h-screen pb-24 bg-gray-50">
      <header className="bg-indigo-900 text-white shadow-xl py-4 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-3 items-center">
          {/* الجانب الأيمن (فارغ للتوازن أو شعار صغير) */}
          <div className="flex justify-start">
             <div className="md:w-10"></div>
          </div>
          
          {/* الجانب الأوسط (العنوان الموسط) */}
          <div className="flex flex-col md:flex-row items-center justify-center gap-2 md:gap-4">
             <i className="fas fa-truck-fast text-amber-400 text-xl md:text-2xl hidden sm:block"></i>
             <h1 className="text-sm md:text-xl font-black tracking-tight text-center whitespace-nowrap">حركة نقل الخامات الرئيسية</h1>
          </div>

          {/* الجانب الأيسر (أزرار التحكم) */}
          <div className="flex justify-end gap-2">
            <button onClick={fetchFromServer} title="تحديث البيانات" className={`w-8 h-8 md:w-10 md:h-10 rounded-xl bg-white/10 flex items-center justify-center ${isRefreshing ? 'animate-spin' : ''}`}>
              <i className="fas fa-sync-alt text-xs md:text-base"></i>
            </button>
            <button onClick={() => exportToExcel(filteredRecords)} className="bg-green-600 px-3 md:px-4 py-1.5 md:py-2 rounded-xl text-[10px] md:text-sm font-bold flex items-center gap-2 shadow-lg shadow-green-900/20">
              <i className="fas fa-file-excel"></i> <span className="hidden sm:inline">تصدير</span>
            </button>
          </div>
        </div>
      </header>

      {errorMsg && (
        <div className="max-w-7xl mx-auto px-6 mt-4">
          <div className="bg-red-50 border border-red-200 p-4 rounded-2xl text-red-700 flex justify-between items-center">
            <span>{errorMsg}</span>
            <button onClick={fetchFromServer} className="bg-red-600 text-white px-3 py-1 rounded-lg text-xs">إعادة محاولة</button>
          </div>
        </div>
      )}

      <nav className="bg-white border-b sticky top-[72px] z-40 hidden md:block">
        <div className="max-w-7xl mx-auto px-6 flex gap-4 py-2">
          {tabs.map(tab => (
            <button 
              key={tab.id} 
              onClick={() => setActiveTab(tab.id as ViewType)} 
              className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all ${activeTab === tab.id ? 'bg-indigo-50 text-indigo-700 shadow-sm' : 'text-gray-400'}`}
            >
              <i className={`fas ${tab.icon}`}></i> {tab.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 md:px-6 mt-6">
        {activeTab === 'home' && <SiteBalancesDashboard releases={releases} records={records} />}
        {activeTab === 'add' && <TransportForm existingData={records} masterData={masterData} releases={releases} onLocalAdd={(r) => setRecords([r, ...records])} />}
        {activeTab === 'dashboard' && (
          <div>
            <StatCards stats={{ totalWeight: stats.totalDone, totalTrips: stats.totalTrips, carStats: {}, driverStats: {} }} extra={{ transit: stats.totalTransit, remaining: stats.totalReleased - (stats.totalDone + stats.totalTransit) }} />
            <div className="bg-white p-4 rounded-3xl shadow-sm border mb-6 grid grid-cols-1 md:grid-cols-4 gap-4">
               <input placeholder="السيارة..." className="bg-gray-50 p-3 rounded-xl text-sm outline-none" value={filter.car} onChange={e => setFilter({...filter, car: e.target.value})} />
               <input placeholder="السائق..." className="bg-gray-50 p-3 rounded-xl text-sm outline-none" value={filter.driver} onChange={e => setFilter({...filter, driver: e.target.value})} />
               <input type="date" className="bg-gray-50 p-3 rounded-xl text-sm outline-none" value={filter.date} onChange={e => setFilter({...filter, date: e.target.value})} />
               <select className="bg-gray-50 p-3 rounded-xl text-sm outline-none" value={filter.status} onChange={e => setFilter({...filter, status: e.target.value})}>
                  <option value="">كل الحالات</option>
                  {Object.values(OperationStatus).map(s => <option key={s} value={s}>{s}</option>)}
               </select>
            </div>
            <div className="bg-white rounded-3xl shadow-sm overflow-hidden border">
              <table className="w-full text-right">
                <thead className="bg-gray-50 text-[10px] uppercase font-black text-gray-400">
                  <tr><th className="p-4">المعرف</th><th className="p-4">التاريخ</th><th className="p-4">السيارة</th><th className="p-4">البضاعة</th><th className="p-4">الوزن</th><th className="p-4">الحالة</th></tr>
                </thead>
                <tbody className="divide-y text-sm">
                  {filteredRecords.map(rec => (
                    <tr key={rec.autoId} className="hover:bg-gray-50">
                      <td className="p-4 font-mono text-xs">{rec.autoId}</td>
                      <td className="p-4 font-bold">{rec.date}</td>
                      <td className="p-4">{rec.carNumber}</td>
                      <td className="p-4">{rec.goodsType}</td>
                      <td className="p-4 font-black">{rec.weight} طن</td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${rec.status === OperationStatus.DONE ? 'bg-green-50 text-green-700' : 'bg-blue-50 text-blue-700'}`}>
                          {rec.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {activeTab === 'releases' && <ReleasesManager releases={releases} records={records} masterData={masterData} onLocalAdd={(items) => setReleases([...releases, ...items])} />}
        {activeTab === 'reports' && <PeriodicReport releases={releases} records={records} />}
        {activeTab === 'settings' && <MasterDataUpload currentData={masterData} onLocalUpdate={setMasterData} />}
      </main>

      <div className="md:hidden fixed bottom-4 left-4 right-4 bg-white shadow-2xl rounded-2xl flex justify-around p-3 border">
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id as ViewType)} className={`flex flex-col items-center gap-1 ${activeTab === tab.id ? 'text-indigo-600' : 'text-gray-400'}`}>
            <i className={`fas ${tab.icon}`}></i>
            <span className="text-[8px] font-bold">{tab.label.split(' ')[0]}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default App;
