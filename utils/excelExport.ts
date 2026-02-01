
import * as XLSX from 'xlsx';
import { TransportRecord } from '../types';

/**
 * تصدير سجلات النقل الخام إلى ملف Excel
 */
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

/**
 * تصدير تقرير الأداء الدوري المجمع (تحليل مواقع + ملخص + سجلات الفترة)
 */
export const exportReportToExcel = (reportData: any, dateRange: { from: string, to: string }) => {
  const workbook = XLSX.utils.book_new();

  // 1. ورقة الملخص العام للأداء
  const summaryData = [
    { 'البيان': 'تاريخ التقرير من', 'القيمة': dateRange.from },
    { 'البيان': 'تاريخ التقرير إلى', 'القيمة': dateRange.to },
    { 'البيان': 'إجمالي الإفراجات خلال الفترة (طن)', 'القيمة': reportData.totalReleased },
    { 'البيان': 'إجمالي الكميات المنفذة (طن)', 'القيمة': reportData.totalAdded },
    { 'البيان': 'إجمالي الكميات المتوقفة (طن)', 'القيمة': reportData.totalStopped },
    { 'البيان': 'إجمالي عدد النقلات المنفذة', 'القيمة': reportData.totalTrips },
    { 'البيان': 'تاريخ استخراج التقرير', 'القيمة': new Date().toLocaleString('ar-EG') }
  ];
  const summaryWs = XLSX.utils.json_to_sheet(summaryData);
  XLSX.utils.book_append_sheet(workbook, summaryWs, "ملخص الأداء العام");

  // 2. ورقة تحليل أداء المواقع
  const siteData = Object.entries(reportData.siteBreakdown).map(([site, data]: [string, any]) => ({
    'الموقع / المحطة': site,
    'إجمالي المفرج (طن)': data.released,
    'المنفذ فعلياً (طن)': data.added,
    'المتوقف / أعطال (طن)': data.stopped,
    'عدد النقلات': data.trips,
    'نسبة الإنجاز %': data.released > 0 ? ((data.added / data.released) * 100).toFixed(2) + '%' : '0%'
  }));
  const siteWs = XLSX.utils.json_to_sheet(siteData);
  XLSX.utils.book_append_sheet(workbook, siteWs, "تحليل المواقع");

  // 3. ورقة السجلات التفصيلية للفترة المختارة (Raw Data)
  const detailedData = reportData.periodRecords.map((item: TransportRecord) => ({
    'ID': item.autoId,
    'التاريخ': item.date,
    'الوقت': item.departureTime,
    'رقم السيارة': item.carNumber,
    'اسم السائق': item.driverName,
    'الصنف': item.goodsType,
    'أمر التوريد': item.orderNo,
    'موقع التفريغ': item.unloadingSite,
    'الوزن الصافي (طن)': item.weight,
    'الحالة التشغيلية': item.status,
    'الملاحظات': item.notes || ''
  }));
  const detailedWs = XLSX.utils.json_to_sheet(detailedData);
  XLSX.utils.book_append_sheet(workbook, detailedWs, "بيانات النقل التفصيلية");
  
  // حفظ الملف باسم معبر عن الفترة
  XLSX.writeFile(workbook, `تقرير_أداء_النقل_المجمع_${dateRange.from}_إلى_${dateRange.to}.xlsx`);
};
