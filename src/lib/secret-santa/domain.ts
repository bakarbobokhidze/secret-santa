export const participantNames = [
  "ბაქარ ბობოხიძე",
  "დავით ქართველიშვილი",
  "გიორგი ტყეშელაშვილი",
  "საბა ჭაბუკიანი",
  "გიორგი ჯანგიანი",
  "გიორგი რიჟამაძე",
  "თიკო ჯუღელი",
  "ლიკა სვანიძე",
  "ანა სინაურიძე",
] as const;

export interface Participant {
  id: string;
  name: string;
  pinCode: string;
  hasSpun: boolean;
  isReceived: boolean;
  assignedToId: string | null;
  assignedToName: string | null;
  giftIdea: string;
}

export function makeParticipants(pin: () => string): Participant[] {
  return participantNames.map((name, i) => ({
    id: `player-${i + 1}`,
    name,
    pinCode: pin(),
    hasSpun: false,
    isReceived: false,
    assignedToId: null,
    assignedToName: null,
    giftIdea: "",
  }));
}

export function randomIndex(length: number): number {
  if (length < 1) throw new Error("ცარიელი სია");
  const bound = Math.floor(0x100000000 / length) * length;
  const values = new Uint32Array(1);
  let value = bound;
  while (value >= bound) {
    crypto.getRandomValues(values);
    value = values[0] ?? bound;
  }
  return value % length;
}
export function initialPin(): string {
  return String(1000 + randomIndex(9000));
}
export function rotatedPin(): string {
  return crypto.randomUUID();
}

// Check a complete bipartite matching before accepting a draw. This prevents
// the last-player self-match without changing a recipient already revealed.
function canComplete(givers: Participant[], recipients: Participant[]): boolean {
  const owner = new Map<string, string>();
  function visit(giver: Participant, seen: Set<string>): boolean {
    for (const recipient of recipients) {
      if (giver.id === recipient.id || seen.has(recipient.id)) continue;
      seen.add(recipient.id);
      const previous = owner.get(recipient.id);
      const previousGiver = givers.find((p) => p.id === previous);
      if (!previousGiver || visit(previousGiver, seen)) {
        owner.set(recipient.id, giver.id);
        return true;
      }
    }
    return false;
  }
  return givers.every((giver) => visit(giver, new Set()));
}
export function eligibleRecipients(players: Participant[], giverId: string): Participant[] {
  const givers = players.filter((p) => !p.hasSpun && p.id !== giverId);
  const recipients = players.filter((p) => !p.isReceived);
  return recipients.filter(
    (p) =>
      p.id !== giverId &&
      canComplete(
        givers,
        recipients.filter((r) => r.id !== p.id),
      ),
  );
}
export function planDraw(players: Participant[], giverId: string, pin: string, pick = randomIndex) {
  const giver = players.find((p) => p.id === giverId);
  if (!giver || giver.hasSpun) throw new Error("ამ მონაწილემ უკვე ითამაშა.");
  if (giver.pinCode !== pin) throw new Error("PIN კოდი არასწორია. სცადე ხელახლა.");
  const candidates = eligibleRecipients(players, giverId);
  const recipient = candidates[pick(candidates.length)];
  if (!recipient) throw new Error("წყვილის შერჩევა ვერ მოხერხდა. დაუკავშირდი ორგანიზატორს.");
  return { giver, recipient };
}
export function applyDraw(
  players: Participant[],
  giverId: string,
  recipient: Participant,
  newPin: string,
): Participant[] {
  return players.map((p) => ({
    ...p,
    ...(p.id === giverId
      ? {
          hasSpun: true,
          pinCode: newPin,
          assignedToId: recipient.id,
          assignedToName: recipient.name,
        }
      : {}),
    ...(p.id === recipient.id ? { isReceived: true } : {}),
  }));
}
