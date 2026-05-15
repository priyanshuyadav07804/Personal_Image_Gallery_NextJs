'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, Save, FileText, AlertCircle, Sparkles, Check, Clock, Shield, Zap } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useToast } from '@/context/ToastContext'

export const TrialModal = ({ isOpen, onClose, onActivate }) => {
  const [activating, setActivating] = useState(false)

  const handleActivate = async () => {
    setActivating(true)
    try {
      await onActivate()
    } finally {
      setActivating(false)
      onClose()
    }
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <motion.div
           initial={{ opacity: 0 }}
           animate={{ opacity: 1 }}
           exit={{ opacity: 0 }}
           className="absolute inset-0 bg-indigo-950/80 backdrop-blur-md"
           onClick={onClose}
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="relative w-full max-w-lg bg-white rounded-[3rem] shadow-[0_32px_64px_-16px_rgba(79,70,229,0.4)] overflow-hidden border border-indigo-100"
        >
          {/* Header Graphic */}
          <div className="h-48 bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-700 relative overflow-hidden flex items-center justify-center">
             <div className="absolute inset-0 opacity-20">
                <div className="absolute -top-10 -left-10 w-40 h-40 bg-white rounded-full blur-3xl animate-pulse"></div>
                <div className="absolute top-20 right-0 w-60 h-60 bg-indigo-400 rounded-full blur-[100px] animate-pulse delay-700"></div>
             </div>
             
             <motion.div 
               animate={{ y: [0, -10, 0], rotate: [0, 5, 0] }}
               transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
               className="w-24 h-24 bg-white/20 backdrop-blur-xl rounded-[2rem] flex items-center justify-center text-white border border-white/30 shadow-2xl z-10"
             >
                <Zap size={48} fill="currentColor" />
             </motion.div>

             <button 
               onClick={onClose}
               className="absolute top-6 right-6 p-2 bg-black/10 hover:bg-black/20 text-white rounded-xl transition-all z-20"
             >
                <X size={20} />
             </button>
          </div>

          <div className="p-8 sm:p-10 text-center">
            <h2 className="text-3xl font-black text-slate-900 tracking-tight mb-2">Want to Become Demo Admin?</h2>
            <p className="text-slate-500 font-medium mb-8">Unlock unlimited uploads and premium features for 1 hour.</p>

            <div className="space-y-4 mb-10">
               <BenefitItem icon={<Check size={16} />} text="Unlimited image uploads for 60 minutes" />
               <BenefitItem icon={<Check size={16} />} text="Temporary Premium Admin Badge" />
               <BenefitItem icon={<Check size={16} />} text="Full system control experience" />
               <BenefitItem icon={<Clock size={16} />} text="Reverts automatically after 1 hour" />
            </div>

            <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 mb-8 flex items-start gap-3 text-left">
               <AlertCircle className="text-amber-500 mt-0.5 flex-shrink-0" size={18} />
               <p className="text-[11px] text-amber-700 leading-relaxed font-bold uppercase tracking-wider">
                 Important: All images uploaded during this 1-hour trial will be permanently deleted when the session expires.
               </p>
            </div>

            <button
              onClick={handleActivate}
              disabled={activating}
              className="w-full py-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-lg tracking-tight transition-all shadow-xl shadow-indigo-200 flex items-center justify-center gap-3 group relative overflow-hidden"
            >
              {activating ? (
                <span className="animate-spin h-6 w-6 border-4 border-white/30 border-t-white rounded-full"></span>
              ) : (
                <>
                  <Sparkles size={20} className="group-hover:animate-spin" />
                  Activate 1-Hour Demo Admin
                </>
              )}
              {/* Shine effect */}
              <motion.div
                animate={{ x: [-500, 500] }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12"
              />
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}

const BenefitItem = ({ icon, text }) => (
  <div className="flex items-center gap-3 text-slate-700 font-bold text-sm">
    <div className="w-6 h-6 bg-emerald-100 text-emerald-600 rounded-lg flex items-center justify-center flex-shrink-0">
      {icon}
    </div>
    <span className="tracking-tight">{text}</span>
  </div>
)

export const EditModal = ({ isOpen, onClose, image, onUpdateSuccess }) => {
  const { addToast } = useToast()
  const [title, setTitle] = useState(image?.title || '')
  const [description, setDescription] = useState(image?.description || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const handleUpdate = async () => {
    setSaving(true)
    setError(null)

    try {
      const { error: updateError } = await supabase
        .from('images')
        .update({ title, description })
        .eq('id', image.id)

      if (updateError) throw updateError
      
      addToast('Image updated successfully!', 'success')
      onUpdateSuccess({ ...image, title, description })
      onClose()
    } catch (err) {
      console.error('Update error:', err)
      setError(err.message || 'Failed to update image.')
      addToast('Update failed', 'error')
    } finally {
      setSaving(false)
    }
  }

  if (!isOpen || !image) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
        />
        
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">Edit Details</h2>
            <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl text-slate-400">
              <X size={20} />
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div className="rounded-2xl overflow-hidden aspect-video bg-slate-100 border border-slate-200 mb-2">
              <img src={image.url} alt={image.title} className="w-full h-full object-cover" />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1 text-tighter">Image Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1 text-tighter">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-medium resize-none"
              />
            </div>

            {error && (
              <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 text-sm font-medium">
                <AlertCircle size={18} />
                {error}
              </div>
            )}
          </div>

          <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-3 border border-slate-200 text-slate-700 font-bold rounded-xl hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              onClick={handleUpdate}
              disabled={saving}
              className="flex-1 px-4 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-100"
            >
              {saving ? <span className="animate-spin h-5 w-5 border-2 border-white/30 border-t-white rounded-full"></span> : <Save size={18} />}
              Update
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}

export const EmptyState = ({ onUploadClick }) => (
  <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
    <div className="w-24 h-24 bg-slate-100 rounded-[2.5rem] flex items-center justify-center text-slate-300 transform rotate-6 mb-8 border border-slate-200">
      <FileText size={40} />
    </div>
    <h3 className="text-3xl font-bold text-slate-900 mb-3 tracking-tight">Your gallery is empty</h3>
    <p className="text-slate-500 max-w-xs mx-auto mb-8 font-medium">
      Start preserving your favorite moments by uploading your first image.
    </p>
    <button
      onClick={onUploadClick}
      className="px-8 py-4 bg-slate-900 text-white font-bold rounded-2xl hover:bg-slate-800 transition-all shadow-xl shadow-slate-200 flex items-center gap-2 group"
    >
      <Save size={18} className="group-hover:-translate-y-0.5 transition-transform" />
      Upload First Image
    </button>
  </div>
)
