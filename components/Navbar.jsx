'use client'

import React, { useState, useEffect } from 'react'
import { motion } from 'motion/react'
import { LogOut, Image, Plus, User, Search, Shield, Zap, Clock, Sparkles } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import Link from 'next/link'
import { isDemoAdminActive } from '@/lib/adminUtils'

export const Navbar = ({ onUploadClick, onSearchChange, searchQuery }) => {
  const { user, signOut, isAdmin, demoAdminExpiresAt } = useAuth()
  const [timeLeft, setTimeLeft] = useState('')

  const isDemoActive = isDemoAdminActive(demoAdminExpiresAt)

  useEffect(() => {
    if (!isDemoActive) {
      return
    }

    const updateTimer = () => {
      const now = new Date()
      const expiry = new Date(demoAdminExpiresAt)
      const diff = expiry - now

      if (diff <= 0) {
        setTimeLeft('Expired')
        window.location.reload()
        return
      }

      const totalSeconds = Math.floor(diff / 1000)
      const minutes = Math.floor(totalSeconds / 60)
      const seconds = totalSeconds % 60
      setTimeLeft(`${minutes}m ${seconds}s`)
    }

    updateTimer()
    const interval = setInterval(updateTimer, 1000)
    return () => clearInterval(interval)
  }, [isDemoActive, demoAdminExpiresAt])

  if (!user) return null

  return (
    <nav className="sticky top-0 z-40 w-full bg-white/80 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 cursor-pointer">
            <div className={`w-9 h-9 ${isDemoActive ? 'bg-gradient-to-br from-indigo-500 to-violet-500 animate-pulse' : 'bg-indigo-600'} rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200`}>
              {isDemoActive ? <Zap size={18} fill="currentColor" /> : <Image size={20} strokeWidth={2.5} />}
            </div>
            <span className={`text-xl font-bold tracking-tight ${isDemoActive ? 'text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600' : 'text-slate-900'} hidden sm:block`}>
              Visionary
            </span>
          </Link>

          {/* Search Bar */}
          <div className="flex-1 max-w-md mx-8 group relative hidden md:block">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 group-focus-within:text-indigo-500 transition-colors">
              <Search size={18} />
            </div>
            <input
              type="text"
              placeholder="Search your gallery..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl leading-5 bg-slate-50 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all sm:text-sm"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 sm:gap-4">
            {isDemoActive && timeLeft && (
              <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 bg-indigo-50 border border-indigo-100 rounded-full">
                <Clock size={12} className="text-indigo-600 animate-pulse" />
                <span className="text-[10px] font-black text-indigo-700 uppercase tracking-tighter">
                  Trial: {timeLeft}
                </span>
              </div>
            )}

            {isAdmin && (
              <Link href="/admin">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-semibold transition-all shadow-md shadow-slate-100"
                >
                  <Shield size={18} strokeWidth={2.5} />
                  <span className="hidden sm:inline">Admin Panel</span>
                </motion.button>
              </Link>
            )}

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onUploadClick}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition-all shadow-md shadow-indigo-100"
            >
              <Plus size={18} strokeWidth={3} />
              <span className="hidden sm:inline">Upload</span>
            </motion.button>

            <div className="h-6 w-px bg-slate-200 mx-1 hidden sm:block"></div>

            <div className="flex items-center gap-3">
              <div className="flex flex-col text-right hidden lg:flex">
                <div className="flex items-center justify-end gap-1.5">
                  {isAdmin ? (
                    <span className="px-1.5 py-0.5 bg-indigo-900 text-[9px] text-white font-black uppercase tracking-wider rounded">Admin</span>
                  ) : isDemoActive ? (
                    <span className="px-1.5 py-0.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-[9px] text-white font-black uppercase tracking-wider rounded flex items-center gap-1">
                      <Sparkles size={8} />
                      Demo
                    </span>
                  ) : null}
                  <span className="text-xs font-bold text-slate-900 line-clamp-1">{user.user_metadata?.full_name || 'User'}</span>
                </div>
                <span className="text-[10px] text-slate-500 line-clamp-1">{user.email}</span>
              </div>
              
              <div className="relative group">
                <div className="w-9 h-9 rounded-xl border border-slate-200 overflow-hidden bg-slate-100 ring-2 ring-transparent group-hover:ring-indigo-500/20 transition-all">
                  {user.user_metadata?.avatar_url ? (
                    <img src={user.user_metadata.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <User size={20} />
                    </div>
                  )}
                </div>
                
                {/* Dropdown Menu (Simplified for this version) */}
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-slate-200 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all py-2 origin-top-right">
                  <button
                    onClick={signOut}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    <LogOut size={16} className="text-slate-400 text-red-500" />
                    <span className="font-medium text-red-600">Sign Out</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </nav>
  )
}
