import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/',
  plugins: [react()],
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://safjnhoyteiosfnxssks.supabase.co'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNhZmpuaG95dGVpb3Nmbnhzc2tzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgwNzYwOTUsImV4cCI6MjExMzY1MjA5NX0.-A93DG7V5bWoFVbnC0aj9uMBi28SqonTNf-ULD6DPyw'),
    'import.meta.env.VITE_API_URL': JSON.stringify('https://selah-api.evalora-studio.workers.dev'),
    // Replace with your actual Web3Forms access key from https://web3forms.com/
    'import.meta.env.VITE_WEB3FORMS_ACCESS_KEY': JSON.stringify('afb1bfcd-7984-457a-a259-d137932f1db0'),
  },
})
