"use client"

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
} from "react"

import { Trash2, Save, AlertTriangle, Info } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"

type ConfirmationVariant = "danger" | "warning" | "info"

interface ConfirmationOptions {
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  variant?: ConfirmationVariant
}

interface ConfirmationContextType {
  confirm: (options: ConfirmationOptions) => Promise<boolean>
}

const ConfirmationContext = createContext<ConfirmationContextType | undefined>(
  undefined
)

export const useConfirmation = () => {
  const context = useContext(ConfirmationContext)

  if (!context) {
    throw new Error(
      "useConfirmation debe utilizarse dentro de ConfirmationProvider"
    )
  }

  return context
}

export const ConfirmationProvider = ({
  children,
}: {
  children: React.ReactNode
}) => {
  const [isOpen, setIsOpen] = useState(false)

  const [options, setOptions] = useState<ConfirmationOptions | null>(null)

  const [resolver, setResolver] =
    useState<(value: boolean) => void>()

  const confirm = useCallback(
    (options: ConfirmationOptions) => {
      setOptions(options)
      setIsOpen(true)

      return new Promise<boolean>((resolve) => {
        setResolver(() => resolve)
      })
    },
    []
  )

  const handleConfirm = () => {
    resolver?.(true)
    setIsOpen(false)
  }

  const handleCancel = () => {
    resolver?.(false)
    setIsOpen(false)
  }

  const variant = options?.variant || "danger"
  const isDanger = variant === "danger"
  const isInfo = variant === "info"
  const isWarning = variant === "warning"

  return (
    <ConfirmationContext.Provider value={{ confirm }}>
      {children}

      <AnimatePresence>
        {isOpen && options && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 pointer-events-auto">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={handleCancel}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm cursor-pointer"
            />

            {/* Modal Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden border border-gray-100 z-10"
              role="dialog"
              aria-modal="true"
            >
              <div
                className={`
                  relative overflow-hidden px-6 py-6
                  ${
                    isDanger
                      ? "bg-gradient-to-r from-red-50 via-red-50 to-red-100"
                      : isInfo
                      ? "bg-gradient-to-r from-blue-50 via-blue-50 to-indigo-100"
                      : "bg-gradient-to-r from-amber-50 via-amber-50 to-yellow-100"
                  }
                `}
              >
                <div
                  className={`
                    absolute top-0 left-0 w-full h-1.5
                    ${
                      isDanger
                        ? "bg-red-500"
                        : isInfo
                        ? "bg-blue-600"
                        : "bg-[#d4a84b]"
                    }
                  `}
                />

                <div className="flex items-center gap-4">
                  <div
                    className={`
                      relative flex items-center justify-center shrink-0
                      w-14 h-14 rounded-2xl
                      ${
                        isDanger
                          ? "bg-red-100 text-red-600"
                          : isInfo
                          ? "bg-blue-100 text-blue-600"
                          : "bg-amber-100 text-amber-600"
                      }
                    `}
                  >
                    <div
                      className={`
                        absolute inset-0 rounded-2xl blur-md opacity-30
                        ${
                          isDanger
                            ? "bg-red-400"
                            : isInfo
                            ? "bg-blue-400"
                            : "bg-amber-400"
                        }
                      `}
                    />

                    {isDanger ? (
                      <Trash2 className="relative w-7 h-7" />
                    ) : isInfo ? (
                      <Info className="relative w-7 h-7" />
                    ) : options.title.toLowerCase().includes("guardar") ||
                      options.title.toLowerCase().includes("actualizar") ? (
                      <Save className="relative w-7 h-7" />
                    ) : (
                      <AlertTriangle className="relative w-7 h-7" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h2 className="text-lg font-bold text-gray-900 leading-snug">
                      {options.title}
                    </h2>
                    <p className="text-sm text-gray-600 mt-1 leading-relaxed">
                      {options.message}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 px-6 py-4 bg-gray-50/80 border-t border-gray-100 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-medium hover:bg-gray-100 transition focus:outline-none focus:ring-2 focus:ring-gray-300 cursor-pointer"
                >
                  {options.cancelText || "Cancelar"}
                </button>

                <button
                  type="button"
                  onClick={handleConfirm}
                  className={`px-5 py-2.5 rounded-xl text-white font-medium shadow-sm transition focus:outline-none focus:ring-2 cursor-pointer ${
                    isDanger
                      ? "bg-red-600 hover:bg-red-700 focus:ring-red-400"
                      : isInfo
                      ? "bg-blue-600 hover:bg-blue-700 focus:ring-blue-400"
                      : "bg-[#10b981] hover:bg-[#059669] focus:ring-emerald-400"
                  }`}
                >
                  {options.confirmText || "Confirmar"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </ConfirmationContext.Provider>
  )
}