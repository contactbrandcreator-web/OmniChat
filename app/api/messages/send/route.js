import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { dispatchMessage } from '@/lib/dispatcher';

export async function POST(req) {
  try {
    const apiKey = req.headers.get('x-api-key');
    console.log('[API] Incoming request to /api/messages/send');
    console.log('[API] Key received:', apiKey ? '***' + apiKey.slice(-4) : 'MISSING');
    
    if (apiKey !== process.env.NEXT_PUBLIC_INTERNAL_API_KEY) {
      console.error('[API] Auth Failed! Expected:', process.env.NEXT_PUBLIC_INTERNAL_API_KEY ? 'CONFIGURED' : 'NOT CONFIGURED');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { conversationId, content, senderType = 'agent' } = body;
    console.log('[API] Payload:', { conversationId, content: content?.slice(0, 10) + '...', senderType });

    if (!conversationId || !content) {
      return NextResponse.json({ error: 'Missing conversationId or content' }, { status: 400 });
    }

    // 1. Get Conversation to find the channel
    const { data: conversation, error: convError } = await supabase
      .from('conversations')
      .select('*, customer:customers(*), channel:channels(*)')
      .eq('id', conversationId)
      .single();

    if (convError || !conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    // 2. Insert Message into Database
    const { data: newMessage, error: msgError } = await supabase
      .from('messages')
      .insert([{
        conversation_id: conversationId,
        sender_type: senderType,
        content: content
      }])
      .select()
      .single();

    if (msgError) throw msgError;

    // 3. Update Conversation "last_message"
    await supabase
      .from('conversations')
      .update({ 
        last_message: content, 
        last_message_at: new Date().toISOString(),
        unread_count: 0 // Reset unread count for the agent
      })
      .eq('id', conversationId);

    // 4. Dispatch to Real Channel API
    const dispatchResult = await dispatchMessage(conversation, content);
    const dispatchStatus = dispatchResult.status;
    const dispatchError = dispatchResult.error;

    const fs = require('fs');
    const path = require('path');
    const logPath = 'c:/Users/MAINAK/OneDrive/Documents/Unified Chat Interface/dispatch.log';
    const logMsg = `[${new Date().toISOString()}] Dispatch to ${conversation.customer?.phone}: Status=${dispatchStatus}, Error=${JSON.stringify(dispatchError)}\n`;
    fs.appendFileSync(logPath, logMsg);

    console.log(`[DISPATCH] Sent via ${conversation.channel?.type}: Status=${dispatchStatus}`);

    return NextResponse.json({ 
      success: dispatchStatus !== 'failed', 
      data: newMessage,
      dispatchStatus,
      dispatchError
    });

  } catch (error) {
    console.error('Send Message Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
