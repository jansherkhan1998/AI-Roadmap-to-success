import { NextRequest, NextResponse } from 'next/server';
import { getAuth } from 'firebase-admin/auth';
import { adminDb, requireUser } from '@/lib/firebase-admin';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const decoded = await requireUser(request.headers.get('authorization'));
    const body = await request.json().catch(() => null);
    if (!body || body.confirmation !== 'DELETE') {
      return NextResponse.json({ error: 'Deletion confirmation is required.' }, { status: 400 });
    }

    // Require a recent interactive reauthentication before any irreversible action.
    const authTime = Number(decoded.auth_time || 0);
    if (!authTime || Math.floor(Date.now() / 1000) - authTime > 5 * 60) {
      return NextResponse.json({ error: 'For your security, verify your sign-in again and retry account deletion.' }, { status: 401 });
    }

    const adminAuth = getAuth();
    const db = adminDb();
    const userRef = db.collection('users').doc(decoded.uid);

    // User-owned documents also exist in top-level collections. Remove those
    // records explicitly; recursiveDelete(userRef) cannot reach them.
    const [proposalSnapshot, mockSessionSnapshot] = await Promise.all([
      db.collection('patternProposals').where('ownerUid', '==', decoded.uid).get(),
      db.collection('mockSessions').where('ownerUid', '==', decoded.uid).get(),
    ]);
    await Promise.all([
      ...proposalSnapshot.docs.map((document) => db.recursiveDelete(document.ref)),
      ...mockSessionSnapshot.docs.map((document) => db.recursiveDelete(document.ref)),
    ]);

    // Remove the user's document and every nested subcollection (attempts,
    // mistakes, patternConfigs and materialProgress) before deleting Auth.
    await db.recursiveDelete(userRef);
    await adminAuth.deleteUser(decoded.uid);

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const status = message === 'UNAUTHENTICATED' ? 401 : 500;
    console.error('Account deletion failed.', message);
    return NextResponse.json({
      error: status === 401
        ? 'Your session has expired. Sign in again and retry.'
        : 'Account deletion could not be completed. Your account may still be active; please try again or contact support.',
    }, { status });
  }
}
