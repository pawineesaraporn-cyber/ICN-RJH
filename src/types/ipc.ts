export const DEPARTMENTS = [
  'ER',
  'OPD 1',
  'OPD 2',
  'OPD 4',
  'ICU',
  'Cath Lab',
  'OR/ANS',
  'LR',
  'NS',
  'IPD 6B',
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export const DEPARTMENT_INFO: Record<
  Department,
  { label: string; fullName: string; accent: string; bgSoft: string; textAccent: string }
> = {
  ER: {
    label: 'ER',
    fullName: 'ห้องอุบัติเหตุและฉุกเฉิน (ER)',
    accent: '#E11D48',
    bgSoft: 'bg-rose-50',
    textAccent: 'text-rose-700',
  },
  'OPD 1': {
    label: 'OPD 1',
    fullName: 'ผู้ป่วยนอก 1 (OPD 1)',
    accent: '#0284C7',
    bgSoft: 'bg-sky-50',
    textAccent: 'text-sky-700',
  },
  'OPD 2': {
    label: 'OPD 2',
    fullName: 'ผู้ป่วยนอก 2 (OPD 2)',
    accent: '#0EA5E9',
    bgSoft: 'bg-cyan-50',
    textAccent: 'text-cyan-700',
  },
  'OPD 4': {
    label: 'OPD 4',
    fullName: 'ผู้ป่วยนอก 4 (OPD 4)',
    accent: '#0D9488',
    bgSoft: 'bg-teal-50',
    textAccent: 'text-teal-700',
  },
  ICU: {
    label: 'ICU',
    fullName: 'หอผู้ป่วยวิกฤต (ICU)',
    accent: '#7C3AED',
    bgSoft: 'bg-violet-50',
    textAccent: 'text-violet-700',
  },
  'Cath Lab': {
    label: 'Cath Lab',
    fullName: 'ห้องปฏิบัติการสวนหัวใจ (Cath Lab)',
    accent: '#DB2777',
    bgSoft: 'bg-pink-50',
    textAccent: 'text-pink-700',
  },
  'OR/ANS': {
    label: 'OR/ANS',
    fullName: 'ห้องผ่าตัดและวิสัญญี (OR/ANS)',
    accent: '#2563EB',
    bgSoft: 'bg-blue-50',
    textAccent: 'text-blue-700',
  },
  LR: {
    label: 'LR',
    fullName: 'ห้องคลอด (LR)',
    accent: '#D97706',
    bgSoft: 'bg-amber-50',
    textAccent: 'text-amber-700',
  },
  NS: {
    label: 'NS',
    fullName: 'หอผู้ป่วยทารกแรกเกิด (NS)',
    accent: '#059669',
    bgSoft: 'bg-emerald-50',
    textAccent: 'text-emerald-700',
  },
  'IPD 6B': {
    label: 'IPD 6B',
    fullName: 'หอผู้ป่วยใน 6B (IPD 6B)',
    accent: '#4F46E5',
    bgSoft: 'bg-indigo-50',
    textAccent: 'text-indigo-700',
  },
};

// Ordered strictly by priority per hospital ICN specification
export const INDICATORS = [
  'VAP',
  'CLABSI',
  'Phlebitis',
  'SSI',
  'แผลกดทับระดับ 2 ขึ้นไป',
  'CAUTL',
  'เชื้อดื้อยา',
] as const;

export type Indicator = (typeof INDICATORS)[number];

export interface IndicatorMeta {
  key: Indicator;
  priority: number;
  displayTitle: string;
  thaiDesc: string;
  defaultDenomUnit: string;
  defaultRateUnit: string;
  defaultTargetMax: number;
  multiplier: number; // 1000 for device-days, 100 for %, 1 for count
  color: string;
}

export const INDICATOR_META: Record<Indicator, IndicatorMeta> = {
  VAP: {
    key: 'VAP',
    priority: 1,
    displayTitle: 'VAP',
    thaiDesc: 'ปอดอักเสบจากการใช้เครื่องช่วยหายใจ',
    defaultDenomUnit: 'วันใช้เครื่องช่วยหายใจ',
    defaultRateUnit: 'ต่อ 1,000 วันใช้เครื่อง',
    defaultTargetMax: 5.0,
    multiplier: 1000,
    color: '#E11D48',
  },
  CLABSI: {
    key: 'CLABSI',
    priority: 2,
    displayTitle: 'CLABSI',
    thaiDesc: 'ติดเชื้อในกระแสเลือดจากสายสวนหลอดเลือดดำส่วนกลาง',
    defaultDenomUnit: 'วันคาสายสวนกลาง',
    defaultRateUnit: 'ต่อ 1,000 วันคาสาย',
    defaultTargetMax: 3.0,
    multiplier: 1000,
    color: '#D97706',
  },
  Phlebitis: {
    key: 'Phlebitis',
    priority: 3,
    displayTitle: 'Phlebitis',
    thaiDesc: 'หลอดเลือดดำส่วนปลายอักเสบจากการให้สารน้ำ',
    defaultDenomUnit: 'วันคาสายน้ำเกลือ',
    defaultRateUnit: 'ต่อ 1,000 วันคาสาย',
    defaultTargetMax: 5.0,
    multiplier: 1000,
    color: '#0284C7',
  },
  SSI: {
    key: 'SSI',
    priority: 4,
    displayTitle: 'SSI',
    thaiDesc: 'การติดเชื้อที่แผลผ่าตัด',
    defaultDenomUnit: 'ผู้ป่วยผ่าตัดทั้งหมด (ราย)',
    defaultRateUnit: '%',
    defaultTargetMax: 2.0,
    multiplier: 100,
    color: '#7C3AED',
  },
  'แผลกดทับระดับ 2 ขึ้นไป': {
    key: 'แผลกดทับระดับ 2 ขึ้นไป',
    priority: 5,
    displayTitle: 'แผลกดทับระดับ 2 ขึ้นไป',
    thaiDesc: 'แผลกดทับระดับ 2 ขึ้นไปที่เกิดในโรงพยาบาล',
    defaultDenomUnit: 'วันนอนผู้ป่วย (Patient-Days)',
    defaultRateUnit: 'ต่อ 1,000 วันนอน',
    defaultTargetMax: 1.5,
    multiplier: 1000,
    color: '#DB2777',
  },
  CAUTL: {
    key: 'CAUTL',
    priority: 6,
    displayTitle: 'CAUTI / CAUTL',
    thaiDesc: 'ติดเชื้อทางเดินปัสสาวะจากการคาสายสวนปัสสาวะ',
    defaultDenomUnit: 'วันคาสายสวนปัสสาวะ',
    defaultRateUnit: 'ต่อ 1,000 วันคาสาย',
    defaultTargetMax: 3.0,
    multiplier: 1000,
    color: '#0D9488',
  },
  เชื้อดื้อยา: {
    key: 'เชื้อดื้อยา',
    priority: 7,
    displayTitle: 'เชื้อดื้อยา (MDRO)',
    thaiDesc: 'การพบเชื้อดื้อยาต้านจุลชีพหลายขนานในหน่วยงาน',
    defaultDenomUnit: 'วันนอนผู้ป่วย (Patient-Days)',
    defaultRateUnit: 'ต่อ 1,000 วันนอน',
    defaultTargetMax: 2.0,
    multiplier: 1000,
    color: '#4F46E5',
  },
};

export const STAFF_ROLES = [
  'พยาบาลวิชาชีพ',
  'ผู้ช่วยพยาบาล',
  'พนักงานช่วยเหลือผู้ป่วย',
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

export const FIVE_MOMENTS = [
  { key: 'moment1' as const, num: 1, title: 'ก่อนสัมผัสผู้ป่วย', short: 'ก่อนสัมผัสผู้ป่วย' },
  { key: 'moment2' as const, num: 2, title: 'ก่อนทำหัตถการปลอดเชื้อ', short: 'ก่อนหัตถการสะอาด' },
  { key: 'moment3' as const, num: 3, title: 'หลังสัมผัสสารคัดหลั่ง/เลือด', short: 'หลังสัมผัสสารคัดหลั่ง' },
  { key: 'moment4' as const, num: 4, title: 'หลังสัมผัสผู้ป่วย', short: 'หลังสัมผัสผู้ป่วย' },
  { key: 'moment5' as const, num: 5, title: 'หลังสัมผัสสิ่งแวดล้อมรอบตัวผู้ป่วย', short: 'หลังสัมผัสสิ่งแวดล้อม' },
];

export const SEVEN_STEPS = [
  { key: 'step1' as const, num: 1, title: 'ฝ่ามือถูฝ่ามือ' },
  { key: 'step2' as const, num: 2, title: 'ฝ่ามือถูหลังมือและนิ้วถูซอกนิ้ว' },
  { key: 'step3' as const, num: 3, title: 'ฝ่ามือถูฝ่ามือและนิ้วถูซอกนิ้ว' },
  { key: 'step4' as const, num: 4, title: 'หลังนิ้วมือถูฝ่ามือ' },
  { key: 'step5' as const, num: 5, title: 'ถูนิ้วหัวแม่มือโดยรอบด้วยฝ่ามือ' },
  { key: 'step6' as const, num: 6, title: 'ปลายนิ้วมือถูขวางฝ่ามือ' },
  { key: 'step7' as const, num: 7, title: 'ถูรอบข้อมือ' },
];

export const VIDEO_CATEGORIES = [
  '5 Moment การล้างมือ',
  'การล้างมือ 7 ขั้นตอน',
  'ป้องกันการแพร่กระจายเชื้อ',
  'แนวทางปฏิบัติ ICWN/ICN',
] as const;

export type VideoCategory = (typeof VIDEO_CATEGORIES)[number];

export const THAI_MONTHS = [
  { value: 1, full: 'มกราคม', short: 'ม.ค.' },
  { value: 2, full: 'กุมภาพันธ์', short: 'ก.พ.' },
  { value: 3, full: 'มีนาคม', short: 'มี.ค.' },
  { value: 4, full: 'เมษายน', short: 'เม.ย.' },
  { value: 5, full: 'พฤษภาคม', short: 'พ.ค.' },
  { value: 6, full: 'มิถุนายน', short: 'มิ.ย.' },
  { value: 7, full: 'กรกฎาคม', short: 'ก.ค.' },
  { value: 8, full: 'สิงหาคม', short: 'ส.ค.' },
  { value: 9, full: 'กันยายน', short: 'ก.ย.' },
  { value: 10, full: 'ตุลาคม', short: 'ต.ค.' },
  { value: 11, full: 'พฤศจิกายน', short: 'พ.ย.' },
  { value: 12, full: 'ธันวาคม', short: 'ธ.ค.' },
] as const;

export function formatThaiMonthYear(month: number, year: number): string {
  const m = THAI_MONTHS.find((x) => x.value === month);
  return `${m ? m.full : month} พ.ศ. ${year + 543}`;
}

export function formatThaiDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '-';
  const [y, m, d] = isoDate.split('-').map(Number);
  const mObj = THAI_MONTHS.find((x) => x.value === m);
  return `${d} ${mObj ? mObj.short : m} ${y + 543}`;
}

export type AccessRole = 'public' | 'icwn' | 'icn';

export const ROLE_LABELS: Record<AccessRole, { level: string; title: string; summary: string }> = {
  public: {
    level: 'ระดับ 1',
    title: 'บุคคลทั่วไป',
    summary: 'ดูข้อมูลหน้าแดชบอร์ด Real-time และรับชมคลังวิดีโอให้ความรู้',
  },
  icwn: {
    level: 'ระดับ 2',
    title: 'ICWN ประจำหน่วยงาน',
    summary: 'ดูแดชบอร์ด ลงข้อมูล KPI รายเดือน ประเมินการล้างมือ รายงานการติดเชื้อ และอัปโหลดวิดีโอ',
  },
  icn: {
    level: 'ระดับ 3',
    title: 'พยาบาล ICN',
    summary: 'สิทธิ์ครบทุกส่วน พร้อมยืนยันการติดเชื้อจริงตามหลัก IPC และจัดการสิทธิ์ผู้ใช้งาน',
  },
};

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: AccessRole;
  department: string;
  staffPosition: 'พยาบาลวิชาชีพ' | 'ผู้ช่วยพยาบาล' | 'พนักงานช่วยเหลือผู้ป่วย' | 'พยาบาล ICN' | 'บุคคลทั่วไป';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface KpiRecord {
  id: string;
  year: number;
  month: number;
  department: Department;
  indicator: Indicator;
  priorityOrder: number;
  infectedCount: number;
  denominatorCount: number;
  denominatorUnit: string;
  rateValue: number;
  rateUnit: string;
  targetMax: number;
  note: string;
  visibility: 'dashboard';
  createdBy: string;
  createdByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type IpcStatus = 'pending' | 'confirmed' | 'ruled_out';

export interface InfectionCase {
  id: string;
  department: Department;
  indicator: Indicator;
  patientCode: string;
  pathogen: string;
  detectedDate: string;
  treatmentDate: string;
  year: number;
  month: number;
  clinicalNote: string;
  ipcStatus: IpcStatus;
  ipcCriteriaNote: string;
  verifiedBy: string;
  verifiedByName: string;
  verifiedAt: string;
  visibility: 'dashboard';
  createdBy: string;
  createdByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HandHygieneAssessment {
  id: string;
  department: Department;
  year: number;
  month: number;
  staffRole: StaffRole;
  staffName: string;
  momentsObserved: number;
  momentsPassed: number;
  moment1: boolean;
  moment2: boolean;
  moment3: boolean;
  moment4: boolean;
  moment5: boolean;
  stepsPassedCount: number;
  step1: boolean;
  step2: boolean;
  step3: boolean;
  step4: boolean;
  step5: boolean;
  step6: boolean;
  step7: boolean;
  compliancePercent: number;
  note: string;
  visibility: 'dashboard';
  createdBy: string;
  createdByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TrainingVideo {
  id: string;
  title: string;
  description: string;
  category: VideoCategory;
  department: string;
  videoUrl: string;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  visibility: 'dashboard';
  createdBy: string;
  createdByName: string;
  createdAt?: unknown;
}

export const CHIBI_ASSETS = {
  hero: '/src/assets/images/chibi_icn_hero_1797252278346.jpg',
  handWashing: '/src/assets/images/chibi_hand_washing_1797252276136.jpg',
  ppeShield: '/src/assets/images/chibi_ppe_shield_1797252278260.jpg',
  cleanWard: '/src/assets/images/chibi_clean_ward_1797252278300.jpg',
};
