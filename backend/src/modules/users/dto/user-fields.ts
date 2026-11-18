export const NAME_REGEX = /^[\p{L}]+(?:[ '\u2019-][\p{L}]+)*$/u;

export const USER_MESSAGES = {
  firstNameLetters: 'El nombre solo puede contener letras',
  firstNameLength: 'El nombre debe tener al menos 2 letras',
  secondNameLetters: 'El segundo nombre solo puede contener letras',
  lastNameLetters: 'El apellido solo puede contener letras',
  lastNameLength: 'El apellido debe tener al menos 2 letras',
  email: 'Ingresa un correo electrónico válido (ejemplo: nombre@correo.com)',
  passwordLength: 'La contraseña debe tener al menos 8 caracteres',
  role: 'Selecciona un rol válido: Técnico, Veterinario o Socio',
  status: 'Selecciona un estado válido',
};
