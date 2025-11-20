// Types for Rural Water O&M System

export interface User {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string
  role: 'user' | 'admin' | 'government_engineer'
  region_id: string
  village_id?: string
  created_at: string
  last_login?: string
  status: 'active' | 'inactive'
}

export interface Region {
  id: string
  name: string
  code: string
  state: string
  district: string
  villages: string[]
  admin_count: number
  user_count: number
  created_at: string
}

export interface Asset {
  _id: string
  _rev?: string
  type: 'pump' | 'tank' | 'valve' | 'meter'
  name: string
  village_id: string
  location: {
    lat: number
    lng: number
  }
  metadata: {
    capacity?: number
    installation_date?: string
    manufacturer?: string
    model?: string
  }
  status: 'active' | 'maintenance' | 'offline'
  created_at: string
  updated_at: string
}

export interface TelemetryData {
  _id: string
  _rev?: string
  asset_id: string
  village_id: string
  timestamp: string
  measurements: {
    flow_rate?: number // L/min
    pressure?: number // kPa
    tank_level?: number // %
    pump_current?: number // A
    pump_voltage?: number // V
    temperature?: number // C
    ph_level?: number // pH units (6.5-8.5 ideal)
    turbidity?: number // NTU (Nephelometric Turbidity Units)
    chlorine_level?: number // mg/L (0.2-2.0 ideal)
    tds?: number // mg/L (Total Dissolved Solids, <500 ideal)
    hardness?: number // mg/L (as CaCO3)
    alkalinity?: number // mg/L (as CaCO3)
    dissolved_oxygen?: number // mg/L
    conductivity?: number // μS/cm
  }
  device_id: string
  battery_level?: number
  signal_strength?: number
}

export interface Alert {
  _id: string
  _rev?: string
  asset_id: string
  village_id: string
  type: 'pump_failure' | 'low_pressure' | 'tank_empty' | 'water_quality' | 'maintenance_due'
  severity: 'low' | 'medium' | 'high' | 'critical'
  title: string
  description: string
  triggered_at: string
  resolved_at?: string
  status: 'active' | 'acknowledged' | 'resolved'
  created_by?: string
  resolved_by?: string
}

export interface ChecklistItem {
  id: string
  task: string
  category: 'visual_inspection' | 'operational_check' | 'water_quality' | 'maintenance'
  required: boolean
  completed: boolean
  notes?: string
  photo_url?: string
  completed_at?: string
  completed_by?: string
}

export interface OMChecklist {
  _id: string
  _rev?: string
  asset_id: string
  village_id: string
  date: string
  operator_id: string
  items: ChecklistItem[]
  overall_status: 'good' | 'attention_needed' | 'urgent_action'
  notes?: string
  submitted_at: string
}

export interface ReportMeta {
  report_id: string
  ai_confidence: number
  verified_by_crowd: number
  duplicate_of?: string
  priority_score?: number
  priority_reason?: string
}

export interface Report {
  _id: string
  _rev?: string
  user_id: string
  category: 'flood' | 'road' | 'waste' | 'water' | 'pollution' | 'health' | 'fire' | string
  description: string
  lat: number
  lon: number
  media_urls: string[]
  status: 'submitted' | 'verified' | 'assigned' | 'in_progress' | 'resolved'
  created_at: string
  updated_at: string
  duplicate?: boolean
}

export interface Assignment {
  _id: string
  _rev?: string
  report_id: string
  assigned_to: string
  assigned_by: string
  eta?: string
  status_log: Array<{
    status: string
    timestamp: string
    notes?: string
  }>
}

export interface Action {
  _id: string
  _rev?: string
  report_id: string
  admin_id: string
  action_type: string
  notes?: string
  media_urls: string[]
  timestamp: string
}

export interface Sensor {
  _id: string
  _rev?: string
  type: 'water_level' | 'rainfall' | 'aqi' | string
  location: { lat: number; lng: number }
  last_value: number
  last_timestamp: string
}

export interface SensorReading {
  _id: string
  _rev?: string
  sensor_id: string
  timestamp: string
  value: number
}

export interface AuditLog {
  _id: string
  _rev?: string
  actor: string
  action: string
  details?: string
  timestamp: string
}

export interface WaterQualityLog {
  _id: string
  _rev?: string
  asset_id: string
  village_id: string
  date: string
  tested_by: string
  parameters: {
    ph?: number
    turbidity?: number
    chlorine_residual?: number
    bacteria_count?: number
    nitrates?: number
    fluoride?: number
  }
  compliance_status: 'compliant' | 'non_compliant' | 'borderline'
  notes?: string
  lab_report_url?: string
}

// API Request/Response types
export interface LoginRequest {
  email: string
  password: string
}

export interface SignupRequest {
  firstName: string
  lastName: string
  email: string
  phone: string
  password: string
  role: 'user' | 'admin' | 'government_engineer'
  region_id: string
  village_id?: string
}

export interface LoginResponse {
  success: boolean
  token?: string
  user?: User
  message?: string
}

export interface TelemetrySubmission {
  asset_id: string
  device_id: string
  measurements: TelemetryData['measurements']
  timestamp?: string
  device_token: string
}

// WebSocket message types
export interface WebSocketMessage {
  type: 'telemetry_update' | 'alert_created' | 'alert_resolved'
  payload: any
  timestamp: string
}

// Database document types (CouchDB)
export interface BaseDocument {
  _id: string
  _rev?: string
  doc_type: string
  created_at: string
  updated_at: string
}