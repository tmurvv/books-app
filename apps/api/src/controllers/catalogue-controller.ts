import type { NextFunction, Request, Response } from 'express';
import type { CatalogueResource } from '../models/catalogue.js';
import {
  createCatalogueItem,
  getCatalogueItem,
  listCatalogue,
  removeCatalogueItem,
  updateCatalogueItem,
} from '../services/catalogue-service.js';

export const createCatalogueController = (resource: CatalogueResource) => ({
  list: async (request: Request, response: Response, next: NextFunction): Promise<void> => {
    try {
      const search = typeof request.query.search === 'string' ? request.query.search : undefined;
      const includeFuzzy = request.query.includeFuzzy === 'true';
      response.json(await listCatalogue(resource, search, { includeFuzzy }));
    } catch (error) {
      next(error);
    }
  },
  get: async (request: Request, response: Response, next: NextFunction): Promise<void> => {
    try {
      response.json(await getCatalogueItem(resource, request.params.id));
    } catch (error) {
      next(error);
    }
  },
  create: async (request: Request, response: Response, next: NextFunction): Promise<void> => {
    try {
      response.status(201).json(await createCatalogueItem(resource, request.body));
    } catch (error) {
      next(error);
    }
  },
  update: async (request: Request, response: Response, next: NextFunction): Promise<void> => {
    try {
      response.json(await updateCatalogueItem(resource, request.params.id, request.body));
    } catch (error) {
      next(error);
    }
  },
  remove: async (request: Request, response: Response, next: NextFunction): Promise<void> => {
    try {
      await removeCatalogueItem(resource, request.params.id);
      response.status(204).send();
    } catch (error) {
      next(error);
    }
  },
});
