import Candidate from '../models/Candidate.js';
import Test from '../models/Test.js';
import Problem from '../models/Problem.js';
import Submission from '../models/Submission.js';
import { runCode } from '../utils/codeRunner.js';
import { uploadVideoBuffer } from '../utils/cloudinaryUploader.js';


/**
 * Fetch candidate test state and start test if not started
 */
export const getTestState = async (req, res) => {
  const { id } = req.candidate;

  try {
    const candidate = await Candidate.findById(id);
    if (!candidate) {
      return res.status(404).json({ message: 'Candidate session not found' });
    }

    if (candidate.status === 'completed') {
      return res.status(403).json({ message: 'Test has already been completed.' });
    }

    if (candidate.status === 'disqualified') {
      return res.status(403).json({ message: 'You have been disqualified due to policy violations.' });
    }

    const test = await Test.findById(candidate.testId).populate('problems', 'title difficulty');
    if (!test || !test.active) {
      return res.status(404).json({ message: 'Test is not available or inactive' });
    }

    const now = new Date();

    // Start test if invited
    if (candidate.status === 'invited') {
      candidate.status = 'testing';
      candidate.testStarted = true;
      candidate.startTime = now;
      // Calculate end time based on test duration
      candidate.endTime = new Date(now.getTime() + test.duration * 60000);
      await candidate.save();
    }

    // Auto-submit if time has expired
    if (candidate.status === 'testing' && now > new Date(candidate.endTime)) {
      candidate.status = 'completed';
      await candidate.save();
      return res.status(403).json({ message: 'Test duration has expired. Your solutions have been autosubmitted.' });
    }

    // Calculate remaining seconds
    const remainingTime = Math.max(0, Math.floor((new Date(candidate.endTime).getTime() - now.getTime()) / 1000));

    // Build per-problem submission summary for the sidebar
    const submissions = await Submission.find({
      candidateId: candidate._id,
      testId: candidate.testId,
    }).select('problemId passedTestCases totalTestCases score verdict');

    // Highest-score submission per problem
    const submissionMap = {};
    submissions.forEach(sub => {
      const pid = sub.problemId.toString();
      if (!submissionMap[pid] || sub.score > submissionMap[pid].score) {
        submissionMap[pid] = {
          passedTestCases: sub.passedTestCases,
          totalTestCases: sub.totalTestCases,
          score: sub.score,
          verdict: sub.verdict,
        };
      }
    });

    res.status(200).json({
      candidate: {
        id: candidate._id,
        email: candidate.email,
        status: candidate.status,
        startTime: candidate.startTime,
        endTime: candidate.endTime,
        remainingSeconds: remainingTime,
        warnings: candidate.warnings,
        draftCode: candidate.draftCode,
        score: candidate.score,
      },
      test: {
        title: test.title,
        duration: test.duration,
        antiCheatingConfig: test.antiCheatingConfig,
        problems: test.problems,
      },
      submissionMap,
    });
  } catch (error) {
    console.error('Error fetching test state:', error);
    res.status(500).json({ message: 'Server error retrieving test state', error: error.message });
  }
};

/**
 * Fetch detailed problem description (hiding hidden test cases)
 */
export const getProblemDetails = async (req, res) => {
  try {
    const problem = await Problem.findById(req.params.id);
    if (!problem) {
      return res.status(404).json({ message: 'Problem not found' });
    }

    // Hide hidden test cases
    const visibleProblem = problem.toObject();
    if (visibleProblem.testCases) {
      visibleProblem.testCases = visibleProblem.testCases.filter(tc => !tc.isHidden);
    }

    res.status(200).json(visibleProblem);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving problem details', error: error.message });
  }
};

/**
 * Auto-save draft code in real-time
 */
export const autosaveDraft = async (req, res) => {
  const { id } = req.candidate;
  const { problemId, language, code } = req.body;

  try {
    const candidate = await Candidate.findById(id);
    if (!candidate || candidate.status !== 'testing') {
      return res.status(403).json({ message: 'Test is not active' });
    }

    const draftIndex = candidate.draftCode.findIndex(
      draft => draft.problemId.toString() === problemId
    );

    if (draftIndex > -1) {
      candidate.draftCode[draftIndex].language = language;
      candidate.draftCode[draftIndex].code = code;
      candidate.draftCode[draftIndex].updatedAt = new Date();
    } else {
      candidate.draftCode.push({
        problemId,
        language,
        code,
        updatedAt: new Date(),
      });
    }

    await candidate.save();
    res.status(200).json({ message: 'Draft saved successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Autosave failed', error: error.message });
  }
};

/**
 * Log anti-cheating violation event
 */
export const logViolation = async (req, res) => {
  const { id } = req.candidate;
  const { type, description } = req.body;

  try {
    const candidate = await Candidate.findById(id);
    if (!candidate || candidate.status !== 'testing') {
      return res.status(403).json({ message: 'Test session is inactive' });
    }

    const test = await Test.findById(candidate.testId);
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    candidate.violationLogs.push({
      type,
      description,
      timestamp: new Date(),
    });

    // Increment warnings for severe behaviors (tab_switch, window_blur, escape_fullscreen, screenshot_attempt, print_attempt)
    if (['tab_switch', 'window_blur', 'fullscreen_exit', 'screenshot_attempt', 'print_attempt'].includes(type)) {
      candidate.warnings += 1;
    }

    // Auto-submit if violations exceed limit
    const limit = test.antiCheatingConfig.tabSwitchLimit || 3;
    if (candidate.warnings >= limit) {
      candidate.status = 'completed';
      candidate.violationLogs.push({
        type: 'auto_submit',
        description: `Test auto-submitted because candidate exceeded limit of ${limit} anti-cheating warnings.`,
        timestamp: new Date(),
      });
    }

    await candidate.save();

    res.status(200).json({
      warnings: candidate.warnings,
      status: candidate.status,
      message: candidate.status === 'completed' 
        ? 'Test auto-submitted due to policy violations.' 
        : 'Violation logged.',
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to record violation log', error: error.message });
  }
};

/**
 * Run Code against SAMPLE test cases only
 */
export const runCandidateCode = async (req, res) => {
  const { problemId, language, code } = req.body;

  try {
    const problem = await Problem.findById(problemId);
    if (!problem) {
      return res.status(404).json({ message: 'Problem not found' });
    }

    const starterConfig = problem.starterCode.find(sc => sc.language === language);
    if (!starterConfig) {
      return res.status(400).json({ message: `Starter code not found for language ${language}` });
    }

    const sampleTestCases = problem.testCases.filter(tc => !tc.isHidden);
    const results = [];
    let allPassed = true;

    for (let i = 0; i < sampleTestCases.length; i++) {
      const tc = sampleTestCases[i];
      const runResult = await runCode(code, starterConfig.driver, language, tc.input);

      let passed = false;
      let actualOutput = runResult.stdout.trim();
      const expectedOutput = tc.expectedOutput.trim();

      if (runResult.verdict === 'Success') {
        passed = actualOutput === expectedOutput;
        if (!passed) allPassed = false;
      } else {
        allPassed = false;
      }

      results.push({
        testCaseId: `sample-${i + 1}`,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: runResult.verdict === 'Success' ? actualOutput : '',
        passed,
        verdict: runResult.verdict === 'Success' ? (passed ? 'Accepted' : 'Wrong Answer') : runResult.verdict,
        error: runResult.stderr,
        executionTime: runResult.executionTime,
      });
    }

    res.status(200).json({
      allPassed,
      results,
    });
  } catch (error) {
    res.status(500).json({ message: 'Code runner failed', error: error.message });
  }
};

/**
 * Submit Code - Runs against ALL test cases (visible & hidden)
 */
export const submitCandidateCode = async (req, res) => {
  const { id, testId } = req.candidate;
  const { problemId, language, code } = req.body;

  try {
    const candidate = await Candidate.findById(id);
    if (!candidate || candidate.status !== 'testing') {
      return res.status(403).json({ message: 'Test session has closed or candidate is inactive.' });
    }

    const problem = await Problem.findById(problemId);
    if (!problem) {
      return res.status(404).json({ message: 'Problem not found' });
    }

    const test = await Test.findById(testId);
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    const starterConfig = problem.starterCode.find(sc => sc.language === language);
    if (!starterConfig) {
      return res.status(400).json({ message: `Starter code driver not found for language ${language}` });
    }

    const allTestCases = problem.testCases;
    const testCasesResults = [];
    let passedCount = 0;
    let finalVerdict = 'Accepted';
    let maxTime = 0;

    for (let i = 0; i < allTestCases.length; i++) {
      const tc = allTestCases[i];
      const runResult = await runCode(code, starterConfig.driver, language, tc.input);

      let passed = false;
      const actualOutput = runResult.stdout.trim();
      const expectedOutput = tc.expectedOutput.trim();

      if (runResult.verdict === 'Success') {
        passed = actualOutput === expectedOutput;
      }

      maxTime = Math.max(maxTime, runResult.executionTime);

      let testCaseVerdict = 'Accepted';
      if (runResult.verdict !== 'Success') {
        testCaseVerdict = runResult.verdict;
        if (finalVerdict === 'Accepted' || finalVerdict === 'Wrong Answer') {
          finalVerdict = runResult.verdict; // Prioritize runtime/compile/timeout errors
        }
      } else if (!passed) {
        testCaseVerdict = 'Wrong Answer';
        if (finalVerdict === 'Accepted') {
          finalVerdict = 'Wrong Answer';
        }
      }

      if (passed) {
        passedCount++;
      }

      // Hide inputs/outputs details for HIDDEN test cases
      testCasesResults.push({
        testCaseId: tc._id.toString(),
        input: tc.isHidden ? '[Hidden]' : tc.input,
        expectedOutput: tc.isHidden ? '[Hidden]' : tc.expectedOutput,
        actualOutput: tc.isHidden ? '[Hidden]' : (runResult.verdict === 'Success' ? actualOutput : ''),
        passed,
        verdict: testCaseVerdict,
        error: tc.isHidden ? (runResult.verdict !== 'Success' ? 'Compilation or Runtime error occurred.' : '') : runResult.stderr,
      });
    }

    // Points calculation
    const pointsPerProblem = test.scoringRules?.pointsPerProblem || 100;
    const problemScore = allTestCases.length > 0
      ? Math.round((passedCount / allTestCases.length) * pointsPerProblem)
      : 0;

    // Create a new Submission record
    const submission = new Submission({
      candidateId: candidate._id,
      testId: test._id,
      problemId: problem._id,
      code,
      language,
      verdict: finalVerdict,
      executionTime: maxTime,
      passedTestCases: passedCount,
      totalTestCases: allTestCases.length,
      testCasesResults,
      score: problemScore,
    });
    await submission.save();

    // Recalculate Candidate's Overall Score (sum of highest scores per problem)
    const allCandidateSubmissions = await Submission.find({
      candidateId: candidate._id,
      testId: test._id,
    });

    const highestScores = {};
    allCandidateSubmissions.forEach(sub => {
      const pId = sub.problemId.toString();
      if (!highestScores[pId] || sub.score > highestScores[pId]) {
        highestScores[pId] = sub.score;
      }
    });

    const totalCandidateScore = Object.values(highestScores).reduce((acc, score) => acc + score, 0);
    candidate.score = totalCandidateScore;
    await candidate.save();

    res.status(201).json({
      submissionId: submission._id,
      verdict: finalVerdict,
      passedTestCases: passedCount,
      totalTestCases: allTestCases.length,
      executionTime: maxTime,
      score: problemScore,
      testCasesResults: testCasesResults.filter((_, idx) => !allTestCases[idx].isHidden), // Only return visible test case details to client
      overallScore: totalCandidateScore,
    });
  } catch (error) {
    console.error('Submission error:', error);
    res.status(500).json({ message: 'Submission failed', error: error.message });
  }
};

/**
 * Get candidate's own submission history for a specific problem
 */
export const getMySubmissions = async (req, res) => {
  const { id } = req.candidate;
  const { problemId } = req.query;

  try {
    const filter = { candidateId: id };
    if (problemId) filter.problemId = problemId;

    const submissions = await Submission.find(filter)
      .populate('problemId', 'title difficulty')
      .sort({ createdAt: -1 });

    res.status(200).json(submissions);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving submission history', error: error.message });
  }
};

/**
 * Manually submit test / finish test session
 */
export const submitTest = async (req, res) => {
  const { id } = req.candidate;

  try {
    const candidate = await Candidate.findById(id);
    if (!candidate) {
      return res.status(404).json({ message: 'Candidate not found' });
    }

    // Recalculate final score from all submissions before marking completed
    const allSubmissions = await Submission.find({
      candidateId: candidate._id,
      testId: candidate.testId,
    });

    const highestScores = {};
    allSubmissions.forEach(sub => {
      const pId = sub.problemId.toString();
      if (!highestScores[pId] || sub.score > highestScores[pId]) {
        highestScores[pId] = sub.score;
      }
    });
    const finalScore = Object.values(highestScores).reduce((acc, s) => acc + s, 0);

    candidate.status = 'completed';
    candidate.endTime = new Date();
    candidate.score = finalScore;
    await candidate.save();

    res.status(200).json({
      message: 'Test submitted successfully. Thank you!',
      score: finalScore,
    });
  } catch (error) {
    res.status(500).json({ message: 'Test submission failed', error: error.message });
  }
};

/**
 * Get final score after test completion (works even when status = completed)
 */
export const getFinalScore = async (req, res) => {
  const { id } = req.candidate;

  try {
    const candidate = await Candidate.findById(id);
    if (!candidate) {
      return res.status(404).json({ message: 'Candidate not found' });
    }

    // Always recalculate from submissions for accuracy
    const allSubmissions = await Submission.find({
      candidateId: candidate._id,
      testId: candidate.testId,
    }).select('problemId passedTestCases totalTestCases score verdict');

    const highestScores = {};
    const submissionMap = {};
    allSubmissions.forEach(sub => {
      const pid = sub.problemId.toString();
      if (!highestScores[pid] || sub.score > highestScores[pid]) {
        highestScores[pid] = sub.score;
        submissionMap[pid] = {
          passedTestCases: sub.passedTestCases,
          totalTestCases: sub.totalTestCases,
          score: sub.score,
          verdict: sub.verdict,
        };
      }
    });
    const totalScore = Object.values(highestScores).reduce((acc, s) => acc + s, 0);

    res.status(200).json({
      score: totalScore,
      email: candidate.email,
      status: candidate.status,
      submissionMap,
    });
  } catch (error) {
    res.status(500).json({ message: 'Could not retrieve final score', error: error.message });
  }
};

/**
 * Upload a proctoring video clip to Cloudinary and store the URL on the candidate record.
 * Expects multipart/form-data with field name "video".
 */
export const uploadProctoringVideo = async (req, res) => {
  const { id } = req.candidate;

  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ message: 'No video file received.' });
    }

    const timestamp = Date.now();
    const publicId = `candidate_${id}_clip_${timestamp}`;

    const { url, publicId: cloudPublicId } = await uploadVideoBuffer(req.file.buffer, publicId);

    const candidate = await Candidate.findByIdAndUpdate(
      id,
      {
        $push: {
          proctoringVideos: {
            url,
            publicId: cloudPublicId,
            uploadedAt: new Date(),
            durationSeconds: Number(req.body.durationSeconds) || 0,
          },
        },
      },
      { new: true }
    );

    if (!candidate) {
      return res.status(404).json({ message: 'Candidate not found.' });
    }

    res.status(200).json({
      message: 'Proctoring video uploaded successfully.',
      url,
      publicId: cloudPublicId,
    });
  } catch (error) {
    console.error('Proctoring video upload error:', error);
    res.status(500).json({ message: 'Video upload failed.', error: error.message });
  }
};

