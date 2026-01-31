
import React, { useState, useMemo } from 'react';
import { Release, TransportRecord, MasterData } from '../types';
import { transportService } from '../firebase';
import AutocompleteInput from './AutocompleteInput';

interface Props {
  releases: Release[];
  records: TransportRecord[];
  masterData: MasterData;
  // Added onLocalAdd prop to match usage in App.tsx and fix TypeScript error
  onLocalAdd?: (newReleases: Release[]) => void;
  onSave?: () => void;
}

interface Distribution {
  siteName: string;
  quantity: number;
}

const ReleasesManager: React.FC<Props> = ({ releases, records, masterData, onLocalAdd, onSave }) => {
  const [header, setHeader] = useState({
    releaseNo: '',
    orderNo: '',
    date: new Date().toISOString().split('T')[0],
    goodsType: '',
    notes: ''
  });
  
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const invalid = distributions.some(d => !d.siteName || d.quantity <= 0);
    if (invalid || !header.releaseNo || !header.orderNo || !header.goodsType) {
      alert('يرجى ملء كافة البيانات والتأكد من الكميات');
      return;
    }

    setLoading(true);
    try {
      // Execute the bulk add operation
      await transportService.addReleasesBulk(header, distributions);
      
      // Update local state immediately for better UX
      if (onLocalAdd) {
        const newItems: Release[] = distributions.map(dist => ({
          ...header,
          siteName: dist.siteName,
          totalQuantity: dist.quantity,
          createdAt: Date.now(),
          id: `${header.releaseNo}_${dist.siteName}_${Date.now()}`
        })) as Release[];
        onLocalAdd(newItems);
      }

      setLoading(false);
      setHeader({
        releaseNo: '',
        orderNo: '',
        date: new Date().toISOString().split('T')[0],
        goodsType: '',
        notes: ''
      });
      setDistributions([{ siteName: '', quantity: 0 }]);
      if (onSave) onSave();
      alert('تم حفظ الإفراج بنجاح');
    } catch (err) {
      setLoading(false);
      alert('حدث خطأ أثناء الحفظ.');
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('هل أنت متأكد من حذف هذا الإفراج؟ سيؤثر هذا على الأرصدة المتاحة.')) {
      setLoading(true);
      try {
        await transportService.deleteRelease(id);
        if (onSave) onSave();
        alert('تم حذف الإفراج بنجاح');
      } catch (err) {
        alert('حدث خطأ أثناء الحذف');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleEdit = (release: Release) => {
    // تعبئة النموذج ببيانات الإفراج المختار للتعديل
    setHeader({
      releaseNo: release.releaseNo,
      orderNo: release.orderNo,
      date: release.date,
      goodsType: release.goodsType,
      notes: release.notes || ''
    });
    setDistributions([{ siteName: release.siteName, quantity: release.totalQuantity }]);
    // التمرير لأعلى الصفحة للوصول للنموذج
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const totalPlannedQuantity = useMemo(() => distributions.reduce((sum, d) => sum + (d.quantity || 0), 0), [distributions]);

  return (
    <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      {/* نموذج تسجيل الإفراج */}
      <div className="bg-white p-8 rounded-[48px] shadow-2xl border border-gray-100 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-amber-50 rounded-full -mr-16 -mt-16 opacity-50"></div>
        
        <div className="flex justify-between items-center mb-8 relative z-10">
          <h3 className="text-2xl font-black text-gray-800 flex items-center gap-3">
            <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600">
              <i className="fas fa-file-invoice"></i>
            </div>
            تسجيل وتوزيع إفراج جديد
          </h3>
          <div className="bg-amber-900 text-white px-6 py-3 rounded-2xl shadow-xl shadow-amber-100 flex items-center gap-3">
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-200">إجمالي الكمية:</span>
            <span className="text-xl font-black">{totalPlannedQuantity.toLocaleString()} طن</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-10 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-8 bg-gray-50/50 rounded-3xl border border-gray-100">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">رقم الإفراج</label>
              <input required value={header.releaseNo} onChange={(e) => setHeader({...header, releaseNo: e.target.value})} placeholder="مثال: REF-100" className="border-none bg-white p-4 rounded-2xl font-bold shadow-sm focus:ring-2 focus:ring-indigo-100 outline-none" />
            </div>
            <AutocompleteInput label="رقم أمر التوريد" name="orderNo" value={header.orderNo} suggestions={masterData.orderNumbers || []} onChange={(e: any) => setHeader({...header, orderNo: e.target.value})} placeholder="رقم الأمر" required />
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">تاريخ الإفراج</label>
              <input required type="date" value={header.date} onChange={(e) => setHeader({...header, date: e.target.value})} className="border-none bg-white p-4 rounded-2xl font-bold shadow-sm focus:ring-2 focus:ring-indigo-100 outline-none" />
            </div>
            <AutocompleteInput label="نوع البضاعة" name="goodsType" value={header.goodsType} suggestions={masterData.goodsTypes || []} onChange={(e: any) => setHeader({...header, goodsType: e.target.value})} placeholder="الصنف" required />
          </div>

          <div className="space-y-6">
            <div className="flex justify-between items-center mb-2">
              <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                <i className="fas fa-map-marker-alt text-indigo-400"></i>
                توزيع الكميات على المواقع المستلمة
              </h4>
              <button type="button" onClick={addDistributionRow} className="text-xs bg-indigo-600 text-white px-5 py-2.5 rounded-2xl font-black hover:bg-indigo-700 transition flex items-center gap-2 shadow-lg active:scale-95">
                <i className="fas fa-plus"></i> إضافة موقع إضافي
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {distributions.map((dist, index) => (
                <div key={index} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end animate-in slide-in-from-right-2 bg-white p-4 rounded-3xl border border-gray-100 shadow-sm">
                  <div className="md:col-span-7">
                    <AutocompleteInput label={`موقع التفريغ #${index + 1}`} name={`site-${index}`} value={dist.siteName} suggestions={masterData.unloadingSites || []} onChange={(e: any) => updateDistribution(index, 'siteName', e.target.value)} placeholder="اختر الموقع" required />
                  </div>
                  <div className="md:col-span-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">الكمية (طن)</label>
                      <input required type="number" step="0.01" value={dist.quantity || ''} onChange={(e) => updateDistribution(index, 'quantity', Number(e.target.value))} placeholder="0.00" className="border-none bg-gray-50 p-4 rounded-2xl font-black text-indigo-700 focus:ring-2 focus:ring-indigo-100 outline-none" />
                    </div>
                  </div>
                  <div className="md:col-span-1 pb-1 flex justify-center">
                    <button type="button" onClick={() => removeDistributionRow(index)} className="w-12 h-12 flex items-center justify-center text-red-300 hover:text-red-500 hover:bg-red-50 rounded-2xl transition-all group">
                      <i className="fas fa-trash-alt group-hover:scale-110 transition-transform"></i>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-gray-50">
            <button disabled={loading} className="bg-indigo-600 text-white px-12 py-5 rounded-[28px] font-black hover:bg-indigo-700 transition shadow-2xl shadow-indigo-100 disabled:opacity-50 text-xl flex items-center gap-4 group">
              {loading ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-check-circle text-amber-300 group-hover:rotate-12 transition-transform"></i>}
              اعتماد الإفراج وتحديث الأرصدة
            </button>
          </div>
        </form>
      </div>

      {/* سجل الإفراجات */}
      <div className="bg-white rounded-[48px] shadow-xl border border-gray-100 overflow-hidden">
        <div className="p-8 border-b border-gray-50 bg-gray-50/30 flex justify-between items-center">
           <div>
             <h3 className="text-xl font-black text-gray-800 flex items-center gap-2">
               <i className="fas fa-list-ul text-indigo-500"></i>
               سجل الإفراجات المسجلة
             </h3>
             <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1 mr-8">مراجعة كافة الإفراجات الموزعة</p>
           </div>
           <div className="text-xs font-black text-gray-400">إجمالي السجلات: {releases.length}</div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead className="bg-gray-50/50 text-[10px] font-black text-gray-400 uppercase tracking-widest">
              <tr>
                <th className="px-8 py-5">رقم الإفراج</th>
                <th className="px-8 py-5">أمر التوريد</th>
                <th className="px-8 py-5">التاريخ</th>
                <th className="px-8 py-5">الموقع</th>
                <th className="px-8 py-5">الصنف</th>
                <th className="px-8 py-5">الكمية</th>
                <th className="px-8 py-5 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {releases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-8 py-12 text-center text-gray-300 italic">لا توجد إفراجات مسجلة بعد</td>
                </tr>
              ) : (
                [...releases].reverse().map((rel, idx) => (
                  <tr key={idx} className="hover:bg-indigo-50/30 transition-colors">
                    <td className="px-8 py-5 font-black text-gray-700">{rel.releaseNo}</td>
                    <td className="px-8 py-5 font-black text-amber-600 bg-amber-50/30">{rel.orderNo}</td>
                    <td className="px-8 py-5 font-bold text-gray-500 text-xs">
                       {new Date(rel.date).toLocaleDateString('ar-EG')}
                    </td>
                    <td className="px-8 py-5 font-black text-gray-800 tracking-tight">{rel.siteName}</td>
                    <td className="px-8 py-5 font-bold text-gray-600">{rel.goodsType}</td>
                    <td className="px-8 py-5 font-black text-indigo-700 text-lg">{rel.totalQuantity} <span className="text-[10px] font-normal opacity-50">طن</span></td>
                    <td className="px-8 py-5 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button 
                          onClick={() => handleEdit(rel)}
                          className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors flex items-center justify-center"
                          title="تعديل"
                        >
                          <i className="fas fa-edit"></i>
                        </button>
                        <button 
                          onClick={() => handleDelete(rel.id || rel.releaseNo)}
                          className="w-10 h-10 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 transition-colors flex items-center justify-center"
                          title="حذف"
                        >
                          <i className="fas fa-trash-alt"></i>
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
