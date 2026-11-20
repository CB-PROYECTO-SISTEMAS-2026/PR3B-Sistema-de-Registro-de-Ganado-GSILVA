import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

const PICKER_TYPES = new Set([
  "date",
  "datetime-local",
  "time",
  "month",
  "week",
])

function openNativePicker(input: HTMLInputElement) {
  if (input.disabled || input.readOnly) return
  if (typeof input.showPicker !== "function") return
  try {
    input.showPicker()
  } catch {
    // Algunos navegadores rechazan showPicker fuera de un gesto válido
  }
}

function Input({
  className,
  type,
  onClick,
  ...props
}: React.ComponentProps<"input">) {
  const isPicker = Boolean(type && PICKER_TYPES.has(type))

  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        isPicker && "cursor-pointer",
        className
      )}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || !isPicker) return
        openNativePicker(event.currentTarget)
      }}
      {...props}
    />
  )
}

export { Input }
