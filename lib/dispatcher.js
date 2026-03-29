/**
 * Unified Message Dispatcher
 * Centralizes all outbound communication logic for the application.
 */
import { sendWhatsAppMessage, sendMessengerMessage } from './meta';
import { sendEmail } from './email';

/**
 * Dispatches a message to the appropriate channel based on conversation metadata.
 * @param {Object} conversation - Populated conversation object (with customer and channel)
 * @param {string} content - Text content to send
 * @returns {Promise<Object>} Status and error details
 */
export async function dispatchMessage(conversation, content) {
  const channelType = conversation.channel?.type;
  const customer = conversation.customer;

  console.log(`[Dispatcher] Routing message to ${channelType} for recipient ${customer?.name || 'Unknown'}`);

  let result = { success: false, error: 'Unsupported channel type', status: 'failed' };

  try {
    switch (channelType) {
      case 'whatsapp':
        result = await sendWhatsAppMessage(customer?.phone || customer?.id, content);
        break;

      case 'facebook':
      case 'instagram':
        result = await sendMessengerMessage(customer?.id, content);
        break;

      case 'email':
        result = await sendEmail(customer?.email, `Reply from OmniChat`, content);
        break;

      default:
        console.warn(`[Dispatcher] No handler for channel type: ${channelType}`);
    }

    // Standardize result
    return {
      success: result.success,
      status: result.success ? 'sent' : 'failed',
      error: result.error,
      data: result.data
    };

  } catch (error) {
    console.error(`[Dispatcher] Critical failure during dispatch:`, error);
    return { success: false, status: 'failed', error: error.message || error };
  }
}
