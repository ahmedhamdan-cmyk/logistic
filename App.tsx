
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { transportService } from './firebase';
import { TransportRecord, OperationStatus, MasterData, Release } from './types';
import TransportForm from './components/TransportForm';
import StatCards from './components/StatCards';
import MasterDataUpload from './components/MasterDataUpload';
import ReleasesManager from './components/ReleasesManager';
import SiteBalancesDashboard from './components/SiteBalancesDashboard';
import PeriodicReport from './components/PeriodicReport';
import Toast, { ToastType } from './components/Toast';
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
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [editingRecord, setEditingRecord] = useState<TransportRecord | null>(null);

  // حالة الإشعارات
  const [toast, setToast] = useState<{ isVisible: boolean; message: string; type: ToastType }>({
    isVisible: false,
    message: '',
    type: 'success'
  });

  const notify = useCallback((message: string, type: ToastType = 'success') => {
    setToast({ isVisible: true, message, type });
  }, []);

  const fetchFromServer = useCallback(async (isSilent = false) => {
    if (isRefreshing && !isSilent) return;
    if (!isSilent) setIsRefreshing(true);
    
    try {
      const data = await transportService.getAllData();
      if (data) {
        setRecords(data.transports || []);
        setReleases(data.releases || []);
        if (data.masterData) setMasterData(data.masterData);
      }
    } catch (err: any) {
      // إظهار تنبيه مفصل في حالة فشل الاتصال الأول أو الفشل اليدوي
      if (!isSilent) {
        notify(err.message || 'خطأ غير معروف في المزامنة', 'error');
      }
    } finally {
      if (!isSilent) setIsRefreshing(false);
    }
  }, [isRefreshing, notify]);

  useEffect(() => {
    // المحاولة الأولى عند تحميل التطبيق
    fetchFromServer(false);
    
    // مزامنة صامتة كل 30 ثانية
    const interval = setInterval(() => fetchFromServer(true), 30000); 
    
    // مزامنة عند عودة التركيز للنافذة
    const handleFocus = () => fetchFromServer(true);
    window.addEventListener('focus', handleFocus);
    
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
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

  const handleDeleteRecord = async (id: string) => {
    if (window.confirm('هل أنت متأكد من حذف هذا السجل؟')) {
      setIsRefreshing(true);
      try {
        await transportService.deleteRecord(id);
        notify('تم حذف السجل ومزامنة جوجل شيت', 'info');
        fetchFromServer(true);
      } catch (err) {
        notify('فشل الحذف، يرجى المحاولة لاحقاً', 'error');
      } finally {
        setIsRefreshing(false);
      }
    }
  };

  const handleEditRecord = (record: TransportRecord) => {
    setEditingRecord(record);
    setActiveTab('add');
  };

  const tabs = [
    { id: 'home', label: 'الرصيد الحالي', icon: 'fa-home' },
    { id: 'dashboard', label: 'السجلات', icon: 'fa-list' },
    { id: 'add', label: editingRecord ? 'تعديل نقلة' : 'إضافة نقلة', icon: editingRecord ? 'fa-edit' : 'fa-plus' },
    { id: 'releases', label: 'الإفراجات', icon: 'fa-file-invoice' },
    { id: 'reports', label: 'التقارير', icon: 'fa-chart-pie' },
    { id: 'settings', label: 'الإعدادات', icon: 'fa-cog' }
  ];

  const handleTabChange = (id: ViewType) => {
    if (id !== 'add') setEditingRecord(null);
    setActiveTab(id);
  };

  return (
    <div className="min-h-screen pb-24 bg-gray-50">
      <Toast 
        isVisible={toast.isVisible} 
        message={toast.message} 
        type={toast.type} 
        onClose={() => setToast(prev => ({ ...prev, isVisible: false }))} 
      />

      <header className="bg-indigo-900 text-white shadow-xl py-4 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-3 items-center">
          <div className="flex justify-start">
             <div className={`md:w-10 flex items-center gap-2 text-indigo-300 ${isRefreshing ? 'opacity-100' : 'opacity-0'} transition-opacity`}>
               <i className="fas fa-circle-notch fa-spin text-[10px]"></i>
               <span className="text-[10px] font-bold hidden md:inline">مزامنة...</span>
             </div>
          </div>
          
          <div className="flex flex-col md:flex-row items-center justify-center gap-2 md:gap-4">
             <i className="fas fa-truck-fast text-amber-400 text-xl md:text-2xl hidden sm:block"></i>
             <h1 className="text-sm md:text-xl font-black tracking-tight text-center whitespace-nowrap">حركة نقل الخامات الرئيسية</h1>
          </div>

          <div className="flex justify-end gap-2">
            <button 
              onClick={() => fetchFromServer(false)} 
              title="تحديث البيانات يدوياً" 
              className={`w-8 h-8 md:w-10 md:h-10 rounded-xl bg-white/10 flex items-center justify-center transition-transform active:scale-90 ${isRefreshing ? 'animate-spin cursor-not-allowed' : ''}`}
              disabled={isRefreshing}
            >
              <i className="fas fa-sync-alt text-xs md:text-base"></i>
            </button>
            <button onClick={() => exportToExcel(filteredRecords)} className="bg-green-600 px-3 md:px-4 py-1.5 md:py-2 rounded-xl text-[10px] md:text-sm font-bold flex items-center gap-2 shadow-lg shadow-green-900/20 active:scale-95 transition-transform">
              <i className="fas fa-file-excel"></i> <span className="hidden sm:inline">تصدير</span>
            </button>
          </div>
        </div>
      </header>

      <nav className="bg-white border-b sticky top-[72px] z-40 hidden md:block">
        <div className="max-w-7xl mx-auto px-6 flex gap-4 py-2">
          {tabs.map(tab => (
            <button 
              key={tab.id} 
              onClick={() => handleTabChange(tab.id as ViewType)} 
              className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all ${activeTab === tab.id ? 'bg-indigo-50 text-indigo-700 shadow-sm scale-105' : 'text-gray-400 hover:text-gray-600'}`}
            >
              <i className={`fas ${tab.icon}`}></i> {tab.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 md:px-6 mt-6">
        {activeTab === 'home' && <SiteBalancesDashboard releases={releases} records={records} />}
        {activeTab === 'add' && <TransportForm editRecord={editingRecord} existingData={records} masterData={masterData} releases={releases} onRefresh={() => fetchFromServer(true)} onNotify={notify} />}
        {activeTab === 'dashboard' && (
          <div>
            <StatCards stats={{ totalWeight: stats.totalDone, totalTrips: stats.totalTrips, carStats: {}, driverStats: {} }} extra={{ transit: stats.totalTransit, remaining: stats.totalReleased - (stats.totalDone + stats.totalTransit) }} />
            <div className="bg-white p-4 rounded-3xl shadow-sm border mb-6 grid grid-cols-1 md:grid-cols-4 gap-4">
               <input placeholder="السيارة..." className="bg-gray-50 p-3 rounded-xl text-sm outline-none border border-transparent focus:border-indigo-100 transition-colors" value={filter.car} onChange={e => setFilter({...filter, car: e.target.value})} />
               <input placeholder="السائق..." className="bg-gray-50 p-3 rounded-xl text-sm outline-none border border-transparent focus:border-indigo-100 transition-colors" value={filter.driver} onChange={e => setFilter({...filter, driver: e.target.value})} />
               <input type="date" className="bg-gray-50 p-3 rounded-xl text-sm outline-none border border-transparent focus:border-indigo-100 transition-colors" value={filter.date} onChange={e => setFilter({...filter, date: e.target.value})} />
               <select className="bg-gray-50 p-3 rounded-xl text-sm outline-none border border-transparent focus:border-indigo-100 transition-colors" value={filter.status} onChange={e => setFilter({...filter, status: e.target.value})}>
                  <option value="">كل الحالات</option>
                  {Object.values(OperationStatus).map(s => <option key={s} value={s}>{s}</option>)}
               </select>
            </div>
            <div className="bg-white rounded-3xl shadow-sm overflow-hidden border">
              <table className="w-full text-right">
                <thead className="bg-gray-50 text-[10px] uppercase font-black text-gray-400">
                  <tr>
                    <th className="p-4">المعرف</th>
                    <th className="p-4">التاريخ</th>
                    <th className="p-4">السيارة</th>
                    <th className="p-4">البضاعة</th>
                    <th className="p-4">الوزن</th>
                    <th className="p-4">الحالة</th>
                    <th className="p-4 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-sm">
                  {filteredRecords.length > 0 ? filteredRecords.map(rec => (
                    <tr key={rec.autoId} className="hover:bg-indigo-50/20 transition-colors group">
                      <td className="p-4 font-mono text-xs">{rec.autoId}</td>
                      <td className="p-4 font-bold">{rec.date}</td>
                      <td className="p-4">{rec.carNumber}</td>
                      <td className="p-4">{rec.goodsType}</td>
                      <td className="p-4 font-black text-indigo-700">{rec.weight} طن</td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${rec.status === OperationStatus.DONE ? 'bg-green-50 text-green-700 border-green-100' : rec.status === OperationStatus.STOPPED ? 'bg-red-50 text-red-700 border-red-100' : 'bg-blue-50 text-blue-700 border-blue-100'}`}>
                          {rec.status}
                        </span>
                      </td>
                      <td className="p-4">
                         <div className="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => handleEditRecord(rec)} className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors flex items-center justify-center">
                               <i className="fas fa-edit text-xs"></i>
                            </button>
                            <button onClick={() => handleDeleteRecord(rec.autoId)} className="w-8 h-8 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors flex items-center justify-center">
                               <i className="fas fa-trash-alt text-xs"></i>
                            </button>
                         </div>
                      </td>
                    </tr>
                  )) : (
                    <tr><td colSpan={7} className="p-12 text-center text-gray-300 font-bold italic">لا توجد سجلات مطابقة للبحث</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {activeTab === 'releases' && <ReleasesManager releases={releases} records={records} masterData={masterData} onRefresh={() => fetchFromServer(true)} onNotify={notify} />}
        {activeTab === 'reports' && <PeriodicReport releases={releases} records={records} />}
        {activeTab === 'settings' && <MasterDataUpload currentData={masterData} onLocalUpdate={setMasterData} onRefresh={() => fetchFromServer(true)} onNotify={notify} />}
      </main>

      <div className="md:hidden fixed bottom-4 left-4 right-4 bg-white shadow-2xl rounded-2xl flex justify-around p-3 border border-gray-100 backdrop-blur-lg">
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => handleTabChange(tab.id as ViewType)} className={`flex flex-col items-center gap-1 transition-all ${activeTab === tab.id ? 'text-indigo-600 scale-110' : 'text-gray-400'}`}>
            <i className={`fas ${tab.icon} text-lg`}></i>
            <span className="text-[8px] font-black uppercase">{tab.label.split(' ')[0]}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default App;
