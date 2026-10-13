"use client";

import React, { useState, useEffect, Suspense } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, ArrowRight, CheckSquare, KeyRound, Lock } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiUrl } from "@/lib/api";
import { ROUTES } from "@/lib/routes";

function CambiarContrasenaContent() {
  const router = useRouter();
  // Asumimos que el link enviado al correo tiene un token, ej: /cambiar-contrasena?token=12345
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Validación básica por si entran sin token
  useEffect(() => {
    if (!token) {
      setError("Enlace inválido o expirado. Por favor, solicita un nuevo cambio de contraseña.");
    }
  }, [token]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!token) {
      setError("Falta el token de seguridad.");
      return;
    }

    if (!/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}$/.test(password)) {
      setError("La contraseña debe tener mínimo 8 caracteres, una mayúscula, una minúscula y un número.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(apiUrl("/password/restablecer"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ token, password, password_confirmation: confirmPassword }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const msg =
          data && typeof data === "object" && typeof data.message === "string"
            ? data.message
            : "Ocurrió un error al actualizar la contraseña.";
        throw new Error(msg);
      }

      setSuccessMsg(data?.message ?? "Tu contraseña ha sido actualizada exitosamente.");

      // Redirigir al login después de 3 segundos
      setTimeout(() => {
        router.push(ROUTES.autenticacion);
      }, 3000);

    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocurrió un error al actualizar la contraseña.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Círculos decorativos de fondo manteniendo la identidad del proyecto */}
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-[#00A859] rounded-full mix-blend-multiply blur-3xl opacity-10" />
      <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-[#7B1B1B] rounded-full mix-blend-multiply blur-3xl opacity-10" />

      <div className="max-w-md w-full space-y-8 bg-white p-10 rounded-2xl shadow-xl z-10 relative border border-gray-100">
        <div className="text-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
            className="mx-auto h-16 w-16 bg-[#00A859]/10 rounded-full flex items-center justify-center mb-4"
          >
            <KeyRound className="h-8 w-8 text-[#00A859]" />
          </motion.div>
          <h2 className="mt-2 text-3xl font-extrabold text-gray-900 tracking-tight">
            Restablecer contraseña
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Ingresa tu nueva contraseña para acceder al panel de administración.
          </p>
        </div>

        <AnimatePresence mode="wait">
          <motion.form
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-5"
            onSubmit={handleSubmit}
          >
            {error && (
              <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="bg-red-50 border-l-4 border-red-500 p-3 flex items-center gap-2 text-red-700 text-sm rounded">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span className="flex-1">{error}</span>
              </motion.div>
            )}

            {successMsg && (
              <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="bg-green-50 border-l-4 border-[#00A859] p-3 flex items-center gap-2 text-green-700 text-sm rounded">
                <CheckSquare className="h-4 w-4 shrink-0" />
                <span className="flex-1">{successMsg} Redirigiendo...</span>
              </motion.div>
            )}

            <div className="space-y-4">
              <Field label="Nueva contraseña">
                <InputWithIcon icon={<Lock className="h-5 w-5" />}>
                  <input 
                    type="password" 
                    required 
                    disabled={!token || !!successMsg}
                    value={password} 
                    onChange={(e) => setPassword(e.target.value)} 
                    className={inputClassName} 
                    placeholder="********" 
                  />
                </InputWithIcon>
              </Field>

              <Field label="Confirmar nueva contraseña">
                <InputWithIcon icon={<CheckSquare className="h-5 w-5" />}>
                  <input 
                    type="password" 
                    required 
                    disabled={!token || !!successMsg}
                    value={confirmPassword} 
                    onChange={(e) => setConfirmPassword(e.target.value)} 
                    className={`${inputClassName} ${confirmPassword && password !== confirmPassword ? "border-red-400 ring-1 ring-red-400" : ""}`} 
                    placeholder="********" 
                  />
                </InputWithIcon>
              </Field>
            </div>

            <motion.button
              whileHover={(!isLoading && token && !successMsg) ? { scale: 1.01 } : {}}
              whileTap={(!isLoading && token && !successMsg) ? { scale: 0.99 } : {}}
              type="submit"
              disabled={isLoading || !token || !!successMsg}
              className={`w-full flex justify-center items-center py-3 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white transition-all ${
                isLoading || !token || !!successMsg 
                  ? "bg-gray-400 cursor-not-allowed" 
                  : "bg-[#00A859] hover:bg-[#008f4c]"
              }`}
            >
              {isLoading ? "Actualizando..." : "Guardar nueva contraseña"}
              {!isLoading && <ArrowRight className="ml-2 h-4 w-4" />}
            </motion.button>
          </motion.form>
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function CambiarContrasena() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-gray-500">Cargando...</div>
      </div>
    }>
      <CambiarContrasenaContent />
    </Suspense>
  );
}

const inputClassName =
  "appearance-none block w-full pl-10 px-3 py-3 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-[#00A859] focus:border-[#00A859] sm:text-sm disabled:bg-gray-100 disabled:text-gray-500 transition-colors";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="block text-sm font-medium text-gray-700">{label}</label>
      {children}
    </div>
  );
}

function InputWithIcon({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="relative mt-1">
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
        {icon}
      </div>
      {children}
    </div>
  );
}