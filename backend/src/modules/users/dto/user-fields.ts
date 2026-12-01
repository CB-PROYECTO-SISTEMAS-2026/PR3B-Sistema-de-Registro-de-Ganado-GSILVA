export const NAME_REGEX = /^[\p{L}]+(?:[ '\u2019-][\p{L}]+)*$/u;

/** Roles que el OWNER puede asignar al crear/editar funcionarios. */
export const ASSIGNABLE_STAFF_ROLES = ['WORKER', 'PARTNER'] as const;
export type AssignableStaffRole = (typeof ASSIGNABLE_STAFF_ROLES)[number];

export const USER_MESSAGES = {
  firstNameLetters: 'El nombre solo puede contener letras',
  firstNameLength: 'El nombre debe tener al menos 2 letras',
  secondNameLetters: 'El segundo nombre solo puede contener letras',
  lastNameLetters: 'El apellido solo puede contener letras',
  lastNameLength: 'El apellido debe tener al menos 2 letras',
  email: 'Ingresa un correo electrónico válido (ejemplo: nombre@correo.com)',
  passwordLength: 'La contraseña debe tener al menos 8 caracteres',
  role: 'Selecciona un rol válido: Trabajador o Socio',
  status: 'Selecciona un estado válido',
};
