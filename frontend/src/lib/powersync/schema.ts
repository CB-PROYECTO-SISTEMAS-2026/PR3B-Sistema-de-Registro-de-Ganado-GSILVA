import { column, Schema, Table } from "@powersync/web";

const Corral = new Table(
  {
    nombre: column.text,
    hectareas: column.real,
    capacidadMaxima: column.integer,
    createdAt: column.text,
    updatedAt: column.text,
    userId: column.text,
  },
  { indexes: { user: ["userId"] } },
);

const Animal = new Table(
  {
    tag: column.text,
    name: column.text,
    gender: column.text,
    color: column.text,
    category: column.text,
    breed: column.text,
    birthDate: column.text,
    observation: column.text,
    status: column.text,
    registerDate: column.text,
    updateDate: column.text,
    userId: column.text,
    currentCorralId: column.text,
  },
  { indexes: { user: ["userId"], corral: ["currentCorralId"] } },
);

export const AppSchema = new Schema({
  Corral,
  Animal,
});

export type Database = (typeof AppSchema)["types"];
export type CorralRecord = Database["Corral"];
export type AnimalRecord = Database["Animal"];
