import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Droplets, Hand, Save, Trash2, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useIpcData } from '../context/IpcDataContext';
import {
  CHIBI_ASSETS,
  DEPARTMENTS,
  Department,
  FIVE_MOMENTS,
  SEVEN_STEPS,
  STAFF_ROLES,
  StaffRole,
  THAI_MONTHS,
  formatThaiMonthYear,
} from '../types/ipc';

interface HandHygieneViewProps {
  selectedYear: number;
  selectedMonth: number;
}

export function HandHygieneView({ selectedYear, selectedMonth }: HandHygieneViewProps) {
  const { effectiveRole, profile } = useAuth();
  const { handHygieneList, saveHandHygieneAssessment, deleteHandHygieneAssessment } = useIpcData();

  const canWrite = effectiveRole === 'icwn' || effectiveRole === 'icn';
  const canDelete = effectiveRole === 'icn';

  const defaultDept = (DEPARTMENTS.includes(profile?.department as Department)
    ? profile?.department
    : 'ER') as Department;

  const [department, setDepartment] = useState<Department>(defaultDept);
  const [staffRole, setStaffRole] = useState<StaffRole>('พยาบาลวิชาชีพ');
  const [staffName, setStaffName] = useState('');
  const [moments, setMoments] = useState({
    moment1: true,
    moment2: true,
    moment3: true,
    moment4: true,
    moment5: true,
  });
  const [steps, setSteps] = useState({
    step1: true,
    step2: true,
    step3: true,
    step4: true,
    step5: true,
    step6: true,
    step7: true,
  });
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [deptFilter, setDeptFilter] = useState<'ALL' | Department>('ALL');
  const [imgErr, setImgErr] = useState(false);

  const momentsPassed = Object.values(moments).filter(Boolean).length;
  const stepsPassed = Object.values(steps).filter(Boolean).length;
  const livePercent =
    Math.round((((momentsPassed / 5) * 100 + (stepsPassed / 7) * 100) / 2) * 10) / 10;

  const monthItems = useMemo(
    () =>
      handHygieneList.filter(
        (h) =>
          h.year === selectedYear &&
          h.month === selectedMonth &&
          (deptFilter === 'ALL' || h.department === deptFilter)
      ),
    [handHygieneList, selectedYear, selectedMonth, deptFilter]
  );

  const yearItems = useMemo(
    () =>
      handHygieneList.filter(
        (h) =>
          h.year === selectedYear && (deptFilter === 'ALL' || h.department === deptFilter)
      ),
    [handHygieneList, selectedYear, deptFilter]
  );

  // Per-department monthly & annual breakdown including staff role percentages
  const deptSummaryRows = useMemo(() => {
    return DEPARTMENTS.map((dept) => {
      const mDept = handHygieneList.filter(
        (h) => h.year === selectedYear && h.month === selectedMonth && h.department === dept
      );
      const yDept = handHygieneList.filter((h) => h.year === selectedYear && h.department === dept);

      const calcAvg = (arr: typeof handHygieneList) =>
        arr.length > 0
          ? Math.round((arr.reduce((s, x) => s + x.compliancePercent, 0) / arr.length) * 10) / 10
          : null;

      const roleAvg = (role: StaffRole) => calcAvg(mDept.filter((h) => h.staffRole === role));

      return {
        dept,
        monthCount: mDept.length,
        monthAvg: calcAvg(mDept),
        rnAvg: roleAvg('พยาบาลวิชาชีพ'),
        pnAvg: roleAvg('ผู้ช่วยพยาบาล'),
        naAvg: roleAvg('พนักงานช่วยเหลือผู้ป่วย'),
        yearCount: yDept.length,
        yearAvg: calcAvg(yDept),
      };
    });
  }, [handHygieneList, selectedYear, selectedMonth]);

  // 12-month annual summary trend
  const annualTrend = useMemo(() => {
    return THAI_MONTHS.map((m) => {
      const rows = yearItems.filter((h) => h.month === m.value);
      const avg =
        rows.length > 0
          ? Math.round((rows.reduce((s, x) => s + x.compliancePercent, 0) / rows.length) * 10) / 10
          : null;
      return { month: m.value, short: m.short, count: rows.length, avg };
    });
  }, [yearItems]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setFeedback(null);

    if (!staffName.trim()) {
      setFeedback({ type: 'err', text: 'กรุณาระบุชื่อหรือรหัสเจ้าหน้าที่ที่รับการประเมิน' });
      return;
    }

    setSaving(true);
    try {
      await saveHandHygieneAssessment({
        department,
        year: selectedYear,
        month: selectedMonth,
        staffRole,
        staffName,
        ...moments,
        ...steps,
        note,
      });
      setStaffName('');
      setNote('');
      setFeedback({
        type: 'ok',
        text: `บันทึกผลประเมินการล้างมือ (${livePercent}%) ของแผนก ${department} เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header with 3D Chibi */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-9 space-y-2">
            <h1 className="text-2xl font-bold text-slate-900">
              ระบบประเมินการล้างมือ (5 Moment & 7 ขั้นตอน)
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              ประเมินการล้างมือเจ้าหน้าที่ประจำหน่วยงานเป็นรายเดือน แยกตามตำแหน่ง{' '}
              <span className="font-bold text-teal-700">
                พยาบาลวิชาชีพ · ผู้ช่วยพยาบาล · พนักงานช่วยเหลือผู้ป่วย
              </span>{' '}
              พร้อมคำนวณเปอร์เซ็นต์แยกรายหน่วยงานและสรุปผลรายปีอัตโนมัติ
            </p>
            <p className="text-xs font-semibold text-sky-700">
              รอบการประเมิน: {formatThaiMonthYear(selectedMonth, selectedYear)}
            </p>
          </div>
          <div className="lg:col-span-3 flex justify-center">
            <div className="w-36 h-36 rounded-2xl overflow-hidden border border-slate-200 bg-sky-50">
              {!imgErr ? (
                <img
                  src={CHIBI_ASSETS.cleanWard}
                  alt="ตัวการ์ตูน 3 มิติพยาบาลประเมินการล้างมือ 5 Moment"
                  referrerPolicy="no-referrer"
                  onError={() => setImgErr(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-teal-600">
                  <Droplets className="w-10 h-10" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Form + Monthly/Annual Summaries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Observation Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 h-fit"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Hand className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">บันทึกผลประเมินเจ้าหน้าที่</h2>
                <p className="text-xs text-slate-600">เช็กตาม 5 Moment และ 7 ขั้นตอน</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">คะแนนรวม</p>
              <p className="text-xl font-mono-num font-bold text-emerald-700 tabular-nums">
                {livePercent}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">แผนก</label>
              <select
                disabled={!canWrite}
                value={department}
                onChange={(e) => setDepartment(e.target.value as Department)}
                className="w-full px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">ตำแหน่ง</label>
              <select
                disabled={!canWrite}
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as StaffRole)}
                className="w-full px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
              >
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              ชื่อเจ้าหน้าที่ / รหัสผู้รับการประเมิน *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              disabled={!canWrite}
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="เช่น พว.สุดารัตน์ หรือ รหัสพนักงาน"
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-100"
            />
          </div>

          {/* 5 Moments Checklist */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-800">
                WHO 5 Moments ({momentsPassed} / 5)
              </p>
              <button
                type="button"
                disabled={!canWrite}
                onClick={() =>
                  setMoments({
                    moment1: true,
                    moment2: true,
                    moment3: true,
                    moment4: true,
                    moment5: true,
                  })
                }
                className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer disabled:opacity-50"
              >
                ผ่านครบ 5 Moment
              </button>
            </div>
            <div className="space-y-1.5">
              {FIVE_MOMENTS.map((m) => {
                const checked = moments[m.key];
                return (
                  <button
                    key={m.key}
                    type="button"
                    disabled={!canWrite}
                    onClick={() => setMoments((prev) => ({ ...prev, [m.key]: !prev[m.key] }))}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                      checked
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <span>
                      {m.num}. {m.title}
                    </span>
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center ${
                        checked ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-300'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7 Steps Checklist */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-800">
                การล้างมือ 7 ขั้นตอน ({stepsPassed} / 7)
              </p>
              <button
                type="button"
                disabled={!canWrite}
                onClick={() =>
                  setSteps({
                    step1: true,
                    step2: true,
                    step3: true,
                    step4: true,
                    step5: true,
                    step6: true,
                    step7: true,
                  })
                }
                className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer disabled:opacity-50"
              >
                ครบ 7 ขั้นตอน
              </button>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {SEVEN_STEPS.map((s) => {
                const checked = steps[s.key];
                return (
                  <button
                    key={s.key}
                    type="button"
                    disabled={!canWrite}
                    onClick={() => setSteps((prev) => ({ ...prev, [s.key]: !prev[s.key] }))}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                      checked
                        ? 'bg-sky-50 border-sky-200 text-sky-900'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <span>
                      ขั้นตอนที่ {s.num}: {s.title}
                    </span>
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center ${
                        checked ? 'bg-sky-600 text-white' : 'bg-white border border-slate-300'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">ข้อเสนอแนะ</label>
            <input
              type="text"
              maxLength={400}
              disabled={!canWrite}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ข้อสังเกตเพิ่มเติม (ถ้ามี)"
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-100"
            />
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {canWrite ? (
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'กำลังบันทึก...' : 'บันทึกผลการประเมินการล้างมือ'}
            </button>
          ) : (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3 font-medium">
              สิทธิ์ระดับ 1 (บุคคลทั่วไป) สามารถดูสรุปผลได้เท่านั้น กรุณาเข้าสู่ระบบด้วยบัญชี ICWN หรือ ICN เพื่อประเมิน
            </p>
          )}
        </form>

        {/* Right Side: Department Matrix + Annual Trend + Recent List */}
        <div className="lg:col-span-7 space-y-6">
          {/* Department Summary Table (Monthly by Role + Annual %) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  สรุปเปอร์เซ็นต์การล้างมือแยกรายหน่วยงานและตำแหน่ง
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  เทียบผลเดือน{THAI_MONTHS.find((m) => m.value === selectedMonth)?.full} แยกตาม 3 ตำแหน่ง และสรุปเฉลี่ยรายปี {selectedYear + 543}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-bold text-slate-700 bg-slate-50">
                    <th className="py-2.5 px-3">หน่วยงาน</th>
                    <th className="py-2.5 px-3 text-right">พยาบาลวิชาชีพ</th>
                    <th className="py-2.5 px-3 text-right">ผู้ช่วยพยาบาล</th>
                    <th className="py-2.5 px-3 text-right">พนักงานช่วยเหลือฯ</th>
                    <th className="py-2.5 px-3 text-right">รวมเดือนนี้</th>
                    <th className="py-2.5 px-3 text-right">สรุปรายปี</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {deptSummaryRows.map((row) => (
                    <tr key={row.dept} className="hover:bg-sky-50/40">
                      <td className="py-2.5 px-3 font-bold text-slate-900">{row.dept}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num tabular-nums text-slate-700">
                        {row.rnAvg !== null ? `${row.rnAvg}%` : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num tabular-nums text-slate-700">
                        {row.pnAvg !== null ? `${row.pnAvg}%` : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num tabular-nums text-slate-700">
                        {row.naAvg !== null ? `${row.naAvg}%` : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-bold tabular-nums text-emerald-700">
                        {row.monthAvg !== null ? `${row.monthAvg}%` : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-bold tabular-nums text-indigo-700">
                        {row.yearAvg !== null ? `${row.yearAvg}% (${row.yearCount})` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 12-Month Annual Summary Bar Chart */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  แนวโน้มสรุปรายปี พ.ศ. {selectedYear + 543} (12 เดือน)
                </h2>
                <p className="text-xs text-slate-600">
                  กรองตามแผนกที่เลือกด้านล่าง เพื่อดูพัฒนาการตลอดทั้งปี
                </p>
              </div>
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value as 'ALL' | Department)}
                className="px-3 py-1.5 text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl"
              >
                <option value="ALL">ทุกแผนก (รวมโรงพยาบาล)</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 items-end h-40 pt-4">
              {annualTrend.map((m) => (
                <div key={m.month} className="flex flex-col items-center h-full justify-end gap-1.5">
                  <span className="text-[11px] font-mono-num font-bold text-slate-700 tabular-nums">
                    {m.avg !== null ? `${Math.round(m.avg)}%` : ''}
                  </span>
                  <div className="w-full max-w-[28px] flex-1 bg-slate-100 rounded-lg overflow-hidden flex items-end">
                    <div
                      className={`w-full rounded-lg transition-all duration-300 ${
                        m.month === selectedMonth
                          ? 'bg-gradient-to-t from-sky-600 to-teal-400'
                          : 'bg-sky-300'
                      }`}
                      style={{ height: `${m.avg ?? 0}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-600">{m.short}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Individual Assessment Records in Selected Month */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <h2 className="text-lg font-bold text-slate-900 mb-4">
              รายชื่อเจ้าหน้าที่ที่รับการประเมินเดือนนี้ ({monthItems.length} รายการ)
            </h2>
            {monthItems.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                <Users className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-700">
                  ยังไม่มีการประเมินในเดือนนี้สำหรับตัวกรองที่เลือก
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {monthItems.map((h) => (
                  <div
                    key={h.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-bold text-slate-900">{h.staffName}</span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="font-semibold text-sky-700">{h.staffRole}</span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="font-bold text-slate-700">{h.department}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        5 Moment: {h.momentsPassed}/5 · 7 ขั้นตอน: {h.stepsPassedCount}/7 ·
                        ผู้ประเมิน: {h.createdByName}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 text-sm font-mono-num font-bold text-emerald-700 tabular-nums">
                        <CheckCircle2 className="w-4 h-4" />
                        {h.compliancePercent}%
                      </span>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => deleteHandHygieneAssessment(h.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                          title="ลบรายการประเมิน"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
