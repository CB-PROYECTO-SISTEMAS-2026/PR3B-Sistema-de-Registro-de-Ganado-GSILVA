"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { useEffect, useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ApiError } from "@/lib/api/client";
import {
  createStaff,
  deleteStaff,
  listStaff,
  updateStaff,
  type StaffUser,
  type UserRole,
} from "@/features/users/api";

const roleLabels: Record<UserRole, string> = {
  OWNER: "Administrador",
  WORKER: "Técnico",
  VETERINARIAN: "Veterinario",
  PARTNER: "Socio",
};

const namePattern = /^[\p{L}]+(?:[ '\u2019-][\p{L}]+)*$/u;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const strongPasswordPattern =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/;

type FormState = {
  firstName: string;
  secondName: string;
  lastName: string;
  email: string;
  password: string;
  role: Exclude<UserRole, "OWNER">;
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

const emptyForm: FormState = {
  firstName: "",
  secondName: "",
  lastName: "",
  email: "",
  password: "",
  role: "WORKER",
};

function validateForm(form: FormState, isEditing: boolean): FieldErrors {
  const errors: FieldErrors = {};
  const names = [
    ["firstName", form.firstName, "nombre", true],
    ["secondName", form.secondName, "segundo nombre", false],
    ["lastName", form.lastName, "apellido", true],
  ] as const;
  for (const [field, value, label, required] of names) {
    if (!value.trim()) {
      if (required) errors[field] = `El ${label} es obligatorio.`;
    } else if (required && value.trim().length < 2) {
      errors[field] = `El ${label} debe tener al menos 2 caracteres.`;
    } else if (!namePattern.test(value.trim())) {
      errors[field] =
        `El ${label} solo puede contener letras, espacios, guiones y apóstrofes.`;
    }
  }
  if (!emailPattern.test(form.email.trim())) {
    errors.email = "El correo no tiene un formato válido.";
  }
  if (!isEditing) {
    if (form.password.length < 8) {
      errors.password = "La contraseña debe tener al menos 8 caracteres.";
    } else if (!strongPasswordPattern.test(form.password)) {
      errors.password =
        "La contraseña debe incluir una minúscula, una mayúscula, un número y un carácter especial.";
    }
  }
  return errors;
}

function apiMessage(error: unknown, fallback: string) {
  if (!(error instanceof ApiError)) return fallback;
  if (
    error.message.includes("P2002") ||
    error.message.toLowerCase().includes("unique")
  ) {
    return "Ya existe un usuario con ese correo.";
  }
  return error.message || fallback;
}

export default function UsersPage() {
  const translate = useT();
  const { token } = useAuth();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState<StaffUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [form, setForm] = useState<FormState>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function load() {
    if (!token) return;
    try {
      setUsers(await listStaff(token));
    } catch (err) {
      setError(apiMessage(err, "No se pudieron cargar los usuarios."));
    }
  }

  useEffect(() => {
    void load();
  }, [token]);

  function openCreate() {
    setIsSubmitting(false);
    setEditingUser(null);
    setForm(emptyForm);
    setFieldErrors({});
    setError(null);
    setShowForm(true);
  }

  function openEdit(user: StaffUser) {
    setIsSubmitting(false);
    setEditingUser(user);
    setForm({
      firstName: user.firstName,
      secondName: user.secondName ?? "",
      lastName: user.lastName,
      email: user.email,
      password: "",
      role: user.role === "OWNER" ? "WORKER" : user.role,
    });
    setFieldErrors({});
    setError(null);
    setShowForm(true);
  }

  function closeForm() {
    setIsSubmitting(false);
    setShowForm(false);
    setEditingUser(null);
    setForm(emptyForm);
    setFieldErrors({});
  }

  function updateField(field: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    if (
      field === "firstName" ||
      field === "secondName" ||
      field === "lastName"
    ) {
      const label =
        field === "firstName"
          ? "nombre"
          : field === "lastName"
            ? "apellido"
            : "segundo nombre";
      const invalid =
        value.length > 0 && (!value.trim() || !namePattern.test(value.trim()));
      setFieldErrors((current) => ({
        ...current,
        [field]: invalid
          ? `El ${label} solo puede contener letras, espacios, guiones y apóstrofes.`
          : undefined,
      }));
    } else {
      setFieldErrors((current) => ({ ...current, [field]: undefined }));
    }
    setError(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!token || isSubmitting) return;

    const errors = validateForm(form, Boolean(editingUser));
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    setError(null);
    try {
      if (editingUser) {
        await updateStaff(token, editingUser.id, {
          firstName: form.firstName.trim(),
          secondName: form.secondName.trim() || undefined,
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          role: form.role,
        });
      } else {
        await createStaff(token, {
          firstName: form.firstName.trim(),
          secondName: form.secondName.trim() || undefined,
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
        });
      }
      closeForm();
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(
        apiMessage(
          err,
          editingUser
            ? "No se pudo guardar el funcionario."
            : "No se pudo crear el funcionario.",
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function remove(id: string) {
    if (
      !token ||
      deletingId ||
      !window.confirm(translate("¿Eliminar este funcionario?"))
    )
      return;
    setDeletingId(id);
    try {
      await deleteStaff(token, id);
      await load();
    } catch (err) {
      setError(apiMessage(err, "No se pudo eliminar el funcionario."));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            <T text="Personal de tu granja" />
          </p>
          <h1 className="text-3xl font-semibold">
            <T text="Usuarios" />
          </h1>
        </div>
        <Button onClick={openCreate} disabled={isSubmitting}>
          <Plus className="mr-2 h-4 w-4" />
          <T text="Nuevo funcionario" />
        </Button>
      </div>

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {translate(error)}
        </p>
      )}

      {showForm && (
        <form
          onSubmit={submit}
          className="grid gap-4 rounded-xl border bg-card p-5 md:grid-cols-2"
        >
          <div>
            <label className="text-sm font-medium" htmlFor="firstName">
              <T text="Nombre" />
            </label>
            <Input
              id="firstName"
              required
              minLength={2}
              value={form.firstName}
              onChange={(e) => updateField("firstName", e.target.value)}
              aria-invalid={Boolean(fieldErrors.firstName)}
            />
            {fieldErrors.firstName && (
              <p className="mt-1 text-sm text-destructive">
                {translate(fieldErrors.firstName)}
              </p>
            )}
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="lastName">
              <T text="Apellido" />
            </label>
            <Input
              id="lastName"
              required
              minLength={2}
              value={form.lastName}
              onChange={(e) => updateField("lastName", e.target.value)}
              aria-invalid={Boolean(fieldErrors.lastName)}
            />
            {fieldErrors.lastName && (
              <p className="mt-1 text-sm text-destructive">
                {translate(fieldErrors.lastName)}
              </p>
            )}
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="secondName">
              <T text="Segundo nombre (opcional)" />
            </label>
            <Input
              id="secondName"
              value={form.secondName}
              onChange={(e) => updateField("secondName", e.target.value)}
              aria-invalid={Boolean(fieldErrors.secondName)}
            />
            {fieldErrors.secondName && (
              <p className="mt-1 text-sm text-destructive">
                {translate(fieldErrors.secondName)}
              </p>
            )}
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="email">
              <T text="Correo" />
            </label>
            <Input
              id="email"
              required
              type="email"
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
            />
            {fieldErrors.email && (
              <p className="mt-1 text-sm text-destructive">
                {translate(fieldErrors.email)}
              </p>
            )}
          </div>
          {!editingUser && (
            <div>
              <label className="text-sm font-medium" htmlFor="password">
                <T text="Contraseña" />
              </label>
              <Input
                id="password"
                required
                minLength={8}
                type="password"
                value={form.password}
                onChange={(e) => updateField("password", e.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
              />
              {fieldErrors.password && (
                <p className="mt-1 text-sm text-destructive">
                  {translate(fieldErrors.password)}
                </p>
              )}
            </div>
          )}
          <div>
            <label className="text-sm font-medium" htmlFor="role">
              <T text="Rol" />
            </label>
            <select
              id="role"
              className="mt-1 block h-9 w-full rounded-lg border border-border bg-background px-2 text-foreground"
              value={form.role}
              onChange={(e) => updateField("role", e.target.value)}
            >
              {Object.entries(roleLabels)
                .filter(([value]) => value !== "OWNER")
                .map(([value, label]) => (
                  <option key={value} value={value}>
                    {translate(label)}
                  </option>
                ))}
            </select>
          </div>
          <div className="flex items-end justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={closeForm}
              disabled={isSubmitting}
            >
              <T text="Cancelar" />
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? editingUser
                  ? translate("Guardando...")
                  : translate("Creando...")
                : editingUser
                  ? translate("Guardar")
                  : translate("Crear usuario")}
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center gap-2 border-b p-4">
          <Users className="h-5 w-5 text-muted-foreground" />
          <h2 className="font-semibold">
            <T text="Funcionarios registrados" />
          </h2>
        </div>
        <div className="divide-y">
          {users.map((user) => (
            <div
              key={user.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4"
            >
              <div>
                <p className="font-medium">
                  {user.firstName} {user.lastName}
                </p>
                <p className="text-sm text-muted-foreground">
                  {user.email} · {translate(roleLabels[user.role])}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openEdit(user)}
                  disabled={isSubmitting || deletingId === user.id}
                >
                  <Pencil className="mr-2 h-4 w-4" />
                  <T text="Editar" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void remove(user.id)}
                  disabled={isSubmitting || deletingId === user.id}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
          {users.length === 0 && (
            <p className="p-6 text-sm text-muted-foreground">
              <T text="No hay funcionarios registrados." />
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
