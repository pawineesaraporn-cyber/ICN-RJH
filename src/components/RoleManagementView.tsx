import React, { useEffect, useState } from 'react';
import { collection, doc, getDocs, limit, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { Database, ShieldCheck, UserCog } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useIpcData } from '../context/IpcDataContext';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  AccessRole,
  DEPARTMENTS,
  ROLE_LABELS,
  UserProfile,
} from '../types/ipc';

interface RoleManagementViewProps {
  selectedYear: number;
  selectedMonth: number;
}

export function RoleManagementView({ selectedYear, selectedMonth }: RoleManagementViewProps) {
  const { actualRole } = useAuth();
  const { seedSampleHospitalData } = useIpcData();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (actualRole !== 'icn') return;
    let mounted = true;
    async function fetchUsers() {
      setLoadingUsers(true);
      try {
        const q = query(
          collection(db, 'users'),
          where('role', 'in', ['public', 'icwn', 'icn']),
          limit(100)
        );
        const snap = await getDocs(q);
        if (!mounted) return;
        const list = snap.docs.map((d) => d.data() as UserProfile);
        setUsers(list);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'users');
      } finally {
        if (mounted) setLoadingUsers(false);
      }
    }
    fetchUsers();
    return () => {
      mounted = false;
    };
  }, [actualRole]);

  const handleUpdateUser = async (
    targetUid: string,
    role: AccessRole,
    department: string,
    staffPosition: UserProfile['staffPosition']
  ) => {
    setSavingUid(targetUid);
    setMsg(null);
    try {
      await updateDoc(doc(db, 'users', targetUid), {
        role,
        department,
        staffPosition,
        updatedAt: serverTimestamp(),
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === targetUid ? { ...u, role, department, staffPosition } : u
        )
      );
      setMsg('อัปเดตสิทธิ์และหน่วยงานผู้ใช้งานเรียบร้อยแล้ว');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
    } finally {
      setSavingUid(null);
    }
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    setMsg(null);
    try {
      const count = await seedSampleHospitalData(selectedYear, selectedMonth);
      setMsg(`เพิ่มข้อมูลตัวอย่างโรงพยาบาลราชธานีหนองแคจำนวน ${count} รายการเรียบร้อยแล้ว`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'ไม่สามารถเพิ่มข้อมูลตัวอย่างได้');
    } finally {
      setSeeding(false);
    }
  };

  if (actualRole !== 'icn') {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
        <ShieldCheck className="w-10 h-10 text-slate-400 mx-auto mb-2" />
        <h2 className="text-lg font-bold text-slate-900">เฉพาะพยาบาล ICN (ระดับ 3)</h2>
        <p className="text-sm text-slate-600 mt-1">
          หน้านี้สงวนสิทธิ์เฉพาะพยาบาล ICN สำหรับกำหนดสิทธิ์ ICWN ประจำหน่วยงาน
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <UserCog className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              จัดการสิทธิ์ผู้ใช้งาน (ICN / ICWN / บุคคลทั่วไป)
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              กำหนดสิทธิ์เจ้าหน้าที่ที่เข้าสู่ระบบแล้วให้เป็น ICWN ประจำ 10 หน่วยงาน หรือพยาบาล ICN
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={seeding}
          onClick={handleSeedDemo}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
        >
          <Database className="w-4 h-4" />
          {seeding ? 'กำลังสร้างข้อมูลตัวอย่าง...' : 'โหลดข้อมูลตัวอย่างโรงพยาบาล (10 รายการ)'}
        </button>
      </div>

      {msg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-sm font-semibold">
          {msg}
        </div>
      )}

      {/* 3 Access Levels Reference */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(['public', 'icwn', 'icn'] as AccessRole[]).map((r) => (
          <div key={r} className="bg-white border border-slate-200 rounded-2xl p-5">
            <p className="text-xs font-bold text-sky-700">{ROLE_LABELS[r].level}</p>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">{ROLE_LABELS[r].title}</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{ROLE_LABELS[r].summary}</p>
          </div>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-4">
          รายชื่อผู้ใช้งานที่ลงทะเบียนในระบบ ({users.length})
        </h2>

        {loadingUsers ? (
          <p className="text-sm text-slate-600 py-6 text-center">กำลังโหลดรายชื่อผู้ใช้งาน...</p>
        ) : users.length === 0 ? (
          <p className="text-sm text-slate-600 py-6 text-center">ยังไม่มีผู้ใช้งานในระบบ</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-700 bg-slate-50">
                  <th className="py-2.5 px-3">ชื่อผู้ใช้งาน</th>
                  <th className="py-2.5 px-3">อีเมล</th>
                  <th className="py-2.5 px-3">ระดับสิทธิ์</th>
                  <th className="py-2.5 px-3">หน่วยงาน</th>
                  <th className="py-2.5 px-3">ตำแหน่ง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {users.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50">
                    <td className="py-3 px-3 font-bold text-slate-900">{u.displayName}</td>
                    <td className="py-3 px-3 text-slate-600 text-xs">{u.email}</td>
                    <td className="py-3 px-3">
                      <select
                        disabled={savingUid === u.uid}
                        value={u.role}
                        onChange={(e) =>
                          handleUpdateUser(
                            u.uid,
                            e.target.value as AccessRole,
                            u.department,
                            u.staffPosition
                          )
                        }
                        className="px-3 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-lg text-slate-900"
                      >
                        <option value="public">ระดับ 1: บุคคลทั่วไป</option>
                        <option value="icwn">ระดับ 2: ICWN</option>
                        <option value="icn">ระดับ 3: ICN</option>
                      </select>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        disabled={savingUid === u.uid}
                        value={u.department}
                        onChange={(e) =>
                          handleUpdateUser(u.uid, u.role, e.target.value, u.staffPosition)
                        }
                        className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-900"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        disabled={savingUid === u.uid}
                        value={u.staffPosition}
                        onChange={(e) =>
                          handleUpdateUser(
                            u.uid,
                            u.role,
                            u.department,
                            e.target.value as UserProfile['staffPosition']
                          )
                        }
                        className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-900"
                      >
                        <option value="บุคคลทั่วไป">บุคคลทั่วไป</option>
                        <option value="พยาบาลวิชาชีพ">พยาบาลวิชาชีพ</option>
                        <option value="ผู้ช่วยพยาบาล">ผู้ช่วยพยาบาล</option>
                        <option value="พนักงานช่วยเหลือผู้ป่วย">พนักงานช่วยเหลือผู้ป่วย</option>
                        <option value="พยาบาล ICN">พยาบาล ICN</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
