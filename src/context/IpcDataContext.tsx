import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  Department,
  HandHygieneAssessment,
  INDICATOR_META,
  Indicator,
  InfectionCase,
  IpcStatus,
  KpiRecord,
  StaffRole,
  TrainingVideo,
  VideoCategory,
} from '../types/ipc';
import { useAuth } from './AuthContext';

interface IpcDataContextValue {
  kpiRecords: KpiRecord[];
  infectionCases: InfectionCase[];
  handHygieneList: HandHygieneAssessment[];
  videos: TrainingVideo[];
  loading: boolean;
  saveKpiRecord: (input: {
    id?: string;
    year: number;
    month: number;
    department: Department;
    indicator: Indicator;
    infectedCount: number;
    denominatorCount: number;
    denominatorUnit: string;
    rateValue: number;
    rateUnit: string;
    targetMax: number;
    note: string;
  }) => Promise<void>;
  deleteKpiRecord: (id: string) => Promise<void>;
  createInfectionCase: (input: {
    department: Department;
    indicator: Indicator;
    patientCode: string;
    pathogen: string;
    detectedDate: string;
    treatmentDate: string;
    clinicalNote: string;
  }) => Promise<void>;
  verifyInfectionCase: (input: {
    id: string;
    ipcStatus: IpcStatus;
    ipcCriteriaNote: string;
  }) => Promise<void>;
  deleteInfectionCase: (id: string) => Promise<void>;
  saveHandHygieneAssessment: (input: {
    department: Department;
    year: number;
    month: number;
    staffRole: StaffRole;
    staffName: string;
    moment1: boolean;
    moment2: boolean;
    moment3: boolean;
    moment4: boolean;
    moment5: boolean;
    step1: boolean;
    step2: boolean;
    step3: boolean;
    step4: boolean;
    step5: boolean;
    step6: boolean;
    step7: boolean;
    note: string;
  }) => Promise<void>;
  deleteHandHygieneAssessment: (id: string) => Promise<void>;
  createTrainingVideo: (input: {
    title: string;
    description: string;
    category: VideoCategory;
    department: string;
    videoUrl: string;
    fileName: string;
    fileSizeBytes: number;
    mimeType: string;
  }) => Promise<void>;
  deleteTrainingVideo: (video: TrainingVideo) => Promise<void>;
  seedSampleHospitalData: (year: number, month: number) => Promise<number>;
}

const IpcDataContext = createContext<IpcDataContextValue | null>(null);

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '_');
}

export function IpcDataProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, authReady } = useAuth();
  const [kpiRecords, setKpiRecords] = useState<KpiRecord[]>([]);
  const [infectionCases, setInfectionCases] = useState<InfectionCase[]>([]);
  const [handHygieneList, setHandHygieneList] = useState<HandHygieneAssessment[]>([]);
  const [videos, setVideos] = useState<TrainingVideo[]>([]);
  const [loadedFlags, setLoadedFlags] = useState({
    kpi: false,
    cases: false,
    hh: false,
    vid: false,
  });

  useEffect(() => {
    if (!authReady) return;

    const kpiQ = query(
      collection(db, 'kpiRecords'),
      where('visibility', '==', 'dashboard'),
      limit(300)
    );
    const unsubKpi = onSnapshot(
      kpiQ,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<KpiRecord, 'id'>) }));
        list.sort((a, b) => b.year - a.year || b.month - a.month || a.priorityOrder - b.priorityOrder);
        setKpiRecords(list);
        setLoadedFlags((f) => ({ ...f, kpi: true }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'kpiRecords')
    );

    const caseQ = query(
      collection(db, 'infectionCases'),
      where('visibility', '==', 'dashboard'),
      limit(250)
    );
    const unsubCases = onSnapshot(
      caseQ,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InfectionCase, 'id'>) }));
        list.sort((a, b) => b.detectedDate.localeCompare(a.detectedDate));
        setInfectionCases(list);
        setLoadedFlags((f) => ({ ...f, cases: true }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'infectionCases')
    );

    const hhQ = query(
      collection(db, 'handHygieneAssessments'),
      where('visibility', '==', 'dashboard'),
      limit(400)
    );
    const unsubHh = onSnapshot(
      hhQ,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<HandHygieneAssessment, 'id'>),
        }));
        list.sort((a, b) => b.year - a.year || b.month - a.month || a.department.localeCompare(b.department));
        setHandHygieneList(list);
        setLoadedFlags((f) => ({ ...f, hh: true }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'handHygieneAssessments')
    );

    const vidQ = query(
      collection(db, 'trainingVideos'),
      where('visibility', '==', 'dashboard'),
      limit(100)
    );
    const unsubVid = onSnapshot(
      vidQ,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TrainingVideo, 'id'>),
        }));
        list.sort((a, b) => b.id.localeCompare(a.id));
        setVideos(list);
        setLoadedFlags((f) => ({ ...f, vid: true }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'trainingVideos')
    );

    return () => {
      unsubKpi();
      unsubCases();
      unsubHh();
      unsubVid();
    };
  }, [authReady]);

  const loading = !(loadedFlags.kpi && loadedFlags.cases && loadedFlags.hh && loadedFlags.vid);

  const actorName = (profile?.displayName || user?.displayName || user?.email || 'ICWN Staff').slice(0, 100);

  const saveKpiRecord: IpcDataContextValue['saveKpiRecord'] = async (input) => {
    if (!user) throw new Error('กรุณาเข้าสู่ระบบก่อนบันทึกข้อมูล');
    const safeDeptKey = input.department.replace(/[^a-zA-Z0-9]/g, '_');
    const priority = INDICATOR_META[input.indicator].priority;
    const docId = input.id || `kpi_${input.year}_${String(input.month).padStart(2, '0')}_${safeDeptKey}_P${priority}`;
    const existing = kpiRecords.find((r) => r.id === docId);

    try {
      if (existing) {
        await updateDoc(doc(db, 'kpiRecords', docId), {
          infectedCount: Number(input.infectedCount),
          denominatorCount: Number(input.denominatorCount),
          denominatorUnit: input.denominatorUnit.trim().slice(0, 50),
          rateValue: Number(input.rateValue),
          rateUnit: input.rateUnit.trim().slice(0, 40),
          targetMax: Number(input.targetMax),
          note: input.note.trim().slice(0, 500),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'kpiRecords', docId), {
          year: Number(input.year),
          month: Number(input.month),
          department: input.department,
          indicator: input.indicator,
          priorityOrder: priority,
          infectedCount: Number(input.infectedCount),
          denominatorCount: Number(input.denominatorCount),
          denominatorUnit: input.denominatorUnit.trim().slice(0, 50),
          rateValue: Number(input.rateValue),
          rateUnit: input.rateUnit.trim().slice(0, 40),
          targetMax: Number(input.targetMax),
          note: input.note.trim().slice(0, 500),
          visibility: 'dashboard',
          createdBy: user.uid,
          createdByName: actorName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, existing ? OperationType.UPDATE : OperationType.CREATE, `kpiRecords/${docId}`);
    }
  };

  const deleteKpiRecord = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'kpiRecords', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `kpiRecords/${id}`);
    }
  };

  const createInfectionCase: IpcDataContextValue['createInfectionCase'] = async (input) => {
    if (!user) throw new Error('กรุณาเข้าสู่ระบบก่อนบันทึกข้อมูล');
    const [yStr, mStr] = input.detectedDate.split('-');
    const docId = makeId('case');
    try {
      await setDoc(doc(db, 'infectionCases', docId), {
        department: input.department,
        indicator: input.indicator,
        patientCode: input.patientCode.trim().slice(0, 40),
        pathogen: input.pathogen.trim().slice(0, 120),
        detectedDate: input.detectedDate,
        treatmentDate: input.treatmentDate,
        year: Number(yStr),
        month: Number(mStr),
        clinicalNote: input.clinicalNote.trim().slice(0, 600),
        ipcStatus: 'pending',
        ipcCriteriaNote: '',
        verifiedBy: '',
        verifiedByName: '',
        verifiedAt: '',
        visibility: 'dashboard',
        createdBy: user.uid,
        createdByName: actorName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `infectionCases/${docId}`);
    }
  };

  const verifyInfectionCase: IpcDataContextValue['verifyInfectionCase'] = async (input) => {
    if (!user) throw new Error('กรุณาเข้าสู่ระบบด้วยสิทธิ์ ICN');
    const nowIso = new Date().toISOString().slice(0, 19).replace('T', ' ');
    try {
      await updateDoc(doc(db, 'infectionCases', input.id), {
        ipcStatus: input.ipcStatus,
        ipcCriteriaNote: input.ipcCriteriaNote.trim().slice(0, 500),
        verifiedBy: user.uid,
        verifiedByName: actorName,
        verifiedAt: nowIso,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `infectionCases/${input.id}`);
    }
  };

  const deleteInfectionCase = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'infectionCases', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `infectionCases/${id}`);
    }
  };

  const saveHandHygieneAssessment: IpcDataContextValue['saveHandHygieneAssessment'] = async (input) => {
    if (!user) throw new Error('กรุณาเข้าสู่ระบบก่อนประเมินการล้างมือ');
    const momentsPassed = [
      input.moment1,
      input.moment2,
      input.moment3,
      input.moment4,
      input.moment5,
    ].filter(Boolean).length;
    const stepsPassedCount = [
      input.step1,
      input.step2,
      input.step3,
      input.step4,
      input.step5,
      input.step6,
      input.step7,
    ].filter(Boolean).length;

    const momentPct = (momentsPassed / 5) * 100;
    const stepPct = (stepsPassedCount / 7) * 100;
    const compliancePercent = Math.round(((momentPct + stepPct) / 2) * 10) / 10;

    const docId = makeId('hh');
    try {
      await setDoc(doc(db, 'handHygieneAssessments', docId), {
        department: input.department,
        year: Number(input.year),
        month: Number(input.month),
        staffRole: input.staffRole,
        staffName: input.staffName.trim().slice(0, 100),
        momentsObserved: 5,
        momentsPassed,
        moment1: input.moment1,
        moment2: input.moment2,
        moment3: input.moment3,
        moment4: input.moment4,
        moment5: input.moment5,
        stepsPassedCount,
        step1: input.step1,
        step2: input.step2,
        step3: input.step3,
        step4: input.step4,
        step5: input.step5,
        step6: input.step6,
        step7: input.step7,
        compliancePercent,
        note: input.note.trim().slice(0, 400),
        visibility: 'dashboard',
        createdBy: user.uid,
        createdByName: actorName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `handHygieneAssessments/${docId}`);
    }
  };

  const deleteHandHygieneAssessment = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'handHygieneAssessments', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `handHygieneAssessments/${id}`);
    }
  };

  const createTrainingVideo: IpcDataContextValue['createTrainingVideo'] = async (input) => {
    if (!user) throw new Error('กรุณาเข้าสู่ระบบก่อนอัปโหลดวิดีโอ');
    const docId = makeId('vid');
    try {
      await setDoc(doc(db, 'trainingVideos', docId), {
        title: input.title.trim().slice(0, 150),
        description: input.description.trim().slice(0, 500),
        category: input.category,
        department: input.department.trim().slice(0, 50),
        videoUrl: input.videoUrl.slice(0, 300),
        fileName: input.fileName.slice(0, 200),
        fileSizeBytes: Number(input.fileSizeBytes),
        mimeType: input.mimeType.slice(0, 60),
        visibility: 'dashboard',
        createdBy: user.uid,
        createdByName: actorName,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `trainingVideos/${docId}`);
    }
  };

  const deleteTrainingVideo = async (video: TrainingVideo) => {
    try {
      if (user) {
        const token = await user.getIdToken();
        await fetch(`/api/videos/${encodeURIComponent(video.fileName)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
      await deleteDoc(doc(db, 'trainingVideos', video.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `trainingVideos/${video.id}`);
    }
  };

  // Explicit user-triggered sample data loader (<= 10 docs total per click)
  const seedSampleHospitalData = async (year: number, month: number): Promise<number> => {
    if (!user) throw new Error('กรุณาเข้าสู่ระบบก่อนโหลดข้อมูลตัวอย่าง');
    const batch = writeBatch(db);
    const padM = String(month).padStart(2, '0');

    const kpiSamples: Array<{
      dept: Department;
      ind: Indicator;
      inf: number;
      den: number;
      rate: number;
      note: string;
    }> = [
      { dept: 'ICU', ind: 'VAP', inf: 1, den: 240, rate: 4.17, note: 'เฝ้าระวัง VAP Bundle ครบทุกเวร' },
      { dept: 'ICU', ind: 'CLABSI', inf: 0, den: 185, rate: 0, note: 'ไม่พบการติดเชื้อในกระแสเลือดจากสายสวน' },
      { dept: 'IPD 6B', ind: 'Phlebitis', inf: 2, den: 610, rate: 3.28, note: 'ทบทวนการประเมิน VIP Score ทุก 8 ชม.' },
      { dept: 'OR/ANS', ind: 'SSI', inf: 1, den: 92, rate: 1.09, note: 'ให้ยาปฏิชีวนะก่อนผ่าตัดตามแนวทาง' },
    ];

    for (const s of kpiSamples) {
      const meta = INDICATOR_META[s.ind];
      const safeDept = s.dept.replace(/[^a-zA-Z0-9]/g, '_');
      const id = `kpi_${year}_${padM}_${safeDept}_P${meta.priority}`;
      batch.set(doc(db, 'kpiRecords', id), {
        year,
        month,
        department: s.dept,
        indicator: s.ind,
        priorityOrder: meta.priority,
        infectedCount: s.inf,
        denominatorCount: s.den,
        denominatorUnit: meta.defaultDenomUnit,
        rateValue: s.rate,
        rateUnit: meta.defaultRateUnit,
        targetMax: meta.defaultTargetMax,
        note: s.note,
        visibility: 'dashboard',
        createdBy: user.uid,
        createdByName: actorName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const caseSamples: Array<{
      id: string;
      dept: Department;
      ind: Indicator;
      code: string;
      pathogen: string;
      detected: string;
      treated: string;
      status: IpcStatus;
      note: string;
    }> = [
      {
        id: `case_demo_${year}_${padM}_1`,
        dept: 'ICU',
        ind: 'VAP',
        code: 'AN-69-1024',
        pathogen: 'Acinetobacter baumannii (CRAB)',
        detected: `${year}-${padM}-05`,
        treated: `${year}-${padM}-05`,
        status: 'confirmed',
        note: 'ยืนยันเกณฑ์ VAP ตามหลัก IPC (ภาพรังสีปอดพบ infiltration ใหม่ + เสมหะขึ้นเชื้อ)',
      },
      {
        id: `case_demo_${year}_${padM}_2`,
        dept: 'IPD 6B',
        ind: 'CAUTL',
        code: 'AN-69-1188',
        pathogen: 'Escherichia coli (ESBL)',
        detected: `${year}-${padM}-11`,
        treated: `${year}-${padM}-11`,
        status: 'pending',
        note: 'ส่งเพาะเชื้อปัสสาวะหลังคาสายสวน > 48 ชั่วโมง รอ ICN พิจารณายืนยัน',
      },
    ];

    for (const c of caseSamples) {
      batch.set(doc(db, 'infectionCases', c.id), {
        department: c.dept,
        indicator: c.ind,
        patientCode: c.code,
        pathogen: c.pathogen,
        detectedDate: c.detected,
        treatmentDate: c.treated,
        year,
        month,
        clinicalNote: c.note,
        ipcStatus: c.status,
        ipcCriteriaNote: c.status === 'confirmed' ? 'เข้าเกณฑ์ HAI ตามนิยาม IPC' : '',
        verifiedBy: c.status === 'confirmed' ? user.uid : '',
        verifiedByName: c.status === 'confirmed' ? actorName : '',
        verifiedAt: c.status === 'confirmed' ? `${year}-${padM}-06 09:30` : '',
        visibility: 'dashboard',
        createdBy: user.uid,
        createdByName: actorName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const hhSamples: Array<{
      id: string;
      dept: Department;
      role: StaffRole;
      name: string;
      m: [boolean, boolean, boolean, boolean, boolean];
      s: [boolean, boolean, boolean, boolean, boolean, boolean, boolean];
    }> = [
      {
        id: `hh_demo_${year}_${padM}_1`,
        dept: 'ER',
        role: 'พยาบาลวิชาชีพ',
        name: 'พว.สุภาพร ใจดี',
        m: [true, true, true, true, true],
        s: [true, true, true, true, true, true, true],
      },
      {
        id: `hh_demo_${year}_${padM}_2`,
        dept: 'ICU',
        role: 'ผู้ช่วยพยาบาล',
        name: 'ผช.นภา รักสะอาด',
        m: [true, true, true, true, false],
        s: [true, true, true, true, true, false, true],
      },
      {
        id: `hh_demo_${year}_${padM}_3`,
        dept: 'IPD 6B',
        role: 'พนักงานช่วยเหลือผู้ป่วย',
        name: 'พช.สมชาย มั่นคง',
        m: [true, false, true, true, true],
        s: [true, true, true, true, false, true, true],
      },
      {
        id: `hh_demo_${year}_${padM}_4`,
        dept: 'OPD 1',
        role: 'พยาบาลวิชาชีพ',
        name: 'พว.กนกวรรณ ศรีสุข',
        m: [true, true, true, true, true],
        s: [true, true, true, true, true, true, false],
      },
    ];

    for (const h of hhSamples) {
      const mPass = h.m.filter(Boolean).length;
      const sPass = h.s.filter(Boolean).length;
      const pct = Math.round((((mPass / 5) * 100 + (sPass / 7) * 100) / 2) * 10) / 10;
      batch.set(doc(db, 'handHygieneAssessments', h.id), {
        department: h.dept,
        year,
        month,
        staffRole: h.role,
        staffName: h.name,
        momentsObserved: 5,
        momentsPassed: mPass,
        moment1: h.m[0],
        moment2: h.m[1],
        moment3: h.m[2],
        moment4: h.m[3],
        moment5: h.m[4],
        stepsPassedCount: sPass,
        step1: h.s[0],
        step2: h.s[1],
        step3: h.s[2],
        step4: h.s[3],
        step5: h.s[4],
        step6: h.s[5],
        step7: h.s[6],
        compliancePercent: pct,
        note: 'สุ่มประเมินการล้างมือประจำเดือน',
        visibility: 'dashboard',
        createdBy: user.uid,
        createdByName: actorName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return kpiSamples.length + caseSamples.length + hhSamples.length;
  };

  return (
    <IpcDataContext.Provider
      value={{
        kpiRecords,
        infectionCases,
        handHygieneList,
        videos,
        loading,
        saveKpiRecord,
        deleteKpiRecord,
        createInfectionCase,
        verifyInfectionCase,
        deleteInfectionCase,
        saveHandHygieneAssessment,
        deleteHandHygieneAssessment,
        createTrainingVideo,
        deleteTrainingVideo,
        seedSampleHospitalData,
      }}
    >
      {children}
    </IpcDataContext.Provider>
  );
}

export function useIpcData(): IpcDataContextValue {
  const ctx = useContext(IpcDataContext);
  if (!ctx) throw new Error('useIpcData must be used within IpcDataProvider');
  return ctx;
}
