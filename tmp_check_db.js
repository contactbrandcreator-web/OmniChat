import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkData() {
  const { data: convs, error: convError } = await supabase.from('conversations').select('*');
  const { data: channels, error: chanError } = await supabase.from('channels').select('*');
  const { data: customers, error: custError } = await supabase.from('customers').select('*');

  console.log('Conversations count:', convs ? convs.length : 0);
  console.log('Channels count:', channels ? channels.length : 0);
  console.log('Customers count:', customers ? customers.length : 0);

  if (convError || chanError || custError) {
    console.error('Errors:', { convError, chanError, custError });
  }
}

checkData();
