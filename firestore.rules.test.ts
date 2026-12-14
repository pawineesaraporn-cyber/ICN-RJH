/**
 * Dirty Dozen Security Rule Verification Spec
 * Maps each adversarial payload from security_spec.md to its expected PERMISSION_DENIED rule gate.
 */
export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actorRole: 'anonymous' | 'public' | 'icwn' | 'icn_unverified';
  payload: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-Role Escalation on Registration',
    collection: 'users/u_attacker',
    operation: 'create',
    actorRole: 'public',
    payload: { uid: 'u_attacker', role: 'icn', email: 'a@test.com' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: "incoming().role == 'public' || isBootstrappedICN()"
  },
  {
    id: 2,
    name: 'Self-Role Escalation on Update',
    collection: 'users/u_icwn',
    operation: 'update',
    actorRole: 'icwn',
    payload: { role: 'icn' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isOwner(userId) && incoming().role == existing().role'
  },
  {
    id: 3,
    name: 'Cross-User PII Read Attempt',
    collection: 'users/u_other',
    operation: 'get',
    actorRole: 'icwn',
    payload: {},
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isOwner(userId) || isICN()'
  },
  {
    id: 4,
    name: 'Unverified Email Spoofing for Bootstrapped ICN',
    collection: 'infectionCases/case1',
    operation: 'update',
    actorRole: 'icn_unverified',
    payload: { ipcStatus: 'confirmed' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'request.auth.token.email_verified == true'
  },
  {
    id: 5,
    name: 'Public User KPI Write Attempt',
    collection: 'kpiRecords/kpi1',
    operation: 'create',
    actorRole: 'public',
    payload: { department: 'ICU', indicator: 'VAP', infectedCount: 0 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isICWNorICN()'
  },
  {
    id: 6,
    name: 'ICWN Direct Infection Confirmation on Create',
    collection: 'infectionCases/case2',
    operation: 'create',
    actorRole: 'icwn',
    payload: { department: 'ICU', indicator: 'VAP', ipcStatus: 'confirmed' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: "incoming().ipcStatus == 'pending' || isICN()"
  },
  {
    id: 7,
    name: 'ICWN Confirming Pending Infection on Update',
    collection: 'infectionCases/case2',
    operation: 'update',
    actorRole: 'icwn',
    payload: { ipcStatus: 'confirmed' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: "isICN() branch required for ipcStatus changes"
  },
  {
    id: 8,
    name: 'Shadow Ghost Field Injection',
    collection: 'kpiRecords/kpi2',
    operation: 'create',
    actorRole: 'icwn',
    payload: { department: 'ER', indicator: 'SSI', ghostField: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'data.keys().hasOnly([...])'
  },
  {
    id: 9,
    name: 'Missing Required Pathogen or Invalid Date Format',
    collection: 'infectionCases/case3',
    operation: 'create',
    actorRole: 'icwn',
    payload: { pathogen: '', detectedDate: 'today', treatmentDate: '2026-12-14' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: "data.pathogen.size() >= 1 && data.detectedDate.matches('^\\\\d{4}-\\\\d{2}-\\\\d{2}$')"
  },
  {
    id: 10,
    name: 'Document ID Poisoning',
    collection: 'kpiRecords/invalid!id_exceeding_chars',
    operation: 'create',
    actorRole: 'icwn',
    payload: { department: 'ICU' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(recordId)'
  },
  {
    id: 11,
    name: 'Timestamp Forgery',
    collection: 'handHygieneAssessments/hh1',
    operation: 'create',
    actorRole: 'icwn',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time'
  },
  {
    id: 12,
    name: 'Terminal State Tampering by Non-ICN',
    collection: 'infectionCases/case_confirmed',
    operation: 'update',
    actorRole: 'icwn',
    payload: { pathogen: 'Modified', updatedAt: 'request.time' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: "existing().ipcStatus == 'pending' || isICN()"
  }
];
