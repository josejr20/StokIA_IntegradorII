import * as React from "react"

import { cn } from "@/lib/utils"

function Skeleton({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  )
}

interface TableSkeletonRowsProps {
  columns: number
  rows?: number
  rowClassName?: string
  cellClassName?: string
  widths?: number[]
}

function TableSkeletonRows({
  columns,
  rows = 5,
  rowClassName,
  cellClassName,
  widths,
}: TableSkeletonRowsProps) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <tr
          key={rowIndex}
          className={cn("border-b transition-colors", rowClassName)}
          aria-hidden="true"
        >
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <td
              key={columnIndex}
              className={cn("p-3 align-middle", cellClassName)}
            >
              <Skeleton
                className={cn(
                  "h-4",
                  widths?.[columnIndex] ? `w-${widths[columnIndex]}` : "w-4/5",
                )}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

export { Skeleton, TableSkeletonRows }
