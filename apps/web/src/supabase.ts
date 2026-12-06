import { createClient } from '@supabase/supabase-js'

export const supabaseUrl = (
  import.meta.env.VITE_SUPABASE_URL ?? 'https://adrgsozyspwnkdypdrbh.supabase.co'
).trim()

export const supabasePublishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  'sb_publishable_QZFzJ0YozNsPTyxaIDqsvQ_CYmPJFxW'
).trim()

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
