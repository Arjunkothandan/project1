// Admin-specific types for Rural Water O&M System

export interface DeviceMetrics {
  tank_level_pct: number
  flow_lpm: number
  pump_current_a: number
  turbidity_ntu: number
  voltage_v: number
  rssi_dbm: number
}

export interface DeviceTelemetry {
  device_id: string
  village_id: string
  asset_id: string
  ts: string
  metrics: DeviceMetrics
  firmware: string
  _id?: string
  _rev?: string
}

export interface Device {
  _id: string
  device_id: string
  device_token: string
  asset_id: string
  village_id: string
  firmware_version: string
  last_seen: string
  status: 'online' | 'intermittent' | 'offline'
  created_at: string
  updated_at: string
}

export interface Rule {
  _id: string
  name: string
  asset_id?: string // undefined for global rules
  condition: {
    metric: keyof DeviceMetrics
    operator: '>' | '<' | '>=' | '<=' | '==' | '!='
    value: number
    debounce_seconds: number
  }
  action: {
    alert_title: string
    alert_description: string
    severity: 'low' | 'medium' | 'high' | 'critical'
    suggested_action: string
  }
  enabled: boolean
  created_at: string
  updated_at: string
}

export interface AdminAlert {
  _id: string
  asset_id: string
  device_id: string
  village_id: string
  rule_id: string
  title: string
  description: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  suggested_action: string
  status: 'active' | 'acknowledged' | 'resolved'
  triggered_at: string
  acknowledged_at?: string
  acknowledged_by?: string
  resolved_at?: string
  resolved_by?: string
  assigned_to?: string
  notes?: string
}

export interface DashboardSummary {
  total_devices: number
  online_devices: number
  intermittent_devices: number
  offline_devices: number
  uptime_percentage: number
  total_pumps: number
  active_alerts: number
  avg_tank_level: number
  last_updated: string
}

export interface AdminCommand {
  _id: string
  device_id: string
  command: any
  sent_at: string
  sent_by: string
  status: 'pending' | 'sent' | 'acknowledged' | 'failed'
  response?: any
  acknowledged_at?: string
}

export interface AdminSettings {
  _id: string
  timezone: string
  languages: string[]
  branding: {
    logo_url?: string
    organization_name: string
    primary_color: string
  }
  smtp: {
    host: string
    port: number
    username: string
    password: string
    from_email: string
  }
  mqtt: {
    broker_url: string
    username?: string
    password?: string
  }
  backup: {
    enabled: boolean
    frequency: 'daily' | 'weekly' | 'monthly'
    retention_days: number
  }
  updated_at: string
  updated_by: string
}

export interface AdminUser {
  _id: string
  username: string
  email: string
  role: 'super_admin' | 'admin' | 'operator'
  permissions: string[]
  created_at: string
  last_login?: string
  status: 'active' | 'inactive'
}

// API Request/Response types
export interface AdminLoginRequest {
  email: string
  password: string
  otp?: string
}

export interface AdminLoginResponse {
  success: boolean
  token?: string
  user?: AdminUser
  message?: string
}

export interface DeviceRegistrationRequest {
  device_id: string
  asset_id: string
  village_id: string
  firmware_version?: string
}

export interface DeviceRegistrationResponse {
  success: boolean
  device_token?: string
  device?: Device
  message?: string
}

export interface TelemetryQuery {
  asset_id?: string
  device_id?: string
  village_id?: string
  from?: string
  to?: string
  limit?: number
  offset?: number
}

export interface RuleTestRequest {
  rule_id: string
  sample_metrics: DeviceMetrics
}

export interface CommandRequest {
  device_id: string
  command: any
}

export interface ReportRequest {
  asset_id?: string
  village_id?: string
  from: string
  to: string
  format: 'pdf' | 'csv'
  include_telemetry?: boolean
  include_alerts?: boolean
  include_checklists?: boolean
}

// WebSocket message types
export interface WSMessage {
  type: 'telemetry' | 'alert' | 'device_status' | 'command_response'
  payload: any
  timestamp: string
}

export interface TelemetryWSMessage extends WSMessage {
  type: 'telemetry'
  payload: DeviceTelemetry
}

export interface AlertWSMessage extends WSMessage {
  type: 'alert'
  payload: AdminAlert
}

export interface DeviceStatusWSMessage extends WSMessage {
  type: 'device_status'
  payload: {
    device_id: string
    status: 'online' | 'intermittent' | 'offline'
    last_seen: string
  }
}

export interface CommandResponseWSMessage extends WSMessage {
  type: 'command_response'
  payload: {
    command_id: string
    device_id: string
    response: any
    status: 'acknowledged' | 'failed'
  }
}