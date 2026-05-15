'use client'

import React, { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, Upload, FileImage, CheckCircle, AlertCircle, Loader2 } from 'lucide-react'
import imageCompression from 'browser-image-compression'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { canUpload, isDemoAdminActive } from '@/lib/adminUtils'
import { TrialModal } from './Modals'

export const UploadModal = ({ isOpen, onClose, onUploadSuccess, imageCount }) => {
  const { user, isAdmin, demoAdminExpiresAt, activateDemoAdmin } = useAuth()
  const { addToast } = useToast()
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [showTrialOffer, setShowTrialOffer] = useState(false)

  const handleFileChange = useCallback((e) => {
    const selectedFile = e.target.files[0]
    if (selectedFile) {
      if (!selectedFile.type.startsWith('image/')) {
        setError('Please select an image file.')
        return
      }
      setFile(selectedFile)
      setPreview(URL.createObjectURL(selectedFile))
      setError(null)
      setTitle(selectedFile.name.split('.')[0])
    }
  }, [])

  const handleClose = useCallback(() => {
    setFile(null)
    setPreview(null)
    setTitle('')
    setDescription('')
    setProgress(0)
    setError(null)
    onClose()
  }, [onClose])

  const handleUpload = useCallback(async () => {
    if (!file || !user) return

    // Limit check for normal users
    if (!canUpload(imageCount, isAdmin, demoAdminExpiresAt)) {
      setShowTrialOffer(true)
      return
    }

    setUploading(true)
    setProgress(10)

    try {
      // 1. Compress image
      const options = {
        maxSizeMB: 1,
        maxWidthOrHeight: 1920,
        useWebWorker: true,
      }
      setProgress(20)
      const compressedFile = await imageCompression(file, options)
      setProgress(40)

      // 2. Upload to Storage
      const fileExt = file.name.split('.').pop()
      const randomId = Math.random().toString(36).substring(2)
      const fileName = `${randomId}-${Date.now()}.${fileExt}`
      const filePath = `${user.id}/${fileName}`

      const { data: storageData, error: storageError } = await supabase.storage
        .from('images')
        .upload(filePath, compressedFile, {
          cacheControl: '3600',
          upsert: false,
        })

      if (storageError) throw storageError
      setProgress(70)

      // 3. Get Public URL
      const { data: { publicUrl } } = supabase.storage
        .from('images')
        .getPublicUrl(filePath)

      // 4. Save to Database
      const isDemoUpload = isDemoAdminActive(demoAdminExpiresAt) && !isAdmin

      const { error: dbError } = await supabase
        .from('images')
        .insert([
          {
            user_id: user.id,
            url: publicUrl,
            storage_path: filePath,
            title: title || 'Untitled',
            description: description,
            size: compressedFile.size,
            mime_type: compressedFile.type,
            is_demo: isDemoUpload, // We add this field to identify demo images
          },
        ])

      if (dbError) throw dbError

      setProgress(100)
      addToast('Image uploaded successfully!', 'success')
      onUploadSuccess()
      handleClose()
    } catch (err) {
      console.error('Upload error:', err)
      setError(err.message || 'Failed to upload image.')
      addToast(err.message || 'Upload failed', 'error')
    } finally {
      setUploading(false)
    }
  }, [file, user, isAdmin, demoAdminExpiresAt, title, description, imageCount, addToast, onUploadSuccess, handleClose])

  const handleActivateTrial = useCallback(async () => {
    try {
      await activateDemoAdmin()
      addToast('Trial Activated! You can now upload unlimited images for 1 hour.', 'success')
      setShowTrialOffer(false)
    } catch (err) {
      addToast('Failed to activate trial.', 'error')
    }
  }, [activateDemoAdmin, addToast])

  if (!isOpen) return null

  return (
    <>
      <AnimatePresence>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 h-[100dvh]">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        />
        
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-full"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">Upload Image</h2>
            <button
              onClick={handleClose}
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-400 hover:text-slate-600"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Dropzone / Preview */}
            {!preview ? (
              <label 
                className="group relative flex flex-col items-center justify-center w-full h-64 border-2 border-dashed border-slate-200 rounded-2xl hover:border-indigo-400 hover:bg-indigo-50/30 transition-all cursor-pointer"
              >
                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                  <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 group-hover:bg-white group-hover:text-indigo-600 group-hover:rotate-6 transition-all mb-4">
                    <Upload size={32} />
                  </div>
                  <p className="mb-2 text-sm text-slate-900 font-bold">Click to upload or drag and drop</p>
                  <p className="text-xs text-slate-500 font-medium">SVG, PNG, JPG or GIF (max. 10MB)</p>
                </div>
                <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
              </label>
            ) : (
              <div className="space-y-4">
                <div className="relative group rounded-2xl overflow-hidden aspect-video bg-slate-100 border border-slate-200">
                  <img src={preview} alt="Preview" className="w-full h-full object-contain" />
                  <button
                    onClick={() => { setFile(null); setPreview(null); }}
                    className="absolute top-2 right-2 p-1.5 bg-white/90 text-red-500 rounded-lg shadow-sm hover:bg-white opacity-0 group-hover:opacity-100 transition-all"
                  >
                    <X size={16} />
                  </button>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Title</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Summer Vacation"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Description (Optional)</label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Tell more about this moment..."
                      rows={3}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-medium resize-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 text-sm font-medium">
                <AlertCircle size={18} className="flex-shrink-0" />
                {error}
              </div>
            )}
          </div>

          {/* Footer / Progress */}
          <div className="p-6 border-t border-slate-100 bg-slate-50/50">
            {uploading ? (
              <div className="space-y-3">
                <div className="flex justify-between text-xs font-bold text-slate-500 uppercase tracking-tighter">
                  <span>Uploading to cloud...</span>
                  <span>{progress}%</span>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    className="h-full bg-indigo-600"
                  />
                </div>
              </div>
            ) : (
              <div className="flex gap-3">
                <button
                  onClick={handleClose}
                  className="flex-1 px-4 py-3 border border-slate-200 text-slate-700 font-bold rounded-xl hover:bg-slate-100 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpload}
                  disabled={!file}
                  className="flex-1 px-4 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-indigo-100 flex items-center justify-center gap-2"
                >
                  Confirm Upload
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
      </AnimatePresence>

      <TrialModal 
        isOpen={showTrialOffer} 
        onClose={() => setShowTrialOffer(false)} 
        onActivate={handleActivateTrial} 
      />
    </>
  )
}
