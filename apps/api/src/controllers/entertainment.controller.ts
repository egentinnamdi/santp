import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import {
  EntertainmentModel,
  type QuizAnswerBreakdownItem,
  type TicketTier,
} from "../models/entertainment.model.js";

export const EntertainmentController = {
  async getOverview(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const [featuredEvent, events, activeQuiz, tracks] = await Promise.all([
        EntertainmentModel.getFeaturedEvent(),
        EntertainmentModel.listEvents(),
        EntertainmentModel.getActiveQuiz(),
        EntertainmentModel.listMediaTracks(),
      ]);

      const myTicketsCount = req.user
        ? await EntertainmentModel.countUserTickets(req.user.id)
        : 0;

      res.status(200).json({
        success: true,
        featuredEvent,
        eventsCount: events.length,
        activeQuiz: activeQuiz
          ? {
              id: activeQuiz.id,
              slug: activeQuiz.slug,
              title: activeQuiz.title,
              subtitle: activeQuiz.subtitle,
              questionsCount: activeQuiz.questionsCount,
            }
          : null,
        mediaCount: tracks.length,
        myTicketsCount,
      });
    } catch (error) {
      next(error);
    }
  },

  async listEvents(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const events = await EntertainmentModel.listEvents();
      res.status(200).json({ success: true, events });
    } catch (error) {
      next(error);
    }
  },

  async getEvent(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const event = await EntertainmentModel.getEventBySlug(slug);
      if (!event) {
        throw new AppError("Event not found.", 404);
      }

      const myTicket = req.user
        ? await EntertainmentModel.getLatestTicketForEventAndUser(
            event.id,
            req.user.id
          )
        : null;

      res.status(200).json({
        success: true,
        event,
        myTicket,
      });
    } catch (error) {
      next(error);
    }
  },

  async issueTicket(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to get a ticket.", 401);
      }

      const { slug } = req.params as { slug: string };
      const event = await EntertainmentModel.getEventBySlug(slug);
      if (!event) {
        throw new AppError("Event not found.", 404);
      }

      const body = req.body as {
        quantity?: number;
        tier?: TicketTier;
      };

      const quantity = body.quantity ?? 1;
      const tier: TicketTier = body.tier ?? "Regular";

      const ticket = await EntertainmentModel.createTicket({
        event,
        userId: req.user.id,
        holderName: req.user.full_name,
        tier,
        quantity,
      });

      res.status(201).json({
        success: true,
        ticket,
      });
    } catch (error) {
      next(error);
    }
  },

  async getTicket(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to view your ticket.", 401);
      }

      const { code } = req.params as { code: string };
      const ticket = await EntertainmentModel.getTicketByCodeForUser(
        code,
        req.user.id
      );

      if (!ticket) {
        throw new AppError("Ticket not found.", 404);
      }

      res.status(200).json({
        success: true,
        ticket,
      });
    } catch (error) {
      next(error);
    }
  },

  async getActiveQuiz(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const quiz = await EntertainmentModel.getActiveQuiz();
      if (!quiz) {
        throw new AppError("No active quiz available right now.", 404);
      }

      const latestAttempt = req.user
        ? await EntertainmentModel.getLatestAttemptForUser(quiz.id, req.user.id)
        : null;

      res.status(200).json({
        success: true,
        quiz,
        latestAttempt,
      });
    } catch (error) {
      next(error);
    }
  },

  async submitQuiz(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to submit your quiz.", 401);
      }

      const { slug } = req.params as { slug: string };
      const quiz = await EntertainmentModel.getQuizBySlug(slug);
      if (!quiz || quiz.questions.length === 0) {
        throw new AppError("Quiz not found.", 404);
      }

      const { answers } = req.body as {
        answers: Array<{ questionId: string; selectedIndex: number }>;
      };

      const answerMap = new Map<string, number>();
      for (const item of answers) {
        answerMap.set(item.questionId, item.selectedIndex);
      }

      let score = 0;
      const breakdown: QuizAnswerBreakdownItem[] = quiz.questions.map((q) => {
        const selectedIndex = answerMap.has(q.id)
          ? (answerMap.get(q.id) ?? -1)
          : -1;
        const isCorrect = selectedIndex === q.correctIndex;
        if (isCorrect) score += 1;

        return {
          questionId: q.id,
          questionOrder: q.questionOrder,
          prompt: q.prompt,
          selectedIndex,
          correctIndex: q.correctIndex,
          isCorrect,
          explanation: q.explanation,
        };
      });

      const total = quiz.questions.length;
      const attempt = await EntertainmentModel.createQuizAttempt({
        quizId: quiz.id,
        quizSlug: quiz.slug,
        userId: req.user.id,
        breakdown,
        score,
        totalQuestions: total,
      });

      res.status(201).json({
        success: true,
        attempt,
        score,
        total,
        breakdown,
      });
    } catch (error) {
      next(error);
    }
  },

  async listMedia(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const tracks = await EntertainmentModel.listMediaTracks();
      res.status(200).json({
        success: true,
        tracks,
      });
    } catch (error) {
      next(error);
    }
  },
};
