import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabase } from '../../../../lib/supabase';
import { generateAiSuggestion } from '../../../../lib/ai';

/**
 * Verifies the X-Hub-Signature-256 from Meta
 */
function verifyMetaSignature(payload, signature) {
  const secret = process.env.META_APP_SECRET;
  if (!signature || !secret || secret === 'your_app_secret_here') {
    console.warn('[Webhook] Signature check skipped: Secret not configured.');
    return true; // Allow for now if not configured, change to false for strict production
  }
  
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(payload, 'utf8');
  const digest = 'sha256=' + hmac.digest('hex');
  
  try {
    return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(signature));
  } catch (e) {
    return false;
  }
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === process.env.META_VERIFY_TOKEN) {
    console.log('Webhook verified successfully!');
    return new Response(challenge, { status: 200 });
  } else {
    return new Response('Forbidden', { status: 403 });
  }
}

export async function POST(request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-hub-signature-256');

    if (!verifyMetaSignature(rawBody, signature)) {
      console.error('[Webhook] Invalid signature!');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const body = JSON.parse(rawBody);
    console.log('--- Incoming Meta Webhook ---');
    console.log(JSON.stringify(body, null, 2));

    const entry = body.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;

    if (value?.messages) {
      const message = value.messages[0];
      const from = message.from;
      const type = value.metadata?.display_phone_number ? 'whatsapp' : 'social';

      // Enhanced content detection
      let text = message.text?.body;
      let mediaDetails = null;

      if (message.type === 'image') {
        text = '[Image received]';
        mediaDetails = message.image;
      } else if (message.type === 'audio') {
        text = '[Audio message]';
        mediaDetails = message.audio;
      } else if (message.type === 'document') {
        text = '[Document received]';
        mediaDetails = message.document;
      }

      console.log(`Processing ${message.type} from ${from}: ${text} (${type})`);

      if (text) {
        console.log('1. Checking for customer...');
        let { data: customer, error: customerError } = await supabase
          .from('customers')
          .select('id')
          .eq('phone', from)
          .maybeSingle();

        if (customerError) {
          console.error('Customer lookup error:', customerError);
          throw customerError;
        }

        if (!customer) {
          console.log('Customer not found, creating new one...');
          const { data: newCustomer, error: createError } = await supabase
            .from('customers')
            .insert([{ name: `User ${from}`, phone: from }])
            .select()
            .single();
          
          if (createError) {
            console.error('Customer creation error:', createError);
            throw createError;
          }
          customer = newCustomer;
        }

        console.log('2. Checking for conversation...');
        let { data: conversation, error: convError } = await supabase
          .from('conversations')
          .select('id')
          .eq('customer_id', customer.id)
          .eq('status', 'open')
          .maybeSingle();

        if (convError) {
          console.error('Conversation lookup error:', convError);
          throw convError;
        }

        if (!conversation) {
          console.log('Conversation not found, creating new one...');
          const { data: channel } = await supabase
            .from('channels')
            .select('id')
            .eq('type', type)
            .maybeSingle();

          const { data: newConversation, error: createConvError } = await supabase
            .from('conversations')
            .insert([{ 
              customer_id: customer.id, 
              channel_id: channel?.id,
              status: 'open',
              last_message: text 
            }])
            .select()
            .single();
          
          if (createConvError) {
            console.error('Conversation creation error:', createConvError);
            throw createConvError;
          }
          conversation = newConversation;
        }

        console.log('3. Inserting message...');
        const { error: msgInsertError } = await supabase.from('messages').insert([{
          conversation_id: conversation.id,
          sender_type: 'customer',
          content: text,
          metadata: mediaDetails || {}
        }]);

        if (msgInsertError) {
          console.error('Message insertion error:', msgInsertError);
          throw msgInsertError;
        }

        console.log('4. Updating conversation...');
        await supabase
          .from('conversations')
          .update({ 
            last_message: text, 
            last_message_at: new Date().toISOString(),
            unread_count: (conversation.unread_count || 0) + 1
          })
          .eq('id', conversation.id);

        console.log('5. Triggering AI Lead Qualification...');
        try {
          // Get recent message history for context
          const { data: history } = await supabase
            .from('messages')
            .select('*')
            .eq('conversation_id', conversation.id)
            .order('created_at', { ascending: false })
            .limit(5);

          const analysis = await generateAiSuggestion(history?.reverse() || [{ sender_type: 'customer', content: text }]);
          
          if (analysis) {
            console.log(`Lead analysis: Status=${analysis.status}, Sentiment=${analysis.sentiment}`);
            
            // Update Customer Status
            await supabase
              .from('customers')
              .update({ status: analysis.status, intent_tags: analysis.tags })
              .eq('id', customer.id);

            // Save AI Suggestion
            await supabase
              .from('ai_suggestions')
              .insert([{
                conversation_id: conversation.id,
                content: analysis.suggestion,
                sentiment: analysis.sentiment,
                intent: analysis.intent,
                confidence: (analysis.score || 80) / 100
              }]);
          }
        } catch (aiError) {
          console.error('AI Lead Qualification failed:', aiError);
        }
        
        console.log('✅ Webhook processed successfully');
      }
    }

    return NextResponse.json({ status: 'ok' });
  } catch (error) {
    console.error('--- Webhook Error ---');
    console.error(error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
