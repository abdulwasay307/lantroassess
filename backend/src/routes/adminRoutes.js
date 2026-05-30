import express from 'express';
import { protectAdmin } from '../utils/authMiddleware.js';
import {
  getProblems,
  getProblemById,
  createProblem,
  updateProblem,
  deleteProblem,
  getTests,
  getTestById,
  createTest,
  updateTest,
  deleteTest,
  inviteCandidate,
  getCandidates,
  disqualifyCandidate,
  getCandidateSubmissions,
  getAnalytics,
  exportTestResults,
} from '../controllers/adminController.js';

const router = express.Router();

// Apply admin protection to all routes
router.use(protectAdmin);

// Problems CRUD
router.get('/problems', getProblems);
router.get('/problems/:id', getProblemById);
router.post('/problems', createProblem);
router.put('/problems/:id', updateProblem);
router.delete('/problems/:id', deleteProblem);

// Tests CRUD
router.get('/tests', getTests);
router.get('/tests/:id', getTestById);
router.post('/tests', createTest);
router.put('/tests/:id', updateTest);
router.delete('/tests/:id', deleteTest);

// Candidates administration
router.post('/candidates/invite', inviteCandidate);
router.get('/candidates', getCandidates);
router.post('/candidates/:id/disqualify', disqualifyCandidate);
router.get('/candidates/:id/submissions', getCandidateSubmissions);

// Analytics & Utilities
router.get('/analytics', getAnalytics);
router.get('/tests/:testId/export', exportTestResults);

export default router;
