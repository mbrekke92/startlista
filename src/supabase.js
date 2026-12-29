import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://razcbbvvmtyedfgciogc.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJhemNiYnZ2bXR5ZWRmZ2Npb2djIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ1NjM3NzYsImV4cCI6MjA5MDEzOTc3Nn0.x0uu3O8pwNAb4k8CrQb3rRWMGTjn8XAQ9nF9YfHTR6o'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Databasen gir høyst 1000 rader om gangen. Uten dette ville løpere forsvinne fra listene når det blir mange.
export async function fetchAll(query) {
  const size = 1000;
  let rows = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await query().range(from, from + size - 1);
    if (error) return { data: null, error };
    rows = rows.concat(data || []);
    if (!data || data.length < size) return { data: rows, error: null };
  }
}
