const { createClient } = require('@supabase/supabase-js');

// Keys will be passed via process.env
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Missing Supabase credentials in environment.');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function cleanup() {
    console.log('🧹 Starting Dashboard Cleanup...');

    try {
        // 1. Get the Email Channel ID
        const { data: channel } = await supabase
            .from('channels')
            .select('id')
            .eq('type', 'email')
            .maybeSingle();

        if (!channel) return console.log('❌ Email channel not found.');

        // 2. Find conversations for this channel
        const { data: convs } = await supabase
            .from('conversations')
            .select('id, customer_id')
            .eq('channel_id', channel.id);

        if (convs?.length > 0) {
            const convIds = convs.map(c => c.id);
            console.log(`🗑️ Deleting ${convIds.length} email conversations...`);
            
            // Delete dependent records
            await supabase.from('messages').delete().in('conversation_id', convIds);
            await supabase.from('ai_suggestions').delete().in('conversation_id', convIds);
            await supabase.from('conversations').delete().in('id', convIds);

            console.log('✅ Cleanup complete!');
        } else {
            console.log('🤷 No email conversations found to clean.');
        }

    } catch (err) {
        console.error('❌ Cleanup failed:', err);
    }
}

cleanup();
