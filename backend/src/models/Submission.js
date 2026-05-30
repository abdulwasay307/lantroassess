import mongoose from 'mongoose';

const TestCaseResultSchema = new mongoose.Schema({
  testCaseId: { type: String },
  input: { type: String },
  expectedOutput: { type: String },
  actualOutput: { type: String },
  passed: { type: Boolean, required: true },
  verdict: { type: String }, // 'Accepted', 'Wrong Answer', 'Runtime Error', etc.
  error: { type: String }, // Stderr content if failed
});

const SubmissionSchema = new mongoose.Schema(
  {
    candidateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Candidate',
      required: true,
    },
    testId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Test',
      required: true,
    },
    problemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Problem',
      required: true,
    },
    code: {
      type: String,
      required: true,
    },
    language: {
      type: String,
      required: true,
    },
    verdict: {
      type: String,
      enum: ['Accepted', 'Wrong Answer', 'Time Limit Exceeded', 'Runtime Error', 'Compilation Error', 'Pending'],
      default: 'Pending',
    },
    executionTime: {
      type: Number, // In milliseconds
      default: 0,
    },
    memoryUsage: {
      type: Number, // In KB
      default: 0,
    },
    passedTestCases: {
      type: Number,
      default: 0,
    },
    totalTestCases: {
      type: Number,
      default: 0,
    },
    testCasesResults: [TestCaseResultSchema],
    score: {
      type: Number,
      default: 0,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Submission', SubmissionSchema);
