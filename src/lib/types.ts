export type Role = "admin" | "guru" | "wali_murid";

export type LearningMode = "TATAP_MUKA" | "ONLINE_ATAU_LIBUR";
export type AttendanceStatus = "HADIR" | "SAKIT" | "IZIN" | "ALPA" | "PERLU_VERIFIKASI";
export type AttendanceMethod = "GPS_MANDIRI" | "SCAN_BARCODE" | "MANUAL" | "IZIN_WALI";
export type TargetType = "GURU" | "SISWA";

export interface Profile {
  id: string;
  full_name: string;
  role: Role;
  nip_nik: string | null;
  phone: string | null;
  is_active: boolean;
}

export interface SchoolSettings {
  id: number;
  school_name: string;
  school_address: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
  default_learning_mode: LearningMode;
}

export interface ClassRow {
  id: string;
  name: string;
  grade: number;
  section: string;
  homeroom_teacher_id: string | null; // legacy; source of truth = class_teachers
  academic_year: string;
  is_active: boolean;
  class_teachers?: { teacher_id: string; is_primary: boolean; profiles?: { id: string; full_name: string } | null }[];
}

export interface Student {
  id: string;
  nisn: string | null;
  nis: string | null;
  full_name: string;
  gender: "L" | "P" | null;
  class_id: string;
  barcode_code: string;
  is_active: boolean;
  classes?: { name: string } | null;
}

export interface AttendanceSession {
  id: string;
  session_date: string;
  class_id: string | null;
  learning_mode: LearningMode;
  notes: string | null;
}

export type LocationStatus = "VALID" | "OUTSIDE_RADIUS" | "GPS_UNAVAILABLE" | "GPS_TIMEOUT" | "ONLINE_OR_LIBUR";

export interface Attendance {
  id: string;
  session_date: string;
  target_type: TargetType;
  student_id: string | null;
  teacher_id: string | null;
  class_id: string | null;
  method: AttendanceMethod;
  status: AttendanceStatus;
  latitude: number | null;
  longitude: number | null;
  accuracy_meters: number | null;
  distance_meters: number | null;
  is_within_radius: boolean | null;
  location_status?: LocationStatus | null;
  needs_admin_verification?: boolean | null;
  notes: string | null;
  recorded_by: string | null;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
  students?: { full_name: string; nisn: string | null; barcode_code: string } | null;
  profiles?: { full_name: string } | null;
}

export interface RecapRow {
  period_start: string;
  class_id: string;
  class_name: string;
  student_id: string;
  student_name: string;
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  perlu_verifikasi: number;
  total: number;
  hadir_pct: number;
}
