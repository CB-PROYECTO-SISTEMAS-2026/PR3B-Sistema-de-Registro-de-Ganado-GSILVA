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
    calvingId: column.text,
  },
  { indexes: { user: ["userId"], corral: ["currentCorralId"], calving: ["calvingId"] } },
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

const Vaccine = new Table(
  {
    name: column.text,
    type: column.text,
    dose: column.text,
    administrationRoute: column.text,
    status: column.text,
    registerDate: column.text,
    updateDate: column.text,
    userId: column.text,
  },
  { indexes: { user: ["userId"] } },
);

const Vaccination = new Table(
  {
    observation: column.text,
    date: column.text,
    status: column.text,
    registerDate: column.text,
    updateDate: column.text,
    userId: column.text,
    animalId: column.text,
    batchId: column.text,
  },
  { indexes: { user: ["userId"], animal: ["animalId"], batch: ["batchId"] } },
);

const VaccinationDetail = new Table(
  {
    vaccinationId: column.text,
    vaccineId: column.text,
    doseAmount: column.real,
  },
  { indexes: { vaccination: ["vaccinationId"], vaccine: ["vaccineId"] } },
);

const Weighting = new Table(
  {
    observation: column.text,
    date: column.text,
    status: column.text,
    registerDate: column.text,
    updateDate: column.text,
    userId: column.text,
  },
  { indexes: { user: ["userId"] } },
);

const WeightingDetail = new Table(
  {
    weightingId: column.text,
    animalId: column.text,
    weight: column.real,
    date: column.text,
    observation: column.text,
  },
  { indexes: { weighting: ["weightingId"], animal: ["animalId"] } },
);

const Breeding = new Table(
  {
    type: column.text,
    pregnancyState: column.text,
    date: column.text,
    dueDate: column.text,
    status: column.text,
    registerDate: column.text,
    updateDate: column.text,
    userId: column.text,
    fatherId: column.text,
    motherId: column.text,
    batchId: column.text,
  },
  { indexes: { user: ["userId"], mother: ["motherId"], batch: ["batchId"] } },
);

const Calving = new Table(
  {
    date: column.text,
    observation: column.text,
    status: column.text,
    registerDate: column.text,
    updateDate: column.text,
    userId: column.text,
    breedingId: column.text,
  },
  { indexes: { user: ["userId"], breeding: ["breedingId"] } },
);

const PregnancyCheck = new Table(
  {
    method: column.text,
    diagnosis: column.text,
    observation: column.text,
    date: column.text,
    registerDate: column.text,
    updateDate: column.text,
    userId: column.text,
    breedingId: column.text,
  },
  { indexes: { user: ["userId"], breeding: ["breedingId"] } },
);

const PregnancyLoss = new Table(
  {
    type: column.text,
    date: column.text,
    probableCause: column.text,
    observation: column.text,
    status: column.text,
    registerDate: column.text,
    updateDate: column.text,
    userId: column.text,
    breedingId: column.text,
    activityId: column.text,
  },
  { indexes: { user: ["userId"], breeding: ["breedingId"], activity: ["activityId"] } },
);

const Novelty = new Table(
  {
    title: column.text,
    description: column.text,
    type: column.text,
    location: column.text,
    registerDate: column.text,
    updateDate: column.text,
    userId: column.text,
    ownerId: column.text,
  },
  { indexes: { owner: ["ownerId"], user: ["userId"], register: ["registerDate"] } },
);

const User = new Table(
  {
    firstName: column.text,
    secondName: column.text,
    lastName: column.text,
    email: column.text,
    role: column.text,
    status: column.text,
    userId: column.text,
    registerDate: column.text,
    updateDate: column.text,
  },
  { indexes: { farm: ["userId"], status: ["status"] } },
);

export const AppSchema = new Schema({
  Corral,
  Animal,
  Death,
  Activity,
  Transfer,
  TransferDetail,
  Vaccine,
  Vaccination,
  VaccinationDetail,
  Weighting,
  WeightingDetail,
  Breeding,
  Calving,
  PregnancyCheck,
  PregnancyLoss,
  Novelty,
  User,
});

export type Database = (typeof AppSchema)["types"];
export type CorralRecord = Database["Corral"];
export type AnimalRecord = Database["Animal"];
export type DeathRecord = Database["Death"];
export type ActivityRecord = Database["Activity"];
export type TransferRecord = Database["Transfer"];
export type TransferDetailRecord = Database["TransferDetail"];
export type VaccineRecord = Database["Vaccine"];
export type VaccinationRecord = Database["Vaccination"];
export type WeightingRecord = Database["Weighting"];
export type BreedingRecord = Database["Breeding"];
export type NoveltyRecord = Database["Novelty"];
export type UserRecord = Database["User"];
