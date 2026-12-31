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

export interface CampusSummary {
  id: string;
  name: string;
  code: string;
  city: string;
  address?: string;
  headOfCampus?: string;
  contactEmail?: string;
  activeBatches: number;
  isSample?: boolean;
}

export interface DepartmentSummary {
  id: string;
  name: string;
  code: string;
  description?: string;
  headName?: string;
  email?: string;
  slaHours: number;
  isSample?: boolean;
}

export interface TrainerOption {
  id: string;
  fullName: string;
  trainerCode: string;
  campusId: string;
  departmentId: string;
  specialization: string;
  coursesAssigned: string[];
  classTimings: string[];
}

export interface StudentProfile {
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

export interface TrainerProfile {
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

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  role: UserRole;
  isActive: boolean;
  isSample?: boolean;
  campusId: string;
  campusName: string;
  departmentId: string;
  departmentName: string;
  hasPassword?: boolean;
  studentProfile: StudentProfile | null;
  trainerProfile: TrainerProfile | null;
  createdAt: string;
  updatedAt: string;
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
  actorName?: string;
  actorRole?: string;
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

export interface PasswordResetRequestItem {
  id: string;
  email: string;
  userId?: string;
  userName?: string;
  userRole?: UserRole;
  note?: string;
  status: 'pending' | 'code_issued' | 'completed' | 'dismissed';
  codeExpiresAt?: string;
  failedAttempts: number;
  requestedAt: string;
  resolvedAt?: string;
}

export interface FeedbackItem {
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

export interface ComplaintItem {
  id: string;
  trackingId: string;
  studentUserId: string;
  studentName: string;
  studentCode: string;
  contactNumber: string;
  preferredContactMethod: string;
  isAnonymous: boolean;
  campusId: string;
  campusName: string;
  courseName: string;
  batchNumber: string;
  classTiming: string;
  title: string;
  category: string;
  description: string;
  complaintDate: string;
  isTrainerRelated: boolean;
  trainerUserId?: string;
  trainerName?: string;
  trainerCode?: string;
  classSession?: string;
  specificIssue?: string;
  detailedExplanation?: string;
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
  feedback?: FeedbackItem | null;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  complaintId?: string;
  trackingId?: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  ipAddress?: string;
  createdAt: string;
}

export interface PublicConfig {
  settings: {
    organizationName: string;
    programName: string;
    portalTitle: string;
    allowAnonymousComplaints: boolean;
    allowStudentRegistration: boolean;
    defaultSlaHours: number;
    hasLogo: boolean;
    logoUrl: string | null;
    smtpConfigured: boolean;
  };
  needsAdminClaim: boolean;
  storageMode: 'mongodb' | 'disk';
  mongoConnected: boolean;
  campuses: CampusSummary[];
  departments: DepartmentSummary[];
  trainers: TrainerOption[];
  courses: string[];
  classTimings: string[];
  categories: string[];
  trainerCategories: string[];
}

export interface AnalyticsPayload {
  summary: {
    totalComplaints: number;
    pendingComplaints: number;
    inProgressComplaints: number;
    resolvedComplaints: number;
    rejectedComplaints: number;
    reopenedComplaints: number;
    totalStudents: number;
    totalTrainers: number;
    totalCampuses: number;
    totalDepartments: number;
    averageRating: number;
    feedbackCount: number;
  };
  monthlyTrends: Array<{ month: string; submitted: number; resolved: number }>;
  byCategory: Array<{ category: string; fullCategory: string; count: number }>;
  byCampus: Array<{ campus: string; total: number; resolved: number; open: number }>;
  byTrainer: Array<{ trainer: string; total: number; resolved: number }>;
  byPriority: Array<{ priority: string; count: number }>;
  byStatus: Array<{ status: string; count: number }>;
  recentActivities: AuditLogItem[];
}

export const WORKFLOW_TIMELINE_STEPS: ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
];

export const ALL_STATUSES: ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
  'Reopened',
];

export const ALL_PRIORITIES: ComplaintPriority[] = ['Low', 'Medium', 'High', 'Critical'];
