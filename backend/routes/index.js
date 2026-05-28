import express from 'express';
import projectsRouter from './projects.js';
import storyboardsRouter from './storyboards.js';
import generationRouter from './generation.js';
import imageGenerationRouter from './imageGeneration.js';
import videoGenerationRouter from './videoGeneration.js';
import scriptAnalysisRouter from './scriptAnalysis.js';
import segmentsRouter from './segments.js';

const router = express.Router();

router.use('/projects', projectsRouter);
router.use('/storyboards', storyboardsRouter);
router.use('/frames', generationRouter);
router.use('/image-gen', imageGenerationRouter);
router.use('/video-gen', videoGenerationRouter);
router.use('/script', scriptAnalysisRouter);
router.use('/segments', segmentsRouter);

export default router;
