import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import { type GroupType, LearnModel } from "../models/learn.model.js";
import { NotificationModel } from "../models/notification.model.js";

export const LearnController = {
  async getHub(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.id;
      const [courses, groups, tutorRequests] = await Promise.all([
        LearnModel.listCourses(userId),
        LearnModel.listGroups(userId),
        userId ? LearnModel.listTutorRequests(userId) : Promise.resolve([]),
      ]);

      res.status(200).json({
        success: true,
        data: {
          courses,
          groups,
          tutorRequestsCount: tutorRequests.length,
        },
      });
    } catch (error) {
      next(error);
    }
  },

  async getCourse(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const course = await LearnModel.getCourseBySlug(slug, req.user?.id);
      if (!course) {
        throw new AppError("Training not found", 404);
      }

      res.status(200).json({
        success: true,
        course,
      });
    } catch (error) {
      next(error);
    }
  },

  async joinCourse(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to join a training.", 401);
      }

      const { slug } = req.params as { slug: string };
      const joined = await LearnModel.joinCourseBySlug(slug, req.user.id);
      if (!joined) {
        throw new AppError("Training not found", 404);
      }

      await NotificationModel.create({
        userId: req.user.id,
        type: "training",
        title: `Joined ${joined.title}`,
        body: "All lessons are now unlocked. Start Lesson 1 whenever you’re ready.",
        targetHref: `/learn/courses/${slug}`,
      });

      const course = await LearnModel.getCourseBySlug(slug, req.user.id);

      res.status(200).json({
        success: true,
        message: `You’re enrolled in ${joined.title}!`,
        course,
      });
    } catch (error) {
      next(error);
    }
  },

  async completeLesson(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to track lesson progress.", 401);
      }

      const { slug, order } = req.params as { slug: string; order: string };
      const lessonOrder = Number.parseInt(order, 10);
      if (!Number.isFinite(lessonOrder) || lessonOrder < 1) {
        throw new AppError("Invalid lesson number", 400);
      }

      const result = await LearnModel.completeLesson(
        slug,
        lessonOrder,
        req.user.id
      );
      if (!result) {
        throw new AppError("Lesson not found", 404);
      }

      if (result.courseCompleted) {
        await NotificationModel.create({
          userId: req.user.id,
          type: "training",
          title: `Completed ${result.courseTitle}`,
          body: "Awesome work! You finished every lesson in this training.",
          targetHref: `/learn/courses/${slug}`,
        });
      }

      res.status(200).json({
        success: true,
        message: result.courseCompleted
          ? `Course complete! You finished ${result.courseTitle}.`
          : `Finished "${result.lessonTitle}".`,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  },

  async getGroup(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const group = await LearnModel.getGroupBySlug(slug, req.user?.id);
      if (!group) {
        throw new AppError("Study group not found", 404);
      }

      res.status(200).json({
        success: true,
        group,
      });
    } catch (error) {
      next(error);
    }
  },

  async createGroup(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to create a group.", 401);
      }

      const { name, groupType, meetingDay, topic } = req.body as {
        name: string;
        groupType: GroupType;
        meetingDay: string;
        topic: string;
      };

      const group = await LearnModel.createGroup({
        name,
        groupType,
        meetingDay,
        topic,
        userId: req.user.id,
        creatorName: req.user.full_name,
      });

      await NotificationModel.create({
        userId: req.user.id,
        type: "social",
        title: `${group.name} is live`,
        body: `Your ${group.groupType} circle (up to ${group.maxMembers} members) is ready.`,
        targetHref: `/learn/groups/${group.slug}`,
      });

      res.status(201).json({
        success: true,
        message: `${group.name} created!`,
        group,
      });
    } catch (error) {
      next(error);
    }
  },

  async joinGroup(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to join a group.", 401);
      }

      const { slug } = req.params as { slug: string };
      const outcome = await LearnModel.joinGroup(slug, req.user.id);
      if (!outcome) {
        throw new AppError("Group not found", 404);
      }

      if (outcome.alreadyFull) {
        throw new AppError("This group has reached its member limit.", 409);
      }

      res.status(200).json({
        success: true,
        message: `You joined ${outcome.group.name}.`,
        group: outcome.group,
      });
    } catch (error) {
      next(error);
    }
  },

  async leaveGroup(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Authentication required", 401);
      }

      const { slug } = req.params as { slug: string };
      const group = await LearnModel.leaveGroup(slug, req.user.id);
      if (!group) {
        throw new AppError("Group not found", 404);
      }

      res.status(200).json({
        success: true,
        message: `You left ${group.name}.`,
        group,
      });
    } catch (error) {
      next(error);
    }
  },

  async createTutorRequest(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to request a personal tutor.", 401);
      }

      const { courseTitle, preferredTime, helpTopic, tutorName } = req.body as {
        courseTitle: string;
        preferredTime: string;
        helpTopic: string;
        tutorName?: string;
      };

      const request = await LearnModel.createTutorRequest({
        userId: req.user.id,
        tutorName,
        courseTitle,
        preferredTime,
        helpTopic,
      });

      await NotificationModel.create({
        userId: req.user.id,
        type: "chat",
        title: `Tutor request sent to ${request.tutorName}`,
        body: `We shared your request for ${request.courseTitle}. ${request.tutorName} usually replies within a day.`,
        targetHref: "/learn",
      });

      res.status(201).json({
        success: true,
        message: "Request sent. A tutor will reply in your chats.",
        request,
      });
    } catch (error) {
      next(error);
    }
  },

  async listTutorRequests(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Authentication required", 401);
      }

      const requests = await LearnModel.listTutorRequests(req.user.id);
      res.status(200).json({
        success: true,
        requests,
      });
    } catch (error) {
      next(error);
    }
  },
};
