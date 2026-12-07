import { initializeApp, getApps } from "firebase/app";
import {
  collection,
  doc,
  getFirestore,
  onSnapshot,
  runTransaction,
  updateDoc,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import { initialPin, makeParticipants, planDraw, rotatedPin, type Participant } from "./domain";

export function connectFirestore(): Firestore | null {
  const apiKey = import.meta.env["VITE_FIREBASE_API_KEY"];
  const projectId = import.meta.env["VITE_FIREBASE_PROJECT_ID"];
  const appId = import.meta.env["VITE_FIREBASE_APP_ID"];
  if (!apiKey || !projectId || !appId) return null;
  const app =
    getApps()[0] ??
    initializeApp({
      apiKey,
      projectId,
      appId,
      authDomain: import.meta.env["VITE_FIREBASE_AUTH_DOMAIN"],
    });
  return getFirestore(app);
}

export async function seedParticipants(db: Firestore) {
  // All deterministic document reads precede writes and concurrent first loads
  // contend on the same documents, preventing duplicate or reset participants.
  const seeded = makeParticipants(initialPin);
  await runTransaction(db, async (tx) => {
    const snapshots = await Promise.all(seeded.map((p) => tx.get(doc(db, "participants", p.id))));
    if (snapshots.every((s) => !s.exists())) {
      seeded.forEach((p) => tx.set(doc(db, "participants", p.id), p));
    } else if (snapshots.some((s) => !s.exists())) {
      throw new Error("მონაწილეთა სია არასრულია. დაუკავშირდი ორგანიზატორს.");
    }
  });
}
export function watchParticipants(
  db: Firestore,
  onChange: (p: Participant[]) => void,
  onError: () => void,
) {
  return onSnapshot(
    collection(db, "participants"),
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as Participant);
      onChange(
        makeParticipants(() => "").flatMap((p) => {
          const row = rows.find((r) => r.id === p.id);
          return row ? [row] : [];
        }),
      );
    },
    onError,
  );
}
export async function drawFirestore(
  db: Firestore,
  giverId: string,
  pin: string,
): Promise<Participant> {
  return runTransaction(db, async (tx) => {
    const refs = makeParticipants(() => "").map((p) => doc(db, "participants", p.id));
    const snapshots = await Promise.all(refs.map((ref) => tx.get(ref)));
    if (snapshots.some((s) => !s.exists())) throw new Error("მონაწილეთა სია არასრულია.");
    const players = snapshots.map((s) => ({ ...s.data(), id: s.id }) as Participant);
    const { giver, recipient } = planDraw(players, giverId, pin);
    tx.update(doc(db, "participants", giver.id), {
      hasSpun: true,
      pinCode: rotatedPin(),
      assignedToId: recipient.id,
      assignedToName: recipient.name,
    });
    tx.update(doc(db, "participants", recipient.id), { isReceived: true });
    return recipient;
  });
}
export async function saveGiftIdea(db: Firestore, recipientId: string, giftIdea: string) {
  await updateDoc(doc(db, "participants", recipientId), { giftIdea });
}

export async function resetParticipants(db: Firestore, pinFactory: () => string = initialPin) {
  const fresh = makeParticipants(pinFactory);
  const batch = writeBatch(db);
  for (const player of fresh) {
    batch.set(doc(db, "participants", player.id), player);
  }
  await batch.commit();
}
