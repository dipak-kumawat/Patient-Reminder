export interface Patient {
  id: string;
  name: string;
  phone: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface PatientInput {
  name: string;
  phone?: string;
  note?: string;
}
