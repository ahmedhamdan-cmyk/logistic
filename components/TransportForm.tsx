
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

const InputGroup: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="bg-white p-6 md:p-8 rounded-[40px] border border-gray-100 space-y-6 shadow-sm mb-6 relative">
    <div className="flex items-center justify-end gap-2 mb-4">
      <h4 className="text-[11px] font-black text-indigo-600 uppercase tracking-widest">{title}</h4>
      <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {children}
    </div>
  </div>
);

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
  lang: Language;
  selectedMaterial: 'soy' | 'maize' | null;
}

const TransportForm: React.FC<Props> = ({ existingData = [], masterData, releases = [], editRecord, onLocalAdd, onRefresh, onNotify, onCancel, t, lang, selectedMaterial }) => {
  const initialFormState: Partial<TransportRecord> = {
    date: new Date().toISOString().split('T')[0],
    departureTime: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    status: OperationStatus.IN_PROGRESS,
    weight: 0,
    carNumber: '',
    driverName: '',
    driverPhone: '',
    goodsType: '',
    orderNo: '',
    contractorName: '',
    waybillNo: '',
    loadingSite: '',
    unloadingSite: '',
    notes: '',
    carType: '',
    transportMethod: '',
    port: '',
    shipName: '',
    loader: '',
    operationEmployee: '',
    warehouseKeeper: '',
    trustees: '',
    supplier: '',
    certificateNo: '',
    pieces: 0,
    newContract: ''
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

  // حساب الرصيد المتاح لهذا الموقع والأمر التوريدي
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
      String(r.orderNo || '').trim() === String(formData.orderNo).trim() &&
      r.autoId !== editRecord?.autoId // استبعاد النقلة الحالية في حال التعديل
    ).reduce((sum, r) => sum + Number(r.weight || 0), 0);

    return Math.max(0, totalReleased - totalConsumed);
  }, [formData.unloadingSite, formData.orderNo, releases, existingData, editRecord]);

  const isWeightValid = availableBalance === null || formData.weight === 0 || (formData.weight || 0) <= availableBalance;
  const noRelease = availableBalance === 0;

  const carSuggestions = useMemo(() => Array.from(new Set([...(masterData.cars || []), ...(existingData || []).map(r => r.carNumber)])), [existingData, masterData]);
  const driverSuggestions = useMemo(() => Array.from(new Set([...(masterData.drivers || []), ...(existingData || []).map(r => r.driverName)])), [existingData, masterData]);
  const contractorSuggestions = useMemo(() => Array.from(new Set([...(masterData.contractors || []), ...(existingData || []).map(r => r.contractorName || '')])), [existingData, masterData]);
  const unloadingSuggestions = useMemo(() => Array.from(new Set([...(masterData.unloadingSites || []), ...(existingData || []).map(r => r.unloadingSite)])), [existingData, masterData]);
  const loadingSuggestions = useMemo(() => Array.from(new Set([...(masterData.loadingSites || []), ...(existingData || []).map(r => r.loadingSite)])), [existingData, masterData]);
  const goodsSuggestions = useMemo(() => Array.from(new Set([...(masterData.goodsTypes || []), ...(existingData || []).map(r => r.goodsType)])), [existingData, masterData]);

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
      if (editRecord) {
        await transportService.updateRecord(formData);
        onNotify?.(t.saveChanges || 'تم التعديل بنجاح', 'success');
        if (onCancel) onCancel();
      } else {
        const autoId = `TR-${Math.floor(1000 + Math.random() * 9000)}`;
        const newRecord = { ...formData, autoId } as TransportRecord;
        if (onLocalAdd) onLocalAdd(newRecord);
        await transportService.addRecord(newRecord);
        setFormData(initialFormState);
        onNotify?.(t.saveAndConfirm, 'success');
      }
      if (onRefresh) onRefresh();
    } catch (error) {
      onNotify?.('فشل في حفظ البيانات', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement> | { target: { name: string, value: any } }) => {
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

  const quickMaizeTypes = ['ذرة أرجنتيني', 'ذرة برازيلي', 'ذرة أوكراني', 'ذرة محلي'];

  return (
    <div className="animate-in fade-in duration-700 max-w-6xl mx-auto pb-10">
      <form onSubmit={handleSubmit} className="space-y-4">
        
        {/* بيانات النقل والسيارة */}
        <InputGroup title={t.transportGroupHeader}>
          <AutocompleteInput label={t.carNumber} name="carNumber" value={formData.carNumber || ''} onChange={handleChange} suggestions={carSuggestions} placeholder="رقم السيارة" required />
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-gray-400 uppercase px-2">{t.carType}</label>
            <input type="text" name="carType" value={formData.carType} onChange={handleChange} placeholder="نوع السيارة" className="bg-gray-50 p-4 rounded-2xl font-bold outline-none border-2 border-transparent focus:border-indigo-100 transition-all" />
          </div>
          <AutocompleteInput label={t.driver} name="driverName" value={formData.driverName || ''} onChange={handleChange} suggestions={driverSuggestions} placeholder="الاسم" required />
          
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-gray-400 uppercase px-2">{t.driverPhone}</label>
            <input type="tel" name="driverPhone" value={formData.driverPhone} onChange={handleChange} placeholder="هاتف السائق" className="bg-gray-50 p-4 rounded-2xl font-bold outline-none border-2 border-transparent focus:border-indigo-100 transition-all" />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-gray-400 uppercase px-2">{t.transportMethod}</label>
            <input type="text" name="transportMethod" value={formData.transportMethod} onChange={handleChange} placeholder="طريقة النقل" className="bg-gray-50 p-4 rounded-2xl font-bold outline-none border-2 border-transparent focus:border-indigo-100 transition-all" />
          </div>
          <AutocompleteInput label={t.contractorName} name="contractorName" value={formData.contractorName || ''} onChange={handleChange} suggestions={contractorSuggestions} placeholder="مقاول النقل" required />
          
          <div className="flex flex-col gap-2 lg:col-span-3 mt-2">
             <label className="text-[10px] font-black text-gray-400 uppercase px-2">{t.waybillNo}</label>
             <input type="text" name="waybillNo" value={formData.waybillNo} onChange={handleChange} placeholder="رقم البوليصة" className="bg-white border p-4 rounded-2xl font-bold outline-none focus:ring-2 ring-indigo-50 transition-all" />
          </div>
        </InputGroup>

        {/* بيانات الموقع والتحميل */}
        <InputGroup title={t.locationGroupHeader}>
          <AutocompleteInput label={t.loadingSite} name="loadingSite" value={formData.loadingSite || ''} onChange={handleChange} suggestions={loadingSuggestions} placeholder="التحميل" required />
          <AutocompleteInput label={t.unloadingSite} name="unloadingSite" value={formData.unloadingSite || ''} onChange={handleChange} suggestions={unloadingSuggestions} placeholder="التفريغ" required />
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-gray-400 uppercase px-2">{t.port}</label>
            <input type="text" name="port" value={formData.port} onChange={handleChange} placeholder="المينا" className="bg-white border p-4 rounded-2xl font-bold outline-none focus:ring-2 ring-indigo-50" />
          </div>
          
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-gray-400 uppercase px-2">{t.shipName}</label>
            <input type="text" name="shipName" value={formData.shipName} onChange={handleChange} placeholder="اسم المركب" className="bg-white border p-4 rounded-2xl font-bold outline-none focus:ring-2 ring-indigo-50" />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-gray-400 uppercase px-2">{t.loader}</label>
            <input type="text" name="loader" value={formData.loader} onChange={handleChange} placeholder="اللودر" className="bg-white border p-4 rounded-2xl font-bold outline-none focus:ring-2 ring-indigo-50" />
          </div>
        </InputGroup>

        {/* البيانات الإدارية والرقابية */}
        <InputGroup title={t.adminGroupHeader}>
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-gray-400 uppercase px-2">{t.operationEmployee}</label>
            <input type="text" name="operationEmployee" value={formData.operationEmployee} onChange={handleChange} placeholder="موظف التشغيل" className="bg-white border p-4 rounded-2xl font-bold outline-none" />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-gray-400 uppercase px-2">{t.warehouseKeeper}</label>
            <input type="text" name="warehouseKeeper" value={formData.warehouseKeeper} onChange={handleChange} placeholder="أمين المخزن" className="bg-white border p-4 rounded-2xl font-bold outline-none" />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-gray-400 uppercase px-2">{t.trustees}</label>
            <input type="text" name="trustees" value={formData.trustees} onChange={handleChange} placeholder="الأمناء" className="bg-white border p-4 rounded-2xl font-bold outline-none" />
          </div>
          
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-gray-400 uppercase px-2">{t.supplier}</label>
            <input type="text" name="supplier" value={formData.supplier} onChange={handleChange} placeholder="المورد" className="bg-white border p-4 rounded-2xl font-bold outline-none" />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-gray-400 uppercase px-2">{t.certificateNo}</label>
            <input type="text" name="certificateNo" value={formData.certificateNo} onChange={handleChange} placeholder="رقم الشهادة" className="bg-white border p-4 rounded-2xl font-bold outline-none" />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-gray-400 uppercase px-2">{t.pieces}</label>
            <input type="number" name="pieces" value={formData.pieces || ''} onChange={handleChange} placeholder="القطع" className="bg-white border p-4 rounded-2xl font-bold outline-none" />
          </div>
          
          <div className="flex flex-col gap-2 lg:col-span-3 mt-2">
             <label className="text-[10px] font-black text-gray-400 uppercase px-2">{t.newContract}</label>
             <input type="text" name="newContract" value={formData.newContract} onChange={handleChange} placeholder="عقد جديد" className="bg-white border p-4 rounded-2xl font-bold outline-none focus:ring-2 ring-indigo-50" />
          </div>
        </InputGroup>

        {/* بيانات الأوزان والأمر السريع */}
        <div className="bg-white p-6 md:p-8 rounded-[40px] border border-gray-100 shadow-sm mb-6 flex flex-col lg:flex-row gap-6">
           <div className="flex-1">
             <div className="flex justify-between items-center px-2">
               <label className="text-[10px] font-black text-gray-400 uppercase">{t.netWeight} ({t.ton})</label>
               {availableBalance !== null && (
                 <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${availableBalance > 0 ? 'bg-indigo-100 text-indigo-700' : 'bg-red-100 text-red-700'}`}>
                   {t.availableBalance}: {availableBalance.toLocaleString()} {t.ton}
                 </span>
               )}
             </div>
             <input required type="number" step="0.01" name="weight" value={formData.weight || ''} onChange={handleChange} className={`w-full p-4 rounded-2xl font-black outline-none mt-2 border-2 transition-all ${!isWeightValid ? 'bg-red-50 border-red-300 text-red-700' : 'bg-emerald-50 border-transparent text-emerald-700 focus:border-emerald-200'}`} />
             {!isWeightValid && <p className="text-[10px] text-red-600 font-bold mt-1 px-2">{t.insufficientBalance}</p>}
             {noRelease && <p className="text-[10px] text-red-600 font-bold mt-1 px-2">{t.noReleaseFound}</p>}
           </div>
           <div className="flex-1">
             <AutocompleteInput label={t.goods} name="goodsType" value={formData.goodsType || ''} onChange={handleChange} suggestions={goodsSuggestions} placeholder={t.goods} required />
             {selectedMaterial === 'maize' && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {quickMaizeTypes.map(type => (
                  <button key={type} type="button" onClick={() => handleChange({ target: { name: 'goodsType', value: type } } as any)} className="bg-amber-50 hover:bg-amber-100 text-amber-700 px-3 py-1.5 rounded-xl text-[9px] font-black border border-amber-200 transition-all active:scale-95">
                    {type}
                  </button>
                ))}
              </div>
            )}
           </div>
           <div className="flex-1">
             <AutocompleteInput label={t.orderNo} name="orderNo" value={formData.orderNo || ''} onChange={handleChange} suggestions={masterData.orderNumbers || []} placeholder="رقم أمر التوريد" required />
           </div>
        </div>

        {/* الملاحظات */}
        <div className="bg-white p-6 md:p-8 rounded-[40px] border border-gray-100 shadow-sm mb-10">
          <label className="text-[11px] font-black text-gray-400 uppercase px-2 flex justify-end mb-2">{t.notes}</label>
          <textarea name="notes" value={formData.notes} onChange={handleChange} placeholder="اكتب أي ملاحظات هنا..." rows={2} className="w-full bg-gray-50 border-none p-4 rounded-2xl font-bold text-gray-700 outline-none resize-none"></textarea>
        </div>

        {/* الأزرار النهائية */}
        <div className="flex flex-row-reverse gap-3 pb-20 no-print">
          <button disabled={loading || !isWeightValid || noRelease} type="submit" className={`px-10 py-4 rounded-2xl font-black text-xs shadow-xl transition-all active:scale-95 flex items-center gap-3 ${(!isWeightValid || noRelease) ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none' : 'bg-indigo-600 text-white shadow-indigo-200 hover:bg-indigo-700'}`}>
            {loading ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-save"></i>}
            {t.saveAndConfirm}
          </button>
          <button type="button" onClick={onCancel} className="bg-white border border-gray-200 text-gray-500 px-8 py-4 rounded-2xl font-black text-xs hover:bg-gray-50 transition-all">
            {t.cancelProcess}
          </button>
          <button type="button" onClick={() => setFormData(initialFormState)} className="bg-gray-50 text-gray-400 px-6 py-4 rounded-2xl font-black text-[10px] hover:bg-gray-100 transition-all">
            {t.resetForm}
          </button>
        </div>
      </form>
    </div>
  );
};

export default TransportForm;
