const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
async function check() {
    console.log("CHANNELS:");
    const { data: channels } = await supabase.from('channels').select('*');
    console.log(channels);
    console.log("\nEMAIL CONVERSATIONS COUNT (by channel):");
    for (const c of channels) {
        if (c.type === 'email' || c.name.toLowerCase().includes('email') || c.name.toLowerCase().includes('mail')) {
            const { count } = await supabase.from('conversations').select('*', { count: 'exact', head: true }).eq('channel_id', c.id);
            console.log(`Channel ${c.id} (${c.type}): ${count} conversations`);
        }
    }
}
check().catch(console.log);
