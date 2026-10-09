import { column, Schema, Table } from "@powersync/web";

const Corral = new Table(
  {
    name: column.text,
    size: column.real,
    capacity: column.integer,
    status: column.text,
    registerDate: column.text,
    lastUpdate: column.text,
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

const Activity = new Table(
  {
    title: column.text,
    description: column.text,
    priority: column.text,
    expirationDate: column.text,
    status: column.text,
    category: column.text,
    registerDate: column.text,
    updateDate: column.text,
    userId: column.text,
    responsibleId: column.text,
    animalId: column.text,
    corralId: column.text,
  },
  { indexes: { user: ["userId"], responsible: ["responsibleId"] } },
);

const Death = new Table(
  {
    animalId: column.text,
    observations: column.text,
    cause: column.text,
    date: column.text,
    registerDate: column.text,
    lastUpdate: column.text,
    userId: column.text,
  },
  { indexes: { animal: ["animalId"], user: ["userId"] } },
);

const Transfer = new Table(
  {
    observation: column.text,
    date: column.text,
    status: column.text,
    registerDate: column.text,
    updateDate: column.text,
    userId: column.text,
    corralToId: column.text,
  },
  { indexes: { user: ["userId"], corralTo: ["corralToId"] } },
);

const TransferDetail = new Table(
  {
    transferId: column.text,
    animalId: column.text,
    corralFromId: column.text,
  },
  { indexes: { transfer: ["transferId"], animal: ["animalId"] } },
);

export const AppSchema = new Schema({
  Corral,
  Animal,
  Death,
  Activity,
  Transfer,
  TransferDetail,
});

export type Database = (typeof AppSchema)["types"];
export type CorralRecord = Database["Corral"];
export type AnimalRecord = Database["Animal"];
export type DeathRecord = Database["Death"];
export type ActivityRecord = Database["Activity"];
export type TransferRecord = Database["Transfer"];
export type TransferDetailRecord = Database["TransferDetail"];
