import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://bkillihxbzijuupehlli.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJraWxsaWh4YnppanV1cGVobGxpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcyODAzMzcsImV4cCI6MjA4Mjg1NjMzN30.0vi9jZpPfo88Kci0Elu62idhuEkLIMWCK9vWkco_ENg'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)