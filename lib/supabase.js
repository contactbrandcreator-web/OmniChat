import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

let isDemoMode = !supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('placeholder')

if (isDemoMode) {
  console.warn('Supabase unreachable or misconfigured. App will run in Demo Mode with local state.')
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co', 
  supabaseAnonKey || 'placeholder'
)

export { isDemoMode }
