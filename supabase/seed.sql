-- Add Channels
INSERT INTO channels (name, type) VALUES 
('Main WhatsApp', 'whatsapp'),
('Official Instagram', 'instagram'),
('Facebook Support', 'facebook'),
('Customer Email', 'email');

-- Add a sample customer
INSERT INTO customers (name, email, phone, avatar_url, status, intent_tags, qualification_notes) VALUES 
('Alex Rivera', 'alex@example.com', '+123456789', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Alex', 'Hot', '["Enterprise", "Urgent"]', 'Highly interested in enterprise plans and pricing discounts.');

-- Create a conversation
DO $$
DECLARE
    customer_id UUID;
    channel_id UUID;
    conv_id UUID;
BEGIN
    SELECT id INTO customer_id FROM customers WHERE name = 'Alex Rivera' LIMIT 1;
    SELECT id INTO channel_id FROM channels WHERE type = 'whatsapp' LIMIT 1;

    INSERT INTO conversations (customer_id, channel_id, last_message, status)
    VALUES (customer_id, channel_id, 'Hey, do you have any offer for the enterprise plan?', 'open')
    RETURNING id INTO conv_id;

    -- Add some messages
    INSERT INTO messages (conversation_id, sender_type, content) VALUES
    (conv_id, 'customer', 'Hello! I''m interested in your services.'),
    (conv_id, 'agent', 'Welcome! How can we help you today?'),
    (conv_id, 'customer', 'Hey, do you have any offer for the enterprise plan?');
END $$;
