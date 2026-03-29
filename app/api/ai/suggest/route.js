import { NextResponse } from 'next/server';
import { generateAiSuggestion } from '@/lib/ai';

export async function POST(req) {
  try {
    const apiKey = req.headers.get('x-api-key');
    if (apiKey !== process.env.NEXT_PUBLIC_INTERNAL_API_KEY) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { message } = await req.json();
    if (!message) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    const result = await generateAiSuggestion([{ content: message, sender_type: 'customer' }]);
    
    // Ensure we return a structured object with fallbacks
    return NextResponse.json({
      suggestion: result.suggestion || "I'll look into that for you.",
      sentiment: result.sentiment || "Neutral",
      intent: result.intent || "General Inquiry",
      status: result.status || "Warm",
      tags: result.tags || [],
      score: result.score || 50
    });
  } catch (error) {
    console.error('AI Route Error:', error);
    return NextResponse.json({ 
      suggestion: "I'm sorry, I couldn't generate a suggestion right now.",
      sentiment: "Neutral",
      intent: "Unknown"
    }, { status: 500 });
  }
}
