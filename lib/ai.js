import Groq from 'groq-sdk';

const groq = new Groq({
  apiKey: process.env.NEXT_PUBLIC_GROQ_API_KEY,
});

export const generateAiSuggestion = async (messages) => {
  try {
    const chatCompletion = await groq.chat.completions.create({
      messages: [
        {
          role: 'system',
          content: `You are an expert sales strategist and lead qualification assistant. Analyze the conversation history and provide a high-fidelity qualification in JSON format.
          
          Guidelines for Lead Status:
          - "Hot": Direct purchase intent, budget mentioned, urgent timeline, or complex deal inquiry.
          - "Warm": General interest, asking about features, comparative questions, or following up on previous info.
          - "Cold": Polite refusal, spam, irrelevant inquiries, or "just looking".

          The JSON must include:
          { 
            "suggestion": "A professional, context-aware reply for the agent to use.", 
            "sentiment": "Positive", "Neutral", "or Negative", 
            "intent": "Brief technical or business intent (e.g., 'Pricing Query', 'Technical Support', 'Integration Inquiry')", 
            "status": "Hot", "Warm", "or Cold", 
            "tags": ["Maximum 3 highly relevant industry/topic tags"],
            "score": 0-100 (Confidence score of the lead quality)
          }
          Ensure the suggestion is concise and action-oriented.`
        },
        ...messages.map(msg => ({
          role: msg.sender_type === 'customer' ? 'user' : 'assistant',
          content: msg.content
        }))
      ],
      model: 'llama-3.3-70b-versatile',
      temperature: 0.5, // Lower temperature for more consistent JSON extraction
      max_tokens: 300,
      response_format: { type: 'json_object' }
    });

    const content = chatCompletion.choices[0].message.content;
    return JSON.parse(content);
  } catch (error) {
    console.error('Groq AI Error:', error);
    return {
      suggestion: "I'm sorry, I couldn't generate a suggestion right now.",
      sentiment: "Neutral",
      intent: "Unknown"
    };
  }
};
