
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Release, TransportRecord, MasterData, AppUser } from '../types';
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
  currentUser: AppUser;
}

interface Distribution {
  siteName: string;
  quantity: number;
}

const ReleasesManager: React.FC<Props> = ({ releases, records, masterData, onRefresh, onNotify, t, lang, selectedMaterial, currentUser }) => {
  const formRef = useRef<HTMLDivElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const isSoy = selectedMaterial === 'soy';
  const materialName = isSoy ? (lang === 'ar' ? 'صويا' : 'Soybeans') : (lang === 'ar' ? 'ذرة صفراء' : 'Maize');

  const canEdit = currentUser.role === 'admin' || currentUser.role === 'editor';

  const [header, setHeader] = useState({
    releaseNo: '',
    orderNo: '',
    date: new Date().toISOString().split('T')[0],
    goodsType: materialName,
    notes: ''
  });
  
  const [distributions, setDistributions] = useState<Distribution[]>([{ siteName: '', quantity: 0 }]);
  const [loading, setLoading] = useState(false);

  const addDistributionRow = () => setDistributions([...distributions, { siteName: '', quantity: 0 }]);
  const removeDistributionRow = (index: number) => { if (distributions.length > 1) setDistributions(distributions.filter((_, i) => i !== index)); };
  const updateDistribution = (index: number, field: keyof Distribution, value: string | number) => {
    const newDist = [...distributions];
    newDist[index] = { ...newDist[index], [field]: value };
    setDistributions(newDist);
  };

  const handleEditClick = (rel: Release) => {
    if (!canEdit) return;
    setEditingId(rel.id || rel.releaseNo || '');
    setHeader({
      releaseNo: rel.releaseNo,
      orderNo: String(rel.orderNo),
      date: rel.date.includes('T') ? rel.date.split('T')[0] : rel.date,
      goodsType: rel.goodsType,
      notes: rel.notes || ''
    });
    setDistributions([{ siteName: rel.siteName, quantity: rel.totalQuantity }]);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setHeader({ releaseNo: '', orderNo: '', date: new Date().toISOString().split('T')[0], goodsType: materialName, notes: '' });
    setDistributions([{ siteName: '', quantity: 0 }]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setLoading(true);
    try {
      if (editingId) {
        const updated = { ...header, siteName: distributions[0].siteName, totalQuantity: distributions[0].quantity, id: editingId };
        await transportService.updateRelease(updated);
        onNotify?.('تم التعديل', 'success');
      } else {
        await transportService.addReleasesBulk(header, distributions);
        onNotify?.('تمت الإضافة', 'success');
      }
      onRefresh?.();
      cancelEdit();
    } catch (err) {
      onNotify?.('فشل الحفظ', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, goodsType: string) => {
    if (!canEdit) return;
    if (window.confirm('هل تريد حذف هذا الإفراج؟')) {
      setLoading(true);
      try {
        await transportService.deleteRelease(id, goodsType);
        onRefresh?.();
      } catch (err) {
        onNotify?.('فشل الحذف', 'error');
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="space-y-12 pb-10">
      {canEdit && (
        <div ref={formRef} className={`bg-white p-6 md:p-8 rounded-[40px] shadow-2xl border ${editingId ? 'border-amber-200 shadow-amber-50' : 'border-gray-100'}`}>
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-black text-gray-800">{editingId ? 'تعديل إفراج' : 'إضافة إفراج جديد'}</h3>
          </div>
          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 bg-gray-50/50 p-6 rounded-3xl items-end">
              <div className="flex flex-col gap-1.5">
                <label className="text-[9px] font-black text-gray-400 px-2 uppercase">رقم الإفراج</label>
                <input required value={header.releaseNo} onChange={(e) => setHeader({...header, releaseNo: e.target.value})} className="bg-white p-3 rounded-xl border outline-none text-sm font-bold" />
              </div>
              <AutocompleteInput label="أمر التوريد" name="orderNo" value={header.orderNo} suggestions={masterData.orderNumbers || []} onChange={(e: any) => setHeader({...header, orderNo: e.target.value})} placeholder="أمر التوريد" required />
              <div className="flex flex-col gap-1.5">
                <label className="text-[9px] font-black text-gray-400 px-2 uppercase">التاريخ</label>
                <input required type="date" value={header.date} onChange={(e) => setHeader({...header, date: e.target.value})} className="bg-white p-3 rounded-xl border outline-none text-sm font-bold" />
              </div>
              <div className="bg-gray-100 p-3 rounded-xl font-black flex items-center justify-between text-sm">{header.goodsType}</div>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {distributions.map((dist, index) => (
                <div key={index} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-white p-4 rounded-3xl border shadow-sm">
                  <div className="md:col-span-8">
                    <AutocompleteInput label="موقع التعتيق" name={`site-${index}`} value={dist.siteName} suggestions={masterData.unloadingSites || []} onChange={(e: any) => updateDistribution(index, 'siteName', e.target.value)} placeholder="الموقع" required />
                  </div>
                  <div className="md:col-span-3">
                    <input required type="number" value={dist.quantity || ''} onChange={(e) => updateDistribution(index, 'quantity', Number(e.target.value))} className="w-full bg-gray-50 p-3 rounded-xl font-black outline-none border-2 focus:border-indigo-100" placeholder="الوزن" />
                  </div>
                  <div className="md:col-span-1 flex justify-center">
                    {!editingId && <button type="button" onClick={() => removeDistributionRow(index)} className="text-red-300 hover:text-red-500"><i className="fas fa-trash"></i></button>}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-3">
              {editingId && <button type="button" onClick={cancelEdit} className="bg-gray-100 px-6 py-3 rounded-2xl font-black">إلغاء</button>}
              <button disabled={loading} className="bg-indigo-600 text-white px-8 py-3 rounded-2xl font-black shadow-xl">حفظ</button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-[40px] shadow-2xl border overflow-hidden">
        <div className="p-8 border-b bg-gray-50 flex justify-between items-center">
           <h3 className="text-xl font-black text-gray-800">سجل الإفراجات</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-center">
            <thead className="bg-gray-50 text-[10px] font-black text-gray-400 uppercase">
              <tr>
                <th className="p-4">تاريخ الإفراج</th>
                <th className="p-4">رقم الإفراج</th>
                <th className="p-4">أمر التوريد</th>
                <th className="p-4">الموقع</th>
                <th className="p-4">الكمية</th>
                {canEdit && <th className="p-4">الإجراءات</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {releases.map((rel, idx) => (
                <tr key={idx} className="hover:bg-slate-50 transition-colors">
                  <td className="p-6 font-bold text-slate-500 text-xs">
                    <div className="flex items-center justify-center gap-2">
                        <i className="far fa-calendar-alt opacity-40"></i>
                        {String(rel.date || '').split('T')[0]}
                    </div>
                  </td>
                  <td className="p-6 font-black text-sm">{rel.releaseNo}</td>
                  <td className="p-6 font-black text-amber-600 text-sm">{rel.orderNo}</td>
                  <td className="p-6 font-bold text-sm">{rel.siteName}</td>
                  <td className="p-6 font-black text-indigo-700 text-base">{rel.totalQuantity} طن</td>
                  {canEdit && (
                    <td className="p-6">
                      <div className="flex justify-center gap-2">
                        <button onClick={() => handleEditClick(rel)} className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white flex items-center justify-center transition-all"><i className="fas fa-edit text-xs"></i></button>
                        <button onClick={() => handleDelete(rel.id || rel.releaseNo || '', rel.goodsType)} className="w-9 h-9 rounded-xl bg-red-50 text-red-600 hover:bg-red-600 hover:text-white flex items-center justify-center transition-all"><i className="fas fa-trash-alt text-xs"></i></button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ReleasesManager;
