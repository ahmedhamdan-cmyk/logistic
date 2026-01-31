
import * as XLSX from 'xlsx';
import { TransportRecord } from '../types';

export const exportToExcel = (data: TransportRecord[]) => {
  const worksheet = XLSX.utils.json_to_sheet(data.map(item => ({
    'المسلسل': item.autoId,
    'التاريخ': item.date,
    'وقت الخروج': item.departureTime || '--:--',
    'رقم البوليصة': item.waybillNo || '',
    'مقاول النقل': item.contractorName || '',
    'رقم السيارة': item.carNumber,
    'اسم السائق': item.driverName,
    'هاتف السائق': item.driverPhone,
    'مكان التحميل': item.loadingSite,
    'مكان التفريغ': item.unloadingSite,
    'نوع البضاعة': item.goodsType,
    'رقم أمر التوريد': item.orderNo,
    'الوزن (طن)': item.weight,
    'عدد النقلات': item.tripsCount,
    'الحالة': item.status,
    'ملاحظات': item.notes
  })));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "النقلات");
  XLSX.writeFile(workbook, `سجل_النقل_${new Date().toLocaleDateString('ar-EG')}.xlsx`);
};
