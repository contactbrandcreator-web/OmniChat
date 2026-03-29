import { supabase } from './supabase';
import { generateAiSuggestion } from './ai';

/**
 * Processes an incoming email and stores it in the database.
 * @param {Object} emailData - { from, subject, text, to }
 */
export async function processEmail(emailData) {
  const { from, subject, text, to } = emailData;
  console.log(`[EmailService] Processing mail from ${from}`);

  // ======================================================
  // KEYWORD GATE: Only store emails with explicit keywords.
  // This is the authoritative filter for ALL ingestion paths.
  // ======================================================
  const subjectLower = (subject || '').toLowerCase();
  const REQUIRED_KEYWORDS = ['omni', 'chat', 'test', 'want'];
  const hasKeyword = REQUIRED_KEYWORDS.some(k => subjectLower.includes(k));
  if (!hasKeyword) {
    console.log(`[EmailService] BLOCKED (no keyword): "${subject}" from ${from}`);
    return { success: false, blocked: true, reason: 'No keyword in subject' };
  }

  try {
    // 1. Find or create customer
    let { data: customer, error: custError } = await supabase
      .from('customers')
      .select('*')
      .eq('email', from)
      .maybeSingle();

    if (!customer) {
      console.log('[EmailService] Creating new customer:', from);
      const { data: newCustomer, error: createCustError } = await supabase
        .from('customers')
        .insert([{ name: from.split('@')[0], email: from }])
        .select()
        .single();
      
      if (createCustError) throw createCustError;
      customer = newCustomer;
    }

    // 2. Find or create conversation
    let { data: conversation, error: convError } = await supabase
      .from('conversations')
      .select('*')
      .eq('customer_id', customer.id)
      .eq('status', 'open')
      .maybeSingle();

    if (!conversation) {
      console.log('[EmailService] Creating new conversation for:', from);
      const { data: channel } = await supabase
        .from('channels')
        .select('id')
        .eq('type', 'email')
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
      
      if (createConvError) throw createConvError;
      conversation = newConversation;
    }

    // 3. Insert message
    const { data: insertedMsg, error: msgError } = await supabase.from('messages').insert([{
      conversation_id: conversation.id,
      sender_type: 'customer',
      content: text,
      metadata: { subject: subject, channel: 'email' }
    }]).select().single();

    if (msgError) throw msgError;

    // 4. Update conversation
    await supabase
      .from('conversations')
      .update({ 
        last_message: text, 
        last_message_at: new Date().toISOString(),
        unread_count: (conversation.unread_count || 0) + 1
      })
      .eq('id', conversation.id);

    // 5. Trigger AI Lead Qualification
    console.log('[EmailService] Triggering AI Qualification...');
    try {
      const { data: history } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversation.id)
        .order('created_at', { ascending: false })
        .limit(5);

      const analysis = await generateAiSuggestion(history?.reverse() || [{ sender_type: 'customer', content: text }]);
      
      if (analysis) {
        // Update Customer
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
            confidence: (analysis.score || 85) / 100
          }]);
      }
    } catch (aiError) {
      console.error('[EmailService] AI Analysis failed:', aiError);
    }

    return { success: true, messageId: insertedMsg.id };
  } catch (err) {
    console.error('[EmailService] Error processing email:', err);
    return { success: false, error: err.message };
  }
}
