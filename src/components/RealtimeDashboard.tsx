import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  Droplets,
  FileCheck2,
  Play,
  ShieldCheck,
  TrendingUp,
  Video,
} from 'lucide-react';
import { useIpcData } from '../context/IpcDataContext';
import {
  CHIBI_ASSETS,
  DEPARTMENTS,
  DEPARTMENT_INFO,
  Department,
  INDICATORS,
  INDICATOR_META,
  STAFF_ROLES,
  THAI_MONTHS,
  TrainingVideo,
  formatThaiDate,
  formatThaiMonthYear,
} from '../types/ipc';

interface RealtimeDashboardProps {
  selectedYear: number;
  selectedMonth: number;
  onNavigate: (tab: 'kpi' | 'infections' | 'hand_hygiene' | 'videos') => void;
  onPlayVideo: (video: TrainingVideo) => void;
  canWrite: boolean;
}

export function RealtimeDashboard({
  selectedYear,
  selectedMonth,
  onNavigate,
  onPlayVideo,
  canWrite,
}: RealtimeDashboardProps) {
  const { kpiRecords, infectionCases, handHygieneList, videos, loading } = useIpcData();
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<'ALL' | Department>('ALL');
  const [heroImgError, setHeroImgError] = useState(false);
  const [hhImgError, setHhImgError] = useState(false);

  const monthKpis = useMemo(
    () =>
      kpiRecords.filter(
        (r) =>
          r.year === selectedYear &&
          r.month === selectedMonth &&
          (selectedDeptFilter === 'ALL' || r.department === selectedDeptFilter)
      ),
    [kpiRecords, selectedYear, selectedMonth, selectedDeptFilter]
  );

  const monthCases = useMemo(
    () =>
      infectionCases.filter(
        (c) =>
          c.year === selectedYear &&
          c.month === selectedMonth &&
          (selectedDeptFilter === 'ALL' || c.department === selectedDeptFilter)
      ),
    [infectionCases, selectedYear, selectedMonth, selectedDeptFilter]
  );

  const confirmedCases = useMemo(
    () => monthCases.filter((c) => c.ipcStatus === 'confirmed'),
    [monthCases]
  );

  const pendingCases = useMemo(
    () =>
      infectionCases.filter(
        (c) =>
          c.ipcStatus === 'pending' &&
          (selectedDeptFilter === 'ALL' || c.department === selectedDeptFilter)
      ),
    [infectionCases, selectedDeptFilter]
  );

  const monthHandHygiene = useMemo(
    () =>
      handHygieneList.filter(
        (h) =>
          h.year === selectedYear &&
          h.month === selectedMonth &&
          (selectedDeptFilter === 'ALL' || h.department === selectedDeptFilter)
      ),
    [handHygieneList, selectedYear, selectedMonth, selectedDeptFilter]
  );

  const yearHandHygiene = useMemo(
    () =>
      handHygieneList.filter(
        (h) =>
          h.year === selectedYear &&
          (selectedDeptFilter === 'ALL' || h.department === selectedDeptFilter)
      ),
    [handHygieneList, selectedYear, selectedDeptFilter]
  );

  const avgMonthHh = useMemo(() => {
    if (monthHandHygiene.length === 0) return null;
    const sum = monthHandHygiene.reduce((acc, item) => acc + item.compliancePercent, 0);
    return Math.round((sum / monthHandHygiene.length) * 10) / 10;
  }, [monthHandHygiene]);

  const avgYearHh = useMemo(() => {
    if (yearHandHygiene.length === 0) return null;
    const sum = yearHandHygiene.reduce((acc, item) => acc + item.compliancePercent, 0);
    return Math.round((sum / yearHandHygiene.length) * 10) / 10;
  }, [yearHandHygiene]);

  const activeReportingDepts = useMemo(() => {
    const set = new Set<Department>();
    kpiRecords
      .filter((r) => r.year === selectedYear && r.month === selectedMonth)
      .forEach((r) => set.add(r.department));
    handHygieneList
      .filter((h) => h.year === selectedYear && h.month === selectedMonth)
      .forEach((h) => set.add(h.department));
    infectionCases
      .filter((c) => c.year === selectedYear && c.month === selectedMonth)
      .forEach((c) => set.add(c.department));
    return set;
  }, [kpiRecords, handHygieneList, infectionCases, selectedYear, selectedMonth]);

  // Indicator summary ordered by priority 1..7
  const indicatorSummaries = useMemo(() => {
    return INDICATORS.map((ind) => {
      const meta = INDICATOR_META[ind];
      const rows = monthKpis.filter((r) => r.indicator === ind);
      const totalInfected = rows.reduce((s, r) => s + r.infectedCount, 0);
      const totalDenom = rows.reduce((s, r) => s + r.denominatorCount, 0);
      const computedRate =
        totalDenom > 0
          ? Math.round((totalInfected / totalDenom) * meta.multiplier * 100) / 100
          : 0;
      const confirmedCount = confirmedCases.filter((c) => c.indicator === ind).length;
      const pendingCount = monthCases.filter(
        (c) => c.indicator === ind && c.ipcStatus === 'pending'
      ).length;
      const overTarget = rows.length > 0 && computedRate > meta.defaultTargetMax;
      return {
        meta,
        rowsCount: rows.length,
        totalInfected,
        totalDenom,
        computedRate,
        confirmedCount,
        pendingCount,
        overTarget,
      };
    });
  }, [monthKpis, confirmedCases, monthCases]);

  // Hand hygiene by department (monthly & annual)
  const hhByDept = useMemo(() => {
    return DEPARTMENTS.map((dept) => {
      const mRows = handHygieneList.filter(
        (h) => h.year === selectedYear && h.month === selectedMonth && h.department === dept
      );
      const yRows = handHygieneList.filter((h) => h.year === selectedYear && h.department === dept);
      const mAvg =
        mRows.length > 0
          ? Math.round((mRows.reduce((s, x) => s + x.compliancePercent, 0) / mRows.length) * 10) / 10
          : null;
      const yAvg =
        yRows.length > 0
          ? Math.round((yRows.reduce((s, x) => s + x.compliancePercent, 0) / yRows.length) * 10) / 10
          : null;
      return {
        dept,
        info: DEPARTMENT_INFO[dept],
        monthCount: mRows.length,
        monthAvg: mAvg,
        yearCount: yRows.length,
        yearAvg: yAvg,
      };
    });
  }, [handHygieneList, selectedYear, selectedMonth]);

  // Hand hygiene by staff role (monthly & annual)
  const hhByStaffRole = useMemo(() => {
    return STAFF_ROLES.map((role) => {
      const mRows = monthHandHygiene.filter((h) => h.staffRole === role);
      const yRows = yearHandHygiene.filter((h) => h.staffRole === role);
      const mAvg =
        mRows.length > 0
          ? Math.round((mRows.reduce((s, x) => s + x.compliancePercent, 0) / mRows.length) * 10) / 10
          : null;
      const yAvg =
        yRows.length > 0
          ? Math.round((yRows.reduce((s, x) => s + x.compliancePercent, 0) / yRows.length) * 10) / 10
          : null;
      return { role, monthCount: mRows.length, monthAvg: mAvg, yearCount: yRows.length, yearAvg: yAvg };
    });
  }, [monthHandHygiene, yearHandHygiene]);

  return (
    <div className="space-y-8">
      {/* Hero Banner with 3D Chibi ICN Mascot */}
      <section className="bg-gradient-to-br from-sky-600 via-cyan-600 to-teal-500 rounded-3xl p-6 lg:p-8 text-white shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <p className="text-sm font-semibold text-sky-100">
                โรงพยาบาลราชธานีหนองแค · ศูนย์เฝ้าระวังและป้องกันการติดเชื้อ (ICWN / ICN)
              </p>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight text-white [text-wrap:balance]">
                แดชบอร์ดสถานการณ์การติดเชื้อและการล้างมือแบบ Real-time
              </h1>
              <p className="text-base text-sky-50 max-w-2xl leading-relaxed">
                ติดตามตัวชี้วัด KPI สำคัญ 7 ลำดับ การยืนยันผู้ป่วยติดเชื้อตามหลัก IPC
                และอัตราความสอดคล้องการล้างมือ 5 Moment / 7 ขั้นตอน ครบทั้ง 10 หน่วยงาน
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-semibold text-white bg-white/15 border border-white/25 rounded-xl px-4 py-2">
                รอบรายงาน: {formatThaiMonthYear(selectedMonth, selectedYear)}
              </span>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => onNavigate('kpi')}
                  className="px-5 py-2.5 bg-white text-sky-700 hover:bg-sky-50 font-bold text-sm rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  บันทึก KPI ประจำเดือน
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('videos')}
                className="px-5 py-2.5 bg-teal-800/40 hover:bg-teal-800/60 border border-white/30 text-white font-semibold text-sm rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                ดูคลังวิดีโอให้ความรู้ ({videos.length})
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 flex items-center justify-center">
            <div className="w-full h-full min-h-[220px] max-h-[290px] rounded-2xl overflow-hidden bg-sky-100 border border-white/30 shadow-sm">
              {!heroImgError ? (
                <img
                  src={CHIBI_ASSETS.hero}
                  alt="ตัวการ์ตูน 3 มิติพยาบาล ICN ป้องกันการแพร่กระจายเชื้อ"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-sky-900 bg-gradient-to-br from-sky-50 to-teal-100">
                  <ShieldCheck className="w-12 h-12 text-sky-600 mb-2" />
                  <p className="font-bold text-base">ทีม ICWN & ICN ราชธานีหนองแค</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Department Segmented Filter */}
      <section aria-label="ตัวกรองหน่วยงาน" className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">กรองข้อมูลตามหน่วยงาน (10 แผนก)</h2>
            <p className="text-xs text-slate-600">
              แสดงผลแบบ Real-time ทันทีเมื่อ ICWN หรือ ICN บันทึกข้อมูลใหม่
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedDeptFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedDeptFilter === 'ALL'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              ทุกแผนก (10)
            </button>
            {DEPARTMENTS.map((dept) => (
              <button
                key={dept}
                type="button"
                onClick={() => setSelectedDeptFilter(dept)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedDeptFilter === dept
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {dept}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4-Column Summary KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-slate-700">ยืนยันติดเชื้อจริง (IPC)</span>
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-bold text-slate-900 font-mono-num tabular-nums">
            {loading ? '...' : confirmedCases.length} <span className="text-base font-medium text-slate-600">ราย</span>
          </p>
          <p className="text-xs text-slate-600 mt-2">
            เดือน{THAI_MONTHS.find((m) => m.value === selectedMonth)?.full} · ยืนยันโดยพยาบาล ICN
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-slate-700">รอ ICN ยืนยัน (Pending)</span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-bold text-amber-700 font-mono-num tabular-nums">
            {loading ? '...' : pendingCases.length} <span className="text-base font-medium text-slate-600">เคส</span>
          </p>
          <p className="text-xs text-slate-600 mt-2">
            รอตรวจสอบเกณฑ์ IPC จากทุกรอบรายงาน
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-slate-700">อัตราการล้างมือเดือนนี้</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Droplets className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-bold text-emerald-700 font-mono-num tabular-nums">
            {loading ? '...' : avgMonthHh !== null ? `${avgMonthHh}%` : '-'}
          </p>
          <p className="text-xs text-slate-600 mt-2">
            เฉลี่ยรายปี {selectedYear + 543}:{' '}
            <span className="font-semibold text-slate-900 font-mono-num tabular-nums">
              {avgYearHh !== null ? `${avgYearHh}%` : 'ยังไม่มีข้อมูล'}
            </span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-slate-700">ความครบถ้วนการส่งข้อมูล</span>
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-bold text-sky-700 font-mono-num tabular-nums">
            {loading ? '...' : activeReportingDepts.size}{' '}
            <span className="text-base font-medium text-slate-600">/ 10 แผนก</span>
          </p>
          <p className="text-xs text-slate-600 mt-2">
            บันทึกข้อมูล KPI หรือล้างมือในเดือนนี้แล้ว
          </p>
        </div>
      </section>

      {/* Section 1: 7 Prioritized KPI Indicators */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              ตัวชี้วัดการติดเชื้อรายเดือน (เรียงลำดับตามความสำคัญ 1–7)
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              VAP · CLABSI · Phlebitis · SSI · แผลกดทับระดับ 2 ขึ้นไป · CAUTI (CAUTL) · เชื้อดื้อยา
            </p>
          </div>
          {canWrite && (
            <button
              type="button"
              onClick={() => onNavigate('kpi')}
              className="px-4 py-2 text-sm font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              กรอก / แก้ไข KPI
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-bold text-slate-700 bg-slate-50">
                <th className="py-3 px-4 rounded-tl-xl">ลำดับ</th>
                <th className="py-3 px-4">ตัวชี้วัด</th>
                <th className="py-3 px-4 text-right">ผู้ติดเชื้อ (KPI)</th>
                <th className="py-3 px-4 text-right">ตัวหารสะสม</th>
                <th className="py-3 px-4 text-right">อัตราคำนวณ</th>
                <th className="py-3 px-4 text-right">เกณฑ์เป้าหมาย</th>
                <th className="py-3 px-4 text-right">ยืนยัน IPC / รอตรวจ</th>
                <th className="py-3 px-4 rounded-tr-xl">สถานะ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {indicatorSummaries.map((item) => (
                <tr key={item.meta.key} className="hover:bg-sky-50/40 transition-colors">
                  <td className="py-3.5 px-4 font-mono-num font-bold text-slate-900 tabular-nums">
                    {item.meta.priority}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.meta.color }}
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-bold text-slate-900">{item.meta.displayTitle}</p>
                        <p className="text-xs text-slate-600">{item.meta.thaiDesc}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-slate-900 tabular-nums">
                    {item.rowsCount > 0 ? item.totalInfected : '-'}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num text-slate-700 tabular-nums">
                    {item.rowsCount > 0 ? (
                      <span>
                        {item.totalDenom.toLocaleString()}{' '}
                        <span className="text-xs text-slate-500">{item.meta.defaultDenomUnit}</span>
                      </span>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num font-bold text-slate-900 tabular-nums">
                    {item.rowsCount > 0 ? (
                      <span>
                        {item.computedRate}{' '}
                        <span className="text-xs font-normal text-slate-500">{item.meta.defaultRateUnit}</span>
                      </span>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num text-slate-700 tabular-nums">
                    &le; {item.meta.defaultTargetMax}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num tabular-nums">
                    <span className="font-bold text-rose-700">{item.confirmedCount}</span>
                    <span className="text-slate-400 mx-1">/</span>
                    <span className="font-semibold text-amber-700">{item.pendingCount}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    {item.rowsCount === 0 ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <Clock className="w-3.5 h-3.5" /> รอส่งข้อมูล
                      </span>
                    ) : item.overTarget ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700">
                        <AlertCircle className="w-4 h-4" /> เกินเกณฑ์เฝ้าระวัง
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" /> ผ่านเกณฑ์เป้าหมาย
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 2: Infection Cases & IPC Verification Status + Recent Feed */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                รายการรายงานการติดเชื้อและการยืนยันตามหลัก IPC
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                แสดงชนิดเชื้อ วันที่พบ วันที่ให้การรักษา และผลการยืนยันโดยพยาบาล ICN
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('infections')}
              className="px-4 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              ดูทั้งหมด / จัดการเคส
            </button>
          </div>

          {monthCases.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
              <FileCheck2 className="w-9 h-9 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">
                ยังไม่มีรายงานการติดเชื้อในรอบเดือนนี้
              </p>
              <p className="text-xs text-slate-500 mt-1">
                เมื่อ ICWN แจ้งพบการติดเชื้อ ข้อมูลจะแสดงที่นี่แบบ Real-time
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {monthCases.slice(0, 6).map((c) => (
                <div key={c.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-bold text-slate-900">{c.department}</span>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="font-bold text-sky-700">{INDICATOR_META[c.indicator].displayTitle}</span>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="font-mono-num text-xs text-slate-600">รหัส {c.patientCode}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      เชื้อที่พบ: <span className="text-rose-700">{c.pathogen}</span>
                    </p>
                    <p className="text-xs text-slate-600">
                      วันที่พบ {formatThaiDate(c.detectedDate)} · วันที่เริ่มรักษา{' '}
                      {formatThaiDate(c.treatmentDate)}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {c.ipcStatus === 'confirmed' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700">
                        <ShieldCheck className="w-4 h-4" /> ยืนยันติดเชื้อจริง (IPC)
                      </span>
                    ) : c.ipcStatus === 'ruled_out' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" /> ไม่เข้าเกณฑ์ IPC
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700">
                        <Clock className="w-4 h-4" /> รอ ICN ยืนยัน
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Hand Hygiene Highlight + 3D Chibi */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  สรุปการล้างมือแยกตามตำแหน่ง
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  ประเมินตาม 5 Moment และ 7 ขั้นตอน
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('hand_hygiene')}
                className="px-3.5 py-2 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                รายละเอียดล้างมือ
              </button>
            </div>

            <div className="grid grid-cols-12 gap-4 items-center mb-5">
              <div className="col-span-4 rounded-2xl overflow-hidden border border-slate-200 bg-emerald-50 aspect-square">
                {!hhImgError ? (
                  <img
                    src={CHIBI_ASSETS.handWashing}
                    alt="ตัวการ์ตูน 3 มิติพยาบาลล้างมือ 7 ขั้นตอน"
                    referrerPolicy="no-referrer"
                    onError={() => setHhImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-emerald-600">
                    <Droplets className="w-8 h-8" />
                  </div>
                )}
              </div>
              <div className="col-span-8 space-y-2.5">
                {hhByStaffRole.map((item) => (
                  <div key={item.role} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{item.role}</span>
                      <span className="font-mono-num font-bold text-slate-900 tabular-nums">
                        {item.monthAvg !== null ? `${item.monthAvg}%` : '-'}
                        <span className="text-slate-500 font-normal">
                          {' '}
                          (รายปี {item.yearAvg !== null ? `${item.yearAvg}%` : '-'})
                        </span>
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-300"
                        style={{ width: `${item.monthAvg ?? 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>ประเมินเดือนนี้ {monthHandHygiene.length} ครั้ง</span>
            <span>สะสมทั้งปี {yearHandHygiene.length} ครั้ง</span>
          </div>
        </div>
      </section>

      {/* Section 3: Hand Hygiene by 10 Departments (Monthly vs Annual Bar Comparison) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              อัตราการล้างมือรายหน่วยงาน (เทียบรายเดือน vs สรุปรายปี พ.ศ. {selectedYear + 543})
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              ครบทั้ง 10 แผนก: ER, OPD 1, OPD 2, OPD 4, ICU, Cath Lab, OR/ANS, LR, NS, IPD 6B
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-sky-500 inline-block" aria-hidden="true" />
              เดือนนี้
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-indigo-500 inline-block" aria-hidden="true" />
              เฉลี่ยทั้งปี
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {hhByDept.map((d) => (
            <div
              key={d.dept}
              className="border border-slate-200 rounded-xl p-4 hover:border-sky-300 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-sm text-slate-900">{d.dept}</span>
                <TrendingUp className="w-4 h-4 text-slate-400" />
              </div>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-600">เดือนนี้ ({d.monthCount})</span>
                    <span className="font-mono-num font-bold text-sky-700 tabular-nums">
                      {d.monthAvg !== null ? `${d.monthAvg}%` : '-'}
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-sky-500 rounded-full"
                      style={{ width: `${d.monthAvg ?? 0}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-600">รายปี ({d.yearCount})</span>
                    <span className="font-mono-num font-bold text-indigo-700 tabular-nums">
                      {d.yearAvg !== null ? `${d.yearAvg}%` : '-'}
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full"
                      style={{ width: `${d.yearAvg ?? 0}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 4: Latest Uploaded Training Videos */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              คลังวิดีโอสาธิตการล้างมือและการป้องกันการแพร่กระจายเชื้อ
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              บุคลากรและประชาชนทั่วไปสามารถเปิดรับชมวิดีโอที่อัปโหลดไว้ได้ตลอดเวลา
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('videos')}
            className="px-4 py-2 text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            เปิดคลังวิดีโอทั้งหมด
          </button>
        </div>

        {videos.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
            <Video className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">ยังไม่มีวิดีโอในคลัง</p>
            <p className="text-xs text-slate-500 mt-1">
              ICWN และ ICN สามารถอัปโหลดวิดีโอสาธิตได้ในแท็บคลังวิดีโอ
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {videos.slice(0, 3).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onPlayVideo(v)}
                className="text-left border border-slate-200 hover:border-sky-400 rounded-xl p-4 transition-colors group cursor-pointer"
              >
                <div className="aspect-video rounded-lg bg-slate-900 mb-3 relative overflow-hidden flex items-center justify-center">
                  <video
                    src={v.videoUrl}
                    preload="metadata"
                    muted
                    className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                  />
                  <div className="absolute inset-0 bg-slate-900/30 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-white text-sky-600 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                      <Play className="w-5 h-5 ml-0.5" />
                    </div>
                  </div>
                </div>
                <p className="font-bold text-sm text-slate-900 line-clamp-1">{v.title}</p>
                <p className="text-xs text-slate-600 mt-1">
                  {v.category} · {v.department}
                </p>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
