import { NextResponse } from 'next/server';
import { pollGmail } from '../../../../lib/poller';

export async function GET() {
    try {
        const result = await pollGmail();
        return NextResponse.json(result);
    } catch (error) {
        console.error('[EmailPollAPI] Error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
