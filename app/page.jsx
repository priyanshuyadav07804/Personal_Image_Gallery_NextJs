'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { LogIn, ShieldCheck, Heart, Sparkles, Filter, LayoutGrid, ChevronDown } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { Navbar } from '@/components/Navbar'
import { ImageGrid } from '@/components/ImageGrid'
import { UploadModal } from '@/components/UploadModal'
import { EditModal, EmptyState } from '@/components/Modals'
import { useToast } from '@/context/ToastContext'
import { isDemoAdminActive } from '@/lib/adminUtils'

export default function Home() {
  const { user, loading: authLoading, isAdmin, demoAdminExpiresAt, refreshUser } = useAuth()
  const { addToast } = useToast()
  const [images, setImages] = useState([])
  const [loading, setLoading] = useState(true)
  const [isUploadOpen, setIsUploadOpen] = useState(false)
  const [editingImage, setEditingImage] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('newest')

  const fetchImages = useCallback(async () => {
    if (!user) return
    
    setLoading(true)
    try {
      let query = supabase
        .from('images')
        .select('*')
      
      if (!isAdmin) {
        query = query.eq('user_id', user.id)
      }
      
      query = query.order('created_at', { ascending: sortBy === 'oldest' })

      if (searchQuery) {
        query = query.ilike('title', `%${searchQuery}%`)
      }

      const { data, error } = await query

      if (error) throw error
      setImages(data || [])
    } catch (err) {
      console.error('Fetch error:', err)
    } finally {
      setLoading(false)
    }
  }, [user, sortBy, searchQuery, isAdmin])

  const performCleanup = useCallback(async () => {
    if (!user || isAdmin || !demoAdminExpiresAt) return
    
    const isExpired = new Date(demoAdminExpiresAt) < new Date()
    if (isExpired) {
      setLoading(true)
      try {
        // 1. Find demo images
        const { data: demoImages } = await supabase
          .from('images')
          .select('id, storage_path')
          .eq('user_id', user.id)
          .eq('is_demo', true)

        if (demoImages?.length > 0) {
          // Delete from storage
          const paths = demoImages.map(img => img.storage_path)
          await supabase.storage.from('images').remove(paths)
          
          // Delete from DB
          await supabase.from('images').delete().eq('user_id', user.id).eq('is_demo', true)
        }

        // 2. Enforce limit just in case (remove oldest if still > 2)
        const { data: remainingImages } = await supabase
          .from('images')
          .select('id, storage_path')
          .eq('user_id', user.id)
          .order('created_at', { ascending: true })

        if (remainingImages?.length > 2) {
          const toDelete = remainingImages.slice(2) // Keep the 2 oldest, delete others
          const paths = toDelete.map(img => img.storage_path)
          await supabase.storage.from('images').remove(paths)
          await supabase.from('images').delete().in('id', toDelete.map(img => img.id))
        }

        // 3. Clear metadata
        await supabase.auth.updateUser({
          data: { demo_admin_expires_at: null }
        })
        
        addToast('Trial expired. temporary images were cleared.', 'info')
        await refreshUser()
        await fetchImages()
      } catch (err) {
        console.error('Cleanup error:', err)
      } finally {
        setLoading(false)
      }
    }
  }, [user, isAdmin, demoAdminExpiresAt, fetchImages, refreshUser, addToast])

  useEffect(() => {
    const runCleanup = async () => {
      if (user && !isAdmin && demoAdminExpiresAt) {
        await performCleanup()
      }
    }
    runCleanup()
  }, [user, isAdmin, demoAdminExpiresAt, performCleanup])

  useEffect(() => {
    const initFetch = async () => {
      if (!authLoading) {
        if (user) {
          await fetchImages()
        } else {
          setLoading(false)
        }
      }
    }
    initFetch()
  }, [user, authLoading, fetchImages])

  const handleGoogleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      }
    })
  }

  const handleDeleteSuccess = (id) => {
    setImages(images.filter(img => img.id !== id))
  }

  const handleUpdateSuccess = (updatedImage) => {
    setImages(images.map(img => img.id === updatedImage.id ? updatedImage : img))
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600"></div>
          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Waking up...</span>
        </div>
      </div>
    )
  }

  // --- Landing View ---
  if (!user) {
    return (
      <main className="min-h-screen bg-white relative overflow-hidden flex flex-col pt-10">
        {/* Background Decor */}
        <div className="absolute top-0 right-0 w-1/2 h-1/2 bg-indigo-50/50 rounded-bl-[20rem] -z-10" />
        <div className="absolute bottom-0 left-0 w-1/3 h-1/3 bg-emerald-50/30 rounded-tr-[15rem] -z-10" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1 flex flex-col lg:flex-row items-center gap-16 py-12">
          <div className="lg:w-1/2 space-y-12 text-center lg:text-left">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-700 rounded-full text-sm font-bold border border-indigo-100"
            >
              <Sparkles size={16} />
              <span>Privately secure your memories</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-6xl sm:text-7xl font-extrabold text-slate-900 tracking-tighter leading-[0.9]"
            >
              The Next Gen <br />
              <span className="text-indigo-600">Personal Gallery.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="text-xl text-slate-500 font-medium max-w-xl mx-auto lg:mx-0 leading-relaxed"
            >
              Visionary is a sleek, private space to store and manage your photos. Powered by Supabase security and beautiful Next.js UI.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 }}
              className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start pt-4"
            >
              <button
                onClick={handleGoogleLogin}
                className="group flex items-center justify-center gap-3 px-8 py-5 bg-slate-900 text-white rounded-2xl font-bold text-lg hover:bg-slate-800 transition-all shadow-xl shadow-slate-200"
              >
                <img src="https://www.google.com/favicon.ico" alt="Google" className="w-6 h-6 grayscale invert group-hover:grayscale-0 group-hover:invert-0 transition-all" />
                Get Started with Google
              </button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="flex items-center gap-8 justify-center lg:justify-start pt-8"
            >
               <div className="flex flex-col">
                 <span className="text-2xl font-bold text-slate-900 tracking-tight">100% Private</span>
                 <span className="text-xs text-slate-400 font-bold uppercase tracking-widest">End-to-End Secure</span>
               </div>
               <div className="h-10 w-px bg-slate-200"></div>
               <div className="flex flex-col">
                 <span className="text-2xl font-bold text-slate-900 tracking-tight">Optimized</span>
                 <span className="text-xs text-slate-400 font-bold uppercase tracking-widest">Auto Compression</span>
               </div>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4, duration: 0.8 }}
            className="lg:w-1/2 relative"
          >
            <div className="relative z-10 w-full max-w-[500px] mx-auto">
              <div className="bg-white rounded-[3rem] shadow-2xl p-4 border border-slate-100 ring-1 ring-slate-100">
                <img 
                  src="https://picsum.photos/seed/gallery/800/1000" 
                  alt="App Showcase" 
                  className="rounded-[2.5rem] w-full shadow-lg"
                />
              </div>
              
              {/* Floating UI Elements */}
              <motion.div 
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="absolute -top-10 -right-10 bg-white p-4 rounded-3xl shadow-xl border border-slate-100 flex items-center gap-3 hidden sm:flex"
              >
                <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center text-emerald-600">
                  <ShieldCheck size={20} />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-slate-900">Encrypted</span>
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-tighter">Your eyes only</span>
                </div>
              </motion.div>
              
              <motion.div 
                animate={{ y: [0, 10, 0] }}
                transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
                className="absolute -bottom-6 -left-10 bg-white p-4 rounded-3xl shadow-xl border border-slate-100 flex items-center gap-3 hidden sm:flex"
              >
                <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center text-indigo-600">
                  <Heart size={20} />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-slate-900">Favorite</span>
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-tighter">Save what matters</span>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>

        <footer className="py-8 text-center text-[10px] text-slate-400 font-bold uppercase tracking-widest border-t border-slate-50">
          Built with Next.js, Supabase & Tailwind &bull; v2.0
        </footer>
      </main>
    )
  }

  // --- Dashboard View ---
  return (
    <div className="min-h-screen bg-slate-50 selection:bg-indigo-100 flex flex-col">
      <Navbar 
        onUploadClick={() => setIsUploadOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto py-8">
        {/* Gallery Controls */}
        <div className="px-4 mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex flex-col">
            <h2 className="text-3xl font-black text-slate-900 tracking-tighter leading-tight">Your Gallery</h2>
            <p className="text-slate-400 text-sm font-bold uppercase tracking-widest mt-1">
              {images.length} Captured moments
            </p>
          </div>

          <div className="flex items-center gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm self-stretch sm:self-auto">
            <button 
              onClick={() => setSortBy('newest')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-bold transition-all transition-colors ${sortBy === 'newest' ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              Newest
            </button>
            <button 
              onClick={() => setSortBy('oldest')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-bold transition-all transition-colors ${sortBy === 'oldest' ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              Oldest
            </button>
            <div className="w-px h-6 bg-slate-200 mx-1 hidden sm:block"></div>
            <button className="hidden sm:flex px-4 py-2 text-slate-500 hover:bg-slate-50 rounded-xl transition-colors">
              <Filter size={16} />
            </button>
          </div>
        </div>

        <div className="relative">
          {images.length > 0 ? (
            <ImageGrid 
              images={images} 
              loading={loading}
              onDeleteSuccess={handleDeleteSuccess}
              onEditClick={(img) => setEditingImage(img)}
            />
          ) : !loading ? (
            <EmptyState onUploadClick={() => setIsUploadOpen(true)} />
          ) : (
            <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-6 px-4 py-8">
              {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                <div key={n} className="bg-white rounded-3xl h-64 animate-pulse mb-6" />
              ))}
            </div>
          )}
        </div>
      </main>

      <footer className="py-12 border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 text-center">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-2 block">Enterprise Encryption Enabled</span>
            <div className="flex justify-center items-center gap-6 text-slate-300">
               <ShieldCheck size={18} />
               <LayoutGrid size={18} />
               <Heart size={18} />
            </div>
        </div>
      </footer>

      {/* Modals */}
      <UploadModal 
        isOpen={isUploadOpen} 
        onClose={() => setIsUploadOpen(false)} 
        onUploadSuccess={fetchImages}
        imageCount={images.length}
      />

      <EditModal 
        isOpen={!!editingImage}
        image={editingImage}
        onClose={() => setEditingImage(null)}
        onUpdateSuccess={handleUpdateSuccess}
      />
    </div>
  )
}
