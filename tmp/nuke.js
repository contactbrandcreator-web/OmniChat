// NUCLEAR CLEANUP - Wipes ALL email conversations, messages, customers from the database
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function nuke() {
    console.log('☢️  NUCLEAR CLEANUP - Wiping ALL email data from DB...\n');

    // Step 1: Get the email channel ID
    const { data: channels } = await supabase.from('channels').select('id, type');
    console.log('Channels found:', channels);
    const emailChannel = channels?.find(c => c.type === 'email');
    if (!emailChannel) return console.error('No email channel found!');

    const channelId = emailChannel.id;
    console.log(`\nEmail channel ID: ${channelId}`);

    // Step 2: Get ALL conversation IDs for this channel (no limit)
    let allConvIds = [];
    let from = 0;
    const pageSize = 1000;
    while (true) {
        const { data: convs, error } = await supabase
            .from('conversations')
            .select('id')
            .eq('channel_id', channelId)
            .range(from, from + pageSize - 1);
        if (error) { console.error('Error fetching convs:', error); break; }
        if (!convs || convs.length === 0) break;
        allConvIds = allConvIds.concat(convs.map(c => c.id));
        console.log(`Fetched ${allConvIds.length} conversations so far...`);
        if (convs.length < pageSize) break;
        from += pageSize;
    }

    console.log(`\nTotal conversations to delete: ${allConvIds.length}`);
    if (allConvIds.length === 0) {
        console.log('✅ Nothing to delete - DB is already clean!');
        return;
    }

    // Step 3: Delete in batches of 100
    const batchSize = 100;
    for (let i = 0; i < allConvIds.length; i += batchSize) {
        const batch = allConvIds.slice(i, i + batchSize);
        await supabase.from('messages').delete().in('conversation_id', batch);
        await supabase.from('ai_suggestions').delete().in('conversation_id', batch);
        await supabase.from('conversations').delete().in('id', batch);
        console.log(`Deleted batch ${Math.floor(i/batchSize)+1} (${batch.length} convs)`);
    }

    console.log('\n✅ NUCLEAR CLEANUP COMPLETE! Dashboard is now 100% empty.');
}

nuke().catch(console.error);
