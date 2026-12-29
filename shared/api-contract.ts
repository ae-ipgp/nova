/**
 * Contract between the web app and the Apps Script gateway (ADR-0001).
 *
 * Transport: one POST endpoint. Body is JSON sent as text/plain so the browser
 * makes a "simple" CORS request (Apps Script cannot answer preflight).
 * Apps Script cannot set HTTP status codes, so every response is an envelope.
 */
import type {
  AccountStatus,
  Area,
  AssignableRole,
  AttendanceStatus,
  NotifyKind,
  MeetingStatus,
  NoticeType,
  OprStyle,
  ReferenceRequestStatus,
  RoleKey,
  SessionStatus,
  VisibilityLevel,
} from './domain'

export const API_ERROR_CODES = [
  'BAD_REQUEST',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'BUSY',
  'INTERNAL',
  'NOT_CONFIGURED',
] as const
export type ApiErrorCode = (typeof API_ERROR_CODES)[number]

export interface ApiError {
  code: ApiErrorCode
  message: string
}

export type ApiResponse<T> = { ok: true; data: T } | { ok: false; error: ApiError }

export interface ApiRequest<A extends ActionName = ActionName> {
  action: A
  payload: ActionMap[A]['payload']
  /** Supabase access token (JWT). Sent in the body, not a header, to avoid CORS preflight. */
  token?: string
}

// ---------------------------------------------------------------------------
// Payload and result types
// ---------------------------------------------------------------------------

export interface HealthResult {
  status: 'ok'
  schemaVersion: number | null
  configured: boolean
  time: string
}

export type StatusState = 'ok' | 'warn' | 'fail' | 'off'
/** One line of the SUAK status page. The wording lives in the browser (translated); the gateway sends ids, states and plain values. */
export interface StatusItem {
  id: 'gateway' | 'data' | 'schema' | 'suak' | 'login' | 'drive' | 'mail' | 'push' | 'triggers' | 'activity'
  state: StatusState
  /** A number, a text value or null; meaning depends on `id` (see the status page). */
  value: string | number | null
  /** Second value where one is needed (schema: the version this build expects; triggers: how many are missing). */
  extra?: string | number | null
}
export interface StatusResult {
  checkedAt: string
  items: StatusItem[]
}

/** Public projection of a JPP session (jpp_sessions.publicColumns). */
export interface PublicSession {
  id: string
  name: string
  startDate: string
  endDate: string
}

/** Yearly session handover: the old session is archived, the new one becomes active, series and members roll over. */
export interface HandoverPayload {
  name: string
  startDate: string
  endDate: string
  /** none: nobody is carried over; people: names only (positions left blank for SUAK to fill); positions: names and positions. */
  members: 'none' | 'people' | 'positions'
  /** Start a new numbering series (serial 1) for the new year, with the same pattern, category and file number. */
  rollSeries: boolean
}
export interface HandoverResult {
  session: PublicSession
  archived: string
  membersCarried: number
  seriesRolled: number
  seriesSkipped: number
}

export interface SessionInfo extends PublicSession {
  status: SessionStatus
}

/**
 * - active:       registered, account active, may use the workspace
 * - unregistered: valid DELIMa sign-in, but SUAK has not registered this email
 * - inactive:     registered, but suspended or deactivated
 */
export type AccessStatus = 'active' | 'unregistered' | 'inactive'

export interface MeResult {
  email: string
  status: AccessStatus
  profile: { id: string; fullName: string; accountStatus: AccountStatus } | null
  roles: RoleKey[]
  activeSession: PublicSession | null
  membership: { position: string; bureau: string } | null
  /** System emails this person switched off. */
  notifyOff: NotifyKind[]
  /** Delegated areas ("Jika diberi"); SUAK implicitly holds all. */
  areas: Area[]
  /** SUAK, or someone SUAK has lent approval to right now (a time-limited, audited delegation). */
  canApproveReferences: boolean
}

export interface UserSummary {
  profileId: string
  email: string
  fullName: string
  accountStatus: AccountStatus
  /** True once the person has signed in at least once. */
  linked: boolean
  roles: AssignableRole[]
  areas: Area[]
  position: string
  bureau: string
  publicListing: boolean
}

export interface RegisterUserPayload {
  email: string
  fullName: string
  roles: AssignableRole[]
  /** Optional membership in the active JPP session. */
  position?: string
  bureau?: string
  publicListing?: boolean
}

// ---------------------------------------------------------------------------
// Shared building blocks
// ---------------------------------------------------------------------------

export interface FilePayload {
  name: string
  mimeType: string
  base64: string
}
export interface DownloadResult {
  name: string
  mimeType: string
  base64: string
}
export interface FileRef {
  id: string
  name: string
  mimeType: string
}
export interface Person {
  profileId: string
  name: string
}

// ---------------------------------------------------------------------------
// Public portal
// ---------------------------------------------------------------------------

export interface SiteConfig {
  settings: Record<string, string>
  activeSession: PublicSession | null
}

export interface PublicAnnouncement {
  id: string
  title: string
  body: string
  /** Optional English version; the site falls back to the Malay text when empty. */
  titleEn: string
  bodyEn: string
  publishAt: string
  category: string
  pinned: boolean
  /** Attached memo / letter / statement (empty when none). */
  fileName: string
}

export interface PublicMeetingAttendance {
  id: string
  title: string
  meetingType: string
  startsAt: string
  counts: { present: number; late: number; excused: number; absent: number }
  /** Only present when SUAK set the public mode to "named"; never includes reasons. */
  rows?: { name: string; position: string; bureau: string; status: AttendanceStatus }[]
}
export interface PublicAttendance {
  mode: 'aggregate' | 'named'
  meetings: PublicMeetingAttendance[]
}

export interface PublicTemplate {
  id: string
  category: string
  title: string
  description: string
  version: string
  updatedAt: string
  fileName: string
}
export interface PublicDocument {
  id: string
  title: string
  category: string
  referenceNumber: string
  publishedAt: string
  fileName: string
}
export interface PublicLeader {
  name: string
  position: string
  bureau: string
}
/** Result of checking approved minutes by their QR code. Existence only: no title, content or names. */
export interface VerifyMinutesResult {
  found: boolean
  meetingType?: string
  meetingDate?: string
  approvedAt?: string
}

export interface VerifyResult {
  found: boolean
  status?: 'issued' | 'voided'
  issuedAt?: string
  typeName?: string
}

/** Admin-edited page content (texts, links, photos, files, lists). */
export type ContentKind = 'text' | 'image' | 'file' | 'list'
export interface ContentItem {
  id: string
  kind: ContentKind
  ms: string
  en: string
  /** Link target (https://, /internal-path, mailto: or tel:). */
  url: string
  /** For lists: JSON array of items with string fields. */
  json: string
  /** Changes whenever the row or its file changes; clients cache files by it. */
  version: string
  /** The element is hidden from visitors (SUAK still sees it, faded, in edit mode). */
  hidden: boolean
}
export interface ContentSetPayload {
  id: string
  kind: ContentKind
  ms?: string
  en?: string
  url?: string
  json?: string
  file?: FilePayload
  removeFile?: boolean
  hidden?: boolean
}
export interface VisitResult {
  total: number
}

export interface BrandResult {
  version: string
  logo: DownloadResult | null
  favicon: DownloadResult | null
  /** Expanded logo shown in the footer. */
  logoFull: DownloadResult | null
}
export interface BrandSetPayload {
  logo?: FilePayload
  favicon?: FilePayload
  logoFull?: FilePayload
  removeLogoFull?: boolean
  removeLogo?: boolean
  removeFavicon?: boolean
  /** '' resets to the default colour. */
  primary?: string
  accent?: string
}

export interface LetterheadSetPayload {
  /** Official letterhead artwork (PNG/JPG/WebP). When present it replaces the three text lines on every generated letter. */
  image?: FilePayload
  removeImage?: boolean
  /** Name of the uploaded template the lines were detected from (shown to SUAK; informational). */
  source?: string
  /** Three detected or edited text lines (line 3 = address). Omit to leave unchanged. */
  lines?: [string, string, string]
}
export interface LetterheadResult {
  image: FilePayload | null
  source: string
  lines: [string, string, string]
}

export interface SearchItem {
  id: string
  title: string
  subtitle: string
  /** In-app path to open the result. */
  href: string
}
export interface SearchGroup {
  /** Stable key (e-surat, mesyuarat, …); the UI translates the heading from it. */
  kind: string
  items: SearchItem[]
}

// ---------------------------------------------------------------------------
// Administration
// ---------------------------------------------------------------------------

export interface SettingField {
  key: string
  label: string
  kind: 'text' | 'textarea' | 'boolean' | 'select'
  options?: string[]
  help?: string
  max: number
  public: boolean
}
export interface SettingsResult {
  fields: SettingField[]
  values: Record<string, string>
}
export interface AuditEntry {
  id: string
  at: string
  actor: string
  action: string
  entityType: string
  entityId: string
  before: string
  after: string
}
export interface SeriesView {
  id: string
  prefix: string
  pattern: string
  year: number
  nextSequence: number
  padding: number
  /** JPP category code (e.g. 100) and its name; empty for an old-style series. */
  categoryCode: string
  categoryName: string
  /** File number and volume (JLD.) printed in the reference. */
  fileNo: string
  volume: string
  active: boolean
  effectiveDate: string
  version: number
  /** What the next number would look like (preview only; never reserved). */
  preview: string
}
export interface SeriesPayload {
  id?: string
  prefix: string
  pattern: string
  year: number
  nextSequence: number
  padding: number
  categoryCode?: string
  categoryName?: string
  fileNo?: string
  volume?: string
  active: boolean
}
export interface DocumentTypeView {
  id: string
  code: string
  name: string
  kind: 'letter' | 'certificate'
  description: string
  fields: { key: string; label: string; required: boolean; type: 'text' | 'textarea' | 'date'; max?: number }[]
  bodyTemplate: string
  isDemo: boolean
  active: boolean
}
export interface DocumentTypePayload {
  id?: string
  code: string
  name: string
  kind: 'letter' | 'certificate'
  description: string
  fields: DocumentTypeView['fields']
  bodyTemplate: string
  active: boolean
}
export interface GroupView {
  id: string
  name: string
  profileIds: string[]
  active: boolean
}

// ---------------------------------------------------------------------------
// M01 e-Surat
// ---------------------------------------------------------------------------

export interface RefRequestView {
  id: string
  /** Temporary application ID — NOT an official reference number (LTR-03). */
  applicationId: string
  status: ReferenceRequestStatus
  letterType: string
  subject: string
  recipient: string
  purpose: string
  letterDate: string
  documentTypeId: string
  documentTypeName: string
  fields: Record<string, string>
  applicant: Person
  createdAt: string
  reviewedAt: string
  reviewNote: string
  referenceNumber: string
  voided: boolean
  hasPdf: boolean
  /** Name of the uploaded letter ('' when none). */
  fileName: string
  /** Category shown as "100 — Name" when the type is a series category code. */
  letterTypeLabel: string
  /** The requester's rating (1–5) of a completed request; 0 = none yet. */
  feedbackRating: number
  feedbackNote: string
}
export interface RefRequestDetail extends RefRequestView {
  history: { at: string; actor: string; action: string }[]
}
export interface RefRequestPayload {
  id?: string
  letterType: string
  subject: string
  recipient: string
  purpose: string
  letterDate: string
  documentTypeId?: string
  fields?: Record<string, string>
  /** The letter to be numbered (PDF or DOCX), reviewed by SUAK. */
  letterFile?: FilePayload
  removeLetterFile?: boolean
  submit: boolean
}
export interface RegisterEntry {
  id: string
  referenceNumber: string
  requestId: string
  subject: string
  recipient: string
  letterType: string
  issuedAt: string
  issuedBy: string
  voidedAt: string
  voidReason: string
}
export interface CorrespondenceEntry {
  id: string
  direction: 'in' | 'out'
  referenceNumber: string
  subject: string
  sender: string
  recipient: string
  letterDate: string
  note: string
  file: FileRef | null
  createdAt: string
}
export interface CorrespondencePayload {
  direction: 'in' | 'out'
  subject: string
  sender: string
  recipient: string
  letterDate: string
  note?: string
  referenceNumber?: string
  file?: FilePayload
}

// ---------------------------------------------------------------------------
// M02 e-Mesyuarat
// ---------------------------------------------------------------------------

export interface MeetingView {
  id: string
  title: string
  meetingType: string
  startsAt: string
  endsAt: string
  location: string
  link: string
  status: MeetingStatus
  cancelReason: string
  published: boolean
  inviteeCount: number
  verifiedCount: number
}
export interface InviteeView {
  memberId: string
  name: string
  position: string
  bureau: string
  status: AttendanceStatus
  /** Private reason: only returned to users who may manage attendance. */
  reason: string
  verified: boolean
  verifiedBy: string
  verifiedAt: string
  exemptReason: string
  exemptUntil: string
}
export interface AgendaItem {
  sequence: number
  title: string
  presenter: string
  notes: string
}
export interface MinutesView {
  version: number
  content: string
  approvalStatus: 'draft' | 'submitted' | 'approved'
  approvedAt: string
}
export interface ActionView {
  id: string
  meetingId: string
  meetingTitle: string
  description: string
  ownerId: string
  ownerName: string
  dueDate: string
  status: 'open' | 'done'
  overdue: boolean
}
export interface MeetingDetail {
  meeting: MeetingView
  invitees: InviteeView[]
  agenda: AgendaItem[]
  minutes: MinutesView | null
  actions: ActionView[]
  canManage: boolean
  canVerify: boolean
}
export interface MeetingPayload {
  id?: string
  title: string
  meetingType: string
  startsAt: string
  endsAt: string
  location: string
  link?: string
  /** Members invited (profile ids of active jpp_members). Omit to invite every active member. */
  memberIds?: string[]
}
/** The signed-in person's own run of consecutive meetings attended. Nobody else's. */
export interface AttendanceStreak {
  /** Consecutive verified meetings attended, newest first, ending now. */
  current: number
  best: number
  /** Meetings counted: past, not cancelled, verified, not exempted. */
  counted: number
}
export interface AttendanceSummaryRow {
  memberId: string
  name: string
  position: string
  bureau: string
  present: number
  late: number
  excused: number
  absent: number
  exempted: number
  pending: number
  attended: number
  eligible: number
  percent: number | null
}
export interface MemberOption {
  memberId: string
  profileId: string
  name: string
  position: string
  bureau: string
}

// ---------------------------------------------------------------------------
// M03 Hebahan
// ---------------------------------------------------------------------------

export type NoticeStatus = 'draft' | 'ready' | 'scheduled' | 'sending' | 'sent' | 'partial' | 'failed' | 'cancelled'
export interface RecipientSpec {
  all?: boolean
  roles?: AssignableRole[]
  bureaus?: string[]
  groupIds?: string[]
  profileIds?: string[]
}
export interface NoticeView {
  id: string
  type: NoticeType
  subject: string
  body: string
  eventAt: string
  location: string
  link: string
  meetingId: string
  status: NoticeStatus
  scheduledAt: string
  sentAt: string
  recipientSpec: RecipientSpec
  recipientCount: number
  sentCount: number
  failedCount: number
  createdAt: string
  createdBy: string
}
export interface NoticePayload {
  id?: string
  type: NoticeType
  subject: string
  body: string
  eventAt?: string
  location?: string
  link?: string
  meetingId?: string
  recipientSpec: RecipientSpec
  scheduledAt?: string
}
export interface RecipientPreview {
  count: number
  people: { profileId: string; name: string; emailMasked: string }[]
}
export interface NoticePreview {
  subject: string
  html: string
  text: string
  recipients: RecipientPreview
  quotaRemaining: number
}
export interface DeliveryRow {
  id: string
  name: string
  emailMasked: string
  status: 'pending' | 'sent' | 'failed'
  error: string
  sentAt: string
}

// ---------------------------------------------------------------------------
// M04 Hab Templat / M05 e-OPR / M06 Arkib
// ---------------------------------------------------------------------------

/** A blank in an official template that a person can fill in online (found automatically, reviewed by staff). */
export interface TemplateField {
  /** Stable id, e.g. "b3" or "f:nama". */
  id: string
  label: string
  type: 'text' | 'textarea' | 'date'
  source: 'docx' | 'pdf-form' | 'pdf-text'
  /** Positions of the blanks (document order) this field fills; empty for PDF form fields. */
  blanks: number[]
  /** PDF form field name (source pdf-form). */
  formName?: string
}

export interface TemplateView {
  id: string
  category: string
  title: string
  description: string
  version: string
  accessLevel: 'internal' | 'public'
  status: 'active' | 'archived'
  fileName: string
  mimeType: string
  sizeBytes: number
  updatedAt: string
  /** Blanks that can be filled online (empty when the file has none or was not analysed). */
  fields: TemplateField[]
}
export interface TemplatePayload {
  id?: string
  category: string
  title: string
  description: string
  accessLevel: 'internal' | 'public'
  file?: FilePayload
  /** Reviewed blanks for the file (sent with a new file, or alone to correct them). */
  fields?: TemplateField[]
}

export interface OprContent {
  programName: string
  organiser: string
  date: string
  time: string
  venue: string
  background: string
  objectives: string
  execution: string
  participantCount: string
  targetGroup: string
  parties: string
  outcome: string
  impact: string
  images: { fileId: string; caption: string; credit: string }[]
  strengths: string
  issues: string
  suggestions: string
  preparedBy: string
}
export type OprStatusView = 'draft' | 'submitted' | 'revision_requested' | 'approved'
export interface OprView {
  id: string
  title: string
  programDate: string
  status: OprStatusView
  style: OprStyle
  version: number
  content: OprContent
  owner: Person
  reviewNote: string
  updatedAt: string
  hasFinal: boolean
  canEdit: boolean
  canReview: boolean
}
export interface OprPayload {
  id?: string
  style: OprStyle
  content: OprContent
}

export interface ArchiveView {
  id: string
  title: string
  category: string
  referenceNumber: string
  module: string
  description: string
  visibility: VisibilityLevel
  status: 'active' | 'archived'
  fileName: string
  mimeType: string
  version: number
  sessionName: string
  createdAt: string
  publishedAt: string
  owner: string
}
export interface ArchiveQuery {
  q?: string
  module?: string
  category?: string
  visibility?: VisibilityLevel
  status?: 'active' | 'archived'
  from?: string
  to?: string
}
export interface ArchiveUploadPayload {
  title: string
  category: string
  description?: string
  referenceNumber?: string
  visibility: 'private' | 'internal'
  file: FilePayload
}

// ---------------------------------------------------------------------------
// Papan Notis (Announcements) & dashboard
// ---------------------------------------------------------------------------

export interface AnnouncementView {
  id: string
  title: string
  body: string
  titleEn: string
  bodyEn: string
  category: string
  visibility: VisibilityLevel
  status: 'draft' | 'published' | 'archived'
  pinned: boolean
  publishAt: string
  expiresAt: string
  createdAt: string
  author: string
  /** Published within the last 3 days (TERKINI). */
  recent: boolean
  fileName: string
  /** Notifications (e-mail + device) are still to be sent when it goes live. */
  notifyPending: boolean
  notifiedAt: string
}
export interface DelegationView {
  id: string
  delegate: { profileId: string; name: string; position: string }
  startsAt: string
  endsAt: string
  note: string
  grantedBy: string
  status: 'active' | 'expired' | 'revoked'
}
export interface PublicGalleryItem {
  id: string
  kind: 'photo' | 'youtube'
  title: string
  titleEn: string
  /** YouTube video id (kind youtube). */
  url: string
  fileName: string
}
export interface GalleryItemView extends PublicGalleryItem {
  status: 'published' | 'archived'
  sort: number
}
export interface GalleryPayload {
  id?: string
  kind: 'photo' | 'youtube'
  title: string
  titleEn: string
  /** A YouTube link or video id (kind youtube). */
  video?: string
  file?: FilePayload
  status: 'published' | 'archived'
}
export interface StatsResult {
  generatedAt: string
  requests: { total: number; byStatus: Record<string, number>; approvalRate: number | null; avgReviewHours: number | null; byMonth: { month: string; submitted: number; approved: number }[] }
  meetings: { total: number; upcoming: number; completed: number; avgAttendancePercent: number | null }
  announcements: { published: number }
  feedback: { count: number; average: number | null }
  members: number
}
/** One thing waiting for a decision, from any module. */
export interface InboxItem {
  kind: 'request' | 'minutes' | 'opr' | 'notice'
  id: string
  title: string
  subtitle: string
  /** When it started waiting (oldest first). */
  at: string
  href: string
  /** Waiting more than 3 days. */
  overdue: boolean
}
export interface AnonymiseResult {
  cutoff: string
  dryRun: boolean
  requests: number
  files: number
  recipients: number
  reasons: number
}
export interface AnnouncementReads {
  /** Members who have opened it. */
  count: number
  /** Everyone who should see it (active JPP members, secretariat and SUAK). */
  total: number
  readers: { name: string; readAt: string }[]
  unread: string[]
}
export interface AnnouncementPayload {
  id?: string
  title: string
  body: string
  titleEn?: string
  bodyEn?: string
  category: string
  visibility: 'internal' | 'public'
  pinned: boolean
  publishAt?: string
  expiresAt?: string
  status: 'draft' | 'published' | 'archived'
  /** Attach a memo or letter (PDF, DOCX, image…). */
  file?: FilePayload
  removeFile?: boolean
  /** E-mail every JPP member and notify their devices when it goes live (default true). */
  notify?: boolean
}

export interface PushStatus {
  /** Firebase is set up on the server (service account present). */
  configured: boolean
  /** This person's registered devices. */
  devices: number
}
export interface PushSendResult {
  recipients: number
  sent: number
}

export interface DashboardSummary {
  pendingReferences: number
  myReferenceByStatus: Partial<Record<ReferenceRequestStatus, number>>
  nextMeeting: MeetingView | null
  openActions: ActionView[]
  oprInProgress: number
  correspondenceThisMonth: number
  board: AnnouncementView[]
  recentActivity: { at: string; actor: string; action: string; entityType: string }[]
}

// ---------------------------------------------------------------------------
// Action map
// ---------------------------------------------------------------------------

type Empty = Record<string, never>

/**
 * Every gateway action. Each phase adds its actions here first so client and
 * server stay in lockstep. Access rules live in backend/src/actions.
 */
export interface ActionMap {
  // system & public
  'system.health': { payload: Empty; result: HealthResult }
  'session.active': { payload: Empty; result: PublicSession | null }
  'admin.status': { payload: Empty; result: StatusResult }
  'site.config': { payload: Empty; result: SiteConfig }
  'public.announcements': { payload: Empty; result: PublicAnnouncement[] }
  'public.announcements.file': { payload: { id: string }; result: DownloadResult }
  'public.attendance': { payload: Empty; result: PublicAttendance }
  'public.templates': { payload: Empty; result: PublicTemplate[] }
  'public.templates.download': { payload: { id: string }; result: DownloadResult }
  'public.archive': { payload: Empty; result: PublicDocument[] }
  'public.archive.download': { payload: { id: string }; result: DownloadResult }
  'public.leaders': { payload: Empty; result: { session: PublicSession | null; leaders: PublicLeader[] } }
  'public.verify': { payload: { reference: string }; result: VerifyResult }
  'public.verify.minutes': { payload: { id: string }; result: VerifyMinutesResult }
  'public.brand': { payload: Empty; result: BrandResult }
  'text.translate': { payload: { text: string; to?: 'ms' | 'en' }; result: { text: string } }
  'public.content': { payload: Empty; result: ContentItem[] }
  'public.content.file': { payload: { id: string }; result: DownloadResult | null }
  'public.visit': { payload: Empty; result: VisitResult }
  'public.search': { payload: { q: string }; result: SearchGroup[] }

  // identity & administration
  'auth.me': { payload: Empty; result: MeResult }
  'me.prefs.set': { payload: { notifyOff: NotifyKind[] }; result: { notifyOff: NotifyKind[] } }
  'dashboard.summary': { payload: Empty; result: DashboardSummary }
  'search.global': { payload: { q: string }; result: SearchGroup[] }
  'admin.users.list': { payload: Empty; result: UserSummary[] }
  'admin.users.register': { payload: RegisterUserPayload; result: UserSummary }
  'admin.users.setStatus': {
    payload: { profileId: string; status: Exclude<AccountStatus, 'invited'> }
    result: UserSummary
  }
  'admin.users.setMembership': {
    payload: { profileId: string; position: string; bureau: string; publicListing: boolean }
    result: UserSummary
  }
  'admin.roles.grant': { payload: { profileId: string; role: AssignableRole }; result: UserSummary }
  'admin.roles.revoke': { payload: { profileId: string; role: AssignableRole }; result: UserSummary }
  'admin.areas.grant': { payload: { profileId: string; area: Area }; result: UserSummary }
  'admin.areas.revoke': { payload: { profileId: string; area: Area }; result: UserSummary }
  'admin.sessions.list': { payload: Empty; result: SessionInfo[] }
  'admin.sessions.create': { payload: { name: string; startDate: string; endDate: string }; result: SessionInfo }
  'admin.sessions.activate': { payload: { sessionId: string }; result: SessionInfo[] }
  'admin.sessions.handover': { payload: HandoverPayload; result: HandoverResult }
  'admin.brand.set': { payload: BrandSetPayload; result: BrandResult }
  'admin.letterhead.get': { payload: Empty; result: LetterheadResult }
  'admin.letterhead.set': { payload: LetterheadSetPayload; result: LetterheadResult }
  'admin.content.set': { payload: ContentSetPayload; result: ContentItem }
  'admin.content.reset': { payload: { id: string }; result: { id: string } }
  'admin.backup.export': { payload: Empty; result: DownloadResult }
  'admin.settings.get': { payload: Empty; result: SettingsResult }
  'admin.settings.set': { payload: { values: Record<string, string> }; result: SettingsResult }
  'admin.audit.list': { payload: { action?: string; limit?: number }; result: AuditEntry[] }
  'admin.series.list': { payload: Empty; result: SeriesView[] }
  'admin.series.save': { payload: SeriesPayload; result: SeriesView[] }
  'admin.doctypes.list': { payload: Empty; result: DocumentTypeView[] }
  'admin.doctypes.save': { payload: DocumentTypePayload; result: DocumentTypeView[] }
  'admin.groups.list': { payload: Empty; result: GroupView[] }
  'admin.groups.save': { payload: { id?: string; name: string; profileIds: string[]; active: boolean }; result: GroupView[] }

  // M01 e-Surat
  'ref.options': { payload: Empty; result: { types: DocumentTypeView[]; categories: string[]; seriesCategories: { code: string; name: string }[]; cannedReplies: string[] } }
  'ref.request.file': { payload: { id: string }; result: DownloadResult }
  'ref.request.list': { payload: { scope: 'mine' | 'all' }; result: RefRequestView[] }
  'ref.request.get': { payload: { id: string }; result: RefRequestDetail }
  'ref.request.save': { payload: RefRequestPayload; result: RefRequestView }
  'ref.request.cancel': { payload: { id: string }; result: RefRequestView }
  'ref.approve': { payload: { id: string; note?: string }; result: RefRequestView }
  'ref.reject': { payload: { id: string; reason: string }; result: RefRequestView }
  'ref.void': { payload: { id: string; reason: string }; result: RefRequestView }
  'ref.pdf': { payload: { id: string }; result: DownloadResult }
  'ref.register': { payload: Empty; result: RegisterEntry[] }
  'corr.list': { payload: { direction?: 'in' | 'out' }; result: CorrespondenceEntry[] }
  'corr.create': { payload: CorrespondencePayload; result: CorrespondenceEntry }
  'corr.file': { payload: { id: string }; result: DownloadResult }

  // M02 e-Mesyuarat
  'mtg.members': { payload: Empty; result: MemberOption[] }
  'mtg.list': { payload: Empty; result: MeetingView[] }
  'mtg.get': { payload: { id: string }; result: MeetingDetail }
  'mtg.save': { payload: MeetingPayload; result: MeetingDetail }
  'mtg.cancel': { payload: { id: string; reason: string }; result: MeetingDetail }
  'mtg.publish': { payload: { id: string; publish: boolean }; result: MeetingDetail }
  'mtg.exempt': { payload: { meetingId: string; memberId: string; reason: string; until?: string; clear?: boolean }; result: MeetingDetail }
  'mtg.attendance.set': {
    payload: { meetingId: string; entries: { memberId: string; status: AttendanceStatus; reason?: string }[]; editReason?: string }
    result: MeetingDetail
  }
  'mtg.attendance.verify': { payload: { meetingId: string }; result: MeetingDetail }
  'mtg.agenda.save': { payload: { meetingId: string; items: Omit<AgendaItem, 'sequence'>[] }; result: MeetingDetail }
  'mtg.minutes.save': { payload: { meetingId: string; content: string; submit: boolean }; result: MeetingDetail }
  'mtg.minutes.approve': { payload: { meetingId: string }; result: MeetingDetail }
  'mtg.action.save': {
    payload: { id?: string; meetingId: string; description: string; ownerId: string; dueDate: string; status: 'open' | 'done' }
    result: MeetingDetail
  }
  'mtg.summary': { payload: Empty; result: AttendanceSummaryRow[] }
  'mtg.streak': { payload: Empty; result: AttendanceStreak }

  // M03 Hebahan
  'notice.list': { payload: Empty; result: NoticeView[] }
  'notice.get': { payload: { id: string }; result: NoticeView }
  'notice.save': { payload: NoticePayload; result: NoticeView }
  'notice.recipients': { payload: { spec: RecipientSpec }; result: RecipientPreview }
  'notice.preview': { payload: { id: string }; result: NoticePreview }
  'notice.markReady': { payload: { id: string }; result: NoticeView }
  'notice.send': { payload: { id: string; confirmCount: number }; result: NoticeView }
  'notice.retry': { payload: { id: string }; result: NoticeView }
  'notice.cancel': { payload: { id: string }; result: NoticeView }
  'notice.deliveries': { payload: { id: string }; result: DeliveryRow[] }

  // M04 / M05 / M06
  'tpl.list': { payload: Empty; result: TemplateView[] }
  'tpl.save': { payload: TemplatePayload; result: TemplateView }
  'tpl.archive': { payload: { id: string; archived: boolean }; result: TemplateView }
  'tpl.download': { payload: { id: string }; result: DownloadResult }
  'opr.list': { payload: { scope: 'mine' | 'all' }; result: OprView[] }
  'opr.get': { payload: { id: string }; result: OprView }
  'opr.save': { payload: OprPayload; result: OprView }
  'opr.image.add': { payload: { oprId: string; file: FilePayload }; result: { fileId: string } }
  'opr.image.get': { payload: { oprId: string; fileId: string }; result: DownloadResult }
  'opr.submit': { payload: { id: string }; result: OprView }
  'opr.review': { payload: { id: string; decision: 'approve' | 'revise'; note?: string }; result: OprView }
  'opr.pdf': { payload: { id: string }; result: DownloadResult }
  'arc.list': { payload: ArchiveQuery; result: ArchiveView[] }
  'arc.upload': { payload: ArchiveUploadPayload; result: ArchiveView }
  'arc.download': { payload: { id: string }; result: DownloadResult }
  'arc.setVisibility': { payload: { id: string; visibility: VisibilityLevel }; result: ArchiveView }
  'arc.setStatus': { payload: { id: string; status: 'active' | 'archived' }; result: ArchiveView }

  // Papan Notis / Pengumuman
  'ann.list': { payload: { scope: 'board' | 'manage' }; result: AnnouncementView[] }
  'ann.save': { payload: AnnouncementPayload; result: AnnouncementView }
  'ann.file': { payload: { id: string }; result: DownloadResult }
  'ann.read': { payload: { id: string }; result: { counted: boolean } }
  'delegation.list': { payload: Empty; result: DelegationView[] }
  'delegation.grant': { payload: { profileId: string; endsAt: string; note?: string }; result: DelegationView[] }
  'delegation.revoke': { payload: { id: string }; result: DelegationView[] }
  'ref.feedback': { payload: { id: string; rating: number; note?: string }; result: RefRequestView }
  'gallery.list': { payload: Empty; result: PublicGalleryItem[] }
  'gallery.image': { payload: { id: string }; result: DownloadResult }
  'gallery.admin': { payload: Empty; result: GalleryItemView[] }
  'gallery.save': { payload: GalleryPayload; result: GalleryItemView[] }
  'gallery.move': { payload: { id: string; direction: 'up' | 'down' }; result: GalleryItemView[] }
  'gallery.delete': { payload: { id: string }; result: GalleryItemView[] }
  'admin.stats': { payload: Empty; result: StatsResult }
  'staff.inbox': { payload: Empty; result: InboxItem[] }
  'admin.year.export': { payload: { year: number }; result: DownloadResult }
  'admin.anonymise': { payload: { cutoff: string; dryRun: boolean }; result: AnonymiseResult }
  'ann.reads': { payload: { id: string }; result: AnnouncementReads }
  'me.push.status': { payload: Empty; result: PushStatus }
  'me.push.register': { payload: { token: string; label?: string }; result: PushStatus }
  'me.push.unregister': { payload: { token: string }; result: PushStatus }
  'admin.push.send': { payload: { title: string; body: string; url?: string; toSelf?: boolean }; result: PushSendResult }
}

export type ActionName = keyof ActionMap
