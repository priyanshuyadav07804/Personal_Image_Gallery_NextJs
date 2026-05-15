'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { isAdmin as checkIsAdmin } from '@/lib/adminUtils'

const AuthContext = createContext({
  user: null,
  session: null,
  loading: true,
  isAdmin: false,
  demoAdminExpiresAt: null,
  signOut: () => {},
  refreshUser: () => {},
  activateDemoAdmin: () => {},
})

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [demoAdminExpiresAt, setDemoAdminExpiresAt] = useState(null)

  const refreshUser = async () => {
    const { data: { user: updatedUser } } = await supabase.auth.getUser()
    setUser(updatedUser)
    setIsAdmin(checkIsAdmin(updatedUser?.email))
    setDemoAdminExpiresAt(updatedUser?.user_metadata?.demo_admin_expires_at || null)
  }

  useEffect(() => {
    // Check initial session
    const getInitialSession = async () => {
      const { data: { session: initialSession } } = await supabase.auth.getSession()
      setSession(initialSession)
      const currentUser = initialSession?.user ?? null
      setUser(currentUser)
      setIsAdmin(checkIsAdmin(currentUser?.email))
      setDemoAdminExpiresAt(currentUser?.user_metadata?.demo_admin_expires_at || null)
      setLoading(false)
    }

    getInitialSession()

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession)
      const currentUser = currentSession?.user ?? null
      setUser(currentUser)
      setIsAdmin(checkIsAdmin(currentUser?.email))
      setDemoAdminExpiresAt(currentUser?.user_metadata?.demo_admin_expires_at || null)
      setLoading(false)
    })

    return () => {
      subscription?.unsubscribe()
    }
  }, [])

  const activateDemoAdmin = async () => {
    if (!user) return
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    const { data, error } = await supabase.auth.updateUser({
      data: { demo_admin_expires_at: expiresAt }
    })
    if (error) throw error
    await refreshUser()
    return expiresAt
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    window.location.href = '/'
  }

  return (
    <AuthContext.Provider value={{ 
      user, 
      session, 
      loading, 
      isAdmin, 
      demoAdminExpiresAt,
      signOut,
      refreshUser,
      activateDemoAdmin
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
