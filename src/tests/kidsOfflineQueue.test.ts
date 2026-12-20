import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_OFFLINE_QUEUE_ITEMS,
  clearAllOfflineSubmissions,
  clearOfflineSubmissionsForKid,
  enqueueOfflineSubmission,
  flushOfflineQueueForKid,
  isLikelyOfflineOrTransientError,
  listOfflineSubmissions,
  removeOfflineSubmission,
} from '../utils/kidsOfflineQueue';

const SAMPLE_AUDIO = 'data:audio/webm;base64,AAAA';

function makeInput(overrides?: Partial<{ circleCode: string; kidId: string; ayahNumber: number }>) {
  return {
    circleCode: overrides?.circleCode ?? '123456',
    kidId: overrides?.kidId ?? 'kid_1',
    surahNumber: 112,
    ayahNumber: overrides?.ayahNumber ?? 1,
    audioDataUrl: SAMPLE_AUDIO,
    mimeType: 'audio/webm',
    durationSec: 5,
  };
}

describe('kidsOfflineQueue', () => {
  beforeEach(async () => {
    await clearAllOfflineSubmissions();
  });

  it('queues, lists oldest-first, filters per child, and stores no kidToken secret', async () => {
    const a = await enqueueOfflineSubmission(makeInput({ ayahNumber: 1 }));
    const b = await enqueueOfflineSubmission(makeInput({ kidId: 'kid_2', ayahNumber: 2 }));
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);

    const kid1List = await listOfflineSubmissions({ circleCode: '123456', kidId: 'kid_1' });
    expect(kid1List).toHaveLength(1);
    expect(kid1List[0].ayahNumber).toBe(1);
    expect('kidToken' in kid1List[0]).toBe(false);

    if (a.ok) {
      await removeOfflineSubmission(a.item.id);
    }
    expect(await listOfflineSubmissions({ circleCode: '123456', kidId: 'kid_1' })).toHaveLength(0);
    expect(await listOfflineSubmissions({ circleCode: '123456', kidId: 'kid_2' })).toHaveLength(1);
  });

  it('enforces max queue cap and validates circle/audio payload', async () => {
    const badCode = await enqueueOfflineSubmission(makeInput({ circleCode: 'abc' }));
    expect(badCode.ok).toBe(false);

    const badAudio = await enqueueOfflineSubmission({
      ...makeInput(),
      audioDataUrl: 'https://example.com/not-data-url',
    });
    expect(badAudio.ok).toBe(false);

    for (let i = 0; i < MAX_OFFLINE_QUEUE_ITEMS; i += 1) {
      const res = await enqueueOfflineSubmission(makeInput({ ayahNumber: (i % 4) + 1 }));
      expect(res.ok).toBe(true);
    }
    const overflow = await enqueueOfflineSubmission(makeInput());
    expect(overflow.ok).toBe(false);
  });

  it('classifies transient vs permanent errors accurately', () => {
    expect(isLikelyOfflineOrTransientError(new Error('anything'), false)).toBe(true);
    expect(isLikelyOfflineOrTransientError(new TypeError('Failed to fetch'), true)).toBe(true);
    expect(isLikelyOfflineOrTransientError(Object.assign(new Error('down'), { status: 503 }), true)).toBe(true);
    expect(isLikelyOfflineOrTransientError(Object.assign(new Error('limit'), { status: 429 }), true)).toBe(true);
    expect(isLikelyOfflineOrTransientError(Object.assign(new Error('bad'), { status: 400 }), true)).toBe(false);
    expect(isLikelyOfflineOrTransientError(Object.assign(new Error('unauth'), { status: 403 }), true)).toBe(false);
  });

  it('flushes queued recordings sequentially, stops on transient failure, and drops permanent 4xx errors', async () => {
    await enqueueOfflineSubmission(makeInput({ ayahNumber: 1 }));
    await enqueueOfflineSubmission(makeInput({ ayahNumber: 2 }));
    await enqueueOfflineSubmission(makeInput({ ayahNumber: 3 }));

    const submitFn = vi
      .fn()
      .mockResolvedValueOnce({ submission: { id: 'sub_1' } })
      .mockRejectedValueOnce(Object.assign(new Error('Bad audio'), { status: 400 }))
      .mockRejectedValueOnce(Object.assign(new Error('Offline'), { status: 503 }));

    const firstFlush = await flushOfflineQueueForKid({
      circleCode: '123456',
      kidId: 'kid_1',
      kidToken: 'tok_runtime_only',
      isOnline: true,
      submitFn,
    });

    expect(firstFlush.synced).toEqual([{ id: 'sub_1' }]);
    expect(firstFlush.droppedPermanent).toBe(1);
    expect(firstFlush.remaining).toHaveLength(1);
    expect(firstFlush.remaining[0].ayahNumber).toBe(3);
    expect(firstFlush.remaining[0].attempts).toBe(1);

    // Next reconnect succeeds for the remaining item
    submitFn.mockResolvedValueOnce({ submission: { id: 'sub_3' } });
    const secondFlush = await flushOfflineQueueForKid({
      circleCode: '123456',
      kidId: 'kid_1',
      kidToken: 'tok_runtime_only',
      isOnline: true,
      submitFn,
    });
    expect(secondFlush.synced).toEqual([{ id: 'sub_3' }]);
    expect(secondFlush.remaining).toHaveLength(0);
  });

  it('clears queued items strictly for the requested child', async () => {
    await enqueueOfflineSubmission(makeInput({ kidId: 'kid_1' }));
    await enqueueOfflineSubmission(makeInput({ kidId: 'kid_2' }));

    const removed = await clearOfflineSubmissionsForKid('123456', 'kid_1');
    expect(removed).toBe(1);
    expect(await listOfflineSubmissions({ circleCode: '123456', kidId: 'kid_1' })).toHaveLength(0);
    expect(await listOfflineSubmissions({ circleCode: '123456', kidId: 'kid_2' })).toHaveLength(1);
  });
});
