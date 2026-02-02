

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { transportService } from '../firebase';
import { MasterData } from '../types';
import { ToastType } from './Toast';
import { Language, translations } from '../utils/translations';

interface Props {
  currentData: MasterData;
  onLocalUpdate?: (newData: MasterData) => void;
  onRefresh?: () => void;
  onNotify?: (message: string, type: ToastType) => void;
  lang: Language;
  setLang: (l: Language) => void;
  zoom: number;
  setZoom: (z: number) => void;
  fontSizes: Record<string, number>;
  setFontSizes: (fs: any) => void;
  activeTab: string;
}

const MasterDataUpload: React.FC<Props> = ({ 
  currentData, onLocalUpdate, onRefresh, onNotify, lang, setLang, zoom, setZoom, fontSizes, setFontSizes, activeTab 
}) => {
  const [loading, setLoading] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [newItemValue, setNewItemValue] = useState('');
  
  const [draftData, setDraftData] = useState<MasterData>(currentData);
  const [hasChanges, setHasChanges] = useState(false);

  const t = translations[lang];

  useEffect(() => {
    if (!hasChanges) {
      setDraftData(currentData);
    }
  }, [currentData, hasChanges]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(ws) as any[];

        const extract = (keys: string[]) => Array.from(new Set(data.map(item => {
          for(let k of keys) if(item[k]) return String(item[k]).trim();
          return null;
        }).filter(Boolean)));

        // @google/genai fix: Added missing users and items properties to MasterData construction to ensure they are not dropped
        const newData: MasterData = {
          drivers: Array.from(new Set([...(draftData.drivers || []), ...extract(['السائق', 'Driver'])])),
          cars: Array.from(new Set([...(draftData.cars || []), ...extract(['السيارة', 'Car'])])),
          loadingSites: Array.from(new Set([...(draftData.loadingSites || []), ...extract(['التحميل', 'Loading'])])),
          unloadingSites: Array.from(new Set([...(draftData.unloadingSites || []), ...extract(['التفريغ', 'Unloading'])])),
          goodsTypes: Array.from(new Set([...(draftData.goodsTypes || []), ...extract(['البضاعة', 'Goods'])])),
          orderNumbers: Array.from(new Set([...(draftData.orderNumbers || []), ...extract(['أمر التوريد', 'Order'])])),
          contractors: Array.from(new Set([...(draftData.contractors || []), ...extract(['المقاول', 'Contractor'])])),
          users: draftData.users || [],
          items: draftData.items || []
        };
        
        setDraftData(newData);
        setHasChanges(true);
        onNotify?.(lang === 'ar' ? 'تم دمج البيانات بنجاح' : 'Data merged successfully', 'info');
      } catch (err) {
        onNotify?.('Error', 'error');
      } finally {
        setLoading(false);
      }
    };
    reader.readAsBinaryString(file);
  };

  const removeItem = (category: keyof MasterData, itemToRemove: string) => {
    const list = draftData[category] as string[] || [];
    setDraftData({
      ...draftData,
      [category]: list.filter(item => item !== itemToRemove)
    });
    setHasChanges(true);
  };

  const handleManualAdd = (category: keyof MasterData) => {
    const val = newItemValue.trim();
    if (!val) return;
    
    const vals = val.split(/[,،]/).map(v => v.trim()).filter(Boolean);
    const list = draftData[category] as string[] || [];
    
    setDraftData({
      ...draftData,
      [category]: Array.from(new Set([...list, ...vals]))
    });
    
    setNewItemValue('');
    setAddingTo(null);
    setHasChanges(true);
  };

  const saveAllChanges = async () => {
    setLoading(true);
    try {
      if (onLocalUpdate) onLocalUpdate(draftData);
      await transportService.saveMasterData(draftData);
      setHasChanges(false);
      if (onRefresh) onRefresh();
      onNotify?.(lang === 'ar' ? 'تم الحفظ بنجاح' : 'Saved successfully', 'success');
    } catch (e) {
      onNotify?.('Error', 'error');
    } finally {
      setLoading(false);
    }
  };

  const updateViewFontSize = (view: string, delta: number) => {
    setFontSizes((prev: any) => ({
      ...prev,
      [view]: Math.min(24, Math.max(10, prev[view] + delta))
    }));
  };

  const applyFontSizeToAll = () => {
    const currentSize = fontSizes[activeTab];
    const newSizes: any = {};
    Object.keys(fontSizes).forEach(key => {
      newSizes[key] = currentSize;
    });
    setFontSizes(newSizes);
  };

  const categories = useMemo(() => [
    { key: 'drivers' as keyof MasterData, label: t.drivers, count: draftData.drivers?.length || 0, icon: 'fa-user' },
    { key: 'cars' as keyof MasterData, label: t.cars, count: draftData.cars?.length || 0, icon: 'fa-car' },
    { key: 'contractors' as keyof MasterData, label: t.contractors, count: draftData.contractors?.length || 0, icon: 'fa-handshake' },
    { key: 'orderNumbers' as keyof MasterData, label: t.orders, count: draftData.orderNumbers?.length || 0, icon: 'fa-file-invoice' },
    { key: 'loadingSites' as keyof MasterData, label: t.loadingSites, count: draftData.loadingSites?.length || 0, icon: 'fa-map-pin' },
    { key: 'unloadingSites' as keyof MasterData, label: t.unloadingSites, count: draftData.unloadingSites?.length || 0, icon: 'fa-warehouse' },
    { key: 'goodsTypes' as keyof MasterData, label: t.goodsTypes, count: draftData.goodsTypes?.length || 0, icon: 'fa-box' },
  ], [draftData, t]);

  const viewNames = [
    { id: 'home', label: t.home },
    { id: 'dashboard', label: t.records },
    { id: 'add', label: t.addRecord },
    { id: 'releases', label: t.releases },
    { id: 'reports', label: t.reports },
    { id: 'settings', label: t.settings },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-500 mb-10">
      {/* Interface Preferences Card */}
      <div className="bg-white p-6 md:p-8 rounded-[40px] shadow-2xl border border-gray-100">
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
            <i className="fas fa-desktop text-xl"></i>
          </div>
          <div>
            <h3 className="text-xl font-black text-gray-800">{t.interfacePrefs}</h3>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">{lang === 'ar' ? 'تخصيص العرض والخطوط لكل صفحة' : 'Customize view and fonts per page'}</p>
          </div>
        </div>

        {/* أداة التحكم السريع المضافة للإعدادات */}
        <div className="mb-8 p-6 bg-indigo-900 rounded-[30px] shadow-xl text-white flex flex-col md:flex-row items-center justify-between gap-4">
           <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center text-amber-400">
                <i className="fas fa-font"></i>
              </div>
              <p className="text-sm font-black">{t.quickFontSize}</p>
           </div>
           <div className="flex items-center gap-4 bg-white/10 p-2 rounded-2xl">
              <button onClick={() => updateViewFontSize(activeTab, -1)} className="w-10 h-10 bg-white/20 hover:bg-white/30 rounded-xl transition-colors flex items-center justify-center">
                <i className="fas fa-minus text-xs"></i>
              </button>
              <span className="text-2xl font-black w-12 text-center">{fontSizes[activeTab]}</span>
              <button onClick={() => updateViewFontSize(activeTab, 1)} className="w-10 h-10 bg-white/20 hover:bg-white/30 rounded-xl transition-colors flex items-center justify-center">
                <i className="fas fa-plus text-xs"></i>
              </button>
           </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
          <div className="space-y-6">
            {/* Language Switch */}
            <div className="space-y-4">
              <label className="text-xs font-black text-gray-500 flex items-center gap-2">
                <i className="fas fa-globe text-indigo-400"></i> {t.language}
              </label>
              <div className="flex p-1 bg-gray-100 rounded-2xl">
                <button 
                  onClick={() => setLang('ar')}
                  className={`flex-1 py-3 rounded-xl font-bold transition-all ${lang === 'ar' ? 'bg-white text-indigo-600 shadow-md' : 'text-gray-400'}`}
                >
                  العربية
                </button>
                <button 
                  onClick={() => setLang('en')}
                  className={`flex-1 py-3 rounded-xl font-bold transition-all ${lang === 'en' ? 'bg-white text-indigo-600 shadow-md' : 'text-gray-400'}`}
                >
                  English
                </button>
              </div>
            </div>

            {/* Page Zoom Level (Layout) */}
            <div className="space-y-4">
              <label className="text-xs font-black text-gray-500 flex items-center gap-2">
                <i className="fas fa-expand text-indigo-400"></i> {t.zoom}
              </label>
              <div className="flex items-center gap-4 p-2 bg-gray-50 rounded-2xl">
                <button onClick={() => setZoom(Math.max(80, zoom - 5))} className="w-10 h-10 bg-white rounded-xl shadow-sm text-gray-400 hover:text-indigo-600 transition-colors">
                  <i className="fas fa-minus text-xs"></i>
                </button>
                <div className="flex-1 text-center font-black text-indigo-600">{zoom}%</div>
                <button onClick={() => setZoom(Math.min(120, zoom + 5))} className="w-10 h-10 bg-white rounded-xl shadow-sm text-gray-400 hover:text-indigo-600 transition-colors">
                  <i className="fas fa-plus text-xs"></i>
                </button>
              </div>
            </div>
          </div>

          {/* Granular Font Size Controls */}
          <div className="space-y-4">
             <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-black text-gray-500 flex items-center gap-2">
                  <i className="fas fa-font text-indigo-400"></i> {t.perPageFontSize}
                </label>
                <button onClick={applyFontSizeToAll} className="text-[9px] font-black bg-indigo-50 text-indigo-600 px-3 py-1.5 rounded-lg hover:bg-indigo-600 hover:text-white transition-all">
                  <i className="fas fa-check-double mr-1"></i> {t.applyToAll}
                </button>
             </div>
             
             <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50 p-4 rounded-3xl max-h-[250px] overflow-y-auto no-scrollbar border border-gray-100">
                {viewNames.map(view => (
                  <div key={view.id} className="bg-white p-3 rounded-2xl shadow-sm border border-gray-50 flex items-center justify-between">
                    <span className="text-[10px] font-bold text-gray-600">{view.label}</span>
                    <div className="flex items-center gap-3">
                       <button onClick={() => updateViewFontSize(view.id, -1)} className="w-7 h-7 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors">
                         <i className="fas fa-minus text-[8px]"></i>
                       </button>
                       <span className="text-xs font-black text-indigo-600 w-5 text-center">{fontSizes[view.id]}</span>
                       <button onClick={() => updateViewFontSize(view.id, 1)} className="w-7 h-7 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400 hover:bg-green-50 hover:text-green-500 transition-colors">
                         <i className="fas fa-plus text-[8px]"></i>
                       </button>
                    </div>
                  </div>
                ))}
             </div>
          </div>
        </div>
      </div>

      {/* Master Data Card */}
      <div className="bg-white p-6 md:p-8 rounded-[40px] shadow-2xl border border-gray-100">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600"><i className="fas fa-cog text-xl"></i></div>
            <div><h3 className="text-xl font-black text-gray-800">{t.masterDataTitle}</h3><p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">{t.masterDataSub}</p></div>
          </div>
          
          {hasChanges && (
            <button 
              onClick={saveAllChanges} 
              disabled={loading}
              className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 rounded-2xl font-black shadow-xl shadow-green-100 flex items-center gap-3 transition-all animate-bounce"
            >
              {loading ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-save"></i>}
              {t.saveFinal}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="space-y-6">
            <div className="border-2 border-dashed border-gray-100 rounded-[32px] p-10 flex flex-col items-center justify-center text-center hover:border-indigo-200 transition-all bg-gray-50/30 group">
              <input type="file" accept=".xlsx, .xls, .csv" onChange={handleFileUpload} className="hidden" id="master-upload"/>
              <label htmlFor="master-upload" className="cursor-pointer w-full">
                <div className="w-16 h-16 bg-white rounded-[24px] flex items-center justify-center mb-4 shadow-sm mx-auto group-hover:scale-110 transition-transform"><i className="fas fa-file-excel text-2xl text-green-500"></i></div>
                <p className="text-sm font-black text-gray-700">{t.uploadExcel}</p>
              </label>
            </div>
          </div>

          <div className="space-y-3">
            <div className="max-h-[500px] overflow-y-auto pr-2 no-scrollbar space-y-3">
              {categories.map((cat) => (
                <div key={cat.key} className="relative">
                  <div className="flex gap-2">
                    <button onClick={() => setActiveDropdown(activeDropdown === cat.key ? null : cat.key)} className={`flex-1 flex items-center justify-between p-4 rounded-2xl transition-all border ${activeDropdown === cat.key ? 'bg-indigo-900 text-white border-indigo-900 shadow-xl' : 'bg-white border-gray-100 text-gray-700 shadow-sm'}`}>
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${activeDropdown === cat.key ? 'bg-white/20' : 'bg-indigo-50 text-indigo-500'}`}><i className={`fas ${cat.icon} text-sm`}></i></div>
                        <div className={`${lang === 'ar' ? 'text-right' : 'text-left'}`}>
                          <p className={`text-[9px] font-black uppercase tracking-tighter ${activeDropdown === cat.key ? 'text-indigo-200' : 'text-gray-400'}`}>{cat.label}</p>
                          <p className="text-xs font-black">{cat.count} {t.items}</p>
                        </div>
                      </div>
                      <i className={`fas fa-chevron-left text-[10px] transition-transform ${activeDropdown === cat.key ? '-rotate-90' : ''}`}></i>
                    </button>
                    <button onClick={() => { setAddingTo(addingTo === cat.key ? null : cat.key); setNewItemValue(''); }} className={`w-12 rounded-2xl flex items-center justify-center border transition-all ${addingTo === cat.key ? 'bg-amber-500 text-white border-amber-500 shadow-lg' : 'bg-white border-gray-100 text-amber-500 shadow-sm'}`}>
                      <i className={`fas ${addingTo === cat.key ? 'fa-times' : 'fa-plus'}`}></i>
                    </button>
                  </div>

                  {addingTo === cat.key && (
                    <div className="mt-2 bg-amber-50 p-3 rounded-2xl border border-amber-100 flex gap-2 animate-in slide-in-from-top-2 z-10 relative">
                      <input autoFocus type="text" placeholder={t.name + "..."} className="flex-1 p-3 rounded-xl text-xs font-bold border border-amber-200 outline-none" value={newItemValue} onChange={(e) => setNewItemValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleManualAdd(cat.key)}/>
                      <button onClick={() => handleManualAdd(cat.key)} className="bg-amber-600 text-white px-4 py-2 rounded-xl text-xs font-black">{t.add}</button>
                    </div>
                  )}

                  {activeDropdown === cat.key && (
                    <div className="mt-2 bg-white border border-gray-100 rounded-2xl shadow-2xl overflow-hidden z-20 relative max-h-60 overflow-y-auto animate-in fade-in slide-in-from-top-2">
                      <div className="p-2 divide-y divide-gray-50">
                        {(draftData[cat.key] as string[] || []).map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between p-3 hover:bg-gray-50 group rounded-xl transition-colors">
                            <span className="text-xs font-bold text-gray-700">{item}</span>
                            <button onClick={() => removeItem(cat.key, item)} className="w-8 h-8 rounded-lg flex items-center justify-center text-red-200 hover:text-red-500"><i className="fas fa-times text-[10px]"></i></button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MasterDataUpload;
