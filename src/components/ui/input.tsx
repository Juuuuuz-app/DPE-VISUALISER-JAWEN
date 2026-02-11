import * as React from 'react'

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={`h-10 w-full rounded-2xl border bg-white px-3 text-sm shadow-sm outline-none focus:ring-2 focus:ring-blue-500 ${className || ''}`}
        {...props}
      />
    )
  }
)
Input.displayName = 'Input'
