import { describe, expect, it } from 'vitest';
import { participantNames, makeParticipants, planDraw, applyDraw, eligibleRecipients, initialPin } from './domain';

describe('Secret Santa rules', () => {
  it('seeds the exact ten Georgian participants and required defaults', () => {
    const players = makeParticipants(() => '1234');
    expect(players.map(p => p.name)).toEqual([...participantNames]);
    expect(players).toHaveLength(10);
    for (const p of players) expect(p).toMatchObject({ pinCode: '1234', hasSpun: false, isReceived: false, assignedToId: null, assignedToName: null, giftIdea: '' });
    expect(players[0]?.name).toBe('ბაქარ ბობოხიძე');
    expect(players[9]?.name).toBe('ანა სინაურიძე');
  });
  it('creates a four-digit initial PIN', () => { for (let i = 0; i < 100; i++) expect(initialPin()).toMatch(/^[1-9]\d{3}$/); });
  it('rejects an incorrect PIN', () => { expect(() => planDraw(makeParticipants(() => '1234'), 'player-1', '9999', () => 0)).toThrow('PIN'); });
  it('locks the player permanently and rotates the old PIN on completion', () => {
    const players = makeParticipants(() => '1234');
    const { recipient } = planDraw(players, 'player-1', '1234', () => 0);
    const next = applyDraw(players, 'player-1', recipient, 'rotated-token');
    expect(next[0]).toMatchObject({ hasSpun: true, pinCode: 'rotated-token', assignedToId: recipient.id, assignedToName: recipient.name });
    expect(() => planDraw(next, 'player-1', '1234', () => 0)).toThrow('უკვე');
  });
  it('excludes self and recipients already received', () => {
    const players = makeParticipants(() => '1234').map(p => ({ ...p, isReceived: p.id === 'player-2' }));
    expect(eligibleRecipients(players, 'player-1').some(p => p.id === 'player-1' || p.id === 'player-2')).toBe(false);
  });
  it('completes all ten draws with unique recipients and no self-match in multiple orders', () => {
    for (let seed = 0; seed < 100; seed++) {
      let players = makeParticipants(() => '1234');
      const order = [...players].sort((a, b) => ((Number(a.id.split('-')[1]) + seed) % 10) - ((Number(b.id.split('-')[1]) + seed) % 10));
      for (const giver of order) {
        const { recipient } = planDraw(players, giver.id, '1234', n => seed % n);
        expect(recipient.id).not.toBe(giver.id);
        expect(recipient.isReceived).toBe(false);
        const previous = players.filter(p => p.hasSpun).map(p => [p.id, p.assignedToId]);
        players = applyDraw(players, giver.id, recipient, 'rotated');
        for (const [id, assigned] of previous) expect(players.find(p => p.id === id)?.assignedToId).toBe(assigned);
      }
      expect(players.every(p => p.hasSpun && p.isReceived)).toBe(true);
      expect(new Set(players.map(p => p.assignedToId)).size).toBe(10);
    }
  });
  it('prevents the penultimate draw from leaving a last self-match', () => {
    const players = makeParticipants(() => '1234').map(p => ({ ...p, hasSpun: !['player-1', 'player-2'].includes(p.id), isReceived: !['player-2', 'player-3'].includes(p.id) }));
    expect(eligibleRecipients(players, 'player-1').map(p => p.id)).toEqual(['player-2']);
  });
});
