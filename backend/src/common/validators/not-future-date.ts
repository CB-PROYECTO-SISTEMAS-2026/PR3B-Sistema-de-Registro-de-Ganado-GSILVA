import { ValidateBy, type ValidationOptions } from 'class-validator';

export function IsNotFutureDate(validationOptions?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'isNotFutureDate',
      validator: {
        validate: (value: unknown) => {
          if (typeof value !== 'string') return true;
          const time = new Date(value).getTime();
          return Number.isNaN(time) || time <= Date.now();
        },
        defaultMessage: () => 'La fecha no puede ser posterior a hoy',
      },
    },
    validationOptions,
  );
}
