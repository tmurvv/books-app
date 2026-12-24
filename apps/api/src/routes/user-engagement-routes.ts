import { Router } from 'express';
import {
  listUserEngagement,
  getUserEngagementByBookId,
  upsertUserEngagementByBookId,
} from '../services/user-engagement-service.js';

export const userEngagementRouter = Router();

userEngagementRouter.get('/user-engagement', async (_request, response, next): Promise<void> => {
  try {
    const userEngagement = await listUserEngagement();
    response.json(userEngagement);
  } catch (error) {
    next(error);
  }
});

userEngagementRouter.get(
  '/user-engagement/:bookId',
  async (request, response, next): Promise<void> => {
    try {
      const userEngagement = await getUserEngagementByBookId(request.params.bookId);
      response.json(userEngagement);
    } catch (error) {
      next(error);
    }
  },
);

userEngagementRouter.put(
  '/user-engagement/:bookId',
  async (request, response, next): Promise<void> => {
    try {
      const userEngagement = await upsertUserEngagementByBookId(
        request.params.bookId,
        request.body,
      );
      response.json(userEngagement);
    } catch (error) {
      next(error);
    }
  },
);
