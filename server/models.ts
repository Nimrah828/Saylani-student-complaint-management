import mongoose, { Schema } from 'mongoose';

/**
 * Official Mongoose schema definitions mirroring our shared SCMS database structure.
 * Used when MONGODB_URI is configured for production MongoDB Atlas / self-hosted MongoDB.
 */

const userSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, index: true },
    mobileNumber: { type: String, default: '' },
    role: { type: String, enum: ['student', 'admin', 'trainer'], required: true, index: true },
    passwordHash: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    isSample: { type: Boolean, default: false },
    departmentId: { type: String },
    campusId: { type: String },
  },
  { timestamps: true }
);

const studentProfileSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  studentId: { type: String, required: true, unique: true },
  campusId: { type: String, required: true },
  courseName: { type: String, required: true },
  batchNumber: { type: String, required: true },
  classTiming: { type: String, required: true },
  enrollmentYear: { type: Number, default: 2026 },
  isSample: { type: Boolean, default: false },
});

const trainerProfileSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  trainerCode: { type: String, required: true, unique: true },
  departmentId: { type: String, required: true },
  campusId: { type: String, required: true },
  specialization: { type: String, default: '' },
  coursesAssigned: [{ type: String }],
  classTimings: [{ type: String }],
  isSample: { type: Boolean, default: false },
});

const campusSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    city: { type: String, required: true },
    address: { type: String, default: '' },
    headOfCampus: { type: String, default: '' },
    contactEmail: { type: String, default: '' },
    activeBatches: { type: Number, default: 0 },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const departmentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    description: { type: String, default: '' },
    headName: { type: String, default: '' },
    email: { type: String, default: '' },
    slaHours: { type: Number, default: 48 },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const complaintSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    trackingId: { type: String, required: true, unique: true, index: true },
    studentUserId: { type: String, required: true, index: true },
    studentName: { type: String, required: true },
    studentCode: { type: String, required: true },
    contactNumber: { type: String, default: '' },
    preferredContactMethod: { type: String, default: 'Email' },
    isAnonymous: { type: Boolean, default: false },
    campusId: { type: String, required: true, index: true },
    campusName: { type: String, required: true },
    courseName: { type: String, required: true },
    batchNumber: { type: String, required: true },
    classTiming: { type: String, required: true },
    title: { type: String, required: true },
    category: { type: String, required: true, index: true },
    description: { type: String, required: true },
    complaintDate: { type: String, required: true },
    isTrainerRelated: { type: Boolean, default: false, index: true },
    trainerUserId: { type: String, index: true },
    trainerName: { type: String },
    trainerCode: { type: String },
    classSession: { type: String },
    specificIssue: { type: String },
    detailedExplanation: { type: String },
    status: { type: String, required: true, index: true },
    priority: { type: String, required: true, index: true },
    assignedDepartmentId: { type: String, index: true },
    assignedDepartmentName: { type: String },
    assignedStaffName: { type: String },
    attachments: { type: [Schema.Types.Mixed], default: [] },
    statusHistory: { type: [Schema.Types.Mixed], default: [] },
    investigationNotes: { type: [Schema.Types.Mixed], default: [] },
    comments: { type: [Schema.Types.Mixed], default: [] },
    adminRemarks: { type: String },
    studentResponse: { type: String },
    resolutionDetails: { type: String },
    resolvedAt: { type: String },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const notificationSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  complaintId: { type: String },
  trackingId: { type: String },
  type: { type: String, required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  isRead: { type: Boolean, default: false },
  createdAt: { type: String, required: true },
});

const feedbackSchema = new Schema({
  id: { type: String, required: true, unique: true },
  complaintId: { type: String, required: true, unique: true },
  trackingId: { type: String, required: true },
  studentUserId: { type: String, required: true },
  studentName: { type: String, required: true },
  rating: { type: Number, min: 1, max: 5, required: true },
  resolutionSatisfaction: { type: String, required: true },
  comments: { type: String, default: '' },
  suggestions: { type: String },
  isSample: { type: Boolean, default: false },
  createdAt: { type: String, required: true },
});

const auditLogSchema = new Schema({
  id: { type: String, required: true, unique: true },
  actorId: { type: String, required: true },
  actorName: { type: String, required: true },
  actorRole: { type: String, required: true },
  action: { type: String, required: true },
  entityType: { type: String, required: true },
  entityId: { type: String, required: true },
  summary: { type: String, required: true },
  ipAddress: { type: String },
  createdAt: { type: String, required: true },
});

const stateSnapshotSchema = new Schema({
  key: { type: String, required: true, unique: true },
  payload: { type: Schema.Types.Mixed, required: true },
  updatedAt: { type: String, required: true },
});

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
export const StudentProfileModel =
  mongoose.models.StudentProfile || mongoose.model('StudentProfile', studentProfileSchema);
export const TrainerProfileModel =
  mongoose.models.TrainerProfile || mongoose.model('TrainerProfile', trainerProfileSchema);
export const CampusModel = mongoose.models.Campus || mongoose.model('Campus', campusSchema);
export const DepartmentModel =
  mongoose.models.Department || mongoose.model('Department', departmentSchema);
export const ComplaintModel =
  mongoose.models.Complaint || mongoose.model('Complaint', complaintSchema);
export const NotificationModel =
  mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
export const FeedbackModel =
  mongoose.models.Feedback || mongoose.model('Feedback', feedbackSchema);
export const AuditLogModel =
  mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);
export const StateSnapshotModel =
  mongoose.models.StateSnapshot || mongoose.model('StateSnapshot', stateSnapshotSchema);
