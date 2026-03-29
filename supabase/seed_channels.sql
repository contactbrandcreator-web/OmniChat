-- Seed Channels
-- Replace these IDs with specific UUIDs if you want them to be constant, 
-- but gen_random_uuid() is fine for initial setup.

INSERT INTO channels (name, type)
VALUES 
    ('WhatsApp Business', 'whatsapp'),
    ('Instagram Direct', 'instagram'),
    ('Meta Messenger', 'facebook'),
    ('Email Inbound', 'email'),
    ('System Notifications', 'system')
ON CONFLICT DO NOTHING;
