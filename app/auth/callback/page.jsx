'use client'

import React, { useEffect } from 'react'
import { supabase } from '@/lib/supabase'

export default function AuthCallback() {
  useEffect(() => {
    // Wait for Supabase to process the URL fragment/code
    const handleAuth = async () => {
      try {
        const { error } = await supabase.auth.getSession()
        if (error) throw error
      } catch (err) {
        console.error('Error during auth callback:', err)
      } finally {
        // Redirect home regardless, but now the session should be in localStorage
        window.location.href = '/'
      }
    }
    
    handleAuth()
  }, [])

  return (
    <div className="flex items-center justify-center min-h-screen bg-white text-slate-900 font-sans">
      <div className="text-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mx-auto mb-4"></div>
        <p className="text-sm font-bold uppercase tracking-widest text-slate-400">Verifying Identity...</p>
      </div>
    </div>
  )
}
