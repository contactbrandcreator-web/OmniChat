const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function forceNuke() {
    console.log("Forcing bulk delete for email channel...");
    const channelId = 'e4cbafeb-a9a8-4b92-883d-f8cfd414fc7e';

    // Get all conversation IDs
    const { data: convs, error } = await supabase.from('conversations').select('id').eq('channel_id', channelId);
    if (error) return console.error(error);
    
    if (!convs || convs.length === 0) {
        console.log("No conversations found to delete.");
        return;
    }
    
    const ids = convs.map(c => c.id);
    console.log(`Found ${ids.length} conversations. Deleting...`);

    // We must chunk deletes if there are many
    const chunk = 50;
    for(let i=0; i<ids.length; i+=chunk) {
        const batch = ids.slice(i, i+chunk);
        await supabase.from('messages').delete().in('conversation_id', batch);
        await supabase.from('ai_suggestions').delete().in('conversation_id', batch);
        await supabase.from('conversations').delete().in('id', batch);
        console.log(`Deleted batch ${i/chunk + 1}`);
    }
    
    console.log("Done.");
}

forceNuke().catch(console.log);
