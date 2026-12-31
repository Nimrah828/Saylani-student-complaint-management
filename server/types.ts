export type UserRole = 'student' | 'admin' | 'trainer';

export type ComplaintStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Assigned'
  | 'In Progress'
  | 'Resolved'
  | 'Rejected'
  | 'Reopened';

export type ComplaintPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export type ComplaintCategory =
  | 'Trainer Behavior Complaint'
  | 'Trainer Teaching Method Complaint'
  | 'Trainer Attendance Complaint'
  | 'Trainer Late Arrival Complaint'
  | 'Trainer Absence Complaint'
  | 'Class Timing Issue'
  | 'Class Schedule Change'
  | 'Course Content Issue'
  | 'Lab and Computer Equipment Issue'
  | 'Internet Connectivity Issue'
  | 'Classroom Environment Issue'
  | 'Management and Administration Issue'
  | 'Student Support Issue'
  | 'Other Complaint';

export const TRAINER_RELATED_CATEGORIES: ComplaintCategory[] = [
  'Trainer Behavior Complaint',
  'Trainer Teaching Method Complaint',
  'Trainer Attendance Complaint',
  'Trainer Late Arrival Complaint',
  'Trainer Absence Complaint',
];

export const ALL_COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  'Trainer Behavior Complaint',
  'Trainer Teaching Method Complaint',
  'Trainer Attendance Complaint',
  'Trainer Late Arrival Complaint',
  'Trainer Absence Complaint',
  'Class Timing Issue',
  'Class Schedule Change',
  'Course Content Issue',
  'Lab and Computer Equipment Issue',
  'Internet Connectivity Issue',
  'Classroom Environment Issue',
  'Management and Administration Issue',
  'Student Support Issue',
  'Other Complaint',
];

export interface UserRecord {
  id: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  role: UserRole;
  passwordHash: string;
  isActive: boolean;
  isSample?: boolean;
  departmentId?: string;
  campusId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentProfileRecord {
  id: string;
  userId: string;
  studentId: string;
  campusId: string;
  courseName: string;
  batchNumber: string;
  classTiming: string;
  enrollmentYear: number;
  isSample?: boolean;
}

export interface TrainerProfileRecord {
  id: string;
  userId: string;
  trainerCode: string;
  departmentId: string;
  campusId: string;
  specialization: string;
  coursesAssigned: string[];
  classTimings: string[];
  isSample?: boolean;
}

export interface CampusRecord {
  id: string;
  name: string;
  code: string;
  city: string;
  address: string;
  headOfCampus: string;
  contactEmail: string;
  activeBatches: number;
  isSample?: boolean;
  createdAt: string;
}

export interface DepartmentRecord {
  id: string;
  name: string;
  code: string;
  description: string;
  headName: string;
  email: string;
  slaHours: number;
  isSample?: boolean;
  createdAt: string;
}

export interface ComplaintAttachment {
  id: string;
  originalName: string;
  filename: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
}

export interface StatusHistoryEntry {
  status: ComplaintStatus;
  note: string;
  actorName: string;
  actorRole: UserRole | 'system';
  timestamp: string;
}

export interface InvestigationNote {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  message: string;
  internalOnly: boolean;
  createdAt: string;
}

export interface ComplaintComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  message: string;
  createdAt: string;
}

export interface PasswordResetRequestRecord {
  id: string;
  email: string;
  userId?: string;
  userName?: string;
  userRole?: UserRole;
  note?: string;
  status: 'pending' | 'code_issued' | 'completed' | 'dismissed';
  codeHash?: string;
  codeExpiresAt?: string;
  failedAttempts: number;
  requestedAt: string;
  resolvedAt?: string;
  ipAddress?: string;
}

export interface ComplaintRecord {
  id: string;
  trackingId: string;
  studentUserId: string;
  studentName: string;
  studentCode: string;
  contactNumber: string;
  preferredContactMethod: 'Email' | 'Mobile Call' | 'SMS / WhatsApp' | 'In-Portal Only';
  isAnonymous: boolean;
  campusId: string;
  campusName: string;
  courseName: string;
  batchNumber: string;
  classTiming: string;
  title: string;
  category: ComplaintCategory;
  description: string;
  complaintDate: string;
  // Trainer-specific conditional fields
  isTrainerRelated: boolean;
  trainerUserId?: string;
  trainerName?: string;
  trainerCode?: string;
  classSession?: string;
  specificIssue?: string;
  detailedExplanation?: string;
  // Workflow & assignment
  status: ComplaintStatus;
  priority: ComplaintPriority;
  assignedDepartmentId?: string;
  assignedDepartmentName?: string;
  assignedStaffName?: string;
  attachments: ComplaintAttachment[];
  statusHistory: StatusHistoryEntry[];
  investigationNotes: InvestigationNote[];
  comments: ComplaintComment[];
  adminRemarks?: string;
  studentResponse?: string;
  resolutionDetails?: string;
  resolvedAt?: string;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  complaintId?: string;
  trackingId?: string;
  type:
    | 'submitted'
    | 'assigned'
    | 'status_changed'
    | 'admin_response'
    | 'resolved'
    | 'reopened'
    | 'feedback'
    | 'comment';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface FeedbackRecord {
  id: string;
  complaintId: string;
  trackingId: string;
  studentUserId: string;
  studentName: string;
  rating: number;
  resolutionSatisfaction: 'Very Satisfied' | 'Satisfied' | 'Neutral' | 'Dissatisfied';
  comments: string;
  suggestions?: string;
  isSample?: boolean;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole | 'system';
  action: string;
  entityType: 'complaint' | 'user' | 'campus' | 'department' | 'settings' | 'auth' | 'feedback';
  entityId: string;
  summary: string;
  ipAddress?: string;
  createdAt: string;
}

export interface SystemSettingsRecord {
  organizationName: string;
  programName: string;
  portalTitle: string;
  allowAnonymousComplaints: boolean;
  allowStudentRegistration: boolean;
  defaultSlaHours: number;
  emailNotificationsEnabled: boolean;
  smtpConfigured: boolean;
  logoFilename?: string;
  logoMimeType?: string;
  logoUpdatedAt?: string;
  updatedAt: string;
}

export interface DatabaseState {
  version: number;
  sequence: number;
  adminClaimed: boolean;
  users: UserRecord[];
  studentProfiles: StudentProfileRecord[];
  trainerProfiles: TrainerProfileRecord[];
  campuses: CampusRecord[];
  departments: DepartmentRecord[];
  complaints: ComplaintRecord[];
  notifications: NotificationRecord[];
  feedbacks: FeedbackRecord[];
  auditLogs: AuditLogRecord[];
  passwordResetRequests: PasswordResetRequestRecord[];
  settings: SystemSettingsRecord;
}
