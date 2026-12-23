/**
 * Optional Google Sign-In via Firebase Auth.
 * BriefCraft works 100% in Guest mode when VITE_FIREBASE_* variables are omitted.
 */

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export function isFirebaseConfigured() {
  return Boolean(
    firebaseConfig.apiKey
    && firebaseConfig.authDomain
    && firebaseConfig.projectId
    && firebaseConfig.appId,
  );
}

let authPromise = null;

async function getFirebaseAuth() {
  if (!isFirebaseConfigured()) return null;
  if (!authPromise) {
    authPromise = (async () => {
      const [{ initializeApp, getApps }, { getAuth }] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
      ]);
      const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
      return getAuth(app);
    })();
  }
  return authPromise;
}

export function subscribeAuth(callback) {
  if (!isFirebaseConfigured()) {
    callback(null);
    return () => {};
  }
  let unsub = () => {};
  let active = true;
  (async () => {
    try {
      const auth = await getFirebaseAuth();
      if (!auth || !active) return;
      const { onAuthStateChanged } = await import('firebase/auth');
      unsub = onAuthStateChanged(auth, (user) => {
        if (!active) return;
        callback(user ? {
          uid: user.uid,
          displayName: user.displayName || user.email || 'Signed-in user',
          email: user.email || '',
          photoURL: user.photoURL || '',
        } : null);
      });
    } catch {
      if (active) callback(null);
    }
  })();
  return () => {
    active = false;
    unsub();
  };
}

export async function signInWithGoogle() {
  if (!isFirebaseConfigured()) {
    throw new Error('Google sign-in is optional and not configured on this deployment. You can use all features in Guest mode.');
  }
  const auth = await getFirebaseAuth();
  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return {
    uid: cred.user.uid,
    displayName: cred.user.displayName || cred.user.email || 'Signed-in user',
    email: cred.user.email || '',
    photoURL: cred.user.photoURL || '',
  };
}

export async function signOutUser() {
  if (!isFirebaseConfigured()) return;
  const auth = await getFirebaseAuth();
  const { signOut } = await import('firebase/auth');
  await signOut(auth);
}
