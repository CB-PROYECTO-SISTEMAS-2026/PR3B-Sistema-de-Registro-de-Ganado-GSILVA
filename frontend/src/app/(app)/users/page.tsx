"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ApiError } from "@/lib/api/client";
import { createStaff, deleteStaff, listStaff, StaffUser, UserRole } from "@/features/users/api";

const roleLabels: Record<UserRole, string> = { OWNER: "Administrador", WORKER: "Tecnico", VETERINARIAN: "Veterinario", PARTNER: "Socio" };

export default function UsersPage() {
  const { token } = useAuth();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", password: "", role: "WORKER" as UserRole });
  async function load() { if (!token) return; try { setUsers(await listStaff(token)); } catch (err) { setError(err instanceof ApiError ? err.message : "No se pudieron cargar los usuarios"); } }
  useEffect(() => { void load(); }, [token]);
  async function submit(event: React.FormEvent) { event.preventDefault(); if (!token) return; try { await createStaff(token, form); setForm({ firstName: "", lastName: "", email: "", password: "", role: "WORKER" }); setShowForm(false); await load(); } catch (err) { setError(err instanceof ApiError ? err.message : "No se pudo crear el funcionario"); } }
  async function remove(id: string) { if (!token || !window.confirm("Eliminar este funcionario?")) return; try { await deleteStaff(token, id); await load(); } catch (err) { setError(err instanceof ApiError ? err.message : "No se pudo eliminar el funcionario"); } }
  return <div className="mx-auto max-w-6xl space-y-6 p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-muted-foreground">Personal de tu granja</p><h1 className="text-3xl font-semibold">Usuarios</h1></div><Button onClick={() => setShowForm((value) => !value)}><Plus className="mr-2 h-4 w-4" />Nuevo funcionario</Button></div>{error && <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}{showForm && <form onSubmit={submit} className="grid gap-4 rounded-xl border bg-card p-5 md:grid-cols-2"><label className="text-sm font-medium">Nombre<Input required minLength={2} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></label><label className="text-sm font-medium">Apellido<Input required minLength={2} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></label><label className="text-sm font-medium">Correo<Input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label className="text-sm font-medium">Contraseña<Input required minLength={8} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label><label className="text-sm font-medium">Rol<select className="mt-1 block h-9 w-full rounded-lg border bg-background px-2" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}>{Object.entries(roleLabels).filter(([value]) => value !== "OWNER").map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><div className="flex items-end justify-end gap-2"><Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button><Button type="submit">Crear usuario</Button></div></form>}<div className="overflow-hidden rounded-xl border bg-card"><div className="flex items-center gap-2 border-b p-4"><Users className="h-5 w-5 text-primary" /><h2 className="font-semibold">Funcionarios ({users.length})</h2></div><div className="divide-y">{users.length === 0 ? <p className="p-10 text-center text-sm text-muted-foreground">Aun no hay funcionarios registrados.</p> : users.map((person) => <div key={person.id} className="flex items-center justify-between gap-4 p-4"><div><p className="font-medium">{person.firstName} {person.lastName}</p><p className="text-sm text-muted-foreground">{person.email}</p></div><div className="flex items-center gap-3"><span className="rounded-full bg-primary/10 px-3 py-1 text-xs">{roleLabels[person.role]}</span><Button size="icon" variant="ghost" title="Eliminar" onClick={() => void remove(person.id)}><Trash2 className="h-4 w-4" /></Button></div></div>)}</div></div></div>;
}
