export interface Client {
  id: number;
  name: string;
  contact_info: string | null;
  is_active: boolean;
  tags?: string; 
}

export type ClientFormData = {
  name: string;
  contact_info?: string;
  is_active: boolean;
  tags?: string;
}
