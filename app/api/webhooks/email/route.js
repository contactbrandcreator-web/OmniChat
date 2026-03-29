import { NextResponse } from 'next/server';
import { processEmail } from '../../../../lib/email-service';

export async function POST(request) {
  try {
    const formData = await request.formData();
    const emailData = {
      from: formData.get('from'),
      subject: formData.get('subject'),
      text: formData.get('text'),
      to: formData.get('to')
    };

    console.log('[EmailWebhook] Received:', { from: emailData.from, subject: emailData.subject });

    if (emailData.from && emailData.text) {
      const result = await processEmail(emailData);
      if (!result.success) throw new Error(result.error);
    }

    return NextResponse.json({ status: 'ok' });
  } catch (error) {
    console.error('[EmailWebhook] Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
