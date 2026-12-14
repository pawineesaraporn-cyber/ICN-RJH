import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  BOOTSTRAPPED_ICN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import { AccessRole, UserProfile } from '../types/ipc';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  actualRole: AccessRole;
  effectiveRole: AccessRole;
  previewRole: AccessRole | null;
  setPreviewRole: (role: AccessRole | null) => void;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  updateMyDepartment: (department: string, staffPosition: UserProfile['staffPosition']) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [previewRole, setPreviewRole] = useState<AccessRole | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthError(null);
      if (!firebaseUser) {
        setProfile(null);
        setPreviewRole(null);
        setAuthReady(true);
        return;
      }

      const userRef = doc(db, 'users', firebaseUser.uid);
      const isBootIcn =
        firebaseUser.emailVerified &&
        firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ICN_EMAIL.toLowerCase();

      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          // Ensure bootstrapped ICN always retains icn privileges
          if (isBootIcn && data.role !== 'icn') {
            setProfile({ ...data, role: 'icn' });
          } else {
            setProfile(data);
          }
        } else {
          const initialRole: AccessRole = isBootIcn ? 'icn' : 'public';
          const initialPos: UserProfile['staffPosition'] = isBootIcn
            ? 'พยาบาล ICN'
            : 'บุคคลทั่วไป';
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            displayName: (firebaseUser.displayName || firebaseUser.email || 'ผู้ใช้งาน').slice(0, 100),
            email: (firebaseUser.email || 'user@hospital.local').slice(0, 150),
            role: initialRole,
            department: isBootIcn ? 'ICU' : 'ER',
            staffPosition: initialPos,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (firebaseUser.emailVerified) {
            await setDoc(userRef, newProfile);
          }
          setProfile(newProfile);
        }
      } catch (err) {
        console.error('Profile sync error:', err);
        if (isBootIcn) {
          setProfile({
            uid: firebaseUser.uid,
            displayName: firebaseUser.displayName || 'พยาบาล ICN',
            email: firebaseUser.email || BOOTSTRAPPED_ICN_EMAIL,
            role: 'icn',
            department: 'ICU',
            staffPosition: 'พยาบาล ICN',
          });
        }
      } finally {
        setAuthReady(true);
      }
    });

    return unsub;
  }, []);

  const actualRole: AccessRole = (() => {
    if (!user) return 'public';
    if (
      user.emailVerified &&
      user.email?.toLowerCase() === BOOTSTRAPPED_ICN_EMAIL.toLowerCase()
    ) {
      return 'icn';
    }
    return profile?.role || 'public';
  })();

  const effectiveRole: AccessRole =
    actualRole === 'icn' && previewRole ? previewRole : actualRole;

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้';
      setAuthError(msg);
    }
  };

  const signOut = async () => {
    setPreviewRole(null);
    await firebaseSignOut(auth);
  };

  const updateMyDepartment = async (
    department: string,
    staffPosition: UserProfile['staffPosition']
  ) => {
    if (!user || !profile) return;
    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: profile.displayName,
        department,
        staffPosition,
        updatedAt: serverTimestamp(),
      });
      setProfile((prev) => (prev ? { ...prev, department, staffPosition } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        actualRole,
        effectiveRole,
        previewRole,
        setPreviewRole,
        authError,
        signInWithGoogle,
        signOut,
        updateMyDepartment,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
