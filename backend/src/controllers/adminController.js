import crypto from 'crypto';
import Problem from '../models/Problem.js';
import Test from '../models/Test.js';
import Candidate from '../models/Candidate.js';
import Submission from '../models/Submission.js';

/**
 * ==========================================
 * PROBLEM MANAGEMENT (CRUD)
 * ==========================================
 */

export const getProblems = async (req, res) => {
  try {
    const problems = await Problem.find({}).select('-testCases'); // Hide test cases in listing for security
    res.status(200).json(problems);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving problems', error: error.message });
  }
};

export const getProblemById = async (req, res) => {
  try {
    const problem = await Problem.findById(req.params.id);
    if (!problem) {
      return res.status(404).json({ message: 'Problem not found' });
    }
    res.status(200).json(problem);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving problem details', error: error.message });
  }
};

export const createProblem = async (req, res) => {
  try {
    const problem = new Problem(req.body);
    await problem.save();
    res.status(201).json(problem);
  } catch (error) {
    res.status(400).json({ message: 'Error creating problem', error: error.message });
  }
};

export const updateProblem = async (req, res) => {
  try {
    const problem = await Problem.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!problem) {
      return res.status(404).json({ message: 'Problem not found' });
    }
    res.status(200).json(problem);
  } catch (error) {
    res.status(400).json({ message: 'Error updating problem', error: error.message });
  }
};

export const deleteProblem = async (req, res) => {
  try {
    const problem = await Problem.findByIdAndDelete(req.params.id);
    if (!problem) {
      return res.status(404).json({ message: 'Problem not found' });
    }
    res.status(200).json({ message: 'Problem deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting problem', error: error.message });
  }
};

/**
 * ==========================================
 * TEST CONFIGURATION
 * ==========================================
 */

export const getTests = async (req, res) => {
  try {
    const tests = await Test.find({}).populate('problems', 'title difficulty');
    res.status(200).json(tests);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving tests', error: error.message });
  }
};

export const getTestById = async (req, res) => {
  try {
    const test = await Test.findById(req.params.id).populate('problems');
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }
    res.status(200).json(test);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving test details', error: error.message });
  }
};

export const createTest = async (req, res) => {
  try {
    const test = new Test(req.body);
    await test.save();
    res.status(201).json(test);
  } catch (error) {
    res.status(400).json({ message: 'Error creating test', error: error.message });
  }
};

export const updateTest = async (req, res) => {
  try {
    const test = await Test.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }
    res.status(200).json(test);
  } catch (error) {
    res.status(400).json({ message: 'Error updating test', error: error.message });
  }
};

export const deleteTest = async (req, res) => {
  try {
    const test = await Test.findByIdAndDelete(req.params.id);
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }
    // Set associated candidates to inactive/deleted status
    await Candidate.deleteMany({ testId: req.params.id });
    res.status(200).json({ message: 'Test and associated candidates deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting test', error: error.message });
  }
};

/**
 * ==========================================
 * CANDIDATE MANAGEMENT
 * ==========================================
 */

export const inviteCandidate = async (req, res) => {
  const { email, testId } = req.body;

  try {
    if (!email || !testId) {
      return res.status(400).json({ message: 'Please provide candidate email and testId' });
    }

    const test = await Test.findById(testId);
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    // Generate unique 8-character token
    const token = crypto.randomBytes(4).toString('hex');

    const candidate = new Candidate({
      email: email.toLowerCase().trim(),
      token,
      testId,
      status: 'invited',
    });

    await candidate.save();

    // Link candidate inside the test document
    test.candidates.push(candidate._id);
    await test.save();

    res.status(201).json(candidate);
  } catch (error) {
    res.status(400).json({ message: 'Error inviting candidate', error: error.message });
  }
};

export const getCandidates = async (req, res) => {
  try {
    const { testId } = req.query;
    const filter = testId ? { testId } : {};
    const candidates = await Candidate.find(filter)
      .populate('testId', 'title duration')
      .sort({ createdAt: -1 });
    res.status(200).json(candidates);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving candidates', error: error.message });
  }
};

export const disqualifyCandidate = async (req, res) => {
  try {
    const candidate = await Candidate.findByIdAndUpdate(
      req.params.id,
      { status: 'disqualified' },
      { new: true }
    );
    if (!candidate) {
      return res.status(404).json({ message: 'Candidate not found' });
    }

    // Append disqualification to logs
    candidate.violationLogs.push({
      type: 'disqualification',
      description: 'Disqualified by administrator.',
      timestamp: new Date()
    });
    await candidate.save();

    res.status(200).json({ message: 'Candidate disqualified successfully', candidate });
  } catch (error) {
    res.status(500).json({ message: 'Error disqualifying candidate', error: error.message });
  }
};

export const getCandidateSubmissions = async (req, res) => {
  try {
    const submissions = await Submission.find({ candidateId: req.params.id })
      .populate('problemId', 'title difficulty')
      .sort({ createdAt: -1 });
    res.status(200).json(submissions);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving submissions', error: error.message });
  }
};

/**
 * ==========================================
 * ANALYTICS & DASHBOARD
 * ==========================================
 */

export const getAnalytics = async (req, res) => {
  try {
    const totalTests = await Test.countDocuments({});
    const totalProblems = await Problem.countDocuments({});
    const totalCandidates = await Candidate.countDocuments({});

    // Calculate score details
    const completedCandidates = await Candidate.find({ status: 'completed' });
    const totalScore = completedCandidates.reduce((acc, c) => acc + c.score, 0);
    const avgScore = completedCandidates.length > 0 ? (totalScore / completedCandidates.length).toFixed(1) : 0;

    // Fetch active testing candidates
    const activeCandidates = await Candidate.find({ status: 'testing' })
      .populate('testId', 'title')
      .select('email startTime warnings');

    // Recent activity list: combine submissions and violations
    const recentSubmissions = await Submission.find({})
      .populate('candidateId', 'email')
      .populate('problemId', 'title')
      .sort({ createdAt: -1 })
      .limit(5);

    const candidatesWithViolations = await Candidate.find({ 'violationLogs.0': { $exists: true } })
      .select('email violationLogs')
      .sort({ updatedAt: -1 })
      .limit(5);

    const recentActivity = [];
    
    recentSubmissions.forEach(sub => {
      recentActivity.push({
        type: 'submission',
        email: sub.candidateId?.email || 'Unknown',
        title: sub.problemId?.title || 'Unknown',
        detail: `Submitted code in ${sub.language} (Verdict: ${sub.verdict}, Score: ${sub.score})`,
        timestamp: sub.createdAt
      });
    });

    candidatesWithViolations.forEach(c => {
      c.violationLogs.forEach(v => {
        recentActivity.push({
          type: 'violation',
          email: c.email,
          title: `Anti-cheating violation: ${v.type.replace('_', ' ')}`,
          detail: v.description,
          timestamp: v.timestamp
        });
      });
    });

    // Sort combined activities by date desc
    recentActivity.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    res.status(200).json({
      summary: {
        totalTests,
        totalProblems,
        totalCandidates,
        completedCount: completedCandidates.length,
        avgScore,
      },
      activeCandidates,
      recentActivity: recentActivity.slice(0, 10),
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving analytics data', error: error.message });
  }
};

export const exportTestResults = async (req, res) => {
  try {
    const candidates = await Candidate.find({ testId: req.params.testId })
      .populate('testId', 'title')
      .select('email status startTime endTime score warnings')
      .sort({ score: -1 });
      
    res.status(200).json(candidates);
  } catch (error) {
    res.status(500).json({ message: 'Error exporting results', error: error.message });
  }
};
