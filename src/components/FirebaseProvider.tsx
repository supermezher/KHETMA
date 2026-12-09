import React, { Component, createContext, ErrorInfo, ReactNode, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';

interface FirebaseAuthContextValue {
  user: User | null;
  authReady: boolean;
  isSigningIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue>({
  user: null,
  authReady: false,
  isSigningIn: false,
  authError: null,
  signInWithGoogle: async () => null,
  signOutUser: async () => {},
});

export function useFirebaseAuth(): FirebaseAuthContextValue {
  return useContext(FirebaseAuthContext);
}

function sanitizeUid(uid: string): string {
  return uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

async function syncSignedInUserProfile(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const uid = sanitizeUid(user.uid);
  if (!uid) return;

  const displayName = (user.displayName || user.email?.split('@')[0] || 'مستخدم بيان').trim().slice(0, 80);
  const publicRef = doc(db, 'users', uid);
  const publicPath = `users/${uid}`;

  try {
    const snap = await getDoc(publicRef);
    if (!snap.exists()) {
      await setDoc(publicRef, {
        ownerId: uid,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingName = snap.data()?.displayName;
      if (existingName !== displayName) {
        await updateDoc(publicRef, {
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  if (user.email) {
    const cleanEmail = user.email.trim().slice(0, 160);
    const privateRef = doc(db, 'users', uid, 'private', 'info');
    const privatePath = `users/${uid}/private/info`;
    try {
      const privSnap = await getDoc(privateRef);
      if (!privSnap.exists()) {
        await setDoc(privateRef, {
          ownerId: uid,
          email: cleanEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (privSnap.data()?.email !== cleanEmail) {
        await updateDoc(privateRef, {
          email: cleanEmail,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }
}

export const FirebaseProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void syncSignedInUserProfile(nextUser).catch((err) => {
          console.error('[FirebaseProvider] Profile sync error:', err);
        });
      }
    });
    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async (): Promise<User | null> => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        await syncSignedInUserProfile(cred.user);
      }
      return cred.user;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('تم إلغاء نافذة تسجيل الدخول.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('قام المتصفح بحظر نافذة تسجيل الدخول؛ يرجى السماح بالنوافذ المنبثقة.');
      } else {
        setAuthError('تعذر إتمام تسجيل الدخول بحساب Google حالياً.');
      }
      return null;
    } finally {
      setIsSigningIn(false);
    }
  };

  const signOutUser = async (): Promise<void> => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch {
      setAuthError('تعذر تسجيل الخروج حالياً.');
    }
  };

  return (
    <FirebaseAuthContext.Provider
      value={{
        user,
        authReady,
        isSigningIn,
        authError,
        signInWithGoogle,
        signOutUser,
      }}
    >
      {children}
    </FirebaseAuthContext.Provider>
  );
};

interface FirestoreErrorBoundaryProps {
  children: ReactNode;
}

interface FirestoreErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class FirestoreErrorBoundary extends Component<
  FirestoreErrorBoundaryProps,
  FirestoreErrorBoundaryState
> {
  state: FirestoreErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): FirestoreErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Cloud sync error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[FirestoreErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-400/40 text-center space-y-3 my-4">
          <p className="text-sm font-bold text-rose-900 dark:text-rose-100">
            تعذر إتمام عملية المزامنة السحابية.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1F3A6E] text-[#F6EFDD] text-xs font-bold cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
