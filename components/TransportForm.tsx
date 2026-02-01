import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { OperationStatus, TransportRecord, MasterData, Release } from '../types';
import { transportService } from '../firebase';
import AutocompleteInput from './AutocompleteInput';
import { ToastType } from './Toast';
import { exportToExcel } from '../utils/excelExport';

const formatCarPlate = (val: string) => {
  const clean = val.replace(/\s+/g, '');
  let formatted = '';
  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    const next = clean[i + 1];
    const isLetter = /[a-zA-Z\u0600-\u06FF]/.test(char);
    const isDigit = /[0-9]/.test(char);
    formatted += char;
    if (next) {
      const nextIsLetter = /[a-zA-Z\u0600-\u06FF]/.test(next);
      if (isLetter) {
        formatted += ' ';
      } else if (isDigit && nextIsLetter) {
        formatted += ' ';
      }
    }
  }
  return formatted;
};

interface Props {
  existingData: TransportRecord[];
  masterData: MasterData;
  releases: Release[];
  editRecord?: TransportRecord | null;
  onLocalAdd?: (record: TransportRecord) => void;
  onRefresh?: () => void;
  onNotify?: (message: string, type: ToastType) => void;
  onCancel?: () => void;
  t: any;
}

const TransportForm: React.FC<Props> = ({ existingData, masterData, releases, editRecord, onLocalAdd, onRefresh, onNotify, onCancel, t }) => {
  const initialFormState = {
    date: new Date().toISOString().split('T')[0],
    departureTime: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    status: OperationStatus.IN_PROGRESS,
    weight: 0,
    tripsCount: 1,
    carNumber: '',
    driverName: '',
    driverPhone: '',
    goodsType: '',
    orderNo: '',
    contractorName: '',
    waybillNo: '',
    loadingSite: '',
    unloadingSite: '',
    notes: ''
  };

  const [formData, setFormData] = useState<Partial<TransportRecord>>(initialFormState);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (editRecord) {
      setFormData(editRecord);
    } else {
      setFormData(initialFormState);
    }
  }, [editRecord]);

  const balances = useMemo(() => {
    const totalReleased: Record<string, number> = {};
    const totalConsumed: Record<string, number> = {};
    releases.forEach(rel => {
      const key = `${rel.siteName}_${rel.goodsType}_${rel.orderNo}`;
      totalReleased[key] = (totalReleased[key] || 0) + Number(rel.totalQuantity || 0);
    });
    existingData.forEach(rec => {
      if (editRecord && rec.autoId === editRecord.autoId) return;
      const key = `${rec.unloadingSite}_${rec.goodsType}_${rec.orderNo}`;
      totalConsumed[key] = (totalConsumed[key] || 0) + Number(rec.weight || 0);
    });
    return { totalReleased, totalConsumed };
  }, [releases, existingData, editRecord]);

  const carSuggestions = useMemo(() => Array.from(new Set([...(masterData.cars || []), ...existingData.map(r => r.carNumber)])), [existingData, masterData]);
  const driverSuggestions = useMemo(() => Array.from(new Set([...(masterData.drivers || []), ...existingData.map(r => r.driverName)])), [existingData, masterData]);
  const contractorSuggestions = useMemo(() => Array.from(new Set([...(masterData.contractors || []), ...existingData.map(r => r.contractorName || '')])), [existingData, masterData]);
  const goodsSuggestions = useMemo(() => Array.from(new Set([...(masterData.goodsTypes || []), ...existingData.map(r => r.goodsType)])), [existingData, masterData]);
  const orderSuggestions = useMemo(() => Array.from(new Set([...(masterData.orderNumbers || []), ...releases.map(r => r.orderNo)])), [releases, masterData]);
  const unloadingSuggestions = useMemo(() => Array.from(new Set([...(masterData.unloadingSites || []), ...existingData.map(r => r.unloadingSite)])), [existingData, masterData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = `${formData.unloadingSite}_${formData.goodsType}_${formData.orderNo}`;
    const released = balances.totalReleased[key] || 0;
    const consumed = balances.totalConsumed[key] || 0;
    const available = released - consumed;

    if (released === 0) {
      alert(t.noRecords);
      return;
    }
    if ((formData.weight || 0) > available) {
      alert(`${t.remaining}: ${available.toLocaleString()} ${t.ton}`);
      return;
    }

    setLoading(true);
    try {
      if (editRecord) {
        await transportService.updateRecord(formData);
        if (onCancel) onCancel();
      } else {
        const autoId = `TR-${Math.floor(1000 + Math.random() * 9000)}`;
        const newRecord = { ...formData, autoId } as TransportRecord;
        if (onLocalAdd) onLocalAdd(newRecord);
        await transportService.addRecord(newRecord);
        setFormData(initialFormState);
      }
      if (onRefresh) onRefresh();
    } catch (error) {
      console.error("Submit error");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    const finalValue = name === 'carNumber' ? formatCarPlate(value) : value;
    setFormData(prev => {
      const updated = { ...prev, [name]: (name === 'weight' || name === 'tripsCount') ? Number(finalValue) : finalValue };
      if (name === 'driverName' && value) {
        const lastRecord = existingData.find(r => r.driverName === value);
        if (lastRecord?.driverPhone) updated.driverPhone = lastRecord.driverPhone;
      }
      return updated;
    });
  }, [existingData]);

  const currentAvailable = useMemo(() => {
    if (!formData.unloadingSite || !formData.goodsType || !formData.orderNo) return null;
    const key = `${formData.unloadingSite}_${formData.goodsType}_${formData.orderNo}`;
    return (balances.totalReleased[key] || 0) - (balances.totalConsumed[key] || 0);
  }, [formData.unloadingSite, formData.goodsType, formData.orderNo, balances]);

  return (
    <div className="bg-white p-5 md:p-8 rounded-[35px] shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] border border-gray-100 mb-8 relative overflow-hidden transition-all duration-500">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-amber-500 no-print"></div>
      
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-3 border-b border-gray-50 pb-5 no-print">
        <div>
          <h3 className="text-xl font-black text-gray-800 flex items-center gap-2">
            <div className={`w-9 h-9 ${editRecord ? 'bg-amber-100 text-amber-600' : 'bg-indigo-50 text-indigo-600'} rounded-xl flex items-center justify-center shadow-inner`}>
              <i className={`fas ${editRecord ? 'fa-edit' : 'fa-plus-circle'} text-sm`}></i>
            </div>
            {editRecord ? `${t.editRecord} ${editRecord.autoId}` : t.newTransportTitle}
          </h3>
          <p className="text-[9px] font-bold text-gray-400 mr-12 mt-0.5">{t.syncStatusSub}</p>
        </div>
        
        <div className="flex gap-2 items-center self-end md:self-auto">
          <button type="button" onClick={() => exportToExcel([formData as TransportRecord])} className="bg-green-600 text-white px-4 py-2 rounded-xl text-[10px] font-black flex items-center gap-2 shadow-sm transition-transform active:scale-95">
            <i className="fas fa-file-excel"></i> Excel
          </button>
          {currentAvailable !== null && (
            <div className={`px-3 py-2 rounded-xl text-[9px] font-black border flex items-center gap-1.5 ${currentAvailable > 0 ? 'bg-green-50 border-green-100 text-green-700' : 'bg-red-50 border-red-100 text-red-700'}`}>
              <i className="fas fa-info-circle"></i> {currentAvailable.toLocaleString()} {t.ton}
            </div>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
          <div className="flex flex-col">
            <label className="text-[10px] font-black text-gray-500 px-1 mb-1">{t.date}</label>
            <input required type="date" name="date" value={formData.date} onChange={handleChange} className="w-full bg-[#F8F9FD] border-transparent p-3 rounded-xl font-bold text-gray-700 outline-none text-xs" />
          </div>
          <div className="flex flex-col">
            <label className="text-[10px] font-black text-gray-500 px-1 mb-1">{t.departureTime}</label>
            <input required type="time" name="departureTime" value={formData.departureTime} onChange={handleChange} className="w-full bg-[#F8F9FD] border-transparent p-3 rounded-xl font-bold text-indigo-600 outline-none text-xs" />
          </div>
          <AutocompleteInput label={t.carNumber} name="carNumber" value={formData.carNumber || ''} onChange={handleChange} suggestions={carSuggestions} placeholder="أ ب ج 123" required />
          <AutocompleteInput label={t.driver} name="driverName" value={formData.driverName || ''} onChange={handleChange} suggestions={driverSuggestions} placeholder={t.name} required />
          <div className="flex flex-col">
            <label className="text-[10px] font-black text-gray-500 px-1 mb-1">{t.driverPhone}</label>
            <input required type="tel" name="driverPhone" value={formData.driverPhone} onChange={handleChange} placeholder="05xxxxxxxx" className="w-full bg-[#F8F9FD] border-transparent p-3 rounded-xl font-bold text-gray-700 outline-none text-xs" />
          </div>
          <AutocompleteInput label={t.goods} name="goodsType" value={formData.goodsType || ''} onChange={handleChange} suggestions={goodsSuggestions} placeholder={t.goods} required />
          <AutocompleteInput label={t.orderNo} name="orderNo" value={formData.orderNo || ''} onChange={handleChange} suggestions={orderSuggestions} placeholder={t.orderNo} required />
          <div className="flex flex-col">
            <label className="text-[10px] font-black text-gray-500 px-1 mb-1">{t.netWeight}</label>
            <input required type="number" step="0.01" name="weight" value={formData.weight || ''} onChange={handleChange} placeholder="0.00" className="w-full bg-[#F8F9FD] border-transparent p-3 rounded-xl font-black text-indigo-700 outline-none text-xs" />
          </div>
          <AutocompleteInput label={t.contractors} name="contractorName" value={formData.contractorName || ''} onChange={handleChange} suggestions={contractorSuggestions} placeholder={t.contractors} required />
          <div className="flex flex-col">
            <label className="text-[10px] font-black text-gray-500 px-1 mb-1">{t.waybillNo}</label>
            <input required type="text" name="waybillNo" value={formData.waybillNo} onChange={handleChange} placeholder={t.waybillNo} className="w-full bg-[#F8F9FD] border-transparent p-3 rounded-xl font-bold text-gray-700 outline-none text-xs" />
          </div>
          <div className="flex flex-col lg:col-span-2">
            <AutocompleteInput label={t.unloadingSite} name="unloadingSite" value={formData.unloadingSite || ''} onChange={handleChange} suggestions={unloadingSuggestions} placeholder={t.unloadingSite} required />
          </div>
        </div>

        <div className="flex flex-col">
          <label className="text-[10px] font-black text-gray-500 px-1 mb-1">{t.notes}</label>
          <textarea name="notes" value={formData.notes} onChange={handleChange} placeholder={t.notesPlaceholder} rows={2} className="w-full bg-[#F8F9FD] border-transparent p-4 rounded-2xl font-bold text-gray-700 outline-none resize-none text-xs"></textarea>
        </div>

        <div className="pt-4 border-t border-gray-50 no-print">
          <div className="flex flex-row gap-3">
            <button disabled={loading} type="submit" className={`flex-[2] ${editRecord ? 'bg-amber-600' : 'bg-indigo-600'} text-white py-3 px-6 rounded-2xl font-black text-sm shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95 disabled:bg-gray-400 group`}>
              {loading ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-check-circle"></i>}
              <span>{loading ? t.syncing : (editRecord ? t.saveChanges : t.saveAndConfirm)}</span>
            </button>
            <button disabled={loading} type="button" onClick={onCancel} className="flex-1 bg-gray-100 text-gray-500 py-3 px-6 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all active:scale-95">
              <i className="fas fa-times text-xs"></i>
              <span>{editRecord ? t.cancelEdit : t.cancelProcess}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default TransportForm;