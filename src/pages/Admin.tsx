import React, { useState, useEffect } from 'react'
import { Check, Search, Lock, Mail, AlertCircle, Loader2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { getCurrentUser } from '../lib/supabase'
import { supabase } from '../lib/supabase'

interface Account {
  id: string
  email: string
  full_name: string | null
  subscription: string
  subscription_status: string
  credit_balance: number
  created_at: string
  last_sign_in: string | null
  is_suspended: boolean
}

interface Payment {
  id: string
  user_id: string
  user_email: string
  api_ref: string
  transaction_id: string
  amount: number
  currency: string
  status: string
  created_at: string
}

interface AuditLog {
  id: string
  admin_email: string
  action: string
  target_user_id: string
  target_user_email: string
  reason: string | null
  metadata: any
  created_at: string
  email_sent: boolean
  email_message_id: string | null
  email_error: string | null
}

const Admin: React.FC = () => {
  const { theme } = useApp()
  const { showToast } = useToast()
  const [activeTab, setActiveTab] = useState<'accounts' | 'payments' | 'audit'>('accounts')
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(true)
  
  // Data states
  const [accounts, setAccounts] = useState<Account[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([])
  
  // Search/filter states
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  
  // Action modal states
  const [actionModalOpen, setActionModalOpen] = useState(false)
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null)
  const [selectedAction, setSelectedAction] = useState<string>('')
  const [actionReason, setActionReason] = useState('')
  const [actionLoading, setActionLoading] = useState(false)

  const bgColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
  const textColor = theme === 'night' ? 'text-night-text' : 'text-day-ink'
  const mutedColor = theme === 'night' ? 'text-night-muted' : 'text-day-sage'
  const borderColor = theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'
  const inputBg = theme === 'night' ? 'bg-night-bg' : 'bg-day-bg'

  useEffect(() => {
    checkAdminAccess()
  }, [])

  useEffect(() => {
    if (isAdmin) {
      loadAdminData()
    }
  }, [isAdmin, activeTab])

  const checkAdminAccess = async () => {
    try {
      const user = await getCurrentUser()
      if (!user || user.email !== 'stephenomondi1111@gmail.com') {
        setIsAdmin(false)
        return
      }
      setIsAdmin(true)
    } catch (error) {
      console.error('Admin check failed:', error)
      setIsAdmin(false)
    } finally {
      setLoading(false)
    }
  }

  const loadAdminData = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const token = session?.access_token
      if (!token) return

      const API_URL = import.meta.env.VITE_API_URL || 'https://selah-api.evalora-studio.workers.dev'

      if (activeTab === 'accounts') {
        const res = await fetch(`${API_URL}/api/admin/accounts`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
        if (res.ok) {
          const data = await res.json()
          setAccounts(data.accounts || [])
        }
      } else if (activeTab === 'payments') {
        const res = await fetch(`${API_URL}/api/admin/payments`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
        if (res.ok) {
          const data = await res.json()
          setPayments(data.payments || [])
        }
      } else if (activeTab === 'audit') {
        const res = await fetch(`${API_URL}/api/admin/audit-logs`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
        if (res.ok) {
          const data = await res.json()
          setAuditLogs(data.logs || [])
        }
      }
    } catch (error) {
      console.error('Failed to load admin data:', error)
      showToast('error', 'Failed to load data')
    }
  }

  const openActionModal = (account: Account, action: string) => {
    setSelectedAccount(account)
    setSelectedAction(action)
    setActionReason('')
    setActionModalOpen(true)
  }

  const closeActionModal = () => {
    setActionModalOpen(false)
    setSelectedAccount(null)
    setSelectedAction('')
    setActionReason('')
  }

  const executeAction = async () => {
    if (!selectedAccount || !selectedAction) return

    setActionLoading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const token = session?.access_token
      if (!token) throw new Error('Not authenticated')

      const API_URL = import.meta.env.VITE_API_URL || 'https://selah-api.evalora-studio.workers.dev'

      const res = await fetch(`${API_URL}/api/admin/account-action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          user_id: selectedAccount.id,
          action: selectedAction,
          reason: actionReason || null
        })
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Action failed')
      }

      showToast('success', `Action completed${data.email_sent ? ' and email sent' : ''}`)
      closeActionModal()
      loadAdminData()
    } catch (error: any) {
      console.error('Action failed:', error)
      showToast('error', error.message || 'Action failed')
    } finally {
      setActionLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-night-bg flex items-center justify-center">
        <Loader2 size={48} className="animate-spin text-night-gold" />
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-night-bg flex items-center justify-center p-4">
        <div className="text-center">
          <Lock size={48} className="mx-auto mb-4 text-night-gold" />
          <h1 className="text-2xl font-semibold text-night-text mb-2">Access Denied</h1>
          <p className="text-night-muted">You don't have permission to access this page.</p>
        </div>
      </div>
    )
  }

  const getActionLabel = (action: string) => {
    const labels: Record<string, string> = {
      suspend: 'Suspend Account',
      unsuspend: 'Unsuspend Account',
      revoke_sessions: 'Revoke Sessions',
      add_credits: 'Add Credits',
      remove_credits: 'Remove Credits',
      change_tier: 'Change Tier',
      soft_delete: 'Soft Delete',
      hard_delete: 'Hard Delete'
    }
    return labels[action] || action
  }

  return (
    <div className="min-h-screen bg-night-bg p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-display font-semibold text-night-gold mb-2">Admin Portal</h1>
          <p className="text-night-muted">Manage accounts, payments, and audit logs</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          {(['accounts', 'payments', 'audit'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === tab
                  ? 'bg-night-gold text-white'
                  : `${bgColor} ${textColor} hover:bg-night-muted/20`
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* Search & Filter */}
        <div className="flex gap-4 mb-6">
          <div className="flex-1 relative">
            <Search size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-night-muted" />
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pl-10 pr-4 py-2 rounded-lg ${inputBg} ${textColor} border ${borderColor}`}
            />
          </div>
          {activeTab === 'accounts' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`px-4 py-2 rounded-lg ${inputBg} ${textColor} border ${borderColor}`}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="trial">Trial</option>
            </select>
          )}
        </div>

        {/* Content */}
        <div className={`${bgColor} rounded-xl border ${borderColor} overflow-hidden`}>
          {activeTab === 'accounts' && (
            <table className="w-full">
              <thead className={`${bgColor} border-b ${borderColor}`}>
                <tr>
                  <th className="text-left p-4 font-semibold text-night-gold">Email</th>
                  <th className="text-left p-4 font-semibold text-night-gold">Name</th>
                  <th className="text-left p-4 font-semibold text-night-gold">Subscription</th>
                  <th className="text-left p-4 font-semibold text-night-gold">Credits</th>
                  <th className="text-left p-4 font-semibold text-night-gold">Status</th>
                  <th className="text-left p-4 font-semibold text-night-gold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts
                  .filter(a => {
                    const matchesSearch = a.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                         (a.full_name || '').toLowerCase().includes(searchQuery.toLowerCase())
                    const matchesStatus = statusFilter === 'all' ||
                                         (statusFilter === 'suspended' && a.is_suspended) ||
                                         (statusFilter === 'trial' && a.subscription === 'trial') ||
                                         (statusFilter === 'active' && !a.is_suspended && a.subscription !== 'trial')
                    return matchesSearch && matchesStatus
                  })
                  .map((account) => (
                  <tr key={account.id} className="border-b border-night-muted/10 last:border-0">
                    <td className="p-4">{account.email}</td>
                    <td className="p-4">{account.full_name || '-'}</td>
                    <td className="p-4">{account.subscription}</td>
                    <td className="p-4">{account.credit_balance}</td>
                    <td className="p-4">
                      {account.is_suspended ? (
                        <span className="flex items-center gap-1 text-red-400">
                          <Lock size={14} /> Suspended
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-green-400">
                          <Check size={14} /> Active
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="relative">
                        <button
                          onClick={() => openActionModal(account, 'suspend')}
                          className="p-2 hover:bg-night-muted/20 rounded-lg transition-colors"
                          title="Suspend account"
                        >
                          <Lock size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'payments' && (
            <table className="w-full">
              <thead className={`${bgColor} border-b ${borderColor}`}>
                <tr>
                  <th className="text-left p-4 font-semibold text-night-gold">User</th>
                  <th className="text-left p-4 font-semibold text-night-gold">API Ref</th>
                  <th className="text-left p-4 font-semibold text-night-gold">Transaction ID</th>
                  <th className="text-left p-4 font-semibold text-night-gold">Amount</th>
                  <th className="text-left p-4 font-semibold text-night-gold">Status</th>
                  <th className="text-left p-4 font-semibold text-night-gold">Date</th>
                </tr>
              </thead>
              <tbody>
                {payments
                  .filter(p => p.user_email.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((payment) => (
                  <tr key={payment.id} className="border-b border-night-muted/10 last:border-0">
                    <td className="p-4">{payment.user_email}</td>
                    <td className="p-4 font-mono text-xs">{payment.api_ref}</td>
                    <td className="p-4 font-mono text-xs">{payment.transaction_id}</td>
                    <td className="p-4">{payment.amount} {payment.currency}</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded-full text-xs ${
                        payment.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                        payment.status === 'pending' ? 'bg-yellow-500/20 text-yellow-400' :
                        'bg-red-500/20 text-red-400'
                      }`}>
                        {payment.status}
                      </span>
                    </td>
                    <td className="p-4 text-sm text-night-muted">
                      {new Date(payment.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'audit' && (
            <table className="w-full">
              <thead className={`${bgColor} border-b ${borderColor}`}>
                <tr>
                  <th className="text-left p-4 font-semibold text-night-gold">Admin</th>
                  <th className="text-left p-4 font-semibold text-night-gold">Action</th>
                  <th className="text-left p-4 font-semibold text-night-gold">Target User</th>
                  <th className="text-left p-4 font-semibold text-night-gold">Reason</th>
                  <th className="text-left p-4 font-semibold text-night-gold">Email Status</th>
                  <th className="text-left p-4 font-semibold text-night-gold">Date</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs
                  .filter(l => l.target_user_email.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((log) => (
                  <tr key={log.id} className="border-b border-night-muted/10 last:border-0">
                    <td className="p-4">{log.admin_email}</td>
                    <td className="p-4">{log.action}</td>
                    <td className="p-4">{log.target_user_email}</td>
                    <td className="p-4 text-sm text-night-muted">{log.reason || '-'}</td>
                    <td className="p-4">
                      {log.email_sent ? (
                        <span className="flex items-center gap-1 text-green-400">
                          <Mail size={14} /> Sent
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-red-400">
                          <AlertCircle size={14} /> Failed
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-sm text-night-muted">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Action Confirmation Modal */}
      {actionModalOpen && selectedAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className={`${bgColor} ${textColor} rounded-xl p-6 max-w-md w-full border ${borderColor}`}>
            <h2 className="text-xl font-semibold mb-4">{getActionLabel(selectedAction)}</h2>
            <p className="text-sm text-night-muted mb-4">
              Are you sure you want to {selectedAction.replace('_', ' ')} the account for <strong>{selectedAccount.email}</strong>?
            </p>
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">Reason (optional)</label>
              <textarea
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Enter a reason for this action..."
                className={`w-full p-3 rounded-lg ${inputBg} border ${borderColor} resize-none h-24`}
              />
            </div>
            <div className="flex gap-3 justify-end">
              <button
                onClick={closeActionModal}
                disabled={actionLoading}
                className={`px-4 py-2 rounded-lg ${mutedColor} hover:bg-night-muted/20 transition-colors disabled:opacity-50`}
              >
                Cancel
              </button>
              <button
                onClick={executeAction}
                disabled={actionLoading}
                className="px-4 py-2 rounded-lg bg-night-gold text-white hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center gap-2"
              >
                {actionLoading && <Loader2 size={16} className="animate-spin" />}
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Admin
