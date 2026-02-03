
import { MasterData, TransportRecord, Release } from './types';

const GOOGLE_SHEETS_URL = "https://script.google.com/macros/s/AKfycbwxoLzxFcazu0iCRXIkGLdXjtlPST4h6n1luTHP_0niVObklOugWuO3QHcpgeV_5yCpOQ/exec";

/**
 * وظيفة مساعدة لتنفيذ طلبات الـ fetch مع ميزة إعادة المحاولة في حال فشل الشبكة
 */
async function fetchWithRetry(url: string, options: RequestInit = {}, retries = 3, backoff = 1000): Promise<Response> {
  try {
    const response = await fetch(url, options);
    // في حال كان الرد ليس 2xx، نعتبره فشلاً يحتاج إعادة محاولة لبعض الحالات
    if (!response.ok && retries > 0 && response.status >= 500) {
      throw new Error(`Server Error: ${response.status}`);
    }
    return response;
  } catch (error) {
    if (retries > 0) {
      await new Promise(resolve => setTimeout(resolve, backoff));
      return fetchWithRetry(url, options, retries - 1, backoff * 2);
    }
    throw error;
  }
}

export const transportService = {
  async getAllData(): Promise<{ transports: TransportRecord[], releases: Release[], masterData: MasterData }> {
    try {
      // استخدام cache: 'no-cache' لضمان الحصول على أحدث البيانات وعدم حدوث تعليق في الـ fetch
      const response = await fetchWithRetry(`${GOOGLE_SHEETS_URL}?action=getAllData`, {
        method: 'GET',
        cache: 'no-cache'
      });
      
      if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
      const result = await response.json();
      
      const rawMaster = result.masterData || {};
      const masterData: MasterData = {
        drivers: rawMaster.drivers || [],
        cars: rawMaster.cars || [],
        loadingSites: rawMaster.loadingSites || [],
        unloadingSites: rawMaster.unloadingSites || [],
        goodsTypes: rawMaster.goodsTypes || [],
        orderNumbers: rawMaster.orderNumbers || [],
        contractors: rawMaster.contractors || [],
        users: rawMaster.users || [],
        items: rawMaster.items || []
      };

      return {
        transports: result.transports || [],
        releases: result.releases || [],
        masterData
      };
    } catch (error: any) {
      console.error("Firebase Service Error:", error.message || error);
      // محاولة استرجاع البيانات من الكاش المحلي كحل أخير إذا فشل الاتصال تماماً
      const cachedRecords = localStorage.getItem('records_cache');
      const cachedReleases = localStorage.getItem('releases_cache');
      const cachedMaster = localStorage.getItem('masterData_cache');
      
      if (cachedRecords && cachedReleases && cachedMaster) {
        console.warn("Using cached data due to connection failure");
        return {
          transports: JSON.parse(cachedRecords),
          releases: JSON.parse(cachedReleases),
          masterData: JSON.parse(cachedMaster)
        };
      }
      throw error;
    }
  },

  async addRecord(record: TransportRecord): Promise<void> {
    await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: 'addRecord', record })
    });
  },

  async updateRecord(record: TransportRecord): Promise<void> {
    await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: 'updateRecord', record })
    });
  },

  async deleteRecord(autoId: string, goodsType: string): Promise<void> {
    await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: 'deleteRecord', autoId, goodsType })
    });
  },

  async saveMasterData(data: MasterData): Promise<void> {
    await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: 'saveMasterData', data })
    });
  },

  async addReleasesBulk(header: any, distributions: any[]): Promise<void> {
    await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: 'addReleasesBulk', header, distributions })
    });
  },

  async updateRelease(release: any): Promise<void> {
    await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: 'updateRelease', release })
    });
  },

  async deleteRelease(id: string, goodsType: string): Promise<void> {
    await fetch(GOOGLE_SHEETS_URL, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: 'deleteRelease', id, goodsType })
    });
  }
};
