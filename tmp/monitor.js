// LIVE MONITOR - watches Supabase for new email conversations in real-time
// and logs what's being inserted
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

// First: show current state
async function showCurrentState() {
    const { data: channels } = await supabase.from('channels').select('id,type');
    const emailChannel = channels?.find(c => c.type === 'email');
    if (!emailChannel) return console.log('No email channel found');
    
    const { data: convs, count } = await supabase
        .from('conversations')
        .select('id, last_message, last_message_at, customer_id', { count: 'exact' })
        .eq('channel_id', emailChannel.id)
        .order('last_message_at', { ascending: false })
        .limit(5);
    
    console.log(`\n=== Current DB State ===`);
    console.log(`Total email conversations: ${count}`);
    console.log('Latest 5:');
    convs?.forEach(c => console.log(`  [${new Date(c.last_message_at).toLocaleTimeString()}] ${c.last_message?.substring(0, 60)}`));
    console.log('\n=== Live Monitor (watching for new inserts) ===');
    console.log('Press Ctrl+C to stop.\n');
}

// Then: subscribe to realtime changes
async function monitor() {
    await showCurrentState();
    
    const channel = supabase
        .channel('monitor')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'conversations' }, (payload) => {
            console.log(`[${new Date().toLocaleTimeString()}] NEW CONVERSATION INSERTED:`, JSON.stringify(payload.new, null, 2));
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
            console.log(`[${new Date().toLocaleTimeString()}] NEW MESSAGE INSERTED:`, JSON.stringify(payload.new, null, 2));
        })
        .subscribe((status) => {
            console.log(`Realtime status: ${status}`);
        });
    
    // Keep alive for 60 seconds
    await new Promise(resolve => setTimeout(resolve, 60000));
    await supabase.removeChannel(channel);
    process.exit(0);
}

monitor().catch(console.error);
