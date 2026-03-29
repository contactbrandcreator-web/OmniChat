/**
 * Meta API Utility
 * Handles dispatching messages to WhatsApp and Messenger via the Graph API.
 */

const WHATSAPP_ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;
const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN;

/**
 * Send a WhatsApp Message
 * @param {string} to - Recipient phone number or ID
 * @param {string} text - Message content
 */
export async function sendWhatsAppMessage(to, text) {
  if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
    console.warn('[Meta] WhatsApp credentials missing. Skipping real dispatch.');
    return { success: false, error: 'Credentials missing' };
  }

  try {
    const res = await fetch(`https://graph.facebook.com/v19.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: to.startsWith('+') ? to : `+${to}`,
        type: 'text',
        text: { body: text },
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      console.error('[Meta] WhatsApp Send FAILED:', JSON.stringify(data, null, 2));
      throw data;
    }

    console.log('[Meta] WhatsApp Send SUCCESS:', data.messages?.[0]?.id);
    return { success: true, data };
  } catch (error) {
    console.error('[Meta] WhatsApp Send Error Context:', error);
    return { success: false, error };
  }
}

/**
 * Send a Facebook Messenger Message
 * @param {string} psid - Page Scoped User ID
 * @param {string} text - Message content
 */
export async function sendMessengerMessage(psid, text) {
  if (!PAGE_ACCESS_TOKEN) {
    console.warn('[Meta] Page Access Token missing. Skipping real dispatch.');
    return { success: false, error: 'Token missing' };
  }

  try {
    const res = await fetch(`https://graph.facebook.com/v19.0/me/messages?access_token=${PAGE_ACCESS_TOKEN}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipient: { id: psid },
        message: { text: text },
      }),
    });

    const data = await res.json();
    if (!res.ok) throw data;

    return { success: true, data };
  } catch (error) {
    console.error('[Meta] Messenger Send Error:', error);
    return { success: false, error };
  }
}
