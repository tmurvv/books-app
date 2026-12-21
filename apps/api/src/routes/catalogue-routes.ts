import { Router } from 'express';
import { createCatalogueController } from '../controllers/catalogue-controller.js';
import { CATALOGUE_RESOURCES } from '../models/catalogue.js';

export const catalogueRouter = Router();

for (const resource of CATALOGUE_RESOURCES) {
  const controller = createCatalogueController(resource);
  catalogueRouter.get(`/${resource}`, controller.list);
  catalogueRouter.get(`/${resource}/:id`, controller.get);
  catalogueRouter.post(`/${resource}`, controller.create);
  catalogueRouter.put(`/${resource}/:id`, controller.update);
  catalogueRouter.delete(`/${resource}/:id`, controller.remove);
}
