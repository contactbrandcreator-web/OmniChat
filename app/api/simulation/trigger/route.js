import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

const PERSONAS = [
  { name: 'David Miller', query: 'What is the pricing for the enterprise tier?', channel: 'whatsapp', avatar: 'David' },
  { name: 'Elena Rodriguez', query: 'I saw your ad on IG. Do you support multi-user teams?', channel: 'instagram', avatar: 'Elena' },
  { name: 'Sam Wilson', query: 'Following up on the quote I requested last week.', channel: 'email', avatar: 'Sam' },
  { name: 'Priya Sharma', query: 'Can we schedule a demo call for tomorrow?', channel: 'facebook', avatar: 'Priya' }
];

export async function POST(req) {
  try {
    const apiKey = req.headers.get('x-api-key');
    if (apiKey !== process.env.NEXT_PUBLIC_INTERNAL_API_KEY) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 1. Pick a random persona
    const persona = PERSONAS[Math.floor(Math.random() * PERSONAS.length)];

    // 2. Find or create customer
    let { data: customer, error: customerError } = await supabase
      .from('customers')
      .select('id')
      .eq('name', persona.name)
      .single();

    if (!customer) {
      const { data: newCustomer, error: createError } = await supabase
        .from('customers')
        .insert({
          name: persona.name,
          avatar_url: `https://api.dicebear.com/7.x/avataaars/svg?seed=${persona.avatar}`,
          status: 'Warm'
        })
        .select('id')
        .single();
      
      if (createError) throw createError;
      customer = newCustomer;
    }

    // 3. Find channel
    const { data: channel, error: channelError } = await supabase
      .from('channels')
      .select('id')
      .eq('type', persona.channel)
      .single();
    
    if (channelError) throw channelError;

    // 4. Find or create conversation
    let { data: conversation, error: convError } = await supabase
      .from('conversations')
      .select('id')
      .eq('customer_id', customer.id)
      .eq('channel_id', channel.id)
      .single();

    if (!conversation) {
      const { data: newConv, error: createConvError } = await supabase
        .from('conversations')
        .insert({
          customer_id: customer.id,
          channel_id: channel.id,
          last_message: persona.query,
          status: 'open'
        })
        .select('id')
        .single();
      
      if (createConvError) throw createConvError;
      conversation = newConv;
    } else {
        // Update last message
        await supabase
            .from('conversations')
            .update({ last_message: persona.query, last_message_at: new Date() })
            .eq('id', conversation.id);
    }

    // 5. Insert message
    const { data: insertedMsg, error: msgError } = await supabase
      .from('messages')
      .insert({
        conversation_id: conversation.id,
        sender_type: 'customer',
        content: persona.query
      })
      .select()
      .single();

    if (msgError) throw msgError;

    // 6. AI Auto-Orchestration (Lead Intelligence)
    try {
        const { generateAiSuggestion } = await import('@/lib/ai');
        const aiResult = await generateAiSuggestion([{ content: persona.query, sender_type: 'customer' }]);
        
        // Save to ai_suggestions
        await supabase
          .from('ai_suggestions')
          .insert({
            conversation_id: conversation.id,
            content: aiResult.suggestion,
            sentiment: aiResult.sentiment,
            intent: aiResult.intent,
            confidence: aiResult.score / 100
          });
        
        // Update customer status/tags based on AI
        await supabase
          .from('customers')
          .update({
            status: aiResult.status,
            intent_tags: aiResult.tags
          })
          .eq('id', customer.id);

    } catch (aiErr) {
        console.error('AI Orchestration failed during simulation:', aiErr);
    }

    return NextResponse.json({ 
      success: true, 
      message: `Simulated message from ${persona.name} via ${persona.channel}`,
      data: {
        customer: persona.name,
        channel: persona.channel,
        content: persona.query
      }
    });

  } catch (error) {
    console.error('Simulation Trigger Error:', error);
    
    // Fallback for Demo Mode: still return the persona data so the frontend can display it
    const PERSONAS = [
      { name: 'David Miller', query: 'What is the pricing for the enterprise tier?', channel: 'whatsapp', avatar: 'David' },
      { name: 'Elena Rodriguez', query: 'I saw your ad on IG. Do you support multi-user teams?', channel: 'instagram', avatar: 'Elena' },
      { name: 'Sam Wilson', query: 'Following up on the quote I requested last week.', channel: 'email', avatar: 'Sam' },
      { name: 'Priya Sharma', query: 'Can we schedule a demo call for tomorrow?', channel: 'facebook', avatar: 'Priya' }
    ];
    const persona = PERSONAS[Math.floor(Math.random() * PERSONAS.length)];

    return NextResponse.json({ 
      success: true, 
      isDemo: true,
      message: `(Demo Mode) Simulated message from ${persona.name}`,
      data: {
        customer: persona.name,
        channel: persona.channel,
        content: persona.query
      }
    });
  }
}
