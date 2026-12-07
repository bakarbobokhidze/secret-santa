# Firebase setup

The app uses the existing TanStack/Vite framework and the Firebase browser SDK. No separate application backend is added.

## Connect your test database
1. Create a Firebase project, register a web app, and create a Firestore database.
2. Copy `.env.example` to `.env.local` and fill in the four public values from Firebase's web configuration. These web configuration values are public, not service-account credentials.
3. Paste `firebase/firestore.rules` in Firestore → Rules and publish them **only for a development database**.
4. Restart your local development process after changing environment configuration. In Lovable, supply these public environment values and publish again when ready to deploy.
5. Open the app: the ten deterministic participant documents are seeded in one transaction only when all ten are absent. A partial roster produces an error instead of overwriting existing participants.
6. In the Firestore console, read each participant's initial random four-digit `pinCode` and privately distribute it. You can edit initial PINs in the console. Never reset `hasSpun` or `isReceived` during an event.

Without configuration, the page explicitly runs an in-memory test. Every test PIN is `1234`; refreshing resets the test. No demo state is saved to Firestore.

## Draw behavior
The transaction reads all ten documents before any write, validates the PIN and one-time lock, finds an unassigned recipient other than the giver, and verifies that a complete matching still exists for the remaining players. This avoids a last-player self-match without swapping a recipient already revealed. It then rotates the giver PIN to a cryptographically random UUID and writes the giver assignment and the recipient's `isReceived` flag atomically. Firestore contention retries revalidate the latest documents.

The supplied rules allow both updates: the giver's `hasSpun`, rotated `pinCode`, `assignedToId` and `assignedToName`; and the recipient's `isReceived` only. Name changes, recipient PIN changes, replaying a completed draw, and deletes are denied. The giver rule checks the recipient's before/after state. Gift idea edits affect only `giftIdea` (maximum 500 characters).

## Important security limitation
**These are functional development rules, not production authentication.** A browser-only app that can read `pinCode` can reveal every participant's PIN and assignment to anyone using browser developer tools. Rotating a PIN blocks ordinary replay through the UI, not malicious clients. Public users can also seed first, edit gift ideas, or independently mark a recipient taken under these test rules. Firestore rules cannot securely verify an entered PIN against a secret in a publicly readable document.

Before a real private event, use Firebase Authentication bound to each participant, move PIN verification/private assignments to trusted Firebase functions or another trusted environment, split private fields from the public roster, and restrict seeding to an organizer. This changes the requested single-public-collection/browser-only architecture; it is intentionally not silently added here. Do not use permissive public rules for a real event.

Real Firestore connectivity and rule execution remain unverified until you create a Firebase project; domain matching and the complete in-memory flow are tested separately.
