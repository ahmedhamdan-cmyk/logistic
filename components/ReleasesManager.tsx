
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Release, TransportRecord, MasterData } from '../types';
import { transportService } from '../firebase';
import AutocompleteInput from './AutocompleteInput';
import { ToastType } from './Toast';
import { Language } from '../utils/translations';

interface Props {
  releases: Release[];
  records: TransportRecord[];
  masterData: MasterData;
  onRefresh?: () => void;
  onNotify?: (message: string, type: ToastType) => void;
  onLocalAdd?: (newReleases: Release[]) => void;
  onSave?: () => void;
  t: any;
  lang: Language;
  selectedMaterial: 'soy' | 'maize' | null;
}

interface Distribution {
  siteName: string;
  quantity: number;
}

const ReleasesManager: React.FC<Props> = ({ releases, records, masterData, onRefresh, onNotify, onLocalAdd, onSave, t, lang, selectedMaterial }) => {
  const formRef = useRef<HTMLDivElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const isSoy = selectedMaterial === 'soy';
  const materialName = isSoy ? (lang === 'ar' ? 'صويا' : 'Soybeans') : (lang === 'ar' ? 'ذرة صفراء' : 'Maize');

  const [header, setHeader] = useState({
    releaseNo: '',
    orderNo: '',
    date: new Date().toISOString().split('T')[0],
    goodsType: materialName,
    notes: ''
  });
  
  useEffect(() => {
    if (!editingId) {
      setHeader(prev => ({ ...prev, goodsType: materialName }));
    }
  }, [materialName, editingId]);

  const [distributions, setDistributions] = useState<Distribution[]>([
    { siteName: '', quantity: 0 }
  ]);
  
  const [loading, setLoading] = useState(false);

  const addDistributionRow = () => {
    setDistributions([...distributions, { siteName: '', quantity: 0 }]);
  };

  const removeDistributionRow = (index: number) => {
    if (distributions.length > 1) {
      setDistributions(distributions.filter((_, i) => i !== index));
    }
  };

  const updateDistribution = (index: number, field: keyof Distribution, value: string | number) => {
    const newDist = [...distributions];
    newDist[index] = { ...newDist[index], [field]: value };
    setDistributions(newDist);
  };

  const handleEditClick = (rel: Release) => {
    setEditingId(rel.id || rel.releaseNo);
    setHeader({
      releaseNo: rel.releaseNo,
      orderNo: rel.orderNo,
      date: rel.date.includes('T') ? rel.date.split('T')[0] : rel.date,
      goodsType: rel.goodsType,
      notes: rel.notes || ''
    });
    setDistributions([{ siteName: rel.siteName, quantity: rel.totalQuantity }]);
    
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setHeader({
      releaseNo: '', orderNo: '',
      date: new Date().toISOString().split('T')[0],
      goodsType: materialName, notes: ''
    });
    setDistributions([{ siteName: '', quantity: 0 }]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const invalid = distributions.some(d => !d.siteName || d.quantity <= 0);
    if (invalid || !header.releaseNo || !header.orderNo || !header.goodsType) {
      onNotify?.(t.errorSync, 'warning');
      return;
    }

    setLoading(true);
    try {
      if (editingId) {
        const updatedRecord = {
          ...header,
          siteName: distributions[0].siteName,
          totalQuantity: distributions[0].quantity,
          id: editingId
        };
        await transportService.updateRelease(updatedRecord);
        onNotify?.(t.saveChanges, 'success');
      } else {
        await transportService.addReleasesBulk(header, distributions);
        onNotify?.(t.deletedSuccess, 'success');
      }
      
      if (onRefresh) onRefresh();
      cancelEdit();
      if (onSave) onSave();
    } catch (err) {
      onNotify?.(t.errorSync, 'error');
    } finally {
      setLoading(false);
    }
  };

  // @google/genai guidelines: Fixed handleDelete to include goodsType argument for transportService.deleteRelease
  const handleDelete = async (id: string, goodsType: string) => {
    if (window.confirm(t.deleteConfirm)) {
      setLoading(true);
      try {
        await transportService.deleteRelease(id, goodsType);
        if (onRefresh) onRefresh();
      } catch (err) {
        onNotify?.('Error', 'error');
      } finally {
        setLoading(false);
      }
    }
  };

  const totalPlannedQuantity = useMemo(() => distributions.reduce((sum, d) => sum + (d.quantity || 0), 0), [distributions]);

  return (
    <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      <div ref={formRef} className={`bg-white p-6 md:p-8 rounded-[40px] shadow-2xl border ${editingId ? 'border-amber-200 shadow-amber-50' : 'border-gray-100'} relative overflow-hidden transition-all duration-500`}>
        <div className="flex justify-between items-center mb-6 relative z-10">
          <h3 className="text-xl font-black text-gray-800 flex items-center gap-3">
            <div className={`w-10 h-10 ${editingId ? 'bg-amber-100 text-amber-600' : 'bg-indigo-50 text-indigo-600'} rounded-xl flex items-center justify-center`}>
              <i className={`fas ${editingId ? 'fa-edit' : 'fa-file-invoice'} text-sm`}></i>
            </div>
            {editingId ? t.editRecord : t.newReleaseTitle}
          </h3>
          <div className="bg-indigo-900 text-white px-5 py-2.5 rounded-xl shadow-lg flex items-center gap-2">
            <span className="text-[9px] font-black uppercase text-indigo-200">{t.totalQuantity}:</span>
            <span className="text-lg font-black">{totalPlannedQuantity.toLocaleString()} {t.ton}</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-6 bg-gray-50/50 rounded-3xl border border-gray-100 items-end">
            <div className="flex flex-col gap-1.5">
              <label className="text-[9px] font-black text-gray-400 px-2 uppercase">{t.releaseNo}</label>
              <input required value={header.releaseNo} onChange={(e) => setHeader({...header, releaseNo: e.target.value})} placeholder="REF-100" className="bg-white p-3 rounded-xl font-bold shadow-sm outline-none text-sm border focus:border-indigo-300" />
            </div>
            <AutocompleteInput label={t.orderNo} name="orderNo" value={header.orderNo} suggestions={masterData.orderNumbers || []} onChange={(e: any) => setHeader({...header, orderNo: e.target.value})} placeholder={t.orderNo} required />
            <div className="flex flex-col gap-1.5">
              <label className="text-[9px] font-black text-gray-400 px-2 uppercase">{t.date}</label>
              <input required type="date" value={header.date} onChange={(e) => setHeader({...header, date: e.target.value})} className="bg-white p-3 rounded-xl font-bold shadow-sm outline-none text-sm border focus:border-indigo-300" />
            </div>
            
            <div className="flex flex-col gap-1.5">
              <label className="text-[9px] font-black text-gray-400 px-2 uppercase">{t.goods}</label>
              <div className={`bg-gray-100 p-3 rounded-xl font-black shadow-inner flex items-center justify-between text-sm ${isSoy ? 'text-emerald-700' : 'text-amber-700'}`}>
                 <span>{header.goodsType}</span>
                 <i className="fas fa-lock text-[10px] opacity-30"></i>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center px-1">
              <h4 className="text-[10px] font-black text-gray-400 uppercase flex items-center gap-2">
                <i className="fas fa-map-marker-alt text-indigo-400"></i> {t.distributionTitle}
              </h4>
              {!editingId && (
                <button type="button" onClick={addDistributionRow} className="text-[10px] bg-indigo-600 text-white px-4 py-2 rounded-xl font-black shadow-md hover:bg-indigo-700 transition-colors">
                  <i className="fas fa-plus mr-1"></i> {t.addSite}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3">
              {distributions.map((dist, index) => (
                <div key={index} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-white p-4 rounded-3xl border border-gray-100 shadow-sm animate-in slide-in-from-top-2">
                  <div className="md:col-span-7">
                    <AutocompleteInput label={`${t.unloadingSite} #${index + 1}`} name={`site-${index}`} value={dist.siteName} suggestions={masterData.unloadingSites || []} onChange={(e: any) => updateDistribution(index, 'siteName', e.target.value)} placeholder={t.unloadingSite} required />
                  </div>
                  <div className="md:col-span-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[9px] font-black text-gray-400 px-2">{t.weight} ({t.ton})</label>
                      <input required type="number" step="0.01" value={dist.quantity || ''} onChange={(e) => updateDistribution(index, 'quantity', Number(e.target.value))} className="bg-gray-50 p-3 rounded-xl font-black text-indigo-700 outline-none text-sm border-2 border-transparent focus:border-indigo-100" />
                    </div>
                  </div>
                  <div className="md:col-span-1 pb-1 flex justify-center">
                    {!editingId && (
                      <button type="button" onClick={() => removeDistributionRow(index)} className="w-10 h-10 text-red-200 hover:text-red-500 rounded-xl transition-all">
                        <i className="fas fa-trash-alt text-sm"></i>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-50">
            {editingId && (
              <button type="button" onClick={cancelEdit} className="bg-gray-100 text-gray-600 px-6 py-3 rounded-2xl font-black shadow-sm text-sm flex items-center gap-2 hover:bg-gray-200 transition-colors">
                <i className="fas fa-times"></i>
                {t.cancelEdit}
              </button>
            )}
            <button disabled={loading} className={`${editingId ? 'bg-amber-600' : 'bg-indigo-600'} text-white px-8 py-3 rounded-2xl font-black shadow-xl disabled:opacity-50 text-base flex items-center gap-3 hover:opacity-90 transition-all active:scale-95`}>
              {loading ? <i className="fas fa-spinner fa-spin"></i> : <i className={`fas ${editingId ? 'fa-save' : 'fa-check-circle'}`}></i>}
              {loading ? t.syncing : (editingId ? t.saveChanges : t.saveRelease)}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-[40px] shadow-2xl border border-gray-100 overflow-hidden">
        <div className="p-8 border-b border-gray-50 bg-gray-50/20 flex justify-between items-center">
           <div>
             <h3 className="text-xl font-black text-gray-800 flex items-center gap-3">
               <i className="fas fa-list-ul text-indigo-600"></i> {t.releasesLogTitle}
             </h3>
             <p className="text-[9px] text-gray-400 font-bold uppercase mt-1">{t.realtimeSync}</p>
           </div>
           <div className="text-[10px] font-black text-gray-500 bg-white px-4 py-2 rounded-xl shadow-sm border border-gray-100">{t.totalLogs}: {releases.length}</div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse">
            <thead className="bg-gray-50/50 text-[10px] font-black text-gray-400 uppercase">
              <tr>
                <th className="px-4 py-4 border-b">{t.releaseNo}</th>
                <th className="px-4 py-4 border-b">{t.orderNo}</th>
                <th className="px-8 py-4 border-b">{t.date}</th>
                <th className="px-4 py-4 border-b">{t.unloadingSite}</th>
                <th className="px-4 py-4 border-b">{t.goods}</th>
                <th className="px-4 py-4 border-b">{t.weight}</th>
                <th className="px-4 py-4 border-b">{t.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {releases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-8 py-16 text-center text-gray-300 italic font-bold text-base">{t.noReleasesFound}</td>
                </tr>
              ) : (
                [...releases].reverse().map((rel, idx) => (
                  <tr key={idx} className={`hover:bg-indigo-50/30 transition-all duration-300 ${editingId === (rel.id || rel.releaseNo) ? 'bg-amber-50/50' : ''}`}>
                    <td className="px-4 py-6 font-black text-gray-700 text-sm">{rel.releaseNo}</td>
                    <td className="px-4 py-6 font-black text-amber-600 text-sm">{rel.orderNo}</td>
                    <td className="px-8 py-6 text-xs font-bold text-gray-500 whitespace-nowrap">{rel.date.split('T')[0]}</td>
                    <td className="px-4 py-6 font-black text-gray-800 text-sm">{rel.siteName}</td>
                    <td className="px-4 py-6 font-bold text-gray-600 text-sm">{rel.goodsType}</td>
                    <td className="px-4 py-6">
                        <span className="font-black text-indigo-700 text-base">
                            {rel.totalQuantity} <span className="text-[10px] font-bold text-indigo-400 ml-1">{t.ton}</span>
                        </span>
                    </td>
                    <td className="px-4 py-6">
                      <div className="flex justify-center gap-2">
                        <button onClick={() => handleEditClick(rel)} className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white flex items-center justify-center transition-all shadow-sm">
                          <i className="fas fa-edit text-xs"></i>
                        </button>
                        <button onClick={() => handleDelete(rel.id || rel.releaseNo, rel.goodsType)} className="w-9 h-9 rounded-xl bg-red-50 text-red-600 hover:bg-red-600 hover:text-white flex items-center justify-center transition-all shadow-sm">
                          <i className="fas fa-trash-alt text-xs"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ReleasesManager;
