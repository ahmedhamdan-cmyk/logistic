
// استبدل هذا الرابط برابط الـ Web App الخاص بك من Google Apps Script بعد عمل Deploy
const GOOGLE_SHEETS_URL = "https://script.google.com/macros/s/AKfycbxtkF2WvfLon386Ach6aopHlRxfWHbu4cdMEJXNujqLgsMK39ED3DUyAg1fTW2ADEmwVA/exec";

// دالة مساعدة لفك التشفير أو التعامل مع القيم النصية
const getSafeVal = (obj: any, keyName: string) => {
  if (!obj) return '';
  const keys = Object.keys(obj);
  const foundKey = keys.find(k => k.trim().toLowerCase() === keyName.toLowerCase());
  return foundKey ? String(obj[foundKey]).trim() : '';
};

// تحويل بيانات النقل من تنسيق الشيت إلى تنسيق التطبيق (تم تحديثها لتشمل الحقول الجديدة)
const mapTransport = (item: any) => ({
  autoId: String(item['ID'] || ''),
  date: String(item['التاريخ'] || ''),
  departureTime: String(item['الوقت'] || ''),
  carNumber: String(item['السيارة'] || ''),
  carType: String(item['نوع السيارة'] || ''),
  driverName: String(item['السائق'] || ''),
  driverPhone: String(item['الهاتف'] || ''),
  transportMethod: String(item['طريقة النقل'] || ''),
  contractorName: String(item['المقاول'] || ''),
  waybillNo: String(item['البوليصة'] || ''),
  loadingSite: String(item['مكان التحميل'] || ''),
  unloadingSite: String(item['الموقع'] || ''),
  port: String(item['المينا'] || ''),
  shipName: String(item['المركب'] || ''),
  loader: String(item['اللودر'] || ''),
  operationEmployee: String(item['موظف التشغيل'] || ''),
  warehouseKeeper: String(item['أمين المخزن'] || ''),
  trustees: String(item['الأمناء'] || ''),
  supplier: String(item['المورد'] || ''),
  certificateNo: String(item['رقم الشهادة'] || ''),
  pieces: Number(item['القطع'] || 0),
  newContract: String(item['عقد جديد'] || ''),
  weight: Number(item['الوزن'] || 0),
  status: item['الحالة'] || 'جاري التنفيذ',
  goodsType: String(item['البضاعة'] || ''),
  orderNo: String(item['أمر التوريد'] || ''),
  notes: String(item['الملاحظات'] || '')
});

// تحويل بيانات الإفراجات
const mapRelease = (item: any) => ({
  releaseNo: String(item['رقم الإفراج'] || ''),
  orderNo: String(item['أمر التوريد'] || ''),
  date: String(item['التاريخ'] || ''),
  siteName: String(item['الموقع'] || ''),
  goodsType: String(item['البضاعة'] || ''),
  totalQuantity: Number(item['الكمية'] || 0),
  notes: String(item['الملاحظات'] || ''),
  id: String(item['رقم الإفراج'] || '')
});

// تحديد نوع الخام بناءً على المسمى (صويا أو ذرة)
const getMaterialKey = (goodsType: string) => {
  const type = (goodsType || '').toLowerCase();
  return type.includes('صويا') || type.includes('soy') ? 'soy' : 'maize';
};

export const transportService = {
  async getAllData() {
    try {
      const response = await fetch(`${GOOGLE_SHEETS_URL}?t=${Date.now()}`);
      if (!response.ok) throw new Error('فشل الاتصال بجوجل شيت');
      const data = await response.json();
      
      const parseList = (val: any) => {
        if (!val) return [];
        try {
          return typeof val === 'string' ? JSON.parse(val) : val;
        } catch(e) { 
          return []; 
        }
      };

      const rawUsers = data.users || [];
      const mappedUsers = rawUsers.map((u: any) => ({
        name: getSafeVal(u, 'الاسم') || getSafeVal(u, 'name'),
        pin: getSafeVal(u, 'PIN') || getSafeVal(u, 'pin'),
        role: (getSafeVal(u, 'الصلاحية') || getSafeVal(u, 'role') || 'viewer').toLowerCase(),
        allowedMaterials: getSafeVal(u, 'الأصناف المسموحة') || getSafeVal(u, 'allowedMaterials') || 'الكل'
      })).filter((u: any) => u.pin !== '');

      return {
        transports: [
          ...(data.transports_soy || []),
          ...(data.transports_maize || [])
        ].map(mapTransport),
        releases: [
          ...(data.releases_soy || []),
          ...(data.releases_maize || [])
        ].map(mapRelease),
        masterData: {
          drivers: parseList(data.masterData?.drivers),
          cars: parseList(data.masterData?.cars),
          contractors: parseList(data.masterData?.contractors),
          orderNumbers: parseList(data.masterData?.orderNumbers),
          loadingSites: parseList(data.masterData?.loadingSites),
          unloadingSites: parseList(data.masterData?.unloadingSites),
          goodsTypes: parseList(data.masterData?.goodsTypes),
          users: mappedUsers
        }
      };
    } catch (e) { 
      console.error("Fetch Error:", e);
      throw e; 
    }
  },

  async addRecord(record: any) {
    const payload = { 
      action: 'add_transport', 
      material: getMaterialKey(record.goodsType), 
      ...record 
    };
    await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST',
      mode: 'no-cors',
      body: JSON.stringify(payload)
    });
  },

  async updateRecord(record: any) {
    const payload = { 
      action: 'update_transport', 
      material: getMaterialKey(record.goodsType), 
      ...record 
    };
    await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST',
      mode: 'no-cors',
      body: JSON.stringify(payload)
    });
  },

  async deleteRecord(id: string, goodsType: string) {
    const payload = { 
      action: 'delete_transport', 
      material: getMaterialKey(goodsType), 
      autoId: id 
    };
    await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST',
      mode: 'no-cors',
      body: JSON.stringify(payload)
    });
  },

  async updateRelease(record: any) {
    const payload = { 
      action: 'update_release', 
      material: getMaterialKey(record.goodsType), 
      ...record 
    };
    await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST',
      mode: 'no-cors',
      body: JSON.stringify(payload)
    });
  },

  async deleteRelease(id: string, goodsType: string) {
    const payload = { 
      action: 'delete_release', 
      material: getMaterialKey(goodsType), 
      id 
    };
    await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST',
      mode: 'no-cors',
      body: JSON.stringify(payload)
    });
  },

  async addReleasesBulk(header: any, distributions: any[]) {
    const items = distributions.map(d => ({ 
      releaseNo: header.releaseNo,
      orderNo: header.orderNo,
      date: header.date,
      goodsType: header.goodsType,
      notes: header.notes,
      siteName: d.siteName, 
      totalQuantity: d.quantity 
    }));
    const payload = { 
      action: 'add_release_bulk', 
      material: getMaterialKey(header.goodsType), 
      items 
    };
    await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST',
      mode: 'no-cors',
      body: JSON.stringify(payload)
    });
  },

  async saveMasterData(data: any) {
    const payload = { 
      action: 'save_master', 
      ...data 
    };
    await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST',
      mode: 'no-cors',
      body: JSON.stringify(payload)
    });
  }
};
