
export enum OperationStatus {
  DONE = 'تمت',
  IN_PROGRESS = 'جاري التنفيذ',
  STOPPED = 'متوقفة'
}

export interface TransportRecord {
  id?: string;
  autoId: string;
  date: string;
  departureTime: string; // وقت خروج البضاعة
  carNumber: string;
  driverName: string;
  driverPhone: string;
  contractorName: string; // اسم مقاول النقل
  waybillNo: string; // رقم البوليصة
  loadingSite: string;
  unloadingSite: string;
  goodsType: string;
  orderNo: string; // رقم أمر التوريد
  weight: number;
  tripsCount: number;
  status: OperationStatus;
  notes: string;
  createdAt: number;
}

export interface Release {
  id?: string;
  releaseNo: string;
  orderNo: string; // رقم أمر التوريد المرتبط
  date: string;
  siteName: string;
  goodsType: string;
  totalQuantity: number;
  notes: string;
  createdAt: number;
}

export interface MasterData {
  id?: string;
  drivers: string[];
  cars: string[];
  loadingSites: string[];
  unloadingSites: string[];
  goodsTypes: string[];
  orderNumbers: string[]; // أرقام أوامر التوريد
  contractors?: string[]; // مقاولي النقل
}

export interface Stats {
  totalWeight: number;
  totalTrips: number;
  carStats: Record<string, number>;
  driverStats: Record<string, number>;
}
