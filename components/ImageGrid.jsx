'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { MoreVertical, Trash2, Edit3, ExternalLink, Download, Heart, Calendar } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useToast } from '@/context/ToastContext'

export const ImageCard = ({ image, onDeleteSuccess, onEditClick }) => {
  const { addToast } = useToast()
  const [isHovered, setIsHovered] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this image?')) return
    
    setIsDeleting(true)
    try {
      // Delete from storage
      await supabase.storage.from('images').remove([image.storage_path])
      
      // Delete from database
      const { error } = await supabase.from('images').delete().eq('id', image.id)
      if (error) throw error
      
      addToast('Image deleted successfully', 'success')
      onDeleteSuccess(image.id)
    } catch (err) {
      console.error('Delete error:', err)
      addToast('Failed to delete image', 'error')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleDownload = async () => {
    try {
      addToast('Preparing download...', 'info')
      const response = await fetch(image.url)
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${image.title || 'visionary-image'}.jpg`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      addToast('Download started!', 'success')
    } catch (err) {
      addToast('Download failed', 'error')
    }
  }

  const dateStr = new Date(image.created_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => { setIsHovered(false); setShowMenu(false); }}
      className="relative break-inside-avoid mb-6 group"
    >
      <div className="relative bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-xl hover:shadow-indigo-500/10 transition-all duration-300">
        {/* Image */}
        <div className="aspect-auto min-h-[100px] overflow-hidden bg-slate-100">
          <img 
            src={image.url} 
            alt={image.title} 
            className="w-full h-auto object-cover opacity-100 transition-transform duration-700 group-hover:scale-105"
            loading="lazy"
          />
        </div>

        {/* Overlay Info */}
        <AnimatePresence>
          {isHovered && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/20 to-transparent flex flex-col justify-end p-6"
            >
              <div className="flex justify-between items-end">
                <div className="flex-1 min-w-0 mr-4">
                  <h3 className="text-white font-bold text-lg leading-tight truncate">{image.title || 'Untitled'}</h3>
                  <div className="flex items-center gap-2 mt-1 text-slate-300 text-xs font-medium">
                    <Calendar size={12} />
                    <span>{dateStr}</span>
                  </div>
                </div>
                
                <div className="flex gap-2">
                  <button 
                    onClick={handleDownload}
                    className="w-10 h-10 bg-white/10 backdrop-blur-md border border-white/20 rounded-xl flex items-center justify-center text-white hover:bg-white/20 transition-all"
                    title="Download"
                  >
                    <Download size={18} />
                  </button>
                  <div className="relative">
                    <button 
                      onClick={() => setShowMenu(!showMenu)}
                      className="w-10 h-10 bg-white/10 backdrop-blur-md border border-white/20 rounded-xl flex items-center justify-center text-white hover:bg-white/20 transition-all"
                    >
                      <MoreVertical size={18} />
                    </button>
                    
                    {showMenu && (
                      <div className="absolute right-0 bottom-full mb-2 w-40 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 overflow-hidden">
                        <button 
                          onClick={() => onEditClick(image)}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                        >
                          <Edit3 size={16} className="text-slate-400" />
                          <span className="font-semibold">Edit Info</span>
                        </button>
                        <button 
                          onClick={handleDelete}
                          disabled={isDeleting}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 size={16} className={isDeleting ? 'animate-spin' : ''} />
                          <span className="font-semibold">{isDeleting ? 'Deleting...' : 'Delete'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

export const ImageGrid = ({ images, onDeleteSuccess, onEditClick, loading }) => {
  if (loading) {
    return (
      <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-6 px-4 py-8 max-w-7xl mx-auto">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className="break-inside-avoid mb-6 bg-slate-200 animate-pulse rounded-3xl h-64 border border-slate-100" />
        ))}
      </div>
    )
  }

  return (
    <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-6 px-4 py-8 max-w-7xl mx-auto">
      <AnimatePresence mode="popLayout">
        {images.map((image) => (
          <ImageCard 
            key={image.id} 
            image={image} 
            onDeleteSuccess={onDeleteSuccess} 
            onEditClick={onEditClick}
          />
        ))}
      </AnimatePresence>
    </div>
  )
}
