import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testFirestoreConnection,
} from '../lib/firebase';
import { createStarterDataset } from '../data/seedData';
import {
  Budget,
  Category,
  CurrencyCode,
  Transaction,
  Wallet,
  toBaseCurrency,
} from '../types/finance';

const LOCAL_STORAGE_KEY = 'finuchet_guest_workspace_v1';

interface LocalWorkspaceState {
  wallets: Wallet[];
  categories: Category[];
  budgets: Budget[];
  transactions: Transaction[];
}

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function loadGuestWorkspace(): LocalWorkspaceState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalWorkspaceState;
      if (
        Array.isArray(parsed.wallets) &&
        Array.isArray(parsed.categories) &&
        Array.isArray(parsed.budgets) &&
        Array.isArray(parsed.transactions)
      ) {
        return parsed;
      }
    }
  } catch {
    // ignore malformed storage and recreate starter data
  }
  const starter = createStarterDataset('guest');
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(starter));
  } catch {
    // ignore quota errors
  }
  return starter;
}

export function useFinanceStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncingAction, setSyncingAction] = useState(false);

  const [guestState, setGuestState] = useState<LocalWorkspaceState>(() => loadGuestWorkspace());

  const [cloudWallets, setCloudWallets] = useState<Wallet[]>([]);
  const [cloudCategories, setCloudCategories] = useState<Category[]>([]);
  const [cloudBudgets, setCloudBudgets] = useState<Budget[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<Transaction[]>([]);

  const isAuthenticated = Boolean(user);

  const persistGuest = useCallback((next: LocalWorkspaceState) => {
    setGuestState(next);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  // Startup connection check & Auth state subscription
  useEffect(() => {
    testFirestoreConnection();

    const timer = window.setTimeout(() => {
      // Short realistic skeleton reveal on initial local boot
      if (!auth.currentUser) {
        setIsLoadingData(false);
      }
    }, 280);

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        setIsLoadingData(true);
        const userRef = doc(db, 'users', nextUser.uid);
        try {
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            const safeName = (
              nextUser.displayName ||
              nextUser.email?.split('@')[0] ||
              'Пользователь'
            )
              .trim()
              .slice(0, 80);
            await setDoc(userRef, {
              uid: nextUser.uid,
              displayName: safeName || 'Пользователь',
              defaultCurrency: 'RUB' as CurrencyCode,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${nextUser.uid}`);
        }
      } else {
        setCloudWallets([]);
        setCloudCategories([]);
        setCloudBudgets([]);
        setCloudTransactions([]);
        setIsLoadingData(false);
      }
    });

    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  // Firestore real-time subscriptions when authenticated
  useEffect(() => {
    if (!authReady || !user) return;

    const uid = user.uid;
    let loadedFlags = { w: false, c: false, b: false, t: false };
    const markLoaded = (key: keyof typeof loadedFlags) => {
      loadedFlags[key] = true;
      if (loadedFlags.w && loadedFlags.c && loadedFlags.b && loadedFlags.t) {
        setIsLoadingData(false);
      }
    };

    const walletsPath = `users/${uid}/wallets`;
    const categoriesPath = `users/${uid}/categories`;
    const budgetsPath = `users/${uid}/budgets`;
    const txPath = `users/${uid}/transactions`;

    const unsubWallets = onSnapshot(
      query(collection(db, walletsPath), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setCloudWallets(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId),
              name: String(data.name),
              type: data.type,
              currency: data.currency,
              initialBalance: Number(data.initialBalance) || 0,
              color: data.color,
            } as Wallet;
          })
        );
        markLoaded('w');
      },
      (err) => handleFirestoreError(err, OperationType.LIST, walletsPath)
    );

    const unsubCategories = onSnapshot(
      query(collection(db, categoriesPath), where('ownerId', '==', uid), limit(150)),
      (snap) => {
        setCloudCategories(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId),
              name: String(data.name),
              type: data.type,
              color: data.color,
            } as Category;
          })
        );
        markLoaded('c');
      },
      (err) => handleFirestoreError(err, OperationType.LIST, categoriesPath)
    );

    const unsubBudgets = onSnapshot(
      query(collection(db, budgetsPath), where('ownerId', '==', uid), limit(150)),
      (snap) => {
        setCloudBudgets(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId),
              categoryId: String(data.categoryId),
              limitAmount: Number(data.limitAmount) || 0,
              period: 'monthly',
            } as Budget;
          })
        );
        markLoaded('b');
      },
      (err) => handleFirestoreError(err, OperationType.LIST, budgetsPath)
    );

    const unsubTx = onSnapshot(
      query(collection(db, txPath), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        setCloudTransactions(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId),
              type: data.type,
              amount: Number(data.amount) || 0,
              walletId: String(data.walletId),
              toWalletId: String(data.toWalletId ?? ''),
              categoryId: String(data.categoryId ?? ''),
              date: String(data.date),
              note: String(data.note ?? ''),
            } as Transaction;
          })
        );
        markLoaded('t');
      },
      (err) => handleFirestoreError(err, OperationType.LIST, txPath)
    );

    return () => {
      unsubWallets();
      unsubCategories();
      unsubBudgets();
      unsubTx();
    };
  }, [authReady, user]);

  const wallets = isAuthenticated ? cloudWallets : guestState.wallets;
  const categories = isAuthenticated ? cloudCategories : guestState.categories;
  const budgets = isAuthenticated ? cloudBudgets : guestState.budgets;
  const transactions = useMemo(() => {
    const list = isAuthenticated ? cloudTransactions : guestState.transactions;
    return [...list].sort((a, b) => b.date.localeCompare(a.date));
  }, [isAuthenticated, cloudTransactions, guestState.transactions]);

  // Compute live wallet balances from initialBalance + transactions
  const walletBalances = useMemo(() => {
    const map = new Map<string, number>();
    const walletCurrencyMap = new Map<string, CurrencyCode>();
    for (const w of wallets) {
      map.set(w.id, w.initialBalance);
      walletCurrencyMap.set(w.id, w.currency);
    }
    for (const tx of transactions) {
      if (tx.type === 'income') {
        if (map.has(tx.walletId)) {
          map.set(tx.walletId, (map.get(tx.walletId) ?? 0) + tx.amount);
        }
      } else if (tx.type === 'expense') {
        if (map.has(tx.walletId)) {
          map.set(tx.walletId, (map.get(tx.walletId) ?? 0) - tx.amount);
        }
      } else if (tx.type === 'transfer') {
        if (map.has(tx.walletId)) {
          map.set(tx.walletId, (map.get(tx.walletId) ?? 0) - tx.amount);
        }
        if (tx.toWalletId && map.has(tx.toWalletId)) {
          const fromCurr = walletCurrencyMap.get(tx.walletId) ?? 'RUB';
          const toCurr = walletCurrencyMap.get(tx.toWalletId) ?? 'RUB';
          const converted = toBaseCurrency(tx.amount, fromCurr, toCurr);
          map.set(tx.toWalletId, (map.get(tx.toWalletId) ?? 0) + converted);
        }
      }
    }
    return map;
  }, [wallets, transactions]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Не удалось выполнить вход';
      setAuthError(msg);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await firebaseSignOut(auth);
  }, []);

  // CRUD: Wallets
  const saveWallet = useCallback(
    async (payload: Omit<Wallet, 'id' | 'ownerId'>, existingId?: string) => {
      const cleanName = payload.name.trim().slice(0, 60);
      if (!cleanName) throw new Error('Укажите название кошелька');
      const safeBalance = Math.max(-1_000_000_000, Math.min(1_000_000_000, Number(payload.initialBalance) || 0));

      if (!user) {
        const id = existingId || makeSafeId('w');
        const nextWallet: Wallet = {
          id,
          ownerId: 'guest',
          name: cleanName,
          type: payload.type,
          currency: payload.currency,
          initialBalance: safeBalance,
          color: payload.color,
        };
        const exists = guestState.wallets.some((w) => w.id === id);
        persistGuest({
          ...guestState,
          wallets: exists
            ? guestState.wallets.map((w) => (w.id === id ? nextWallet : w))
            : [...guestState.wallets, nextWallet],
        });
        return;
      }

      const uid = user.uid;
      const id = existingId || makeSafeId('w');
      const path = `users/${uid}/wallets/${id}`;
      try {
        if (existingId) {
          await updateDoc(doc(db, path), {
            name: cleanName,
            type: payload.type,
            currency: payload.currency,
            initialBalance: safeBalance,
            color: payload.color,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, path), {
            ownerId: uid,
            name: cleanName,
            type: payload.type,
            currency: payload.currency,
            initialBalance: safeBalance,
            color: payload.color,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [user, guestState, persistGuest]
  );

  const deleteWallet = useCallback(
    async (walletId: string) => {
      if (!user) {
        persistGuest({
          ...guestState,
          wallets: guestState.wallets.filter((w) => w.id !== walletId),
        });
        return;
      }
      const path = `users/${user.uid}/wallets/${walletId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user, guestState, persistGuest]
  );

  // CRUD: Categories
  const saveCategory = useCallback(
    async (payload: Omit<Category, 'id' | 'ownerId'>, existingId?: string) => {
      const cleanName = payload.name.trim().slice(0, 50);
      if (!cleanName) throw new Error('Укажите название категории');

      if (!user) {
        const id = existingId || makeSafeId('c');
        const nextCat: Category = {
          id,
          ownerId: 'guest',
          name: cleanName,
          type: payload.type,
          color: payload.color,
        };
        const exists = guestState.categories.some((c) => c.id === id);
        persistGuest({
          ...guestState,
          categories: exists
            ? guestState.categories.map((c) => (c.id === id ? nextCat : c))
            : [...guestState.categories, nextCat],
        });
        return;
      }

      const uid = user.uid;
      const id = existingId || makeSafeId('c');
      const path = `users/${uid}/categories/${id}`;
      try {
        if (existingId) {
          await updateDoc(doc(db, path), {
            name: cleanName,
            type: payload.type,
            color: payload.color,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, path), {
            ownerId: uid,
            name: cleanName,
            type: payload.type,
            color: payload.color,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [user, guestState, persistGuest]
  );

  const deleteCategory = useCallback(
    async (categoryId: string) => {
      if (!user) {
        persistGuest({
          ...guestState,
          categories: guestState.categories.filter((c) => c.id !== categoryId),
          budgets: guestState.budgets.filter((b) => b.categoryId !== categoryId),
        });
        return;
      }
      const uid = user.uid;
      const path = `users/${uid}/categories/${categoryId}`;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, path));
        budgets
          .filter((b) => b.categoryId === categoryId)
          .forEach((b) => {
            batch.delete(doc(db, `users/${uid}/budgets/${b.id}`));
          });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user, guestState, persistGuest, budgets]
  );

  // CRUD: Budgets
  const saveBudget = useCallback(
    async (payload: { categoryId: string; limitAmount: number }, existingId?: string) => {
      const limitVal = Math.min(1_000_000_000, Math.max(1, Number(payload.limitAmount) || 0));
      if (!payload.categoryId) throw new Error('Выберите категорию расходов');

      if (!user) {
        const duplicate = guestState.budgets.find((b) => b.categoryId === payload.categoryId);
        const id = existingId || duplicate?.id || makeSafeId('b');
        const nextBudget: Budget = {
          id,
          ownerId: 'guest',
          categoryId: payload.categoryId,
          limitAmount: limitVal,
          period: 'monthly',
        };
        const exists = guestState.budgets.some((b) => b.id === id);
        persistGuest({
          ...guestState,
          budgets: exists
            ? guestState.budgets.map((b) => (b.id === id ? nextBudget : b))
            : [...guestState.budgets, nextBudget],
        });
        return;
      }

      const uid = user.uid;
      const duplicate = budgets.find((b) => b.categoryId === payload.categoryId);
      const targetId = existingId || duplicate?.id || makeSafeId('b');
      const isUpdate = Boolean(existingId || duplicate);
      const path = `users/${uid}/budgets/${targetId}`;
      try {
        if (isUpdate) {
          await updateDoc(doc(db, path), {
            limitAmount: limitVal,
            period: 'monthly',
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, path), {
            ownerId: uid,
            categoryId: payload.categoryId,
            limitAmount: limitVal,
            period: 'monthly',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [user, guestState, persistGuest, budgets]
  );

  const deleteBudget = useCallback(
    async (budgetId: string) => {
      if (!user) {
        persistGuest({
          ...guestState,
          budgets: guestState.budgets.filter((b) => b.id !== budgetId),
        });
        return;
      }
      const path = `users/${user.uid}/budgets/${budgetId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user, guestState, persistGuest]
  );

  // CRUD: Transactions
  const saveTransaction = useCallback(
    async (payload: Omit<Transaction, 'id' | 'ownerId'>, existingId?: string) => {
      const amount = Math.min(1_000_000_000, Math.max(0.01, Number(payload.amount) || 0));
      const cleanNote = payload.note.trim().slice(0, 200);
      const toWalletId = payload.type === 'transfer' ? payload.toWalletId : '';
      const categoryId = payload.type === 'transfer' ? '' : payload.categoryId;

      if (!payload.walletId) throw new Error('Выберите кошелёк');
      if (payload.type === 'transfer' && (!toWalletId || toWalletId === payload.walletId)) {
        throw new Error('Выберите другой кошелёк для перевода');
      }
      if (payload.type !== 'transfer' && !categoryId) {
        throw new Error('Выберите категорию');
      }

      if (!user) {
        const id = existingId || makeSafeId('t');
        const nextTx: Transaction = {
          id,
          ownerId: 'guest',
          type: payload.type,
          amount,
          walletId: payload.walletId,
          toWalletId,
          categoryId,
          date: payload.date,
          note: cleanNote,
        };
        const exists = guestState.transactions.some((t) => t.id === id);
        persistGuest({
          ...guestState,
          transactions: exists
            ? guestState.transactions.map((t) => (t.id === id ? nextTx : t))
            : [nextTx, ...guestState.transactions],
        });
        return;
      }

      const uid = user.uid;
      const id = existingId || makeSafeId('t');
      const path = `users/${uid}/transactions/${id}`;
      try {
        if (existingId) {
          await updateDoc(doc(db, path), {
            type: payload.type,
            amount,
            walletId: payload.walletId,
            toWalletId,
            categoryId,
            date: payload.date,
            note: cleanNote,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, path), {
            ownerId: uid,
            type: payload.type,
            amount,
            walletId: payload.walletId,
            toWalletId,
            categoryId,
            date: payload.date,
            note: cleanNote,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [user, guestState, persistGuest]
  );

  const deleteTransaction = useCallback(
    async (txId: string) => {
      if (!user) {
        persistGuest({
          ...guestState,
          transactions: guestState.transactions.filter((t) => t.id !== txId),
        });
        return;
      }
      const path = `users/${user.uid}/transactions/${txId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user, guestState, persistGuest]
  );

  // Explicit user-triggered seeding for empty cloud workspace or resetting guest sample
  const seedStarterData = useCallback(async () => {
    setSyncingAction(true);
    try {
      if (!user) {
        const starter = createStarterDataset('guest');
        persistGuest(starter);
        return;
      }

      const uid = user.uid;
      const starter = createStarterDataset(uid);
      const batch = writeBatch(db);

      starter.wallets.forEach((w) => {
        batch.set(doc(db, `users/${uid}/wallets/${w.id}`), {
          ownerId: uid,
          name: w.name,
          type: w.type,
          currency: w.currency,
          initialBalance: w.initialBalance,
          color: w.color,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      starter.categories.forEach((c) => {
        batch.set(doc(db, `users/${uid}/categories/${c.id}`), {
          ownerId: uid,
          name: c.name,
          type: c.type,
          color: c.color,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      starter.budgets.forEach((b) => {
        batch.set(doc(db, `users/${uid}/budgets/${b.id}`), {
          ownerId: uid,
          categoryId: b.categoryId,
          limitAmount: b.limitAmount,
          period: b.period,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      starter.transactions.forEach((t) => {
        batch.set(doc(db, `users/${uid}/transactions/${t.id}`), {
          ownerId: uid,
          type: t.type,
          amount: t.amount,
          walletId: t.walletId,
          toWalletId: t.toWalletId,
          categoryId: t.categoryId,
          date: t.date,
          note: t.note,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await batch.commit();
    } catch (err) {
      if (user) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
      }
    } finally {
      setSyncingAction(false);
    }
  }, [user, persistGuest]);

  const clearGuestWorkspace = useCallback(() => {
    if (user) return;
    persistGuest({ wallets: [], categories: [], budgets: [], transactions: [] });
  }, [user, persistGuest]);

  return {
    user,
    authReady,
    isAuthenticated,
    isLoadingData,
    authError,
    syncingAction,
    wallets,
    categories,
    budgets,
    transactions,
    walletBalances,
    signInWithGoogle,
    signOut,
    saveWallet,
    deleteWallet,
    saveCategory,
    deleteCategory,
    saveBudget,
    deleteBudget,
    saveTransaction,
    deleteTransaction,
    seedStarterData,
    clearGuestWorkspace,
  };
}
