
import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { OperationStatus, TransportRecord, MasterData, Release } from '../types';
import { transportService } from '../firebase';
import AutocompleteInput from './AutocompleteInput';
import { ToastType } from './Toast';

interface Props {
  existingData: TransportRecord[];
  masterData: MasterData;
  releases: Release[];
  editRecord?: TransportRecord | null;
  onLocalAdd?: (record: TransportRecord) => void;
  onRefresh?: () => void;
  onNotify?: (message: string, type: ToastType) => void;
}

const TransportForm: React.FC<Props> = ({ existingData, masterData, releases, editRecord, onLocalAdd, onRefresh, onNotify }) => {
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
      onNotify?.(`خطأ: لا يوجد إفراج مسجل لهذا الطلب في هذا الموقع.`, 'error');
      return;
    }
    if ((formData.weight || 0) > available) {
      onNotify?.(`خطأ: الرصيد غير كافٍ. المتاح هو ${available.toLocaleString()} طن فقط.`, 'warning');
      return;
    }

    setLoading(true);
    
    try {
      if (editRecord) {
        await transportService.updateRecord(formData);
        onNotify?.('تم تعديل السجل ومزامنته مع جوجل شيت بنجاح', 'success');
      } else {
        const autoId = `TR-${Math.floor(1000 + Math.random() * 9000)}`;
        const newRecord = { ...formData, autoId } as TransportRecord;
        if (onLocalAdd) onLocalAdd(newRecord);
        await transportService.addRecord(newRecord);
        onNotify?.('تم إضافة النقلة بنجاح ومزامنته مع السحابة', 'success');
      }
      
      if (onRefresh) onRefresh();
      if (!editRecord) {
         setFormData(initialFormState);
      }
    } catch (error) {
      onNotify?.('فشل المزامنة اللحظية، سيتم المحاولة لاحقاً', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const updated = { ...prev, [name]: (name === 'weight' || name === 'tripsCount') ? Number(value) : value };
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
    const bal = (balances.totalReleased[key] || 0) - (balances.totalConsumed[key] || 0);
    return bal;
  }, [formData.unloadingSite, formData.goodsType, formData.orderNo, balances]);

  return (
    <div className="bg-white p-6 md:p-10 rounded-[48px] shadow-2xl border border-gray-100 mb-12 relative overflow-hidden animate-in zoom-in-95 duration-500">
      <div className={`absolute top-0 left-0 right-0 h-2 bg-gradient-to-r ${editRecord ? 'from-amber-400 to-amber-600' : 'from-indigo-500 via-purple-500 to-amber-500'}`}></div>
      
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4 border-b border-gray-50 pb-6">
        <div>
          <h3 className="text-2xl font-black text-gray-800 flex items-center gap-3">
            <div className={`w-10 h-10 ${editRecord ? 'bg-amber-50 text-amber-600' : 'bg-indigo-50 text-indigo-600'} rounded-2xl flex items-center justify-center`}>
              <i className={`fas ${editRecord ? 'fa-edit' : 'fa-plus-circle'}`}></i>
            </div>
            {editRecord ? `تعديل النقلة رقم ${editRecord.autoId}` : 'تسجيل نقلة خامات جديدة'}
          </h3>
          <p className="text-xs font-bold text-gray-400 mr-12 mt-1 uppercase tracking-widest">المزامنة مع جوجل شيت تلقائية</p>
        </div>
        
        {currentAvailable !== null && (
          <div className={`px-6 py-3 rounded-2xl text-xs font-black border flex items-center gap-2 ${currentAvailable > 0 ? 'bg-green-50 border-green-100 text-green-700' : 'bg-red-50 border-red-100 text-red-700'}`}>
            <div className={`w-2 h-2 rounded-full ${currentAvailable > 0 ? 'bg-green-500' : 'bg-red-500 animate-pulse'}`}></div>
            الرصيد المتاح: {currentAvailable.toLocaleString()} طن
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">تاريخ الحركة</label>
            <input required type="date" name="date" value={formData.date} onChange={handleChange} className="bg-gray-50 border-none p-4 rounded-2xl font-bold text-gray-700 outline-none focus:ring-2 focus:ring-indigo-100 transition-all shadow-sm" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">وقت الخروج</label>
            <div className="relative">
              <input required type="time" name="departureTime" value={formData.departureTime} onChange={handleChange} className="w-full bg-gray-50 border-none p-4 rounded-2xl font-bold text-indigo-600 outline-none focus:ring-2 focus:ring-indigo-100 transition-all shadow-sm" />
              <i className="far fa-clock absolute left-4 top-1/2 -translate-y-1/2 text-indigo-200"></i>
            </div>
          </div>
          <AutocompleteInput label="رقم السيارة" name="carNumber" value={formData.carNumber || ''} onChange={handleChange} suggestions={carSuggestions} placeholder="أ ب ج 123" required />
          <AutocompleteInput label="اسم السائق" name="driverName" value={formData.driverName || ''} onChange={handleChange} suggestions={driverSuggestions} placeholder="الاسم الرباعي" required />
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">هاتف السائق</label>
            <input required type="tel" name="driverPhone" value={formData.driverPhone} onChange={handleChange} placeholder="05xxxxxxxx" className="w-full bg-gray-50 border-none p-4 rounded-2xl font-bold text-gray-700 outline-none focus:ring-2 focus:ring-indigo-100 transition-all shadow-sm" />
          </div>
          <AutocompleteInput label="نوع البضاعة" name="goodsType" value={formData.goodsType || ''} onChange={handleChange} suggestions={goodsSuggestions} placeholder="اختر الصنف" required />
          <AutocompleteInput label="رقم أمر التوريد" name="orderNo" value={formData.orderNo || ''} onChange={handleChange} suggestions={orderSuggestions} placeholder="رقم الأمر" required />
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">الوزن الصافي (طن)</label>
            <input required type="number" step="0.01" name="weight" value={formData.weight || ''} onChange={handleChange} placeholder="0.00" className="w-full bg-gray-50 border-none p-4 rounded-2xl font-black text-indigo-700 outline-none focus:ring-2 focus:ring-indigo-100 shadow-sm" />
          </div>
          <AutocompleteInput label="مقاول النقل" name="contractorName" value={formData.contractorName || ''} onChange={handleChange} suggestions={contractorSuggestions} placeholder="اسم المقاول" required />
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">رقم البوليصة</label>
            <input required type="text" name="waybillNo" value={formData.waybillNo} onChange={handleChange} placeholder="رقم بوليصة النقل" className="bg-gray-50 border-none p-4 rounded-2xl font-bold text-gray-700 outline-none focus:ring-2 focus:ring-indigo-100 shadow-sm" />
          </div>
          <div className="md:col-span-2">
            <AutocompleteInput label="موقع التعتيق / التفريغ" name="unloadingSite" value={formData.unloadingSite || ''} onChange={handleChange} suggestions={unloadingSuggestions} placeholder="حدد موقع الوصول" required />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">حالة العملية</label>
          <select name="status" value={formData.status} onChange={handleChange} className="w-full bg-gray-50 border-none p-4 rounded-2xl font-bold text-gray-700 outline-none focus:ring-2 focus:ring-indigo-100 shadow-sm">
             {Object.values(OperationStatus).map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">ملاحظات إضافية</label>
          <textarea name="notes" value={formData.notes} onChange={handleChange} placeholder="اكتب أي ملاحظات هنا..." rows={2} className="w-full bg-gray-50 border-none p-4 rounded-2xl font-bold text-gray-700 outline-none focus:ring-2 focus:ring-indigo-100 shadow-sm resize-none"></textarea>
        </div>

        <button disabled={loading} type="submit" className={`w-full ${editRecord ? 'bg-amber-600 hover:bg-amber-700' : 'bg-indigo-600 hover:bg-indigo-700'} text-white p-5 rounded-2xl font-black text-lg shadow-xl transition-all flex items-center justify-center gap-4 group disabled:bg-gray-400`}>
          {loading ? <i className="fas fa-spinner fa-spin"></i> : <i className={`fas ${editRecord ? 'fa-save' : 'fa-paper-plane'} group-hover:-translate-y-1 group-hover:translate-x-1 transition-transform`}></i>}
          <span>{loading ? 'جاري المزامنة...' : editRecord ? 'حفظ التعديلات' : 'اعتماد وحفظ السجل النهائي'}</span>
        </button>
      </form>
    </div>
  );
};

export default TransportForm;
