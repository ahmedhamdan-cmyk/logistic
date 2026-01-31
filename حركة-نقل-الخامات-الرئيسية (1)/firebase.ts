
// ملاحظة هامة: يجب أن يكون الرابط أدناه هو رابط الـ Web App الخاص بك من Google Apps Script
// تأكد من عمل "New Deployment" واختيار الوصول لـ (Anyone)
const GOOGLE_SHEETS_URL = "https://script.google.com/macros/s/AKfycbyV761Mc3kJoxVsHvfZlUnmvk82iQ_I4Ap2ViPg-StQzSy-pB3Q3Y1cYNW7IxmqLjJHrg/exec";

// تحويل البيانات من أسماء الأعمدة (سواء بالعربي أو الإنجليزي) لتوافق التطبيق
const mapTransport = (item: any) => ({
  autoId: String(item['ID'] || item['autoId'] || ''),
  date: String(item['التاريخ'] || item['date'] || ''),
  departureTime: String(item['الوقت'] || item['departureTime'] || ''),
  waybillNo: String(item['البوليصة'] || item['waybillNo'] || ''),
  contractorName: String(item['المقاول'] || item['contractorName'] || ''),
  carNumber: String(item['السيارة'] || item['carNumber'] || ''),
  driverName: String(item['السائق'] || item['driverName'] || ''),
  driverPhone: String(item['الهاتف'] || item['driverPhone'] || ''),
  goodsType: String(item['البضاعة'] || item['goodsType'] || ''),
  orderNo: String(item['أمر التوريد'] || item['orderNo'] || ''),
  weight: Number(item['الوزن'] || item['weight'] || 0),
  unloadingSite: String(item['الموقع'] || item['unloadingSite'] || ''),
  status: item['الحالة'] || item['status'] || 'جاري التنفيذ',
  notes: String(item['الملاحظات'] || item['notes'] || ''),
  id: String(item['ID'] || item['autoId'] || '')
});

const mapRelease = (item: any) => ({
  releaseNo: String(item['رقم الإفراج'] || item['releaseNo'] || ''),
  orderNo: String(item['أمر التوريد'] || item['orderNo'] || ''),
  date: String(item['التاريخ'] || item['date'] || ''),
  siteName: String(item['الموقع'] || item['siteName'] || ''),
  goodsType: String(item['البضاعة'] || item['goodsType'] || ''),
  totalQuantity: Number(item['الكمية'] || item['totalQuantity'] || 0),
  notes: String(item['الملاحظات'] || item['notes'] || ''),
  id: String(item['رقم الإفراج'] || item['releaseNo'] || '')
});

export const transportService = {
  async getAllData() {
    try {
      // إضافة كاسر للتخزين المؤقت لضمان الحصول على أحدث البيانات وتجنب أخطاء الشبكة المتكررة
      const urlWithCacheBuster = `${GOOGLE_SHEETS_URL}?t=${Date.now()}`;
      
      const response = await fetch(urlWithCacheBuster, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        }
      });
      
      if (!response.ok) {
        throw new Error(`خطأ من الخادم: ${response.status}`);
      }

      const textData = await response.text();
      let rawData;
      try {
        rawData = JSON.parse(textData);
      } catch (parseError) {
        console.error("Failed to parse JSON:", textData);
        throw new Error("البيانات المستلمة ليست بتنسيق JSON صحيح. تأكد من نشر Script كـ Web App.");
      }

      const master = rawData.masterData || {};
      
      const parseList = (engKey: string) => {
        const val = master[engKey];
        if (!val) return [];
        if (Array.isArray(val)) return val.filter(Boolean);
        try { return JSON.parse(val); } catch(e) { return []; }
      };

      return {
        transports: (rawData.transports || []).map(mapTransport),
        releases: (rawData.releases || []).map(mapRelease),
        masterData: {
          drivers: parseList('drivers'),
          cars: parseList('cars'),
          contractors: parseList('contractors'),
          orderNumbers: parseList('orderNumbers'),
          loadingSites: parseList('loadingSites'),
          unloadingSites: parseList('unloadingSites'),
          goodsTypes: parseList('goodsTypes'),
        }
      };
    } catch (e: any) {
      console.error("TransportService Error:", e);
      if (e.message === 'Failed to fetch') {
        throw new Error("فشل الاتصال: تأكد من نشر الـ Script كـ Web App وتعيين الوصول لـ (Anyone).");
      }
      throw e;
    }
  },

  async addRecord(record: any) {
    try {
      await fetch(GOOGLE_SHEETS_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_transport', ...record })
      });
    } catch (e) { 
      console.error("Add Record Error:", e);
      throw new Error("فشل إرسال البيانات للجدول.");
    }
  },

  async updateRecord(record: any) {
    try {
      await fetch(GOOGLE_SHEETS_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_transport', ...record })
      });
    } catch (e) { 
      console.error("Update Record Error:", e);
      throw new Error("فشل تحديث البيانات في الجدول.");
    }
  },

  async updateRecordStatus(id: string, status: string) {
    try {
      await fetch(GOOGLE_SHEETS_URL, {
        method: 'POST',
        mode: 'no-cors',
        body: JSON.stringify({ action: 'update_status', id, status })
      });
    } catch (e) { console.error(e); }
  },

  async deleteRecord(id: string) {
    try {
      await fetch(GOOGLE_SHEETS_URL, {
        method: 'POST',
        mode: 'no-cors',
        body: JSON.stringify({ action: 'delete_transport', id })
      });
    } catch (e) { console.error(e); }
  },

  async deleteRelease(id: string) {
    try {
      await fetch(GOOGLE_SHEETS_URL, {
        method: 'POST',
        mode: 'no-cors',
        body: JSON.stringify({ action: 'delete_release', id })
      });
    } catch (e) {
      console.error(e);
      throw e;
    }
  },

  async addReleasesBulk(header: any, distributions: any[]) {
    try {
      const items = distributions.map(d => ({ ...header, siteName: d.siteName, totalQuantity: d.quantity }));
      await fetch(GOOGLE_SHEETS_URL, {
        method: 'POST',
        mode: 'no-cors',
        body: JSON.stringify({ action: 'add_release_bulk', items })
      });
    } catch (e) { throw e; }
  },

  async saveMasterData(config: any) {
    try {
      await fetch(GOOGLE_SHEETS_URL, {
        method: 'POST',
        mode: 'no-cors',
        body: JSON.stringify({ 
          action: 'save_master',
          drivers: JSON.stringify(config.drivers || []),
          cars: JSON.stringify(config.cars || []),
          contractors: JSON.stringify(config.contractors || []),
          orderNumbers: JSON.stringify(config.orderNumbers || []),
          loadingSites: JSON.stringify(config.loadingSites || []),
          unloadingSites: JSON.stringify(config.unloadingSites || []),
          goodsTypes: JSON.stringify(config.goodsTypes || [])
        })
      });
    } catch (e) { throw e; }
  }
};
