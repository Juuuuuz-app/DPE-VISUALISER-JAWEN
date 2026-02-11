import * as React from 'react'

export function ScrollArea(props: React.HTMLAttributes<HTMLDivElement>) {
  const { className = '', ...rest } = props
  return <div className={`overflow-y-auto ${className}`} {...rest} />
}
