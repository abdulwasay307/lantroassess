import express from 'express';
import multer from 'multer';
import { protectCandidate } from '../utils/authMiddleware.js';
import {
  getTestState,
  getProblemDetails,
  autosaveDraft,
  logViolation,
  runCandidateCode,
  submitCandidateCode,
  submitTest,
  getMySubmissions,
  uploadProctoringVideo,
  getFinalScore,
} from '../controllers/candidateController.js';

const router = express.Router();

// multer: store video upload in memory buffer (no disk writes)
const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 200 * 1024 * 1024 }, // 200 MB max per clip
});

// Apply candidate session protection to all routes
router.use(protectCandidate);

router.get('/test-state', getTestState);
router.get('/problems/:id', getProblemDetails);
router.get('/my-submissions', getMySubmissions);
router.get('/final-score', getFinalScore);
router.post('/autosave', autosaveDraft);
router.post('/log-violation', logViolation);
router.post('/run', runCandidateCode);
router.post('/submit', submitCandidateCode);
router.post('/submit-test', submitTest);
router.post('/upload-proctoring-video', videoUpload.single('video'), uploadProctoringVideo);

export default router;

