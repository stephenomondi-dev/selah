import React from 'react'
import { X } from 'lucide-react'

interface ConfirmModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  variant?: 'danger' | 'primary'
  theme: 'night' | 'day'
}

const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger',
  theme,
}) => {
  if (!isOpen) return null

  const bgColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
  const borderColor = theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'
  const textColor = theme === 'night' ? 'text-night-text' : 'text-day-ink'
  const mutedColor = theme === 'night' ? 'text-night-muted' : 'text-day-sage'
  const goldColor = theme === 'night' ? 'text-night-gold' : 'text-day-gold'

  const confirmButtonClass = variant === 'danger'
    ? 'bg-red-600 hover:bg-red-700 text-white'
    : `bg-night-gold dark:bg-night-gold bg-day-gold text-white hover:opacity-90`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className={`${bgColor} ${textColor} w-full max-w-md rounded-2xl shadow-xl border ${borderColor}`}>
        <div className="flex items-center justify-between p-4 border-b border-night-muted/10">
          <h3 className={`font-display text-lg font-semibold ${goldColor}`}>{title}</h3>
          <button
            onClick={onClose}
            className={`p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-4">
          <p className={`text-sm ${mutedColor} mb-6`}>{message}</p>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              className={`flex-1 p-3 rounded-lg border ${borderColor} ${mutedColor} hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
            >
              {cancelText}
            </button>
            <button
              onClick={() => {
                onConfirm()
                onClose()
              }}
              className={`flex-1 p-3 rounded-lg ${confirmButtonClass} transition-colors`}
            >
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ConfirmModal
