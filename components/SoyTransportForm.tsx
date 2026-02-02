
import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { OperationStatus, TransportRecord, MasterData, Release } from '../types';
import { transportService } from '../firebase';
import AutocompleteInput from './AutocompleteInput';
import { ToastType } from './Toast';
import { exportToExcel } from '../utils/excelExport';
import { Language } from '../utils/translations';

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
  onRefresh?: () => void;
  onNotify?: (message: string, type: ToastType) => void;
  onCancel?: () => void;
  t: any;
  lang: Language;
}

const SoyTransportForm: React.FC<Props> = ({ existingData = [], masterData, releases = [], onRefresh, onNotify, onCancel, t, lang }) => {
  const initialFormState: Partial<TransportRecord> = {
    date: new Date().toISOString().split('T')[0],
    departureTime: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    status: OperationStatus.IN_PROGRESS,
    weight: 0,
    carNumber: '',
    driverName: '',
    driverPhone: '',
    goodsType: 'صويا',
    orderNo: '',
    contractorName: '',
    waybillNo: '',
    unloadingSite: '',
    notes: ''
  };

  const [formData, setFormData] = useState<Partial<TransportRecord>>(initialFormState);
  const [loading, setLoading] = useState(false);

  // حساب الرصيد المتاح لهذا الموقع والأمر التوريدي لصنف الصويا
  const availableBalance = useMemo(() => {
    if (!formData.unloadingSite || !formData.orderNo) return null;
    
    const relevantReleases = releases.filter(rel => 
      String(rel.siteName || '').trim() === String(formData.unloadingSite).trim() &&
      String(rel.orderNo || '').trim() === String(formData.orderNo).trim()
    );

    if (relevantReleases.length === 0) return 0;

    const totalReleased = relevantReleases.reduce((sum, r) => sum + Number(r.totalQuantity || 0), 0);
    const totalConsumed = (existingData || []).filter(r => 
      String(r.unloadingSite || '').trim() === String(formData.unloadingSite).trim() &&
      String(r.orderNo || '').trim() === String(formData.orderNo).trim()
    ).reduce((sum, r) => sum + Number(r.weight || 0), 0);

    return Math.max(0, totalReleased - totalConsumed);
  }, [formData.unloadingSite, formData.orderNo, releases, existingData]);

  const isWeightValid = availableBalance === null || formData.weight === 0 || (formData.weight || 0) <= availableBalance;
  const noRelease = availableBalance === 0;

  const carSuggestions = useMemo(() => Array.from(new Set([...(masterData.cars || []), ...(existingData || []).map(r => r.carNumber)])), [existingData, masterData]);
  const driverSuggestions = useMemo(() => Array.from(new Set([...(masterData.drivers || []), ...(existingData || []).map(r => r.driverName)])), [existingData, masterData]);
  const contractorSuggestions = useMemo(() => Array.from(new Set([...(masterData.contractors || []), ...(existingData || []).map(r => r.contractorName || '')])), [existingData, masterData]);
  const unloadingSuggestions = useMemo(() => Array.from(new Set([...(masterData.unloadingSites || []), ...(existingData || []).map(r => r.unloadingSite)])), [existingData, masterData]);
  const goodsSuggestions = useMemo(() => Array.from(new Set([...(masterData.goodsTypes || []), 'صويا'])), [masterData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isWeightValid) {
      onNotify?.(t.insufficientBalance, 'error');
      return;
    }
    if (noRelease) {
      onNotify?.(t.noReleaseFound, 'error');
      return;
    }

    setLoading(true);
    try {
      const autoId = `SOY-${Math.floor(1000 + Math.random() * 9000)}`;
      const newRecord = { ...formData, autoId } as TransportRecord;
      await transportService.addRecord(newRecord);
      setFormData(initialFormState);
      onNotify?.(t.saveAndConfirm, 'success');
      if (onRefresh) onRefresh();
    } catch (error) {
      onNotify?.('خطأ في المزامنة', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement> | { target: { name: string, value: any } }) => {
    const { name, value } = e.target;
    let finalValue: any = value;
    
    if ('type' in e.target && (e.target as any).type === 'number') finalValue = Number(value);
    if (name === 'carNumber') finalValue = formatCarPlate(value);

    setFormData(prev => {
      const updated = { ...prev, [name]: finalValue };
      if (name === 'driverName' && value) {
        const lastRecord = (existingData || []).find(r => r.driverName === value);
        if (lastRecord?.driverPhone) updated.driverPhone = lastRecord.driverPhone;
      }
      return updated;
    });
  }, [existingData]);

  return (
    <div className="max-w-6xl mx-auto pb-10">
      <div className="bg-white p-6 md:p-12 rounded-[40px] shadow-2xl border border-gray-100 relative overflow-hidden animate-in fade-in duration-700">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500"></div>
        
        <div className="flex flex-row-reverse justify-between items-center mb-12">
          <div className="text-right">
            <h3 className="text-3xl font-black text-slate-800 tracking-tight">تسجيل نقلة خامات جديدة</h3>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">المزامنة مع جوجل شيت تلقائية</p>
          </div>
          <button type="button" onClick={() => exportToExcel([formData as TransportRecord])} className="bg-emerald-600 hover:bg-emerald-700 text-white w-12 h-12 rounded-xl flex items-center justify-center shadow-lg transition-transform active:scale-95">
             <i className="fas fa-file-excel text-lg"></i>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-10 gap-y-8">
            <div className="flex flex-col gap-2">
              <label className="text-xs font-black text-slate-500 uppercase px-1 text-right">{t.date}</label>
              <input required type="date" name="date" value={formData.date} onChange={handleChange} className="w-full bg-slate-50 border-none p-5 rounded-2xl font-bold text-slate-700 outline-none text-base focus:ring-2 ring-indigo-100 transition-all" />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-black text-slate-500 uppercase px-1 text-right">وقت الخروج</label>
              <div className="relative">
                <input required type="time" name="departureTime" value={formData.departureTime} onChange={handleChange} className="w-full bg-slate-50 border-none p-5 rounded-2xl font-bold text-indigo-600 outline-none text-base focus:ring-2 ring-indigo-100" />
                <i className="fas fa-clock absolute left-5 top-1/2 -translate-y-1/2 text-slate-300"></i>
              </div>
            </div>

            <AutocompleteInput label="رقم السيارة" name="carNumber" value={formData.carNumber || ''} onChange={handleChange} suggestions={carSuggestions} placeholder="أ ب ج 123" required />
            <AutocompleteInput label="السائق" name="driverName" value={formData.driverName || ''} onChange={handleChange} suggestions={driverSuggestions} placeholder="الاسم" required />
            
            <div className="flex flex-col gap-2">
              <label className="text-xs font-black text-slate-500 uppercase px-1 text-right">هاتف السائق</label>
              <input required type="tel" name="driverPhone" value={formData.driverPhone} onChange={handleChange} placeholder="05xxxxxxxxx" className="w-full bg-slate-50 border-none p-5 rounded-2xl font-bold text-slate-700 outline-none text-base focus:ring-2 ring-indigo-100" />
            </div>

            <AutocompleteInput label="البضاعة" name="goodsType" value={formData.goodsType || ''} onChange={handleChange} suggestions={goodsSuggestions} placeholder="البضاعة" required />
            <AutocompleteInput label="رقم أمر التوريد" name="orderNo" value={formData.orderNo || ''} onChange={handleChange} suggestions={masterData.orderNumbers || []} placeholder="رقم أمر التوريد" required />
            
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center px-1">
                <label className="text-xs font-black text-slate-500 uppercase text-right">الوزن الصافي (طن)</label>
                {availableBalance !== null && (
                  <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${availableBalance > 0 ? 'bg-indigo-100 text-indigo-700' : 'bg-red-100 text-red-700'}`}>
                    {t.availableBalance}: {availableBalance.toLocaleString()}
                  </span>
                )}
              </div>
              <input required type="number" step="0.01" name="weight" value={formData.weight || ''} onChange={handleChange} placeholder="0.00" className={`w-full p-5 rounded-2xl font-black outline-none text-base border-2 transition-all ${!isWeightValid ? 'bg-red-50 border-red-300 text-red-700' : 'bg-slate-50 border-transparent text-slate-800 focus:border-indigo-100'}`} />
              {!isWeightValid && <p className="text-[9px] text-red-600 font-bold mt-1 px-1">{t.insufficientBalance}</p>}
              {noRelease && <p className="text-[9px] text-red-600 font-bold mt-1 px-1">{t.noReleaseFound}</p>}
            </div>

            <AutocompleteInput label="مقاول النقل" name="contractorName" value={formData.contractorName || ''} onChange={handleChange} suggestions={contractorSuggestions} placeholder="مقاول النقل" required />

            <div className="flex flex-col gap-2">
              <label className="text-xs font-black text-slate-500 uppercase px-1 text-right">رقم البوليصة</label>
              <input required type="text" name="waybillNo" value={formData.waybillNo} onChange={handleChange} placeholder="رقم البوليصة" className="w-full bg-slate-50 border-none p-5 rounded-2xl font-bold text-slate-700 outline-none text-base focus:ring-2 ring-indigo-100" />
            </div>
          </div>

          <div className="space-y-8 pt-4">
            <div className="flex flex-col gap-2">
              <label className="text-xs font-black text-slate-500 uppercase px-1 text-right">موقع التعتيق / التفريغ</label>
              <AutocompleteInput label="" name="unloadingSite" value={formData.unloadingSite || ''} onChange={handleChange} suggestions={unloadingSuggestions} placeholder="موقع التعتيق / التفريغ" required />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-black text-slate-500 uppercase px-1 text-right">ملاحظات إضافية</label>
              <textarea name="notes" value={formData.notes} onChange={handleChange} placeholder="اكتب أي ملاحظات هنا..." rows={3} className="w-full bg-slate-50 border-none p-6 rounded-[32px] font-bold text-slate-700 outline-none text-base resize-none focus:ring-2 ring-indigo-100"></textarea>
            </div>
          </div>

          <div className="flex flex-row-reverse justify-between items-center pt-12 border-t border-slate-50 no-print">
            <button disabled={loading || !isWeightValid || noRelease} type="submit" className={`px-12 md:px-32 py-5 rounded-[26px] font-black text-base shadow-2xl transition-all active:scale-95 flex items-center gap-4 ${(!isWeightValid || noRelease) ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none' : 'bg-indigo-600 text-white shadow-indigo-200 hover:bg-indigo-700'}`}>
              {loading ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-save"></i>}
              اعتماد وحفظ السجل النهائي
            </button>
            
            <button type="button" onClick={onCancel} className="bg-slate-100 text-slate-500 px-12 py-5 rounded-[26px] font-black text-base hover:bg-slate-200 transition-all">
              إلغاء العملية
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SoyTransportForm;
