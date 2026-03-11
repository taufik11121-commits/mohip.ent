export type UserRole = 'admin' | 'user';

export interface User {
  id: number;
  username: string;
  role: UserRole;
  full_name?: string;
  designation?: string;
  company?: string;
  permissions?: string; // JSON string of allowed page IDs
}

export interface Product {
  id: number;
  name: string;
  type: string;
  cost_price: number;
  quantity_drums: number;
}

export interface Client {
  id: number;
  name: string;
  phone: string;
  address: string;
  created_by: number;
}

export interface Sale {
  id: number;
  client_id: number;
  client_name: string;
  product_id: number;
  product_name: string;
  quantity_drums: number;
  sale_price: number;
  paid_amount: number;
  is_special_discount: number;
  sale_date?: string;
  created_at: string;
  creator_name: string;
}

export interface Payment {
  id: number;
  sale_id: number;
  amount: number;
  payment_method: 'cash' | 'bank' | 'bkash' | 'digital';
  payment_date: string;
  reference_no: string;
  provider_name: string;
  created_at: string;
}

export interface AuditLog {
  id: number;
  username: string;
  action: string;
  details: string;
  timestamp: string;
}
