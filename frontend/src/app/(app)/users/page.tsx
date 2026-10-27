"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ApiError } from "@/lib/api/client";
import { STRONG_PASSWORD_HINT, STRONG_PASSWORD_PATTERN } from "@/lib/validation/password";
import { createStaff, deleteStaff, listStaff, StaffUser, UserRole } from "@/features/users/api";

const roleLabels: Record<UserRole, string> = { OWNER: "Administrador", WORKER: "Técnico", VETERINARIAN: "Veterinario", PARTNER: "Socio" };

const NAME_REGEX = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_REGEX = new RegExp(STRONG_PASSWORD_PATTERN);

type StaffForm = { firstName: string; lastName: string; email: string; password: string; role: UserRole };
type FieldErrors = Partial<Record<keyof StaffForm, string>>;

const EMPTY_FORM: StaffForm = { firstName: "", lastName: "", email: "", password: "", role: "WORKER" };

function validate(form: StaffForm): FieldErrors {
  const errors: FieldErrors = {};
  const firstName = form.firstName.trim();
  const lastName = form.lastName.trim();
  if (firstName.length < 2) errors.firstName = "El nombre debe tener al menos 2 letras.";
  else if (!NAME_REGEX.test(firstName)) errors.firstName = "El nombre solo puede contener letras (sin números ni símbolos).";
  if (lastName.length < 2) errors.lastName = "El apellido debe tener al menos 2 letras.";
  else if (!NAME_REGEX.test(lastName)) errors.lastName = "El apellido solo puede contener letras (sin números ni símbolos).";
  if (!EMAIL_REGEX.test(form.email.trim())) errors.email = "Ingresa un correo válido, por ejemplo: nombre@correo.com.";
  if (!PASSWORD_REGEX.test(form.password)) errors.password = STRONG_PASSWORD_HINT;
  return errors;
}

function FieldError({ message }: { message?: string }) {
  return message ? <span className="mt-1 block text-xs font-normal text-destructive">{message}</span> : null;
}

export default function UsersPage() {
  const { token } = useAuth();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [form, setForm] = useState<StaffForm>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function load() {
    if (!token) return;
    try {
      setUsers(await listStaff(token));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudieron cargar los usuarios");
    }
  }

  useEffect(() => {
    void load();
  }, [token]);

  function updateField<K extends keyof StaffForm>(key: K, value: StaffForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!token || isSubmitting) return;
    setError(null);
    setSuccess(null);
    const errors = validate(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError("Revisa los campos marcados en rojo.");
      return;
    }
    setIsSubmitting(true);
    try {
      await createStaff(token, { ...form, firstName: form.firstName.trim(), lastName: form.lastName.trim(), email: form.email.trim() });
      setSuccess(`${form.firstName.trim()} ${form.lastName.trim()} fue agregado como ${roleLabels[form.role]}.`);
      setForm(EMPTY_FORM);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? `No se pudo crear el funcionario: ${err.message}` : "No se pudo crear el funcionario");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function remove(id: string) {
    if (!token || !window.confirm("¿Eliminar este funcionario?")) return;
    setError(null);
    setSuccess(null);
    try {
      await deleteStaff(token, id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo eliminar el funcionario");
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Personal de tu granja</p>
          <h1 className="text-3xl font-semibold">Usuarios</h1>
        </div>
        <Button onClick={() => setShowForm((value) => !value)}>
          <Plus className="mr-2 h-4 w-4" />
          Nuevo funcionario
        </Button>
      </div>

      {error && <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      {success && <p className="rounded-lg border border-success/40 bg-success/10 p-3 text-sm text-success-foreground">{success}</p>}

      {showForm && (
        <form onSubmit={submit} noValidate className="grid gap-4 rounded-xl border bg-card p-5 md:grid-cols-2">
          <label className="text-sm font-medium">
            Nombre
            <Input value={form.firstName} aria-invalid={Boolean(fieldErrors.firstName)} placeholder="Ej.: Juan" disabled={isSubmitting} onChange={(e) => updateField("firstName", e.target.value)} />
            <FieldError message={fieldErrors.firstName} />
          </label>
          <label className="text-sm font-medium">
            Apellido
            <Input value={form.lastName} aria-invalid={Boolean(fieldErrors.lastName)} placeholder="Ej.: Pérez" disabled={isSubmitting} onChange={(e) => updateField("lastName", e.target.value)} />
            <FieldError message={fieldErrors.lastName} />
          </label>
          <label className="text-sm font-medium">
            Correo
            <Input type="email" value={form.email} aria-invalid={Boolean(fieldErrors.email)} placeholder="nombre@correo.com" disabled={isSubmitting} onChange={(e) => updateField("email", e.target.value)} />
            <FieldError message={fieldErrors.email} />
          </label>
          <label className="text-sm font-medium">
            Contraseña
            <Input type="password" value={form.password} aria-invalid={Boolean(fieldErrors.password)} title={STRONG_PASSWORD_HINT} disabled={isSubmitting} onChange={(e) => updateField("password", e.target.value)} />
            {fieldErrors.password ? <FieldError message={fieldErrors.password} /> : <span className="mt-1 block text-xs font-normal text-muted-foreground">{STRONG_PASSWORD_HINT}</span>}
          </label>
          <label className="text-sm font-medium">
            Rol
            <select className="mt-1 block h-9 w-full rounded-lg border bg-background px-2" value={form.role} disabled={isSubmitting} onChange={(e) => updateField("role", e.target.value as UserRole)}>
              {Object.entries(roleLabels).filter(([value]) => value !== "OWNER").map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <div className="flex items-end justify-end gap-2">
            <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => { setShowForm(false); setFieldErrors({}); }}>Cancelar</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creando usuario...</> : "Crear usuario"}
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center gap-2 border-b p-4">
          <Users className="h-5 w-5 text-primary" />
          <h2 className="font-semibold">Funcionarios ({users.length})</h2>
        </div>
        <div className="divide-y">
          {users.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted-foreground">Aún no hay funcionarios registrados.</p>
          ) : (
            users.map((person) => (
              <div key={person.id} className="flex items-center justify-between gap-4 p-4">
                <div>
                  <p className="font-medium">{person.firstName} {person.lastName}</p>
                  <p className="text-sm text-muted-foreground">{person.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-primary/10 px-3 py-1 text-xs">{roleLabels[person.role]}</span>
                  {person.role !== "OWNER" && (
                    <Button size="icon" variant="ghost" title="Eliminar" onClick={() => void remove(person.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
