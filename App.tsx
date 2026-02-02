
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { transportService } from './firebase';
import { TransportRecord, MasterData, Release, AppUser, OperationStatus } from './types';
import TransportForm from './components/TransportForm';
import SoyTransportForm from './components/SoyTransportForm';
import SiteBalancesDashboard from './components/SiteBalancesDashboard';
import ReleasesManager from './components/ReleasesManager';
import PeriodicReport from './components/PeriodicReport';
import MasterDataUpload from './components/MasterDataUpload';
import StatCards from './components/StatCards';
import Toast, { ToastType } from './components/Toast';
import { translations, Language } from './utils/translations';

type ViewType = 'home' | 'dashboard' | 'add' | 'releases' | 'reports' | 'settings';

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(() => {
    const saved = localStorage.getItem('appUser');
    return saved ? JSON.parse(saved) : null;
  });
  
  const [records, setRecords] = useState<TransportRecord[]>([]);
  const [releases, setReleases] = useState<Release[]>([]);
  const [masterData, setMasterData] = useState<MasterData>({ 
    drivers: [], cars: [], loadingSites: [], unloadingSites: [], 
    goodsTypes: [], orderNumbers: [], contractors: [], users: [], items: [] 
  });
  
  const [activeTab, setActiveTab] = useState<ViewType>('home');
  const [selectedMaterial, setSelectedMaterial] = useState<'soy' | 'maize' | null>(null);
  const [lang, setLang] = useState<Language>('ar');
  const [pin, setPin] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [initialLoad, setInitialLoad] = useState(true);

  // حالة التعديل
  const [editingRecord, setEditingRecord] = useState<TransportRecord | null>(null);

  // إعدادات الواجهة
  const [zoom, setZoom] = useState(100);
  const [fontSizes, setFontSizes] = useState<Record<string, number>>({
    home: 16, dashboard: 14, add: 14, releases: 14, reports: 14, settings: 14
  });

  // نظام التنبيهات
  const [toast, setToast] = useState<{ message: string; type: ToastType; isVisible: boolean }>({
    message: '', type: 'info', isVisible: false
  });

  const notify = (message: string, type: ToastType = 'info') => {
    setToast({ message, type, isVisible: true });
  };

  const t = translations[lang];

  const fetchData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await transportService.getAllData();
      setRecords(data.transports || []);
      setReleases(data.releases || []);
      setMasterData(data.masterData || { users: [], drivers: [], cars: [], loadingSites: [], unloadingSites: [], goodsTypes: [], orderNumbers: [], contractors: [], items: [] });
      setInitialLoad(false);
    } catch (e) { 
      console.error("Fetch Data Error:", e);
      notify(lang === 'ar' ? 'فشل في تحديث البيانات' : 'Failed to sync data', 'error');
      setInitialLoad(false);
    } finally { 
      setIsRefreshing(false); 
    }
  }, [lang]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleLogout = () => {
    setCurrentUser(null);
    setPin('');
    localStorage.removeItem('appUser');
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (initialLoad && isRefreshing) return;

    const inputPin = pin.trim();
    const user = masterData.users?.find(u => String(u.pin).trim() === inputPin);
    
    if (user) {
      setCurrentUser(user);
      localStorage.setItem('appUser', JSON.stringify(user));
      notify(lang === 'ar' ? `مرحباً بك ${user.name}` : `Welcome ${user.name}`, 'success');
    } else { 
      notify(lang === 'ar' ? 'رمز الدخول غير صحيح' : 'Invalid PIN', 'error');
    }
  };

  const filteredRecords = useMemo(() => {
    if (!selectedMaterial) return [];
    const keyword = selectedMaterial === 'soy' ? 'صويا' : 'ذرة';
    return records.filter(r => String(r.goodsType).includes(keyword));
  }, [records, selectedMaterial]);

  const filteredReleases = useMemo(() => {
    if (!selectedMaterial) return [];
    const keyword = selectedMaterial === 'soy' ? 'صويا' : 'ذرة';
    return releases.filter(r => String(r.goodsType).includes(keyword));
  }, [releases, selectedMaterial]);

  // حساب الإحصائيات الإضافية للبطاقات
  const extraStats = useMemo(() => {
    if (!selectedMaterial) return { transit: 0, stopped: 0, remaining: 0 };
    
    const transit = filteredRecords.reduce((sum, r) => r.status === OperationStatus.IN_PROGRESS ? sum + Number(r.weight || 0) : sum, 0);
    const stopped = filteredRecords.reduce((sum, r) => r.status === OperationStatus.STOPPED ? sum + Number(r.weight || 0) : sum, 0);
    
    // حساب الرصيد المتبقي الإجمالي لهذا الصنف
    const consumedMap: Record<string, number> = {};
    filteredRecords.forEach(r => {
      const key = `${r.unloadingSite.trim()}||${r.orderNo.trim()}`;
      consumedMap[key] = (consumedMap[key] || 0) + Number(r.weight || 0);
    });
    
    const releaseMap: Record<string, number> = {};
    filteredReleases.forEach(rel => {
      const key = `${rel.siteName.trim()}||${rel.orderNo.trim()}`;
      releaseMap[key] = (releaseMap[key] || 0) + Number(rel.totalQuantity || 0);
    });
    
    let remaining = 0;
    Object.keys(releaseMap).forEach(key => {
      const total = releaseMap[key];
      const consumed = consumedMap[key] || 0;
      remaining += Math.max(0, total - consumed);
    });

    return { transit, stopped, remaining };
  }, [filteredRecords, filteredReleases, selectedMaterial]);

  const canAccessMaterial = (mat: 'soy' | 'maize') => {
    if (!currentUser) return false;
    const allowed = currentUser.allowedMaterials;
    if (allowed === 'الكل') return true;
    return (mat === 'soy' && (allowed === 'صويا' || allowed === 'soy')) || 
           (mat === 'maize' && (allowed === 'ذرة' || allowed === 'maize'));
  };

  const handleEditRecord = (record: TransportRecord) => {
    setEditingRecord(record);
    setActiveTab('add');
  };

  const handleDeleteRecord = async (record: TransportRecord) => {
    if (window.confirm(lang === 'ar' ? 'هل أنت متأكد من حذف هذا السجل؟' : 'Are you sure you want to delete this record?')) {
      setIsRefreshing(true);
      try {
        await transportService.deleteRecord(record.autoId, record.goodsType);
        notify(lang === 'ar' ? 'تم الحذف بنجاح' : 'Deleted successfully', 'success');
        fetchData();
      } catch (e) {
        notify(lang === 'ar' ? 'خطأ في الحذف' : 'Error deleting', 'error');
      } finally {
        setIsRefreshing(false);
      }
    }
  };

  // دالة لتغيير الحالة مباشرة من الجدول
  const handleStatusUpdate = async (record: TransportRecord, newStatus: OperationStatus) => {
    if (record.status === newStatus) return;
    setIsRefreshing(true);
    try {
      const updated = { ...record, status: newStatus };
      await transportService.updateRecord(updated);
      notify(lang === 'ar' ? 'تم تحديث الحالة' : 'Status updated', 'success');
      fetchData();
    } catch (e) {
      notify(lang === 'ar' ? 'فشل التحديث' : 'Update failed', 'error');
    } finally {
      setIsRefreshing(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-6 font-['Cairo'] overflow-hidden">
        <Toast {...toast} onClose={() => setToast({ ...toast, isVisible: false })} />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(30,58,138,0.2),transparent)] pointer-events-none"></div>
        <form onSubmit={handleLogin} className="bg-white/5 backdrop-blur-2xl p-12 rounded-[50px] border border-white/10 w-full max-w-md text-center shadow-[0_32px_64px_-12px_rgba(0,0,0,0.5)] animate-in fade-in zoom-in duration-700">
          <div className="w-24 h-24 bg-gradient-to-tr from-amber-500 to-amber-300 rounded-[32px] flex items-center justify-center text-white mx-auto mb-10 shadow-2xl shadow-amber-500/20 rotate-3 group hover:rotate-0 transition-transform">
            {isRefreshing && initialLoad ? (
              <i className="fas fa-sync fa-spin text-4xl"></i>
            ) : (
              <i className="fas fa-shield-halved text-4xl"></i>
            )}
          </div>
          <h1 className="text-3xl font-black text-white mb-2 tracking-tight">{t.appName}</h1>
          <p className="text-slate-500 text-xs mb-10 uppercase tracking-[0.3em] font-black">
            {isRefreshing && initialLoad ? 'جاري مزامنة السحابة...' : 'بوابة الوصول الآمن'}
          </p>
          
          <div className="relative mb-8">
            <input 
              type="password" 
              inputMode="numeric"
              value={pin} 
              onChange={e => setPin(e.target.value)} 
              placeholder="••••" 
              className="w-full p-6 rounded-3xl bg-black/30 text-white text-center text-4xl outline-none focus:ring-4 ring-amber-500/30 transition-all placeholder:text-slate-800 font-mono tracking-[0.5em] border border-white/5"
            />
          </div>

          <button 
            disabled={isRefreshing && initialLoad}
            className="w-full bg-gradient-to-r from-amber-600 to-amber-500 p-6 rounded-3xl text-white font-black text-lg hover:from-amber-500 hover:to-amber-400 transition-all shadow-xl shadow-amber-900/20 active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3"
          >
            {isRefreshing && initialLoad ? 'انتظار الربط...' : 'دخول المنصة'}
            <i className="fas fa-arrow-left"></i>
          </button>
        </form>
      </div>
    );
  }

  if (!selectedMaterial) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex flex-col items-center justify-center p-6 text-white font-['Cairo'] relative">
        <Toast {...toast} onClose={() => setToast({ ...toast, isVisible: false })} />
        <button onClick={handleLogout} className="absolute top-8 right-8 bg-white/5 hover:bg-red-500/20 hover:text-red-400 border border-white/10 px-6 py-3 rounded-2xl text-xs font-black transition-all flex items-center gap-2 group">
          <i className="fas fa-power-off group-hover:scale-110 transition-transform"></i> {lang === 'ar' ? 'تسجيل الخروج' : 'Logout'}
        </button>

        <div className="text-center mb-16 animate-in slide-in-from-top-10 duration-700">
          <h2 className="text-5xl font-black mb-4 bg-clip-text text-transparent bg-gradient-to-b from-white to-white/40">{t.selectMaterialTitle}</h2>
          <p className="text-slate-500 font-black text-sm uppercase tracking-[0.4em]">مرحباً بك: {currentUser.name}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 w-full max-w-5xl px-4">
          {canAccessMaterial('soy') && (
            <button onClick={() => setSelectedMaterial('soy')} className="bg-white/5 p-16 rounded-[60px] border border-white/5 hover:border-emerald-500/30 transition-all hover:scale-[1.02] group text-center shadow-2xl relative overflow-hidden">
              <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-emerald-500/5 rounded-full blur-3xl group-hover:bg-emerald-500/10 transition-colors"></div>
              <div className="w-24 h-24 bg-emerald-500/10 rounded-[35px] flex items-center justify-center text-emerald-400 mx-auto mb-8 group-hover:scale-110 group-hover:rotate-6 transition-all shadow-inner">
                <i className="fas fa-leaf text-5xl"></i>
              </div>
              <h3 className="text-4xl font-black mb-4">قسم الصويا</h3>
            </button>
          )}
          {canAccessMaterial('maize') && (
            <button onClick={() => setSelectedMaterial('maize')} className="bg-white/5 p-16 rounded-[60px] border border-white/5 hover:border-amber-500/30 transition-all hover:scale-[1.02] group text-center shadow-2xl relative overflow-hidden">
              <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-amber-500/5 rounded-full blur-3xl group-hover:bg-amber-500/10 transition-colors"></div>
              <div className="w-24 h-24 bg-amber-500/10 rounded-[35px] flex items-center justify-center text-amber-400 mx-auto mb-8 group-hover:scale-110 group-hover:-rotate-6 transition-all shadow-inner">
                <i className="fas fa-wheat-awn text-5xl"></i>
              </div>
              <h3 className="text-4xl font-black mb-4">قسم الذرة</h3>
            </button>
          )}
        </div>
      </div>
    );
  }

  const themeBg = selectedMaterial === 'soy' ? 'bg-emerald-900' : 'bg-amber-900';
  const themeColor = selectedMaterial === 'soy' ? 'emerald' : 'amber';

  return (
    <div className="min-h-screen bg-[#f8fafc] font-['Cairo'] pb-20" style={{ fontSize: `${fontSizes[activeTab] || 16}px`, zoom: `${zoom}%` }}>
      <Toast {...toast} onClose={() => setToast({ ...toast, isVisible: false })} />
      <header className={`p-5 sticky top-0 z-50 text-white shadow-2xl ${themeBg} transition-colors duration-500`}>
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <button onClick={() => setSelectedMaterial(null)} className="bg-white/10 w-12 h-12 rounded-2xl flex items-center justify-center hover:bg-white/20 transition-all backdrop-blur-md">
            <i className="fas fa-chevron-right"></i>
          </button>
          <div className="text-center">
            <h1 className="text-2xl font-black tracking-tight">{selectedMaterial === 'soy' ? 'لوحة تحكم الصويا' : 'لوحة تحكم الذرة'}</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-left hidden md:block">
              <p className="text-sm font-black">{currentUser.name}</p>
              <p className="text-[10px] opacity-50 uppercase font-bold">{currentUser.role}</p>
            </div>
            <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center font-black text-xl border border-white/10">
              {currentUser.name[0]}
            </div>
          </div>
        </div>
      </header>

      <nav className="bg-white border-b sticky top-[88px] z-40 px-4 shadow-sm">
        <div className="max-w-7xl mx-auto flex gap-2 py-4 overflow-x-auto no-scrollbar">
          {[
            { id: 'home', label: 'الأرصدة', icon: 'fa-chart-pie' },
            { id: 'dashboard', label: 'السجلات', icon: 'fa-list-ul' },
            { id: 'add', label: 'إضافة نقلة', icon: 'fa-truck-fast', hide: currentUser.role === 'viewer' },
            { id: 'releases', label: 'الإفراجات', icon: 'fa-file-invoice', hide: currentUser.role === 'viewer' },
            { id: 'reports', label: 'التقارير', icon: 'fa-chart-line' },
            { id: 'settings', label: 'الإعدادات', icon: 'fa-sliders', hide: currentUser.role !== 'admin' }
          ].filter(tab => !tab.hide).map(tab => (
            <button key={tab.id} onClick={() => { setActiveTab(tab.id as ViewType); if (tab.id !== 'add') setEditingRecord(null); }} className={`px-6 py-4 rounded-2xl text-xs font-black flex items-center gap-3 transition-all whitespace-nowrap ${activeTab === tab.id ? `${themeBg} text-white shadow-xl scale-105` : 'text-slate-400 hover:bg-slate-50'}`}>
              <i className={`fas ${tab.icon}`}></i> {tab.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="max-w-7xl mx-auto p-6 animate-in fade-in duration-700">
        {activeTab === 'home' && <SiteBalancesDashboard releases={filteredReleases} records={filteredRecords} t={t} lang={lang} />}
        {activeTab === 'add' && (
          selectedMaterial === 'soy' ? (
            <SoyTransportForm 
              existingData={filteredRecords}
              masterData={masterData}
              releases={filteredReleases}
              t={t}
              lang={lang}
              onRefresh={fetchData}
              onNotify={notify}
              onCancel={() => { setActiveTab('home'); setEditingRecord(null); }}
            />
          ) : (
            <TransportForm 
              existingData={filteredRecords} 
              masterData={masterData} 
              releases={filteredReleases} 
              t={t} 
              lang={lang} 
              selectedMaterial={selectedMaterial} 
              editRecord={editingRecord}
              onRefresh={fetchData} 
              onNotify={notify}
              onCancel={() => { setActiveTab('home'); setEditingRecord(null); }}
            />
          )
        )}
        {activeTab === 'dashboard' && (
          <div className="space-y-8">
            <StatCards t={t} stats={{ 
              totalWeight: filteredRecords.reduce((s, r) => r.status === OperationStatus.DONE ? s + Number(r.weight || 0) : s, 0), 
              totalTrips: filteredRecords.length, carStats: {}, driverStats: {} 
            }} extra={extraStats} />
            <div className="bg-white rounded-[40px] shadow-xl border border-slate-100 overflow-hidden">
               <div className="p-8 border-b bg-slate-50/50 flex justify-between items-center">
                 <div>
                   <h3 className="font-black text-slate-800 text-xl">آخر التحركات المسجلة</h3>
                   <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">تتبع العمليات اللحظي</p>
                 </div>
                 <button onClick={fetchData} className="w-10 h-10 rounded-xl bg-white border flex items-center justify-center hover:bg-slate-50 transition-colors shadow-sm"><i className={`fas fa-sync ${isRefreshing ? 'fa-spin' : ''}`}></i></button>
               </div>
               <div className="overflow-x-auto">
                 <table className="w-full text-center border-collapse">
                    <thead className="bg-slate-50 text-[10px] font-black uppercase text-slate-400">
                      <tr>
                        <th className="p-4 border-b">ID</th>
                        <th className="p-4 border-b">التاريخ</th>
                        <th className="p-4 border-b">السيارة</th>
                        <th className="p-4 border-b">السائق</th>
                        <th className="p-4 border-b">الموقع</th>
                        <th className="p-4 border-b">الوزن</th>
                        <th className="p-4 border-b">الحالة</th>
                        <th className="p-4 border-b">الإجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {[...filteredRecords].reverse().slice(0, 50).map((rec, i) => (
                        <tr key={i} className="hover:bg-slate-50/80 transition-colors group">
                          <td className="p-4 font-mono text-[10px] text-slate-400">{rec.autoId}</td>
                          <td className="p-4 font-bold text-slate-600 text-sm">{rec.date}</td>
                          <td className="p-4 font-black text-slate-800 text-sm">{rec.carNumber}</td>
                          <td className="p-4 font-bold text-slate-600 text-sm">{rec.driverName}</td>
                          <td className="p-4 font-black text-amber-600 text-sm">{rec.unloadingSite}</td>
                          <td className="p-4 font-black text-indigo-600 text-base">{rec.weight.toLocaleString()} <span className="text-[10px] text-slate-400">طن</span></td>
                          <td className="p-4">
                            {currentUser.role === 'viewer' ? (
                                <span className={`px-3 py-1.5 rounded-xl text-[10px] font-black inline-flex items-center gap-2 ${rec.status === OperationStatus.DONE ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : rec.status === OperationStatus.IN_PROGRESS ? 'bg-amber-50 text-amber-700 border border-amber-100' : 'bg-red-50 text-red-700 border border-red-100'}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${rec.status === OperationStatus.DONE ? 'bg-emerald-500' : rec.status === OperationStatus.IN_PROGRESS ? 'bg-amber-500' : 'bg-red-500'}`}></span>
                                  {rec.status}
                                </span>
                            ) : (
                                <div className="relative inline-block group/status">
                                    <select 
                                        value={rec.status} 
                                        onChange={(e) => handleStatusUpdate(rec, e.target.value as OperationStatus)}
                                        className={`appearance-none cursor-pointer px-3 py-1.5 pr-8 rounded-xl text-[10px] font-black outline-none border transition-all ${
                                            rec.status === OperationStatus.DONE 
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-100' 
                                            : rec.status === OperationStatus.IN_PROGRESS 
                                            ? 'bg-amber-50 text-amber-700 border-amber-100' 
                                            : 'bg-red-50 text-red-700 border-red-100'
                                        }`}
                                    >
                                        <option value={OperationStatus.DONE}>{OperationStatus.DONE}</option>
                                        <option value={OperationStatus.IN_PROGRESS}>{OperationStatus.IN_PROGRESS}</option>
                                        <option value={OperationStatus.STOPPED}>{OperationStatus.STOPPED}</option>
                                    </select>
                                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-[8px] opacity-40">
                                        <i className="fas fa-chevron-down"></i>
                                    </div>
                                    <div className={`absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none w-1.5 h-1.5 rounded-full ${rec.status === OperationStatus.DONE ? 'bg-emerald-500' : rec.status === OperationStatus.IN_PROGRESS ? 'bg-amber-500' : 'bg-red-500'}`}></div>
                                </div>
                            )}
                          </td>
                          <td className="p-4">
                            <div className="flex justify-center gap-2">
                              {currentUser.role !== 'viewer' && (
                                <>
                                  <button onClick={() => handleEditRecord(rec)} className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white flex items-center justify-center transition-all shadow-sm">
                                    <i className="fas fa-edit text-xs"></i>
                                  </button>
                                  <button onClick={() => handleDeleteRecord(rec)} className="w-9 h-9 rounded-xl bg-red-50 text-red-600 hover:bg-red-600 hover:text-white flex items-center justify-center transition-all shadow-sm">
                                    <i className="fas fa-trash-alt text-xs"></i>
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredRecords.length === 0 && (
                        <tr>
                          <td colSpan={8} className="p-20 text-center text-slate-300 italic font-bold">لا توجد سجلات مسجلة لهذا القسم حالياً</td>
                        </tr>
                      )}
                    </tbody>
                 </table>
               </div>
            </div>
          </div>
        )}
        {activeTab === 'releases' && (
          <ReleasesManager releases={filteredReleases} records={filteredRecords} masterData={masterData} t={t} lang={lang} selectedMaterial={selectedMaterial} onRefresh={fetchData} onNotify={notify} />
        )}
        {activeTab === 'reports' && <PeriodicReport releases={filteredReleases} records={filteredRecords} t={t} />}
        {activeTab === 'settings' && (
          <MasterDataUpload 
            currentData={masterData} 
            lang={lang} 
            setLang={setLang} 
            onRefresh={fetchData} 
            onNotify={notify}
            zoom={zoom}
            setZoom={setZoom}
            fontSizes={fontSizes}
            setFontSizes={setFontSizes}
            activeTab="settings"
          />
        )}
      </main>
    </div>
  );
};

export default App;
