
import { MasterData, TransportRecord, Release } from './types';

const GOOGLE_SHEETS_URL = "https://script.google.com/macros/s/AKfycbwxoLzxFcazu0iCRXIkGLdXjtlPST4h6n1luTHP_0niVObklOugWuO3QHcpgeV_5yCpOQ/exec";

export const transportService = {
  async getAllData(): Promise<{ transports: TransportRecord[], releases: Release[], masterData: MasterData }> {
    try {
      const response = await fetch(`${GOOGLE_SHEETS_URL}?action=getAllData`);
      if (!response.ok) throw new Error(`Error: ${response.status}`);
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
      console.error("Connection error:", error);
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
