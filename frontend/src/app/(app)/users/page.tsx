"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { EllipsisVertical, Pencil, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  listRoles,
  createRole,
  type CustomRole,
} from "@/features/users/api";

const roleLabels: Record<UserRole, string> = {
  OWNER: "Administrador",
  WORKER: "Trabajador",
  // Legacy enum only; shown for existing accounts. Not assignable on create/edit.
  VETERINARIAN: "Trabajador",
  PARTNER: "Socio",
};

/** Roles que el OWNER puede asignar al crear o editar funcionarios. */
const ASSIGNABLE_ROLES: Array<{ value: Exclude<UserRole, "OWNER" | "VETERINARIAN">; label: string }> = [
  { value: "WORKER", label: "Trabajador" },
  { value: "PARTNER", label: "Socio" },
];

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
  role: (typeof ASSIGNABLE_ROLES)[number]["value"];
  customRoleId: string;
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

const emptyForm: FormState = {
  firstName: "",
  secondName: "",
  lastName: "",
  email: "",
  password: "",
  role: "WORKER",
  customRoleId: "",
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
  const [roles, setRoles] = useState<CustomRole[]>([]);
  const [roleName, setRoleName] = useState("");
  const [rolePermissions, setRolePermissions] = useState<string[]>([]);
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [savingRole, setSavingRole] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState<StaffUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [form, setForm] = useState<FormState>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const [staff, customRoles] = await Promise.all([
        listStaff(token),
        listRoles(token),
      ]);
      setUsers(staff);
      setRoles(customRoles);
      setError(null);
    } catch (err) {
      setError(apiMessage(err, "No se pudieron cargar los usuarios."));
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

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
      role:
        user.role === "PARTNER"
          ? "PARTNER"
          : "WORKER", // OWNER / VETERINARIAN legacy → WORKER
      customRoleId: user.customRoleId ?? "",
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
          secondName: form.secondName.trim() || null,
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          role: form.role,
          customRoleId: form.customRoleId || null,
        });
      } else {
        await createStaff(token, {
          firstName: form.firstName.trim(),
          secondName: form.secondName.trim() || undefined,
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          customRoleId: form.customRoleId || null,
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

  async function saveRole(event: FormEvent) {
    event.preventDefault();
    if (!token || savingRole) return;
    setSavingRole(true);
    setError(null);
    try {
      await createRole(token, {
        name: roleName.trim(),
        permissions: rolePermissions,
      });
      setShowRoleForm(false);
      setRoleName("");
      setRolePermissions([]);
      await load();
    } catch (err) {
      setError(apiMessage(err, "No se pudo crear el rol."));
    } finally {
      setSavingRole(false);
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
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-4">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground sm:text-sm">
            <T text="Personal de tu granja" />
          </p>
          <h1 className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
            <T text="Usuarios" />
          </h1>
        </div>
        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 md:flex md:w-auto">
          <Button
            size="sm"
            variant="outline"
            className="h-8 w-full text-xs sm:text-sm md:w-auto"
            onClick={() => setShowRoleForm(!showRoleForm)}
          >
            <T text="Roles personalizados" />
          </Button>
          <Button
            size="sm"
            className="h-8 w-full text-xs sm:text-sm md:w-auto"
            onClick={openCreate}
            disabled={isSubmitting}
          >
            <Plus className="h-4 w-4" />
            <T text="Nuevo funcionario" />
          </Button>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {translate(error)}
        </p>
      )}

      {showRoleForm && (
        <form
          onSubmit={saveRole}
          className="space-y-4 rounded-xl border bg-card p-3 sm:p-5"
        >
          <h2 className="text-sm font-semibold sm:text-base">
            <T text="Crear rol personalizado" />
          </h2>
          <label className="block text-sm">
            <T text="Nombre del rol" />
            <Input
              required
              minLength={2}
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
            />
          </label>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Los permisos seleccionados reemplazan los permisos del rol base en
            estos módulos. Las tareas y los documentos propios siguen
            disponibles. Socio siempre es de solo lectura.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
            {["corrales", "novedades", "finanzas"].map((module) => (
              <fieldset
                key={module}
                className="space-y-2 rounded-lg border p-3"
              >
                <legend className="px-1 text-sm capitalize">{module}</legend>
                {[
                  ["read", "Consultar"],
                  ["write", "Crear y editar"],
                  ["delete", "Eliminar"],
                ].map(([action, label]) => {
                  const permission = `${module}:${action}`;
                  return (
                    <label key={permission} className="flex gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={rolePermissions.includes(permission)}
                        onChange={(e) =>
                          setRolePermissions((current) =>
                            e.target.checked
                              ? [
                                  ...new Set([
                                    ...current,
                                    `${module}:read`,
                                    permission,
                                  ]),
                                ]
                              : current.filter(
                                  (p) =>
                                    p !== permission &&
                                    (action !== "read" ||
                                      !p.startsWith(`${module}:`)),
                                ),
                          )
                        }
                      />
                      {label}
                    </label>
                  );
                })}
              </fieldset>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:flex sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() => setShowRoleForm(false)}
            >
              <T text="Cancelar" />
            </Button>
            <Button type="submit" className="w-full sm:w-auto" disabled={savingRole}>
              {savingRole ? translate("Guardando...") : translate("Crear rol")}
            </Button>
          </div>
        </form>
      )}
      {showForm && (
        <form
          onSubmit={submit}
          className="grid gap-4 rounded-xl border bg-card p-3 sm:p-5 md:grid-cols-2"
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
              {ASSIGNABLE_ROLES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {translate(label)}
                </option>
              ))}
            </select>
            <label
              className="mt-3 block text-sm font-medium"
              htmlFor="customRoleId"
            >
              Rol personalizado (opcional)
            </label>
            <select
              id="customRoleId"
              className="mt-1 block h-9 w-full rounded-lg border bg-background px-2"
              value={form.customRoleId}
              onChange={(e) => updateField("customRoleId", e.target.value)}
            >
              <option value="">Usar permisos del rol base</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-2 md:col-span-2 md:flex md:items-end md:justify-end">
            <Button
              type="button"
              variant="outline"
              className="w-full md:w-auto"
              onClick={closeForm}
              disabled={isSubmitting}
            >
              <T text="Cancelar" />
            </Button>
            <Button type="submit" className="w-full md:w-auto" disabled={isSubmitting}>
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
        <div className="flex items-center gap-2 border-b p-3 sm:p-4">
          <Users className="h-4 w-4 shrink-0 text-muted-foreground sm:h-5 sm:w-5" />
          <h2 className="text-sm font-semibold sm:text-base">
            <T text="Funcionarios registrados" />
          </h2>
        </div>
        <div className="divide-y">
          {users.map((user) => (
            <div
              key={user.id}
              className="flex items-start justify-between gap-3 p-3 sm:p-4"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium sm:text-base">
                  {user.firstName} {user.lastName}
                </p>
                <p className="mt-0.5 break-words text-xs text-muted-foreground sm:text-sm">
                  {user.email} ·{" "}
                  {user.CustomRole?.name ?? translate(roleLabels[user.role])}
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={`${translate("Acciones")} · ${user.firstName} ${user.lastName}`}
                  title={translate("Acciones")}
                  disabled={isSubmitting || deletingId === user.id}
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                >
                  <EllipsisVertical className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-36">
                  <DropdownMenuItem
                    disabled={isSubmitting || deletingId === user.id}
                    onClick={() => openEdit(user)}
                  >
                    <Pencil />
                    <T text="Editar" />
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={isSubmitting || deletingId === user.id}
                    onClick={() => void remove(user.id)}
                  >
                    <Trash2 />
                    <T text="Eliminar" />
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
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
