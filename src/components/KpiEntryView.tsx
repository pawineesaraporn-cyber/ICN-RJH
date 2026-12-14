import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Save, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useIpcData } from '../context/IpcDataContext';
import {
  DEPARTMENTS,
  Department,
  INDICATORS,
  INDICATOR_META,
  Indicator,
  formatThaiMonthYear,
} from '../types/ipc';

interface KpiEntryViewProps {
  selectedYear: number;
  selectedMonth: number;
}

export function KpiEntryView({ selectedYear, selectedMonth }: KpiEntryViewProps) {
  const { effectiveRole, profile } = useAuth();
  const { kpiRecords, saveKpiRecord, deleteKpiRecord } = useIpcData();

  const canWrite = effectiveRole === 'icwn' || effectiveRole === 'icn';
  const canDelete = effectiveRole === 'icn';

  const defaultDept = (DEPARTMENTS.includes(profile?.department as Department)
    ? profile?.department
    : 'ICU') as Department;

  const [department, setDepartment] = useState<Department>(defaultDept);
  const [indicator, setIndicator] = useState<Indicator>('VAP');
  const [infectedCount, setInfectedCount] = useState<string>('0');
  const [denominatorCount, setDenominatorCount] = useState<string>('100');
  const [denominatorUnit, setDenominatorUnit] = useState<string>(
    INDICATOR_META.VAP.defaultDenomUnit
  );
  const [rateUnit, setRateUnit] = useState<string>(INDICATOR_META.VAP.defaultRateUnit);
  const [targetMax, setTargetMax] = useState<string>(String(INDICATOR_META.VAP.defaultTargetMax));
  const [note, setNote] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const meta = INDICATOR_META[indicator];

  // Auto-load existing record when department/indicator/month/year changes
  useEffect(() => {
    const existing = kpiRecords.find(
      (r) =>
        r.year === selectedYear &&
        r.month === selectedMonth &&
        r.department === department &&
        r.indicator === indicator
    );
    if (existing) {
      setInfectedCount(String(existing.infectedCount));
      setDenominatorCount(String(existing.denominatorCount));
      setDenominatorUnit(existing.denominatorUnit);
      setRateUnit(existing.rateUnit);
      setTargetMax(String(existing.targetMax));
      setNote(existing.note);
    } else {
      setInfectedCount('0');
      setDenominatorCount('100');
      setDenominatorUnit(meta.defaultDenomUnit);
      setRateUnit(meta.defaultRateUnit);
      setTargetMax(String(meta.defaultTargetMax));
      setNote('');
    }
    setFeedback(null);
  }, [department, indicator, selectedYear, selectedMonth, kpiRecords, meta]);

  const computedRate = useMemo(() => {
    const num = Number(infectedCount);
    const den = Number(denominatorCount);
    if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return 0;
    return Math.round((num / den) * meta.multiplier * 100) / 100;
  }, [infectedCount, denominatorCount, meta.multiplier]);

  const deptRecords = useMemo(
    () =>
      kpiRecords
        .filter(
          (r) => r.year === selectedYear && r.month === selectedMonth && r.department === department
        )
        .sort((a, b) => a.priorityOrder - b.priorityOrder),
    [kpiRecords, selectedYear, selectedMonth, department]
  );

  // Department submission matrix across all 10 depts & 7 KPIs
  const matrixStatus = useMemo(() => {
    return DEPARTMENTS.map((dept) => {
      const count = kpiRecords.filter(
        (r) => r.year === selectedYear && r.month === selectedMonth && r.department === dept
      ).length;
      return { dept, count };
    });
  }, [kpiRecords, selectedYear, selectedMonth]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setFeedback(null);

    const num = Number(infectedCount);
    const den = Number(denominatorCount);
    const target = Number(targetMax);
    if (num < 0 || den < 0 || target < 0 || Number.isNaN(num) || Number.isNaN(den)) {
      setFeedback({ type: 'err', text: 'กรุณากรอกตัวเลขที่ถูกต้อง (ไม่ติดลบ)' });
      return;
    }

    setSaving(true);
    try {
      await saveKpiRecord({
        year: selectedYear,
        month: selectedMonth,
        department,
        indicator,
        infectedCount: num,
        denominatorCount: den,
        denominatorUnit: denominatorUnit || meta.defaultDenomUnit,
        rateValue: computedRate,
        rateUnit: rateUnit || meta.defaultRateUnit,
        targetMax: target,
        note,
      });
      setFeedback({
        type: 'ok',
        text: `บันทึก KPI ${meta.displayTitle} แผนก ${department} ประจำเดือนเรียบร้อยแล้ว`,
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
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              บันทึกตัวชี้วัด KPI รายเดือน (7 ลำดับความสำคัญ)
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              รอบเดือน: <span className="font-semibold text-sky-700">{formatThaiMonthYear(selectedMonth, selectedYear)}</span>
            </p>
          </div>
          <div className="text-xs font-semibold text-slate-700">
            สิทธิ์ปัจจุบัน: {canWrite ? 'สามารถบันทึกและอัปเดต KPI ได้' : 'ดูข้อมูลอย่างเดียว (ระดับ 1)'}
          </div>
        </div>

        {/* 10 Departments Submission Progress */}
        <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2.5 pt-4 border-t border-slate-100">
          {matrixStatus.map((m) => (
            <button
              key={m.dept}
              type="button"
              onClick={() => setDepartment(m.dept)}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                department === m.dept
                  ? 'border-sky-600 bg-sky-50'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <p className="font-bold text-xs text-slate-900 truncate">{m.dept}</p>
              <p className="font-mono-num text-xs mt-1 text-slate-600 tabular-nums">
                {m.count} / 7 ตัวชี้วัด
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Entry Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">แบบฟอร์มลงข้อมูล KPI</h2>
              <p className="text-xs text-slate-600">เลือกแผนกและตัวชี้วัดตามลำดับความสำคัญ</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                แผนก / หน่วยงาน
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value as Department)}
                className="w-full px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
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
                ตัวชี้วัด (เรียงตามความสำคัญ)
              </label>
              <select
                value={indicator}
                onChange={(e) => setIndicator(e.target.value as Indicator)}
                className="w-full px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {INDICATORS.map((ind) => (
                  <option key={ind} value={ind}>
                    {INDICATOR_META[ind].priority}. {INDICATOR_META[ind].displayTitle}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-sky-50/70 border border-sky-100 rounded-xl p-3.5">
            <p className="text-xs font-bold text-sky-900">
              ลำดับที่ {meta.priority}: {meta.displayTitle}
            </p>
            <p className="text-xs text-sky-800 mt-0.5">{meta.thaiDesc}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                จำนวนครั้ง / รายที่ติดเชื้อ
              </label>
              <input
                type="number"
                min="0"
                step="1"
                required
                disabled={!canWrite}
                value={infectedCount}
                onChange={(e) => setInfectedCount(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono-num font-bold text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                ตัวหาร ({denominatorUnit})
              </label>
              <input
                type="number"
                min="0"
                step="1"
                required
                disabled={!canWrite}
                value={denominatorCount}
                onChange={(e) => setDenominatorCount(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono-num font-bold text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:bg-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                อัตราที่คำนวณได้ ({rateUnit})
              </label>
              <div className="px-3.5 py-2.5 text-base font-mono-num font-bold text-sky-700 bg-sky-50 border border-sky-200 rounded-xl tabular-nums">
                {computedRate}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                เกณฑ์เป้าหมาย (&le;)
              </label>
              <input
                type="number"
                min="0"
                step="0.1"
                required
                disabled={!canWrite}
                value={targetMax}
                onChange={(e) => setTargetMax(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono-num font-bold text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:bg-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              หมายเหตุ / มาตรการป้องกันในแผนก
            </label>
            <textarea
              rows={2}
              maxLength={500}
              disabled={!canWrite}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ระบุรายละเอียดเพิ่มเติมหรือมาตรการแก้ไข (ถ้ามี)"
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:bg-slate-100"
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
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูล KPI ประจำเดือน'}
            </button>
          ) : (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3 font-medium">
              สิทธิ์ระดับ 1 (บุคคลทั่วไป) สามารถดูตัวชี้วัดได้อย่างเดียว กรุณาเข้าสู่ระบบด้วยบัญชี ICWN หรือ ICN เพื่อลงข้อมูล
            </p>
          )}
        </form>

        {/* Department Recorded KPIs Table */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-slate-900">
              ข้อมูล KPI แผนก {department} ({formatThaiMonthYear(selectedMonth, selectedYear)})
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              คลิกที่แถวเพื่อแก้ไขค่า หรือตรวจสอบกับเกณฑ์เป้าหมาย
            </p>
          </div>

          {deptRecords.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
              <p className="text-sm font-semibold text-slate-700">
                ยังไม่มีการบันทึกตัวชี้วัดของแผนก {department} ในเดือนนี้
              </p>
              <p className="text-xs text-slate-500 mt-1">
                เลือกตัวชี้วัดทางด้านซ้ายเพื่อเริ่มบันทึกข้อมูลได้เลย
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-bold text-slate-700 bg-slate-50">
                    <th className="py-2.5 px-3">ลำดับ</th>
                    <th className="py-2.5 px-3">ตัวชี้วัด</th>
                    <th className="py-2.5 px-3 text-right">ติดเชื้อ</th>
                    <th className="py-2.5 px-3 text-right">ตัวหาร</th>
                    <th className="py-2.5 px-3 text-right">อัตรา</th>
                    <th className="py-2.5 px-3">ผลเทียบเกณฑ์</th>
                    {canDelete && <th className="py-2.5 px-3 text-right">ลบ</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {deptRecords.map((rec) => {
                    const pass = rec.rateValue <= rec.targetMax;
                    return (
                      <tr
                        key={rec.id}
                        onClick={() => setIndicator(rec.indicator)}
                        className="hover:bg-sky-50/50 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-3 font-mono-num font-bold text-slate-900">
                          {rec.priorityOrder}
                        </td>
                        <td className="py-3 px-3 font-bold text-slate-900">
                          {INDICATOR_META[rec.indicator].displayTitle}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-num tabular-nums">
                          {rec.infectedCount}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-num text-slate-600 tabular-nums">
                          {rec.denominatorCount.toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-num font-bold text-slate-900 tabular-nums">
                          {rec.rateValue}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-bold ${
                              pass ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {pass ? 'ผ่านเกณฑ์' : `เกินเกณฑ์ (>${rec.targetMax})`}
                          </span>
                        </td>
                        {canDelete && (
                          <td className="py-3 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => deleteKpiRecord(rec.id)}
                              title="ลบรายการ KPI"
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
