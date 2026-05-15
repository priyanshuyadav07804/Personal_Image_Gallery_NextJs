'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { 
  Shield, 
  Users, 
  Image as ImageIcon, 
  Search, 
  Trash2, 
  Edit3, 
  ExternalLink, 
  ChevronRight,
  TrendingUp,
  Clock,
  Filter,
  User as UserIcon,
  AlertCircle,
  Loader2,
  Database,
  BarChart3,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Download,
  Settings,
  MoreVertical,
  LayoutGrid,
  List as ListIcon,
  Zap,
  Calendar,
  Layers,
  History,
  Lock,
  Globe,
  Sparkles
} from 'lucide-react'
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell
} from 'recharts'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { Navbar } from '@/components/Navbar'
import { useToast } from '@/context/ToastContext'
import { EditModal } from '@/components/Modals'
import Link from 'next/link'
import { isAdmin as checkIsAdmin } from '@/lib/adminUtils'

const TABS = [
  { id: 'overview', label: 'Overview', icon: <Activity size={18} /> },
  { id: 'users', label: 'User Hub', icon: <Users size={18} /> },
  { id: 'images', label: 'Asset Library', icon: <ImageIcon size={18} /> },
  { id: 'analytics', label: 'Insights', icon: <BarChart3 size={18} /> },
  { id: 'demo', label: 'Demo Monitor', icon: <Zap size={18} /> },
]

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#3b82f6', '#ec4899', '#8b5cf6']

export default function AdminDashboard() {
  const { user, loading: authLoading, isAdmin } = useAuth()
  const { addToast } = useToast()
  
  const [activeTab, setActiveTab] = useState('overview')
  const [images, setImages] = useState([])
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({
    totalImages: 0,
    totalUsers: 0,
    recentUploads: 0,
    totalStorage: 0,
    todayUploads: 0,
    demoAdminsCount: 0,
    userStats: [],
    dailyData: [],
    mimeData: []
  })
  
  const [searchQuery, setSearchQuery] = useState('')
  const [editingImage, setEditingImage] = useState(null)
  const [isDeleting, setIsDeleting] = useState(null)
  const [viewMode, setViewMode] = useState('table') // 'table' or 'grid'
  const [selectedImages, setSelectedImages] = useState([])
  const [filterRole, setFilterRole] = useState('all')

  const fetchAllData = useCallback(async () => {
    if (!isAdmin) return
    
    setLoading(true)
    try {
      // 1. Fetch all registered users from the secure admin API
      const { data: { session } } = await supabase.auth.getSession()
      
      const usersResponse = await fetch('/api/admin/users', {
        headers: {
          'Authorization': `Bearer ${session?.access_token}`
        }
      })
      
      if (!usersResponse.ok) {
        console.warn('Failed to fetch users from admin API');
      }
      
      const allAuthUsers = usersResponse.ok ? await usersResponse.json() : []

      // 2. Fetch all images across the entire platform
      const { data: allImages, error: imagesError } = await supabase
        .from('images')
        .select('*')
        .order('created_at', { ascending: false })
      
      if (imagesError) throw imagesError
      
      setImages(allImages || [])
      
      const now = new Date()
      const startOfDay = new Date(now.setHours(0,0,0,0))
      const oneDayAgo = new Date(Date.now() - (24 * 60 * 60 * 1000))
      
      // Basic Aggregations
      const totalSize = allImages.reduce((acc, img) => acc + (img.size || 0), 0)
      const today = allImages.filter(img => new Date(img.created_at) > startOfDay)
      
      // Initialize User mapping with all profiles if available
      const userMap = {}
      
      // Seed the map with all known auth users first
      if (allAuthUsers && allAuthUsers.length > 0) {
        allAuthUsers.forEach(u => {
          userMap[u.id] = {
            id: u.id,
            email: u.email,
            full_name: u.full_name,
            avatar_url: u.avatar_url,
            created_at: u.created_at,
            last_sign_in_at: u.last_sign_in_at,
            count: 0,
            size: 0,
            lastUpload: null,
            isDemo: false
          }
        })
      }

      // Merge image data into user mapping to catch users who might not be in profiles 
      // or to update stats for those who are
      allImages.forEach(img => {
        if (!userMap[img.user_id]) {
          userMap[img.user_id] = {
            id: img.user_id,
            email: null,
            full_name: null,
            avatar_url: null,
            count: 0,
            size: 0,
            lastUpload: img.created_at,
            isDemo: img.is_demo || false
          }
        }
        
        userMap[img.user_id].count++
        userMap[img.user_id].size += (img.size || 0)
        // If image is marked as demo, track it (useful for demo admins)
        userMap[img.user_id].isDemo = userMap[img.user_id].isDemo || img.is_demo || false
        
        if (!userMap[img.user_id].lastUpload || new Date(img.created_at) > new Date(userMap[img.user_id].lastUpload)) {
            userMap[img.user_id].lastUpload = img.created_at
        }
      })

      const userStatsList = Object.values(userMap).sort((a, b) => b.count - a.count)
      const demoAdmins = userStatsList.filter(u => u.isDemo).length

      // Chart Data: Daily Uploads (Last 7 days)
      const dailyMap = {}
      for (let i = 6; i >= 0; i--) {
        const d = new Date()
        d.setDate(d.getDate() - i)
        const dateStr = d.toLocaleDateString('en-US', { weekday: 'short' })
        dailyMap[dateStr] = 0
      }

      allImages.forEach(img => {
        const dateStr = new Date(img.created_at).toLocaleDateString('en-US', { weekday: 'short' })
        if (dailyMap[dateStr] !== undefined) {
          dailyMap[dateStr]++
        }
      })

      const dailyData = Object.entries(dailyMap).map(([name, uploads]) => ({ name, uploads }))

      // Chart Data: Mime Types
      const mimeMap = allImages.reduce((acc, img) => {
        const key = img.mime_type?.split('/')[1] || 'other'
        acc[key] = (acc[key] || 0) + 1
        return acc
      }, {})
      const mimeData = Object.entries(mimeMap).map(([name, value]) => ({ name, value }))

      setStats({
        totalImages: allImages.length,
        totalUsers: userStatsList.length,
        recentUploads: allImages.filter(img => new Date(img.created_at) > oneDayAgo).length,
        totalStorage: totalSize,
        todayUploads: today.length,
        demoAdminsCount: demoAdmins,
        userStats: userStatsList,
        dailyData,
        mimeData
      })
      
    } catch (err) {
      console.error('Admin fetch error:', err)
      addToast('Failed to sync master data.', 'error')
    } finally {
      setLoading(false)
    }
  }, [isAdmin, addToast])

  useEffect(() => {
    const fetchOnLoad = async () => {
      if (!authLoading && isAdmin) {
        await fetchAllData()
      }
    }
    fetchOnLoad()
  }, [authLoading, isAdmin, fetchAllData])

  const formatSize = (bytes) => {
    if (!bytes) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const handleDelete = async (image) => {
    if (!confirm('Destroy this asset permanently?')) return
    setIsDeleting(image.id)
    try {
      await supabase.storage.from('images').remove([image.storage_path])
      const { error } = await supabase.from('images').delete().eq('id', image.id)
      if (error) throw error
      addToast('Asset destroyed.', 'success')
      setImages(prev => prev.filter(img => img.id !== image.id))
      fetchAllData()
    } catch (err) {
      addToast('Destruction failed.', 'error')
    } finally {
      setIsDeleting(null)
    }
  }

  const handleBulkDelete = async () => {
    if (!selectedImages.length) return
    if (!confirm(`Delete ${selectedImages.length} selected assets?`)) return
    
    setLoading(true)
    try {
      const imagesToDelete = images.filter(img => selectedImages.includes(img.id))
      const paths = imagesToDelete.map(img => img.storage_path)
      
      await supabase.storage.from('images').remove(paths)
      await supabase.from('images').delete().in('id', selectedImages)
      
      addToast(`${selectedImages.length} assets removed.`, 'success')
      setSelectedImages([])
      fetchAllData()
    } catch (err) {
      addToast('Bulk operation failed.', 'error')
    } finally {
      setLoading(false)
    }
  }

  const toggleSelect = (id) => {
    setSelectedImages(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    )
  }

  const filteredImages = useMemo(() => {
    const searchStr = searchQuery.toLowerCase()
    return images.filter(img => 
      !searchQuery || 
      img.title?.toLowerCase().includes(searchStr) || 
      img.user_id?.toLowerCase().includes(searchStr) ||
      img.description?.toLowerCase().includes(searchStr)
    )
  }, [images, searchQuery])

  const filteredUsers = useMemo(() => {
    return stats.userStats.filter(u => {
      const roleMatch = filterRole === 'all' || 
                       (filterRole === 'demo' && u.isDemo) || 
                       (filterRole === 'admin' && checkIsAdmin(u.email)) || 
                       (filterRole === 'normal' && !u.isDemo && !checkIsAdmin(u.email))
      
      const searchStr = searchQuery.toLowerCase()
      const searchMatch = !searchQuery || 
                         u.id.toLowerCase().includes(searchStr) || 
                         u.email?.toLowerCase().includes(searchStr) || 
                         u.full_name?.toLowerCase().includes(searchStr)
      
      return roleMatch && searchMatch
    })
  }, [stats.userStats, filterRole, searchQuery])

  if (authLoading) return <LoadingScreen />
  if (!isAdmin) return <UnauthorizedScreen />

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar />
      
      <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 py-8 flex flex-col gap-8">
        {/* Modern Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 pb-2 border-b border-slate-200">
           <div>
              <div className="flex items-center gap-3 mb-2">
                 <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-indigo-100">
                    <Shield size={28} />
                 </div>
                 <div>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tighter leading-none">Command Center</h1>
                    <div className="flex items-center gap-2 mt-1">
                       <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                       <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Live System Feed</span>
                    </div>
                 </div>
              </div>
           </div>

           <div className="flex flex-wrap items-center gap-2">
              {TABS.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-bold transition-all ${
                    activeTab === tab.id 
                    ? 'bg-slate-900 text-white shadow-lg shadow-slate-200 scale-105' 
                    : 'bg-white text-slate-500 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                   {tab.icon}
                   {tab.label}
                </button>
              ))}
           </div>
        </div>

        {/* Content Area Rendering Based on Active Tab */}
        <AnimatePresence mode="wait">
           <motion.div
             key={activeTab}
             initial={{ opacity: 0, y: 10 }}
             animate={{ opacity: 1, y: 0 }}
             exit={{ opacity: 0, y: -10 }}
             className="flex-1"
           >
              {activeTab === 'overview' && (
                <OverviewTab 
                  stats={stats} 
                  formatSize={formatSize} 
                  images={images} 
                />
              )}
              {activeTab === 'users' && (
                <UsersTab 
                  users={filteredUsers} 
                  formatSize={formatSize} 
                  filterRole={filterRole} 
                  setFilterRole={setFilterRole} 
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                />
              )}
              {activeTab === 'images' && (
                <ImagesTab 
                  images={filteredImages} 
                  loading={loading}
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  viewMode={viewMode}
                  setViewMode={setViewMode}
                  handleDelete={handleDelete}
                  selectedImages={selectedImages}
                  toggleSelect={toggleSelect}
                  handleBulkDelete={handleBulkDelete}
                  setEditingImage={setEditingImage}
                />
              )}
              {activeTab === 'analytics' && (
                <AnalyticsTab stats={stats} />
              )}
              {activeTab === 'demo' && (
                <DemoMonitorTab stats={stats} users={stats.userStats} images={images} />
              )}
           </motion.div>
        </AnimatePresence>
      </main>

      <EditModal 
        isOpen={!!editingImage}
        image={editingImage}
        onClose={() => setEditingImage(null)}
        onUpdateSuccess={(updated) => {
          setImages(prev => prev.map(img => img.id === updated.id ? updated : img))
          setEditingImage(null)
          fetchAllData()
        }}
      />
    </div>
  )
}

/* --- SUB-COMPONENTS --- */

function OverviewTab({ stats, formatSize, images }) {
  return (
    <div className="space-y-8">
       {/* Highlights */}
       <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <CompactStatCard icon={<ImageIcon size={16} />} color="bg-blue-500" label="Total Assets" value={stats.totalImages} />
          <CompactStatCard icon={<Users size={16} />} color="bg-indigo-500" label="User Base" value={stats.totalUsers} />
          <CompactStatCard icon={<Zap size={16} />} color="bg-amber-500" label="Active Trials" value={stats.demoAdminsCount} />
          <CompactStatCard icon={<Database size={16} />} color="bg-emerald-500" label="Storage" value={formatSize(stats.totalStorage)} />
          <CompactStatCard icon={<TrendingUp size={16} />} color="bg-violet-500" label="Today" value={stats.todayUploads} prefix="+" />
          <CompactStatCard icon={<Calendar size={16} />} color="bg-rose-500" label="24h Activity" value={stats.recentUploads} />
       </div>

       <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Chart */}
          <div className="lg:col-span-2 bg-white rounded-[2.5rem] p-8 border border-slate-200 shadow-sm">
             <div className="flex items-center justify-between mb-8">
                <div>
                  <h3 className="text-xl font-black text-slate-900 tracking-tight">System Velocity</h3>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Asset ingest rate over 7 days</p>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-xl text-xs font-black">
                   <ArrowUpRight size={14} />
                   Recent Pulse
                </div>
             </div>
             
             <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats.dailyData}>
                    <defs>
                      <linearGradient id="colorUploads" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="name" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }} 
                      dy={10}
                    />
                    <YAxis hide />
                    <Tooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontWeight: 800 }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="uploads" 
                      stroke="#4f46e5" 
                      strokeWidth={4} 
                      fillOpacity={1} 
                      fill="url(#colorUploads)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
             </div>
          </div>

          {/* Activity Feed */}
          <div className="bg-white rounded-[2.5rem] p-8 border border-slate-200 shadow-sm flex flex-col h-full">
             <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-slate-900">Recent Pulse</h3>
                <Activity className="text-slate-200" size={20} />
             </div>
             <div className="space-y-6 flex-1">
                {images.slice(0, 5).map((img, i) => (
                  <div key={img.id} className="flex gap-4 group">
                     <div className="relative">
                        <div className="w-10 h-10 rounded-xl bg-slate-100 overflow-hidden border border-slate-200 shadow-sm group-hover:scale-110 transition-transform">
                          <img src={img.url} className="w-full h-full object-cover" alt="" />
                        </div>
                        {i < 4 && <div className="absolute top-10 left-1/2 -translate-x-1/2 w-px h-8 bg-slate-100"></div>}
                     </div>
                     <div className="flex-1">
                        <p className="text-xs font-bold text-slate-900 line-clamp-1">{img.title || 'Untitled Asset'}</p>
                        <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                          Uploaded by <span className="text-indigo-600 font-bold font-mono">{img.user_id.substring(0, 8)}...</span>
                        </p>
                        <p className="text-[9px] text-slate-300 font-bold uppercase mt-1">
                          {new Date(img.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                     </div>
                  </div>
                ))}
             </div>
             <button className="mt-8 py-3 w-full border border-slate-200 rounded-2xl text-[10px] font-black text-slate-500 uppercase tracking-widest hover:bg-slate-50 transition-all">
                View All Activity
             </button>
          </div>
       </div>
    </div>
  )
}

function UsersTab({ users, formatSize, filterRole, setFilterRole, searchQuery, setSearchQuery }) {
  return (
    <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden flex flex-col min-h-[600px]">
       <div className="p-8 border-b border-slate-100 flex flex-col xl:flex-row justify-between items-center gap-6">
          <div>
             <h3 className="text-xl font-black text-slate-900 tracking-tight">Active User Base</h3>
             <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Manage system participants and permissions</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
             <div className="relative flex-1 xl:w-64">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input 
                  type="text" 
                  placeholder="Search by ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all"
                />
             </div>
             <select 
               value={filterRole}
               onChange={(e) => setFilterRole(e.target.value)}
               className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold text-slate-600 outline-none focus:ring-2 focus:ring-indigo-500/20"
             >
                <option value="all">Every Role</option>
                <option value="admin">Main Admins</option>
                <option value="demo">Demo Trials</option>
                <option value="normal">Normal Base</option>
             </select>
          </div>
       </div>

       <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
             <thead>
                <tr className="bg-slate-50/50">
                   <th className="px-8 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Member Profile</th>
                   <th className="px-8 py-5 text-xs font-black text-slate-400 uppercase tracking-widest text-center">Join Date</th>
                   <th className="px-8 py-5 text-xs font-black text-slate-400 uppercase tracking-widest text-center">Status</th>
                   <th className="px-8 py-5 text-xs font-black text-slate-400 uppercase tracking-widest text-center">Asset Count</th>
                   <th className="px-8 py-5 text-xs font-black text-slate-400 uppercase tracking-widest text-center">Data Footprint</th>
                   <th className="px-8 py-5 text-xs font-black text-slate-400 uppercase tracking-widest text-right">Last Interaction</th>
                   <th className="px-8 py-5 text-xs font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                </tr>
             </thead>
             <tbody className="divide-y divide-slate-100">
                {users.map(u => (
                  <tr key={u.id} className="hover:bg-slate-50/50 transition-colors group">
                     <td className="px-8 py-6">
                        <div className="flex items-center gap-4">
                           <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 shadow-sm overflow-hidden border border-slate-100">
                              {u.avatar_url ? (
                                <img src={u.avatar_url} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                              ) : (
                                <UserIcon size={20} />
                              )}
                           </div>
                           <div className="flex flex-col">
                              <span className="text-sm font-black text-slate-900 line-clamp-1">{u.full_name || 'Anonymous User'}</span>
                              <span className="text-[10px] font-bold text-slate-400 font-mono truncate max-w-[150px]">{u.email || u.id}</span>
                              <RoleBadge isDemo={u.isDemo} email={u.email} />
                           </div>
                        </div>
                     </td>
                     <td className="px-8 py-6 text-center">
                        <div className="flex flex-col items-center">
                           <span className="text-sm font-black text-slate-800">{u.created_at ? new Date(u.created_at).toLocaleDateString() : 'Unknown'}</span>
                           <span className="text-[10px] text-slate-400 font-medium">Verified</span>
                        </div>
                     </td>
                     <td className="px-8 py-6 text-center">
                        <span className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-[10px] font-black uppercase tracking-widest">Active</span>
                     </td>
                     <td className="px-8 py-6 text-center">
                        <span className="text-sm font-black text-slate-900">{u.count}</span>
                        <span className="text-[10px] text-slate-400 font-bold ml-1">items</span>
                     </td>
                     <td className="px-8 py-6 text-center">
                        <span className="text-sm font-bold text-slate-600">{formatSize(u.size)}</span>
                     </td>
                     <td className="px-8 py-6 text-right">
                        <div className="flex flex-col items-end">
                           <span className="text-xs font-bold text-slate-900">{u.lastUpload ? new Date(u.lastUpload).toLocaleDateString() : 'Never'}</span>
                           {u.lastUpload && (
                             <span className="text-[10px] text-slate-400">{new Date(u.lastUpload).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                           )}
                        </div>
                     </td>
                     <td className="px-8 py-6 text-right">
                        <button className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-xl border border-transparent hover:border-slate-100 shadow-sm transition-all">
                           <MoreVertical size={18} />
                        </button>
                     </td>
                  </tr>
                ))}
             </tbody>
          </table>
       </div>
    </div>
  )
}

function ImagesTab({ images, loading, searchQuery, setSearchQuery, viewMode, setViewMode, handleDelete, selectedImages, toggleSelect, handleBulkDelete, setEditingImage }) {
  return (
    <div className="space-y-6">
       <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 bg-white p-6 rounded-[2rem] border border-slate-200">
          <div className="flex items-center gap-4 w-full xl:w-auto">
             <div className="relative flex-1 xl:w-96">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input 
                  type="text" 
                  placeholder="Search assets by title or owner ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-sm focus:ring-2 focus:ring-indigo-500/10 outline-none transition-all"
                />
             </div>
             
             <div className="flex bg-slate-100 p-1 rounded-2xl">
                <button 
                  onClick={() => setViewMode('table')}
                  className={`p-2 rounded-xl transition-all ${viewMode === 'table' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                >
                   <ListIcon size={18} />
                </button>
                <button 
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-xl transition-all ${viewMode === 'grid' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                >
                   <LayoutGrid size={18} />
                </button>
             </div>
          </div>

          <div className="flex items-center gap-3">
             {selectedImages.length > 0 && (
               <motion.button
                 initial={{ opacity: 0, scale: 0.9 }}
                 animate={{ opacity: 1, scale: 1 }}
                 onClick={handleBulkDelete}
                 className="flex items-center gap-2 px-5 py-3 bg-red-50 text-red-600 rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-red-100 transition-all border border-red-100"
               >
                  <Trash2 size={16} />
                  Destroy {selectedImages.length} Selection
               </motion.button>
             )}
             <button className="flex items-center gap-2 px-5 py-3 bg-slate-900 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg shadow-slate-200">
                <Download size={16} />
                Export Data
             </button>
          </div>
       </div>

       {viewMode === 'table' ? (
         <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
               <table className="w-full text-left border-collapse">
                  <thead>
                     <tr className="bg-slate-50/50">
                        <th className="px-8 py-5 w-12">
                           <input 
                             type="checkbox" 
                             className="w-4 h-4 rounded-md border-slate-300 text-indigo-600 focus:ring-indigo-500"
                             onChange={(e) => {
                               if (e.target.checked) setSelectedImages(images.map(img => img.id))
                               else setSelectedImages([])
                             }}
                           />
                        </th>
                        <th className="px-8 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Asset</th>
                        <th className="px-8 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Meta Info</th>
                        <th className="px-8 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Origin</th>
                        <th className="px-8 py-5 text-xs font-black text-slate-400 uppercase tracking-widest text-right">Size</th>
                        <th className="px-8 py-5 text-xs font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     {images.map(img => (
                       <tr key={img.id} className={`hover:bg-slate-50/50 transition-colors group ${selectedImages.includes(img.id) ? 'bg-indigo-50/30' : ''}`}>
                          <td className="px-8 py-6">
                             <input 
                               type="checkbox" 
                               checked={selectedImages.includes(img.id)}
                               onChange={() => toggleSelect(img.id)}
                               className="w-4 h-4 rounded-md border-slate-200 text-indigo-600 focus:ring-indigo-500"
                             />
                          </td>
                          <td className="px-8 py-6">
                             <div className="w-16 h-12 rounded-xl bg-slate-100 overflow-hidden border border-slate-200 cursor-pointer shadow-sm group-hover:scale-110 transition-transform" onClick={() => window.open(img.url, '_blank')}>
                                <img src={img.url} className="w-full h-full object-cover" alt="" />
                             </div>
                          </td>
                          <td className="px-8 py-6">
                             <div className="flex flex-col max-w-[200px]">
                                <span className="text-sm font-black text-slate-900 truncate">{img.title || 'Untitled Asset'}</span>
                                <span className="text-[10px] text-slate-400 font-bold line-clamp-1">{img.description || 'No description available'}</span>
                             </div>
                          </td>
                          <td className="px-8 py-6">
                             <div className="flex items-center gap-2">
                                <div className="w-6 h-6 bg-slate-100 rounded-lg flex items-center justify-center text-slate-400">
                                   <UserIcon size={12} />
                                </div>
                                <span className="text-xs font-bold text-slate-500 font-mono">{img.user_id.substring(0, 8)}...</span>
                                {img.is_demo && (
                                  <span className="text-[8px] font-black bg-amber-100 text-amber-600 px-1.5 py-0.5 rounded-full uppercase tracking-widest">Demo</span>
                                )}
                             </div>
                          </td>
                          <td className="px-8 py-6 text-right font-mono text-[10px] font-bold text-slate-400">
                             {(img.size / 1024).toFixed(1)} KB
                          </td>
                          <td className="px-8 py-6 text-right">
                             <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                <button onClick={() => setEditingImage(img)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-lg border border-transparent hover:border-slate-100 transition-all">
                                   <Edit3 size={16} />
                                </button>
                                <button onClick={() => handleDelete(img)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-white rounded-lg border border-transparent hover:border-slate-100 transition-all">
                                   <Trash2 size={16} />
                                </button>
                             </div>
                          </td>
                       </tr>
                     ))}
                  </tbody>
               </table>
            </div>
         </div>
       ) : (
         <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {images.map(img => (
               <div key={img.id} className={`group relative aspect-square bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-xl transition-all ${selectedImages.includes(img.id) ? 'ring-4 ring-indigo-500 ring-offset-2' : ''}`}>
                  <img src={img.url} className="w-full h-full object-cover" alt="" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity p-3 flex flex-col justify-between">
                     <div className="flex items-center justify-between">
                        <input 
                           type="checkbox" 
                           checked={selectedImages.includes(img.id)}
                           onChange={() => toggleSelect(img.id)}
                           className="w-4 h-4 rounded-md border-white/40 bg-white/20 text-indigo-600"
                        />
                        <button className="text-white hover:text-red-400 transition-colors" onClick={() => handleDelete(img)}>
                           <Trash2 size={16} />
                        </button>
                     </div>
                     <div>
                        <p className="text-[10px] font-bold text-white truncate">{img.title || 'Untitled'}</p>
                        <p className="text-[8px] font-medium text-white/70">{new Date(img.created_at).toLocaleDateString()}</p>
                     </div>
                  </div>
               </div>
            ))}
         </div>
       )}
    </div>
  )
}

function AnalyticsTab({ stats }) {
  return (
    <div className="space-y-8 pb-12">
       <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-[2.5rem] p-8 border border-slate-200 shadow-sm h-[400px] flex flex-col">
             <div className="mb-6">
                <h3 className="font-bold text-slate-900">Upload Trends</h3>
                <p className="text-xs text-slate-400">Content ingestion patterns over the last cycle</p>
             </div>
             <div className="flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.dailyData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} />
                    <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '16px', border: 'none', fontWeight: 800 }} />
                    <Bar dataKey="uploads" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
             </div>
          </div>

          <div className="bg-white rounded-[2.5rem] p-8 border border-slate-200 shadow-sm h-[400px] flex flex-col">
             <div className="mb-6 text-center">
                <h3 className="font-bold text-slate-900">Mime Type Distribution</h3>
                <p className="text-xs text-slate-400">Diversity of media assets in the cloud</p>
             </div>
             <div className="flex-1">
                <ResponsiveContainer width="100%" height="100%">
                   <PieChart>
                      <Pie
                        data={stats.mimeData}
                        cx="50%"
                        cy="50%"
                        innerRadius={80}
                        outerRadius={120}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {stats.mimeData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                   </PieChart>
                </ResponsiveContainer>
             </div>
          </div>
       </div>

       <div className="bg-indigo-600 rounded-[3rem] p-12 text-white relative overflow-hidden flex flex-col md:flex-row items-center gap-12">
          <div className="absolute top-0 right-0 p-8 opacity-10 blur-xl">
             <BarChart3 size={300} />
          </div>
          <div className="flex-1 relative z-10">
             <h2 className="text-4xl font-black tracking-tight mb-6 leading-tight">Advanced Reporting<br />is coming soon.</h2>
             <p className="text-indigo-100 text-lg font-medium opacity-80 mb-8 max-w-lg">
                We are building deeper insights into user behavior, engagement metrics, and storage forecasting to help you scale your platform.
             </p>
             <button className="px-8 py-4 bg-white text-indigo-600 rounded-[1.5rem] font-black text-sm shadow-2xl hover:scale-105 transition-all">
                Check Beta Access
             </button>
          </div>
          <div className="grid grid-cols-2 gap-4 relative z-10">
             <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-6 border border-white/10">
                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200 mb-2">Growth Rate</p>
                <p className="text-3xl font-black">+24.8%</p>
             </div>
             <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-6 border border-white/10">
                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200 mb-2">Efficiency</p>
                <p className="text-3xl font-black">98.2%</p>
             </div>
             <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-6 border border-white/10">
                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200 mb-2">Uptime</p>
                <p className="text-3xl font-black">99.9%</p>
             </div>
             <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-6 border border-white/10">
                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200 mb-2">Errors</p>
                <p className="text-3xl font-black">0.03%</p>
             </div>
          </div>
       </div>
    </div>
  )
}

function DemoMonitorTab({ stats, users, images }) {
  const demoUsers = users.filter(u => u.isDemo)

  return (
    <div className="space-y-8">
       <div className="flex items-center justify-between">
          <div>
            <h3 className="text-2xl font-black text-slate-900 tracking-tight">Demo Trial Hub</h3>
            <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Monitoring temporary premium sessions</p>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-600 rounded-2xl border border-amber-100 text-sm font-black">
             <Zap size={16} fill="currentColor" />
             {demoUsers.length} Active Sessions
          </div>
       </div>

       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {demoUsers.length > 0 ? (
            demoUsers.map(u => (
              <div key={u.id} className="bg-white rounded-[2.5rem] p-8 border border-slate-200 shadow-sm group hover:shadow-xl transition-all relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-125 transition-transform">
                   <Zap size={100} />
                </div>
                <div className="flex items-center gap-4 mb-8">
                   <div className="w-14 h-14 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-500">
                      <UserIcon size={24} />
                   </div>
                   <div>
                      <p className="text-xs font-black text-slate-900 font-mono truncate max-w-[150px]">{u.id}</p>
                      <p className="text-[10px] font-bold text-amber-500 uppercase tracking-widest flex items-center gap-1">
                        <Sparkles size={8} />
                        Active Participant
                      </p>
                   </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-8">
                   <div className="p-4 bg-slate-50 rounded-2xl">
                      <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Uploads</p>
                      <p className="text-xl font-black text-slate-900">{u.count}</p>
                   </div>
                   <div className="p-4 bg-slate-50 rounded-2xl">
                      <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Storage</p>
                      <p className="text-xl font-black text-slate-900">{u.count > 0 ? ((u.size / 1024).toFixed(1) + ' KB') : '0 B'}</p>
                   </div>
                </div>

                <div className="flex items-center gap-2 px-4 py-3 bg-red-50 text-red-600 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-red-100">
                   <Clock size={14} />
                   System Auto-Purge Pending
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full py-20 text-center bg-white rounded-[3rem] border border-dashed border-slate-300">
               <History className="mx-auto text-slate-200 mb-4" size={48} />
               <h3 className="font-bold text-slate-900">No Active Trials</h3>
               <p className="text-slate-400 text-sm max-w-xs mx-auto mt-2">Currently, there are no users experiencing the demo admin trial protocol.</p>
            </div>
          )}
       </div>
    </div>
  )
}

function CompactStatCard({ icon, color, label, value, prefix = '' }) {
  return (
    <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center gap-4">
       <div className={`w-10 h-10 ${color} rounded-xl flex items-center justify-center text-white shadow-lg shadow-slate-100 flex-shrink-0`}>
          {icon}
       </div>
       <div className="min-w-0">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest line-clamp-1">{label}</p>
          <p className="text-lg font-black text-slate-900 tracking-tighter truncate">{prefix}{value}</p>
       </div>
    </div>
  )
}

function RoleBadge({ isDemo, email }) {
  const isAdmin = checkIsAdmin(email)
  
  if (isAdmin) {
    return <span className="text-[9px] font-black text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full uppercase tracking-widest w-fit mt-1">Super Admin</span>
  }
  if (isDemo) {
    return <span className="text-[9px] font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full uppercase tracking-widest w-fit mt-1">Demo Admin</span>
  }
  return <span className="text-[9px] font-black text-slate-500 bg-slate-50 px-2 py-0.5 rounded-full uppercase tracking-widest w-fit mt-1">Normal User</span>
}

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
           <div className="h-16 w-16 rounded-3xl border-2 border-slate-100 bg-white"></div>
           <div className="absolute inset-0 animate-spin flex items-center justify-center">
              <div className="h-4 w-4 bg-indigo-600 rounded-full offset-y-8 shadow-[0_0_20px_#4f46e5]"></div>
           </div>
        </div>
        <span className="text-xs font-bold text-slate-400 uppercase tracking-[0.3em] ml-2">decrypting</span>
      </div>
    </div>
  )
}

function UnauthorizedScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md w-full bg-white rounded-[3rem] p-12 text-center shadow-2xl border border-slate-100">
        <div className="w-20 h-20 bg-red-50 text-red-500 rounded-[2rem] flex items-center justify-center mx-auto mb-8">
           <Lock size={40} />
        </div>
        <h2 className="text-3xl font-black text-slate-900 tracking-tighter mb-4 leading-tight">Access Restricted</h2>
        <p className="text-slate-500 font-medium mb-10 leading-relaxed">
          You don&apos;t have administrative privileges to access this zone. Highly restricted area.
        </p>
        <Link 
          href="/" 
          className="block w-full py-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-[1.5rem] font-bold transition-all shadow-xl shadow-indigo-100"
        >
          Return Home
        </Link>
      </div>
    </div>
  )
}
