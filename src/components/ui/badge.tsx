import * as React from 'react'

export function Badge({ className = '', variant = 'default', ...props }: React.HTMLAttributes<HTMLSpanElement> & { variant?: 'default' | 'secondary' }) {
  const style = variant === 'secondary' ? 'bg-slate-100 text-slate-700' : 'bg-slate-900 text-white'
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${style} ${className}`} {...props} />
}
