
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
import { translations, Language } from './utils/translations';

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

  const [lang, setLang] = useState<Language>(() => (localStorage.getItem('appLang') as Language) || 'ar');
  const [zoom, setZoom] = useState<number>(() => Number(localStorage.getItem('appZoom')) || 100);
  
  const [fontSizes, setFontSizes] = useState<Record<ViewType, number>>(() => {
    const saved = localStorage.getItem('appFontSizes');
    if (saved) return JSON.parse(saved);
    return {
      home: 16,
      dashboard: 14,
      add: 16,
      releases: 14,
      reports: 14,
      settings: 16
    };
  });

  const t = translations[lang];

  useEffect(() => {
    localStorage.setItem('appLang', lang);
    localStorage.setItem('appZoom', String(zoom));
    localStorage.setItem('appFontSizes', JSON.stringify(fontSizes));
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang, zoom, fontSizes]);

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
      console.error("Sync Error:", err);
    } finally {
      if (!isSilent) setIsRefreshing(false);
    }
  }, [isRefreshing]);

  useEffect(() => {
    fetchFromServer(false);
    const interval = setInterval(() => fetchFromServer(true), 30000); 
    const handleFocus = () => fetchFromServer(true);
    window.addEventListener('focus', handleFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [fetchFromServer]);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '--';
    if (dateStr.includes('T')) return dateStr.split('T')[0];
    return dateStr;
  };

  const filteredRecords = useMemo(() => {
    return records.filter(rec => {
      const formattedRecDate = formatDate(rec.date);
      return (
        (!filter.car || String(rec.carNumber).includes(filter.car)) &&
        (!filter.driver || String(rec.driverName).includes(filter.driver)) &&
        (!filter.date || formattedRecDate.includes(filter.date)) &&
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

  const handleStatusChange = async (id: string, newStatus: OperationStatus) => {
    const originalRecords = [...records];
    setRecords(prev => prev.map(r => r.autoId === id ? { ...r, status: newStatus } : r));
    try {
      await transportService.updateRecordStatus(id, newStatus);
    } catch (err) {
      setRecords(originalRecords);
    }
  };

  const handleDeleteRecord = async (id: string) => {
    if (window.confirm(t.deleteConfirm)) {
      setIsRefreshing(true);
      try {
        await transportService.deleteRecord(id);
        fetchFromServer(true);
      } catch (err) {
        console.error('Delete error');
      } finally {
        setIsRefreshing(false);
      }
    }
  };

  const tabs = [
    { id: 'home', label: t.home, icon: 'fa-home' },
    { id: 'dashboard', label: t.records, icon: 'fa-list' },
    { id: 'add', label: editingRecord ? t.editRecord : t.addRecord, icon: editingRecord ? 'fa-edit' : 'fa-plus' },
    { id: 'releases', label: t.releases, icon: 'fa-file-invoice' },
    { id: 'reports', label: t.reports, icon: 'fa-chart-pie' },
    { id: 'settings', label: t.settings, icon: 'fa-cog' }
  ];

  return (
    <div className="min-h-screen pb-24 bg-gray-50 transition-all duration-300 relative" style={{ zoom: zoom / 100 }}>
      <header className="bg-indigo-900 text-white shadow-xl py-4 sticky top-0 z-[100] no-print">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-3 items-center">
          <div className="flex gap-2 items-center">
            {/* تمت إزالة أداة التحكم من هنا */}
          </div>
          
          <div className="flex flex-col md:flex-row items-center justify-center gap-2 md:gap-4">
             <i className="fas fa-truck-fast text-amber-400 text-xl"></i>
             <h1 className="text-sm md:text-xl font-black tracking-tight text-center">{t.appName}</h1>
          </div>
          
          <div className="flex justify-end gap-2">
            <button onClick={() => fetchFromServer(false)} className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center transition-transform active:scale-90" disabled={isRefreshing}>
              <i className={`fas fa-sync-alt ${isRefreshing ? 'animate-spin' : ''}`}></i>
            </button>
          </div>
        </div>
      </header>

      <nav className="bg-white border-b sticky top-[72px] z-40 hidden md:block no-print">
        <div className="max-w-7xl mx-auto px-6 flex gap-4 py-2">
          {tabs.map(tab => (
            <button key={tab.id} onClick={() => { if (tab.id !== 'add') setEditingRecord(null); setActiveTab(tab.id as ViewType); }} className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all ${activeTab === tab.id ? 'bg-indigo-50 text-indigo-700 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>
              <i className={`fas ${tab.icon}`}></i> {tab.label}
            </button>
          ))}
        </div>
      </nav>

      <main id="main-content-area" className="max-w-7xl mx-auto px-4 md:px-6 mt-6 transition-all duration-300" style={{ fontSize: `${fontSizes[activeTab]}px` }}>
        {activeTab === 'home' && <SiteBalancesDashboard releases={releases} records={records} t={t} lang={lang} />}
        
        {activeTab === 'add' && (
          <TransportForm 
            editRecord={editingRecord} 
            existingData={records} 
            masterData={masterData} 
            releases={releases} 
            t={t}
            onRefresh={() => fetchFromServer(true)} 
            onCancel={() => { setEditingRecord(null); setActiveTab('dashboard'); }}
          />
        )}

        {activeTab === 'dashboard' && (
          <div>
            <div className="no-print">
              <StatCards 
                t={t}
                stats={{ totalWeight: stats.totalDone, totalTrips: stats.totalTrips, carStats: {}, driverStats: {} }} 
                extra={{ transit: stats.totalTransit, stopped: stats.totalStopped, remaining: stats.totalReleased - (stats.totalDone + stats.totalTransit) }} 
              />
              <div className="bg-white p-5 rounded-3xl shadow-sm border mb-6 flex flex-col md:flex-row gap-4 items-center">
                 <div className="grid grid-cols-1 md:grid-cols-4 gap-4 flex-1 w-full">
                    <input placeholder={t.car + "..."} className="bg-gray-50 p-3 rounded-xl text-[0.9em] outline-none border focus:border-indigo-100" value={filter.car} onChange={e => setFilter({...filter, car: e.target.value})} />
                    <input placeholder={t.driver + "..."} className="bg-gray-50 p-3 rounded-xl text-[0.9em] outline-none border focus:border-indigo-100" value={filter.driver} onChange={e => setFilter({...filter, driver: e.target.value})} />
                    <input type="date" className="bg-gray-50 p-3 rounded-xl text-[0.9em] outline-none border focus:border-indigo-100" value={filter.date} onChange={e => setFilter({...filter, date: e.target.value})} />
                    <select className="bg-gray-50 p-3 rounded-xl text-[0.9em] outline-none border focus:border-indigo-100" value={filter.status} onChange={e => setFilter({...filter, status: e.target.value})}>
                        <option value="">{t.allStatuses}</option>
                        <option value={OperationStatus.DONE}>{t.statusDone}</option>
                        <option value={OperationStatus.IN_PROGRESS}>{t.statusProgress}</option>
                        <option value={OperationStatus.STOPPED}>{t.statusStopped}</option>
                    </select>
                 </div>
                 <div className="flex gap-2">
                    <button onClick={() => exportToExcel(filteredRecords)} className="bg-green-600 text-white px-6 py-3 rounded-2xl text-[0.8em] font-black flex items-center gap-2 shadow-lg"><i className="fas fa-file-excel"></i> <span>{t.export}</span></button>
                 </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl shadow-sm overflow-hidden border">
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead className="bg-gray-50 text-[0.65em] uppercase font-black text-gray-400">
                    <tr>
                      <th className="p-4 border">ID</th>
                      <th className="p-4 border">{t.date}</th>
                      <th className="p-4 border">{t.car}</th>
                      <th className="p-4 border">{t.driver}</th>
                      <th className="p-4 border">{t.goods}</th>
                      <th className="p-4 border">{t.orderNo}</th>
                      <th className="p-4 border">{t.unloadingSite}</th>
                      <th className="p-4 border text-center">{t.weight}</th>
                      <th className="p-4 border text-center">{t.status}</th>
                      <th className="p-4 text-center no-print">{t.actions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y text-[0.9em]">
                    {filteredRecords.length > 0 ? filteredRecords.map(rec => (
                      <tr key={rec.autoId} className="hover:bg-indigo-50/20 group">
                        <td className="p-4 font-mono text-[0.8em] border">{rec.autoId}</td>
                        <td className="p-4 font-bold border">{formatDate(rec.date)}</td>
                        <td className="p-4 border font-bold text-gray-700">{rec.carNumber}</td>
                        <td className="p-4 border text-gray-600">{rec.driverName}</td>
                        <td className="p-4 border text-indigo-600 font-bold">{rec.goodsType}</td>
                        <td className="p-4 border text-amber-600 font-bold">{rec.orderNo}</td>
                        <td className="px-4 py-4 border text-gray-600 truncate max-w-[120px]">{rec.unloadingSite}</td>
                        <td className="p-4 font-black text-indigo-700 border text-center">{rec.weight}</td>
                        <td className="p-4 border text-center">
                             <select value={rec.status} onChange={(e) => handleStatusChange(rec.autoId, e.target.value as OperationStatus)} className={`px-3 py-1.5 rounded-full text-[0.7em] font-black outline-none transition-all shadow-sm ${rec.status === OperationStatus.DONE ? 'bg-green-500 text-white' : rec.status === OperationStatus.STOPPED ? 'bg-red-500 text-white' : 'bg-amber-400 text-white'}`}>
                               <option value={OperationStatus.DONE} className="bg-white text-gray-800">{t.statusDone}</option>
                               <option value={OperationStatus.IN_PROGRESS} className="bg-white text-gray-800">{t.statusProgress}</option>
                               <option value={OperationStatus.STOPPED} className="bg-white text-gray-800">{t.statusStopped}</option>
                             </select>
                        </td>
                        <td className="p-4 no-print border text-center">
                          <div className="flex justify-center gap-2">
                              <button onClick={() => { setEditingRecord(rec); setActiveTab('add'); }} className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100"><i className="fas fa-edit text-[0.8em]"></i></button>
                              <button onClick={() => handleDeleteRecord(rec.autoId)} className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center border border-red-100"><i className="fas fa-trash-alt text-[0.8em]"></i></button>
                          </div>
                        </td>
                      </tr>
                    )) : (
                      <tr><td colSpan={10} className="p-12 text-center text-gray-300 italic font-bold">{t.noRecords}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'releases' && <ReleasesManager releases={releases} records={records} masterData={masterData} t={t} onRefresh={() => fetchFromServer(true)} />}
        {activeTab === 'reports' && <PeriodicReport releases={releases} records={records} t={t} />}
        {activeTab === 'settings' && (
          <MasterDataUpload 
            currentData={masterData} 
            onRefresh={() => fetchFromServer(true)} 
            lang={lang} 
            setLang={setLang} 
            zoom={zoom} 
            setZoom={setZoom} 
            fontSizes={fontSizes} 
            setFontSizes={setFontSizes}
            activeTab={activeTab}
          />
        )}
      </main>

      <div className="md:hidden fixed bottom-4 left-4 right-4 bg-white shadow-2xl rounded-2xl flex justify-around p-3 no-print">
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => { if (tab.id !== 'add') setEditingRecord(null); setActiveTab(tab.id as ViewType); }} className={`flex flex-col items-center gap-1 ${activeTab === tab.id ? 'text-indigo-600 scale-110' : 'text-gray-400'}`}>
            <i className={`fas ${tab.icon} text-lg`}></i>
            <span className="text-[8px] font-black uppercase">{tab.label.split(' ')[0]}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default App;
