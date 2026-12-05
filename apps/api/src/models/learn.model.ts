import { query } from "../config/db.js";

export type CourseCategory = "free" | "upcoming" | "certificate";
export type GroupType = "study" | "training" | "tutorial";

export interface LearnCourseSummary {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  category: CourseCategory;
  level: string;
  metaLabel: string;
  badgeLabel: string;
  scheduleLabel: string;
  lessonsCount: number;
  actualLessonsCount: number;
  completedLessonsCount: number;
  progressPercent: number;
  isFree: boolean;
  isJoined: boolean;
  seatsCount: number | null;
  thumbnailUrl: string;
  heroImageUrl: string;
  instructorName: string;
  instructorRole: string;
  instructorAvatarUrl: string;
}

export interface LearnLessonItem {
  id: string;
  lessonOrder: number;
  title: string;
  durationMinutes: number;
  content: string;
  takeaway: string | null;
  isCompleted: boolean;
  isUnlocked: boolean;
}

export interface LearnCourseDetail extends LearnCourseSummary {
  lessons: LearnLessonItem[];
}

export interface StudyGroupItem {
  id: string;
  slug: string;
  name: string;
  groupType: GroupType;
  maxMembers: number;
  memberCount: number;
  meetingSchedule: string;
  nextMeetingLabel: string;
  topic: string;
  accentColor: string;
  isMember: boolean;
}

export interface StudyGroupFileItem {
  id: string;
  title: string;
  fileType: string;
  fileSizeLabel: string;
  sharedByName: string;
  sharedByAvatarUrl: string | null;
  createdAt: string;
}

export interface StudyGroupDetail extends StudyGroupItem {
  files: StudyGroupFileItem[];
}

export interface TutorRequestItem {
  id: string;
  tutorName: string;
  courseTitle: string;
  preferredTime: string;
  helpTopic: string;
  status: string;
  createdAt: string;
}

interface CourseRow {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  category: CourseCategory;
  level: string;
  meta_label: string | null;
  badge_label: string;
  schedule_label: string;
  lessons_count: number;
  actual_lessons_count: string;
  completed_lessons_count: string;
  is_free: boolean;
  is_joined: boolean;
  seats_count: number | null;
  thumbnail_url: string | null;
  hero_image_url: string | null;
  instructor_name: string;
  instructor_role: string;
  instructor_avatar_url: string | null;
}

interface GroupRow {
  id: string;
  slug: string;
  name: string;
  group_type: GroupType;
  max_members: number;
  seed_members_count: number;
  real_members_count: string;
  meeting_schedule: string;
  next_meeting_label: string;
  topic: string;
  accent_color: string;
  is_member: boolean;
}

function mapCourseRow(row: CourseRow): LearnCourseSummary {
  const actualLessons = Number.parseInt(row.actual_lessons_count, 10) || 0;
  const completedLessons = Number.parseInt(row.completed_lessons_count, 10) || 0;
  const denom = actualLessons > 0 ? actualLessons : row.lessons_count || 1;
  const progressPercent =
    completedLessons > 0
      ? Math.min(100, Math.round((completedLessons / denom) * 100))
      : 0;

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    category: row.category,
    level: row.level,
    metaLabel:
      row.meta_label || `${row.lessons_count} lessons · ${row.level}`,
    badgeLabel: row.badge_label || (row.is_free ? "FREE" : "CERT"),
    scheduleLabel: row.schedule_label,
    lessonsCount: row.lessons_count,
    actualLessonsCount: actualLessons,
    completedLessonsCount: completedLessons,
    progressPercent,
    isFree: row.is_free,
    isJoined: row.is_joined,
    seatsCount: row.seats_count,
    thumbnailUrl: row.thumbnail_url || "/assets/learn/course-product-design.png",
    heroImageUrl: row.hero_image_url || "/assets/learn/course-hero.png",
    instructorName: row.instructor_name || "Tutor Ada",
    instructorRole: row.instructor_role || "Your instructor",
    instructorAvatarUrl:
      row.instructor_avatar_url || "/assets/learn/tutor-ada.png",
  };
}

function mapGroupRow(row: GroupRow): StudyGroupItem {
  const realCount = Number.parseInt(row.real_members_count, 10) || 0;
  const memberCount = Math.min(
    row.max_members,
    row.seed_members_count + realCount
  );

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    groupType: row.group_type,
    maxMembers: row.max_members,
    memberCount,
    meetingSchedule: row.meeting_schedule,
    nextMeetingLabel: row.next_meeting_label,
    topic: row.topic,
    accentColor: row.accent_color,
    isMember: row.is_member,
  };
}

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "study-group"}-${suffix}`;
}

export const LearnModel = {
  async listCourses(userId?: string): Promise<LearnCourseSummary[]> {
    const result = await query<CourseRow>(
      `SELECT
        t.id, t.slug, t.title, t.subtitle, t.category, t.level,
        t.meta_label, t.badge_label, t.schedule_label, t.lessons_count,
        t.is_free, t.seats_count, t.thumbnail_url, t.hero_image_url,
        t.instructor_name, t.instructor_role, t.instructor_avatar_url,
        (SELECT COUNT(*) FROM training_lessons tl WHERE tl.training_id = t.id) AS actual_lessons_count,
        CASE
          WHEN $1::uuid IS NULL THEN 0
          ELSE (
            SELECT COUNT(*)
            FROM lesson_progress lp
            INNER JOIN training_lessons tl ON tl.id = lp.lesson_id
            WHERE tl.training_id = t.id AND lp.user_id = $1::uuid
          )
        END AS completed_lessons_count,
        CASE
          WHEN $1::uuid IS NULL THEN FALSE
          ELSE EXISTS (
            SELECT 1 FROM training_enrollments te
            WHERE te.training_id = t.id AND te.user_id = $1::uuid
          )
        END AS is_joined
       FROM trainings t
       WHERE t.slug IN (
         'intro-to-product-design',
         'web-development',
         'ui-design-bootcamp',
         'solar-installation',
         'data-analysis',
         'project-management'
       ) OR EXISTS (SELECT 1 FROM training_lessons tl WHERE tl.training_id = t.id)
       ORDER BY t.is_featured DESC, t.created_at ASC`,
      [userId ?? null]
    );

    return result.rows.map(mapCourseRow);
  },

  async getCourseBySlug(
    slug: string,
    userId?: string
  ): Promise<LearnCourseDetail | null> {
    const courseRes = await query<CourseRow>(
      `SELECT
        t.id, t.slug, t.title, t.subtitle, t.category, t.level,
        t.meta_label, t.badge_label, t.schedule_label, t.lessons_count,
        t.is_free, t.seats_count, t.thumbnail_url, t.hero_image_url,
        t.instructor_name, t.instructor_role, t.instructor_avatar_url,
        (SELECT COUNT(*) FROM training_lessons tl WHERE tl.training_id = t.id) AS actual_lessons_count,
        CASE
          WHEN $2::uuid IS NULL THEN 0
          ELSE (
            SELECT COUNT(*)
            FROM lesson_progress lp
            INNER JOIN training_lessons tl ON tl.id = lp.lesson_id
            WHERE tl.training_id = t.id AND lp.user_id = $2::uuid
          )
        END AS completed_lessons_count,
        CASE
          WHEN $2::uuid IS NULL THEN FALSE
          ELSE EXISTS (
            SELECT 1 FROM training_enrollments te
            WHERE te.training_id = t.id AND te.user_id = $2::uuid
          )
        END AS is_joined
       FROM trainings t
       WHERE t.slug = $1
       LIMIT 1`,
      [slug, userId ?? null]
    );

    const row = courseRes.rows[0];
    if (!row) return null;

    const course = mapCourseRow(row);

    const lessonsRes = await query<{
      id: string;
      lesson_order: number;
      title: string;
      duration_minutes: number;
      content: string;
      takeaway: string | null;
      is_completed: boolean;
    }>(
      `SELECT
        tl.id, tl.lesson_order, tl.title, tl.duration_minutes,
        tl.content, tl.takeaway,
        CASE
          WHEN $2::uuid IS NULL THEN FALSE
          ELSE EXISTS (
            SELECT 1 FROM lesson_progress lp
            WHERE lp.lesson_id = tl.id AND lp.user_id = $2::uuid
          )
        END AS is_completed
       FROM training_lessons tl
       WHERE tl.training_id = $1
       ORDER BY tl.lesson_order ASC`,
      [course.id, userId ?? null]
    );

    const lessons: LearnLessonItem[] = lessonsRes.rows.map((l) => ({
      id: l.id,
      lessonOrder: l.lesson_order,
      title: l.title,
      durationMinutes: l.duration_minutes,
      content: l.content,
      takeaway: l.takeaway,
      isCompleted: l.is_completed,
      isUnlocked: l.lesson_order === 1 || course.isJoined,
    }));

    return { ...course, lessons };
  },

  async joinCourseBySlug(
    slug: string,
    userId: string
  ): Promise<{ id: string; title: string } | null> {
    const courseRes = await query<{ id: string; title: string }>(
      `SELECT id, title FROM trainings WHERE slug = $1 LIMIT 1`,
      [slug]
    );
    const course = courseRes.rows[0];
    if (!course) return null;

    await query(
      `INSERT INTO training_enrollments (training_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (training_id, user_id) DO NOTHING`,
      [course.id, userId]
    );

    return course;
  },

  async completeLesson(
    slug: string,
    lessonOrder: number,
    userId: string
  ): Promise<{
    courseTitle: string;
    lessonTitle: string;
    completedCount: number;
    totalLessons: number;
    progressPercent: number;
    nextLessonOrder: number | null;
    courseCompleted: boolean;
  } | null> {
    const lessonRes = await query<{
      training_id: string;
      course_title: string;
      lesson_id: string;
      lesson_title: string;
    }>(
      `SELECT t.id AS training_id, t.title AS course_title, tl.id AS lesson_id, tl.title AS lesson_title
       FROM trainings t
       INNER JOIN training_lessons tl ON tl.training_id = t.id
       WHERE t.slug = $1 AND tl.lesson_order = $2
       LIMIT 1`,
      [slug, lessonOrder]
    );

    const target = lessonRes.rows[0];
    if (!target) return null;

    await query(
      `INSERT INTO training_enrollments (training_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (training_id, user_id) DO NOTHING`,
      [target.training_id, userId]
    );

    await query(
      `INSERT INTO lesson_progress (lesson_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (lesson_id, user_id) DO NOTHING`,
      [target.lesson_id, userId]
    );

    const statsRes = await query<{
      total_lessons: string;
      completed_count: string;
      next_order: number | null;
    }>(
      `SELECT
        (SELECT COUNT(*) FROM training_lessons WHERE training_id = $1) AS total_lessons,
        (
          SELECT COUNT(*)
          FROM lesson_progress lp
          INNER JOIN training_lessons tl ON tl.id = lp.lesson_id
          WHERE tl.training_id = $1 AND lp.user_id = $2
        ) AS completed_count,
        (
          SELECT MIN(lesson_order)
          FROM training_lessons
          WHERE training_id = $1 AND lesson_order > $3
        ) AS next_order`,
      [target.training_id, userId, lessonOrder]
    );

    const totalLessons = Number.parseInt(statsRes.rows[0]?.total_lessons || "0", 10);
    const completedCount = Number.parseInt(
      statsRes.rows[0]?.completed_count || "0",
      10
    );
    const nextLessonOrder = statsRes.rows[0]?.next_order ?? null;
    const progressPercent =
      totalLessons > 0
        ? Math.min(100, Math.round((completedCount / totalLessons) * 100))
        : 100;

    return {
      courseTitle: target.course_title,
      lessonTitle: target.lesson_title,
      completedCount,
      totalLessons,
      progressPercent,
      nextLessonOrder,
      courseCompleted: totalLessons > 0 && completedCount >= totalLessons,
    };
  },

  async listGroups(userId?: string): Promise<StudyGroupItem[]> {
    const result = await query<GroupRow>(
      `SELECT
        g.id, g.slug, g.name, g.group_type, g.max_members,
        g.seed_members_count, g.meeting_schedule, g.next_meeting_label,
        g.topic, g.accent_color,
        (SELECT COUNT(*) FROM study_group_members sgm WHERE sgm.group_id = g.id) AS real_members_count,
        CASE
          WHEN $1::uuid IS NULL THEN FALSE
          ELSE EXISTS (
            SELECT 1 FROM study_group_members sgm
            WHERE sgm.group_id = g.id AND sgm.user_id = $1::uuid
          )
        END AS is_member
       FROM study_groups g
       ORDER BY g.created_at ASC`,
      [userId ?? null]
    );

    return result.rows.map(mapGroupRow);
  },

  async getGroupBySlug(
    slug: string,
    userId?: string
  ): Promise<StudyGroupDetail | null> {
    const groupRes = await query<GroupRow>(
      `SELECT
        g.id, g.slug, g.name, g.group_type, g.max_members,
        g.seed_members_count, g.meeting_schedule, g.next_meeting_label,
        g.topic, g.accent_color,
        (SELECT COUNT(*) FROM study_group_members sgm WHERE sgm.group_id = g.id) AS real_members_count,
        CASE
          WHEN $2::uuid IS NULL THEN FALSE
          ELSE EXISTS (
            SELECT 1 FROM study_group_members sgm
            WHERE sgm.group_id = g.id AND sgm.user_id = $2::uuid
          )
        END AS is_member
       FROM study_groups g
       WHERE g.slug = $1
       LIMIT 1`,
      [slug, userId ?? null]
    );

    const row = groupRes.rows[0];
    if (!row) return null;

    const group = mapGroupRow(row);

    const filesRes = await query<{
      id: string;
      title: string;
      file_type: string;
      file_size_label: string;
      shared_by_name: string;
      shared_by_avatar_url: string | null;
      created_at: Date;
    }>(
      `SELECT id, title, file_type, file_size_label, shared_by_name, shared_by_avatar_url, created_at
       FROM study_group_files
       WHERE group_id = $1
       ORDER BY created_at DESC`,
      [group.id]
    );

    return {
      ...group,
      files: filesRes.rows.map((f) => ({
        id: f.id,
        title: f.title,
        fileType: f.file_type,
        fileSizeLabel: f.file_size_label,
        sharedByName: f.shared_by_name,
        sharedByAvatarUrl: f.shared_by_avatar_url,
        createdAt: f.created_at.toISOString(),
      })),
    };
  },

  async createGroup(input: {
    name: string;
    groupType: GroupType;
    meetingDay: string;
    topic: string;
    userId: string;
    creatorName: string;
  }): Promise<StudyGroupItem> {
    const maxMap: Record<GroupType, number> = {
      study: 20,
      training: 50,
      tutorial: 100,
    };
    const colorMap: Record<GroupType, string> = {
      study: "#ff7a00",
      training: "#0a47c2",
      tutorial: "#071a52",
    };

    const maxMembers = maxMap[input.groupType];
    const accentColor = colorMap[input.groupType];
    const slug = slugify(input.name);
    const dayClean = input.meetingDay.trim();
    const meetingSchedule = dayClean.toLowerCase().startsWith("meets")
      ? dayClean
      : `Meets ${dayClean}s · 10 AM`;
    const nextMeetingLabel = `${dayClean} · Campus Study Hub`;

    const inserted = await query<{ id: string }>(
      `INSERT INTO study_groups (
        slug, name, group_type, max_members, seed_members_count,
        meeting_schedule, next_meeting_label, topic, accent_color, created_by
      )
      VALUES ($1, $2, $3, $4, 0, $5, $6, $7, $8, $9)
      RETURNING id`,
      [
        slug,
        input.name.trim(),
        input.groupType,
        maxMembers,
        meetingSchedule,
        nextMeetingLabel,
        input.topic.trim(),
        accentColor,
        input.userId,
      ]
    );

    const groupId = inserted.rows[0].id;

    await query(
      `INSERT INTO study_group_members (group_id, user_id, role)
       VALUES ($1, $2, 'leader')
       ON CONFLICT (group_id, user_id) DO NOTHING`,
      [groupId, input.userId]
    );

    await query(
      `INSERT INTO study_group_files (group_id, title, file_type, file_size_label, shared_by_name, shared_by_avatar_url)
       VALUES ($1, $2, 'PDF', '280 KB', $3, '/assets/learn/avatar-1.png')`,
      [groupId, `${input.name.trim()} Welcome Guide.pdf`, input.creatorName]
    );

    const detail = await this.getGroupBySlug(slug, input.userId);
    if (!detail) {
      throw new Error("Created group could not be loaded");
    }

    return detail;
  },

  async joinGroup(
    slug: string,
    userId: string
  ): Promise<{ group: StudyGroupItem; alreadyFull?: boolean } | null> {
    const group = await this.getGroupBySlug(slug, userId);
    if (!group) return null;

    if (!group.isMember && group.memberCount >= group.maxMembers) {
      return { group, alreadyFull: true };
    }

    await query(
      `INSERT INTO study_group_members (group_id, user_id, role)
       VALUES ($1, $2, 'member')
       ON CONFLICT (group_id, user_id) DO NOTHING`,
      [group.id, userId]
    );

    const updated = await this.getGroupBySlug(slug, userId);
    return updated ? { group: updated } : null;
  },

  async leaveGroup(
    slug: string,
    userId: string
  ): Promise<StudyGroupItem | null> {
    const group = await this.getGroupBySlug(slug, userId);
    if (!group) return null;

    await query(
      `DELETE FROM study_group_members WHERE group_id = $1 AND user_id = $2`,
      [group.id, userId]
    );

    return this.getGroupBySlug(slug, userId);
  },

  async createTutorRequest(input: {
    userId: string;
    tutorName?: string;
    courseTitle: string;
    preferredTime: string;
    helpTopic: string;
  }): Promise<TutorRequestItem> {
    const result = await query<{
      id: string;
      tutor_name: string;
      course_title: string;
      preferred_time: string;
      help_topic: string;
      status: string;
      created_at: Date;
    }>(
      `INSERT INTO tutor_requests (user_id, tutor_name, course_title, preferred_time, help_topic)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, tutor_name, course_title, preferred_time, help_topic, status, created_at`,
      [
        input.userId,
        input.tutorName?.trim() || "Tutor Ada",
        input.courseTitle.trim(),
        input.preferredTime.trim(),
        input.helpTopic.trim(),
      ]
    );

    const r = result.rows[0];
    return {
      id: r.id,
      tutorName: r.tutor_name,
      courseTitle: r.course_title,
      preferredTime: r.preferred_time,
      helpTopic: r.help_topic,
      status: r.status,
      createdAt: r.created_at.toISOString(),
    };
  },

  async listTutorRequests(userId: string): Promise<TutorRequestItem[]> {
    const result = await query<{
      id: string;
      tutor_name: string;
      course_title: string;
      preferred_time: string;
      help_topic: string;
      status: string;
      created_at: Date;
    }>(
      `SELECT id, tutor_name, course_title, preferred_time, help_topic, status, created_at
       FROM tutor_requests
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );

    return result.rows.map((r) => ({
      id: r.id,
      tutorName: r.tutor_name,
      courseTitle: r.course_title,
      preferredTime: r.preferred_time,
      helpTopic: r.help_topic,
      status: r.status,
      createdAt: r.created_at.toISOString(),
    }));
  },
};
