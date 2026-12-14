import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Microscope,
  PlusCircle,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useIpcData } from '../context/IpcDataContext';
import {
  CHIBI_ASSETS,
  DEPARTMENTS,
  Department,
  INDICATORS,
  INDICATOR_META,
  Indicator,
  InfectionCase,
  IpcStatus,
  formatThaiDate,
} from '../types/ipc';

export function InfectionCaseView() {
  const { effectiveRole, profile } = useAuth();
  const { infectionCases, createInfectionCase, verifyInfectionCase, deleteInfectionCase } =
    useIpcData();

  const canReport = effectiveRole === 'icwn' || effectiveRole === 'icn';
  const canVerifyIpc = effectiveRole === 'icn';

  const defaultDept = (DEPARTMENTS.includes(profile?.department as Department)
    ? profile?.department
    : 'ICU') as Department;

  const todayIso = new Date().toISOString().slice(0, 10);

  const [department, setDepartment] = useState<Department>(defaultDept);
  const [indicator, setIndicator] = useState<Indicator>('VAP');
  const [patientCode, setPatientCode] = useState('');
  const [pathogen, setPathogen] = useState('');
  const [detectedDate, setDetectedDate] = useState(todayIso);
  const [treatmentDate, setTreatmentDate] = useState(todayIso);
  const [clinicalNote, setClinicalNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | IpcStatus>('all');
  const [deptFilter, setDeptFilter] = useState<'ALL' | Department>('ALL');

  // ICN Verification Modal state
  const [verifyingCase, setVerifyingCase] = useState<InfectionCase | null>(null);
  const [verifyDecision, setVerifyDecision] = useState<IpcStatus>('confirmed');
  const [verifyNote, setVerifyNote] = useState('');
  const [verifyingLoading, setVerifyingLoading] = useState(false);
  const [imgErr, setImgErr] = useState(false);

  const filteredCases = useMemo(() => {
    return infectionCases.filter((c) => {
      if (statusFilter !== 'all' && c.ipcStatus !== statusFilter) return false;
      if (deptFilter !== 'ALL' && c.department !== deptFilter) return false;
      return true;
    });
  }, [infectionCases, statusFilter, deptFilter]);

  const counts = useMemo(() => {
    return {
      all: infectionCases.length,
      pending: infectionCases.filter((c) => c.ipcStatus === 'pending').length,
      confirmed: infectionCases.filter((c) => c.ipcStatus === 'confirmed').length,
      ruled_out: infectionCases.filter((c) => c.ipcStatus === 'ruled_out').length,
    };
  }, [infectionCases]);

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canReport) return;
    setFormMsg(null);

    if (!patientCode.trim()) {
      setFormMsg({ type: 'err', text: 'กรุณาระบุรหัสผู้ป่วย / AN เพื่อการติดตาม' });
      return;
    }
    if (!pathogen.trim()) {
      setFormMsg({ type: 'err', text: 'บังคับระบุชนิดของเชื้อที่พบก่อนบันทึกข้อมูล' });
      return;
    }
    if (!detectedDate || !treatmentDate) {
      setFormMsg({ type: 'err', text: 'บังคับระบุวันที่พบการติดเชื้อ และวันที่ให้การรักษา' });
      return;
    }

    setSaving(true);
    try {
      await createInfectionCase({
        department,
        indicator,
        patientCode,
        pathogen,
        detectedDate,
        treatmentDate,
        clinicalNote,
      });
      setPatientCode('');
      setPathogen('');
      setClinicalNote('');
      setFormMsg({
        type: 'ok',
        text: 'ส่งรายงานการติดเชื้อเรียบร้อยแล้ว (สถานะ: รอพยาบาล ICN ยืนยันตามหลัก IPC)',
      });
    } catch (err) {
      setFormMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'ไม่สามารถบันทึกรายงานได้',
      });
    } finally {
      setSaving(false);
    }
  };

  const openVerifyModal = (c: InfectionCase) => {
    setVerifyingCase(c);
    setVerifyDecision(c.ipcStatus === 'ruled_out' ? 'ruled_out' : 'confirmed');
    setVerifyNote(c.ipcCriteriaNote || '');
  };

  const handleConfirmVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyingCase || !canVerifyIpc) return;
    setVerifyingLoading(true);
    try {
      await verifyInfectionCase({
        id: verifyingCase.id,
        ipcStatus: verifyDecision,
        ipcCriteriaNote: verifyNote,
      });
      setVerifyingCase(null);
    } finally {
      setVerifyingLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Banner with 3D Chibi */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-9 space-y-2">
            <h1 className="text-2xl font-bold text-slate-900">
              ระบบรายงานการติดเชื้อและยืนยันผู้ป่วยติดเชื้อจริงตามหลัก IPC
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              เมื่อพบผู้ป่วยสงสัยติดเชื้อ ICWN และ ICN ต้องระบุ{' '}
              <span className="font-bold text-rose-700">ชนิดของเชื้อ · วันที่พบ · วันที่ให้การรักษา</span>{' '}
              ให้ครบถ้วน จากนั้นพยาบาล ICN (ระดับ 3) จะเป็นผู้ตรวจสอบและยืนยันว่าติดเชื้อจริงตามเกณฑ์ IPC
            </p>
            <div className="flex flex-wrap items-center gap-6 pt-2 text-sm">
              <span className="font-semibold text-slate-700">
                ทั้งหมด <span className="font-mono-num font-bold text-slate-900">{counts.all}</span> เคส
              </span>
              <span className="font-semibold text-amber-700">
                รอ ICN ยืนยัน <span className="font-mono-num font-bold">{counts.pending}</span> เคส
              </span>
              <span className="font-semibold text-rose-700">
                ยืนยันติดเชื้อจริง (IPC) <span className="font-mono-num font-bold">{counts.confirmed}</span> เคส
              </span>
              <span className="font-semibold text-emerald-700">
                ไม่เข้าเกณฑ์ IPC <span className="font-mono-num font-bold">{counts.ruled_out}</span> เคส
              </span>
            </div>
          </div>

          <div className="lg:col-span-3 flex justify-center">
            <div className="w-36 h-36 rounded-2xl overflow-hidden border border-slate-200 bg-sky-50">
              {!imgErr ? (
                <img
                  src={CHIBI_ASSETS.ppeShield}
                  alt="ตัวการ์ตูน 3 มิติทีมพยาบาลป้องกันเชื้อโรค"
                  referrerPolicy="no-referrer"
                  onError={() => setImgErr(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-sky-600">
                  <ShieldAlert className="w-10 h-10" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Report Form */}
        <form
          onSubmit={handleReportSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 h-fit"
        >
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <Microscope className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">แจ้งพบผู้ป่วยติดเชื้อใหม่</h2>
              <p className="text-xs text-slate-600">ช่องที่มีเครื่องหมาย * จำเป็นต้องกรอกทุกครั้ง</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">แผนก *</label>
              <select
                disabled={!canReport}
                value={department}
                onChange={(e) => setDepartment(e.target.value as Department)}
                className="w-full px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:opacity-60"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                กลุ่มตัวชี้วัด *
              </label>
              <select
                disabled={!canReport}
                value={indicator}
                onChange={(e) => setIndicator(e.target.value as Indicator)}
                className="w-full px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:opacity-60"
              >
                {INDICATORS.map((ind) => (
                  <option key={ind} value={ind}>
                    {INDICATOR_META[ind].priority}. {INDICATOR_META[ind].displayTitle}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              รหัสผู้ป่วย / AN (ไม่ระบุชื่อ-นามสกุลจริงเพื่อความปลอดภัยข้อมูล) *
            </label>
            <input
              type="text"
              required
              maxLength={40}
              disabled={!canReport}
              value={patientCode}
              onChange={(e) => setPatientCode(e.target.value)}
              placeholder="เช่น AN-69-0148"
              className="w-full px-3.5 py-2.5 text-sm font-mono-num text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-rose-700 mb-1.5">
              ชนิดของเชื้อที่พบ (Pathogen) * [บังคับระบุ]
            </label>
            <input
              type="text"
              required
              maxLength={120}
              disabled={!canReport}
              value={pathogen}
              onChange={(e) => setPathogen(e.target.value)}
              placeholder="เช่น Acinetobacter baumannii (CRAB), MRSA, E. coli (ESBL)"
              className="w-full px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-white border border-rose-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:bg-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-rose-700 mb-1.5">
                วันที่พบการติดเชื้อ * [บังคับระบุ]
              </label>
              <input
                type="date"
                required
                disabled={!canReport}
                value={detectedDate}
                onChange={(e) => setDetectedDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono-num text-slate-900 bg-white border border-rose-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-rose-700 mb-1.5">
                วันที่ให้การรักษา * [บังคับระบุ]
              </label>
              <input
                type="date"
                required
                disabled={!canReport}
                value={treatmentDate}
                onChange={(e) => setTreatmentDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono-num text-slate-900 bg-white border border-rose-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:bg-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              รายละเอียดอาการทางคลินิก / ยาต้านจุลชีพที่ให้
            </label>
            <textarea
              rows={3}
              maxLength={600}
              disabled={!canReport}
              value={clinicalNote}
              onChange={(e) => setClinicalNote(e.target.value)}
              placeholder="ระบุผลเพาะเชื้อ อาการแสดง หรือแนวทางการแยกผู้ป่วย"
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:bg-slate-100"
            />
          </div>

          {formMsg && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold ${
                formMsg.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {formMsg.text}
            </div>
          )}

          {canReport ? (
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              {saving ? 'กำลังส่งรายงาน...' : 'บันทึกรายงานการติดเชื้อ'}
            </button>
          ) : (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3 font-medium">
              สิทธิ์ระดับ 1 (บุคคลทั่วไป) ไม่สามารถลงข้อมูลการติดเชื้อได้
            </p>
          )}
        </form>

        {/* Cases List & ICN Verification Queue */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
              {(
                [
                  { key: 'all', label: `ทั้งหมด (${counts.all})` },
                  { key: 'pending', label: `รอ ICN ยืนยัน (${counts.pending})` },
                  { key: 'confirmed', label: `ติดเชื้อจริง (${counts.confirmed})` },
                  { key: 'ruled_out', label: `ไม่เข้าเกณฑ์ (${counts.ruled_out})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === tab.key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value as 'ALL' | Department)}
              className="px-3 py-1.5 text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl"
            >
              <option value="ALL">ทุกแผนก</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {filteredCases.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
              <AlertTriangle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">ไม่พบรายการตามตัวกรองที่เลือก</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredCases.map((c) => (
                <div key={c.id} className="py-4 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-bold text-slate-900">{c.department}</span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="font-bold text-sky-700">
                          {INDICATOR_META[c.indicator].displayTitle}
                        </span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="font-mono-num text-xs font-semibold text-slate-600">
                          รหัส {c.patientCode}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-rose-700 mt-1">
                        เชื้อที่พบ: {c.pathogen}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {c.ipcStatus === 'confirmed' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700">
                          <ShieldCheck className="w-4 h-4" /> ยืนยันติดเชื้อจริง (IPC)
                        </span>
                      ) : c.ipcStatus === 'ruled_out' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" /> ไม่เข้าเกณฑ์ IPC
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700">
                          <Clock className="w-4 h-4" /> รอ ICN ยืนยัน
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span>วันที่พบ: {formatThaiDate(c.detectedDate)}</span>
                    <span>วันที่รักษา: {formatThaiDate(c.treatmentDate)}</span>
                    <span>ผู้รายงาน: {c.createdByName}</span>
                  </div>

                  {c.clinicalNote && (
                    <p className="text-xs text-slate-700 bg-slate-50 rounded-xl px-3.5 py-2.5">
                      {c.clinicalNote}
                    </p>
                  )}

                  {c.ipcStatus !== 'pending' && (
                    <p className="text-xs text-slate-700 bg-sky-50/60 rounded-xl px-3.5 py-2">
                      <span className="font-bold text-sky-900">ผลประเมิน ICN:</span>{' '}
                      {c.ipcCriteriaNote || 'ตรวจสอบตามหลัก IPC แล้ว'} · โดย {c.verifiedByName || 'ICN'}{' '}
                      ({c.verifiedAt})
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {canVerifyIpc && (
                      <button
                        type="button"
                        onClick={() => openVerifyModal(c)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {c.ipcStatus === 'pending'
                          ? 'ตรวจสอบและยืนยันตามหลัก IPC'
                          : 'ทบทวนผลยืนยัน IPC'}
                      </button>
                    )}
                    {canVerifyIpc && (
                      <button
                        type="button"
                        onClick={() => deleteInfectionCase(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:text-rose-700 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> ลบ
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ICN Verification Modal */}
      {verifyingCase && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmVerify}
            className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  การยืนยันการติดเชื้อตามหลัก IPC (สำหรับพยาบาล ICN)
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  {verifyingCase.department} · {INDICATOR_META[verifyingCase.indicator].displayTitle} ·
                  รหัส {verifyingCase.patientCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVerifyingCase(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-xl p-3.5 text-xs space-y-1 text-slate-700">
              <p>
                <span className="font-bold">ชนิดเชื้อ:</span> {verifyingCase.pathogen}
              </p>
              <p>
                <span className="font-bold">วันที่พบ:</span> {formatThaiDate(verifyingCase.detectedDate)}{' '}
                · <span className="font-bold">วันที่รักษา:</span>{' '}
                {formatThaiDate(verifyingCase.treatmentDate)}
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                ผลการพิจารณาตามเกณฑ์ IPC
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setVerifyDecision('confirmed')}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    verifyDecision === 'confirmed'
                      ? 'border-rose-600 bg-rose-50 text-rose-900'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <p className="font-bold text-sm">ยืนยันติดเชื้อจริง (HAI)</p>
                  <p className="text-xs mt-0.5 opacity-80">นับเข้าสถิติการติดเชื้อตามหลัก IPC</p>
                </button>
                <button
                  type="button"
                  onClick={() => setVerifyDecision('ruled_out')}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    verifyDecision === 'ruled_out'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <p className="font-bold text-sm">ไม่เข้าเกณฑ์ติดเชื้อ IPC</p>
                  <p className="text-xs mt-0.5 opacity-80">ติดเชื้อมาก่อน หรือ Colonization</p>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                เหตุผล / เกณฑ์ IPC ที่ใช้ประกอบการยืนยัน
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={verifyNote}
                onChange={(e) => setVerifyNote(e.target.value)}
                placeholder="เช่น เข้าเกณฑ์ CAUTI ตามนิยาม IPC หลังคาสาย > 2 วันปฏิทิน และมีผลเพาะเชื้อปัสสาวะ >= 10^5 CFU/ml"
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setVerifyingCase(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={verifyingLoading}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-bold rounded-xl cursor-pointer"
              >
                {verifyingLoading ? 'กำลังบันทึก...' : 'บันทึกผลยืนยัน IPC'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
